/**
 * ΔVRØ Taproot — bounded worker lease limb.
 *
 * The coordination read (`GET /v1/omega/workers`) reports each registered
 * worker's status, lease count, and last heartbeat. This attester runs that read
 * through the same five-step kernel the body folds use, so the worker limb is
 * bound by the same law instead of being a separate claim:
 *
 *   OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER
 *
 * What the record can decide, and only this: whether the read is legible, and
 * whether the liveness it declares (a worker whose status is not `OFFLINE`) still
 * falls inside the heartbeat window. A worker claiming to be live with a
 * heartbeat older than `WORKER_LEASE_HEARTBEAT_WINDOW_MS` is `DIVERGENT` — the
 * declared liveness and the observed clock disagree, so the lease is not
 * evidence of a live worker.
 *
 * It does not decide whether work ran, whether a lease is authoritative, or
 * whether the household is healthy. `execution` is always `NOT_EXECUTED` and the
 * ledger is never mutated: capability is not authority.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

/** A liveness claim older than this is no longer confirmed by the clock. */
export const WORKER_LEASE_HEARTBEAT_WINDOW_MS = 300_000;

const WORKER_STATUSES = new Set(['IDLE', 'BUSY', 'OFFLINE']);

export type WorkerLeaseReadEntry = {
  readonly workerId?: unknown;
  readonly status?: unknown;
  readonly leaseCount?: unknown;
  readonly lastHeartbeatAt?: unknown;
  readonly capabilities?: unknown;
};

export type WorkerLeaseAttestationInput =
  | {
      readonly activeWorkers?: readonly WorkerLeaseReadEntry[] | null;
      readonly limitations?: readonly unknown[] | null;
    }
  | null
  | undefined;

type LegibleWorker = {
  workerId: string;
  status: string;
  leaseCount: number;
  heartbeatMs: number;
};

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

/** Returns null when any instance is illegible: a partial projection would assert more than the read says. */
function legibleWorkers(entries: readonly WorkerLeaseReadEntry[]): LegibleWorker[] | null {
  const workers: LegibleWorker[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') return null;
    const workerId = typeof entry.workerId === 'string' ? entry.workerId.trim() : '';
    const status = typeof entry.status === 'string' ? entry.status.trim().toUpperCase() : '';
    const heartbeatMs = typeof entry.lastHeartbeatAt === 'string' ? Date.parse(entry.lastHeartbeatAt) : Number.NaN;
    if (!workerId || !WORKER_STATUSES.has(status) || !Number.isFinite(heartbeatMs)) return null;
    const leaseCount = entry.leaseCount ?? 0;
    if (typeof leaseCount !== 'number' || !Number.isInteger(leaseCount) || leaseCount < 0) return null;
    workers.push({ workerId, status, leaseCount, heartbeatMs });
  }
  return workers;
}

/**
 * Attest one bounded worker lease read through the ΔVRØ taproot kernel.
 *
 * A missing read halts at OBSERVE; a read with no legible `activeWorkers`
 * projection halts at VERIFY as `UNKNOWN` (`EVIDENCE_REQUIRED`) rather than
 * being attested from a guess.
 */
export function attestWorkerLeaseThroughTaproot(
  read: WorkerLeaseAttestationInput,
  now: number = Date.now(),
): TaprootVerdict {
  const record = read && typeof read === 'object' ? read : null;
  const entries = Array.isArray(record?.activeWorkers) ? record.activeWorkers : null;
  const workers = entries ? legibleWorkers(entries) : null;
  const limitations = [
    ...new Set(
      (record?.limitations ?? [])
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    ),
  ].sort();

  const observationDetail = !record
    ? 'no worker lease read was supplied'
    : entries === null
      ? 'the read carries no activeWorkers array, so no lease can be observed'
      : workers === null
        ? `the read lists ${entries.length} instance(s) but at least one carries no legible id, status, lease count, or heartbeat`
        : `the read lists ${workers.length} instance(s) holding ${workers.reduce((total, worker) => total + worker.leaseCount, 0)} lease(s)`;

  const stale = workers
    ? workers
        .filter((worker) => worker.status !== 'OFFLINE' && now - worker.heartbeatMs > WORKER_LEASE_HEARTBEAT_WINDOW_MS)
        .map((worker) => worker.workerId)
        .sort()
    : [];

  const base = workers
    ? {
        instances: workers.length,
        leased: workers.reduce((total, worker) => total + worker.leaseCount, 0),
        workers: workers.map((worker) => `${worker.workerId}:${worker.status}:${worker.leaseCount}`).sort(),
        limitations,
      }
    : null;
  const observedPayload = base ? JSON.stringify({ ...base, liveness: stale.length > 0 ? `STALE:${stale.join(',')}` : 'IN_WINDOW' }) : '';
  const expectedPayload = base ? JSON.stringify({ ...base, liveness: 'IN_WINDOW' }) : '';

  const surface: TaprootSurface = {
    claim: 'The bounded worker lease read reports its own instances, leases, and heartbeats without inventing a worker',
    observation: record
      ? { source: 'omega-worker-read', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: expectedPayload || null,
    observed: observedPayload || null,
    evidence: observedPayload ? { kind: 'digest', digest: sha256Hex(observedPayload) } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the bounded worker lease coordination' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
