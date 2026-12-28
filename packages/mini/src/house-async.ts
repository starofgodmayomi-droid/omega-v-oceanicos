/**
 * Whole-house async sweep as the Taproot kernel observes it.
 *
 * `GET /v1/house/async` fans out one read-only concurrent sweep across the
 * house and records each task's settlement. This module folds that sweep's own
 * report into a ΔVRØ Taproot record, so the sweep carries the same five-step
 * verdict as the single-body and ETE folds.
 *
 * Evidence boundary: the attested projection is the sweep's own report — its
 * status, task settlements, port count, and the digests it already computed.
 * `VERIFIED` means that projection recomputes to the digest carried with it; it
 * is not a claim that the house is healthy, and a `DIVERGENT` sweep is reported
 * faithfully. The kernel still executes nothing and mutates no ledger.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export type WholeHouseAsyncTaskInput = {
  id?: string | null;
  status?: string | null;
  settled?: string | null;
};

export type WholeHouseAsyncAttestationInput =
  | {
      status?: string | null;
      mode?: string | null;
      asyncDigest?: string | null;
      concurrentTasks?: number | null;
      wallClockMs?: number | null;
      tasks?: readonly WholeHouseAsyncTaskInput[] | null;
      activePortsCount?: number | null;
      totalPorts?: number | null;
      bodyDigest?: string | null;
      waterSyncDigest?: string | null;
      presenceDigest?: string | null;
      eteDigest?: string | null;
      sanctuaryEnforcement?: string | null;
      okun?: { status?: string | null } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

const KNOWN_SWEEP_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function digestText(value: unknown): string | null {
  const digest = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return DIGEST_PATTERN.test(digest) ? digest : null;
}

function taskRecords(tasks: readonly WholeHouseAsyncTaskInput[] | null | undefined) {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .filter((task): task is WholeHouseAsyncTaskInput => Boolean(task) && typeof task === 'object')
    .map((task) => ({
      id: text(task.id, 'unknown-task'),
      status: text(task.status, 'UNKNOWN').toUpperCase(),
      settled: text(task.settled, 'unknown'),
    }));
}

/**
 * Attest `GET /v1/house/async` through the five-step ΔVRØ Taproot loop. The
 * sweep must carry a known status and a 64-hex `asyncDigest` before anything
 * can be recomputed; otherwise the record stays UNKNOWN at VERIFY.
 */
export function attestWholeHouseAsyncThroughTaproot(sweep: WholeHouseAsyncAttestationInput): TaprootVerdict {
  const record = sweep && typeof sweep === 'object' ? sweep : null;
  const sweepStatus = text(record?.status, 'UNRECORDED').toUpperCase();
  const asyncDigest = text(record?.asyncDigest, '').toLowerCase();
  const complete = KNOWN_SWEEP_STATUSES.has(sweepStatus) && DIGEST_PATTERN.test(asyncDigest);

  const tasks = taskRecords(record?.tasks);
  const observedTasks = tasks.filter((task) => task.status === 'OBSERVED').length;
  const verifiedTasks = tasks.filter((task) => task.status === 'VERIFIED').length;
  const unknownTasks = tasks.filter((task) => task.status !== 'VERIFIED' && task.status !== 'OBSERVED').length;

  const projection = complete
    ? {
        status: sweepStatus,
        mode: text(record?.mode, 'WHOLE_HOUSE_ASYNC'),
        tasks: tasks.map((task) => `${task.id}:${task.status}:${task.settled}`),
        concurrentTasks: typeof record?.concurrentTasks === 'number' ? record.concurrentTasks : tasks.length,
        wallClockMs: typeof record?.wallClockMs === 'number' ? record.wallClockMs : null,
        ports: `${typeof record?.activePortsCount === 'number' ? record.activePortsCount : 0}/${
          typeof record?.totalPorts === 'number' ? record.totalPorts : 0
        }`,
        asyncDigest,
        bodyDigest: digestText(record?.bodyDigest),
        waterSyncDigest: digestText(record?.waterSyncDigest),
        presenceDigest: digestText(record?.presenceDigest),
        eteDigest: digestText(record?.eteDigest),
        sanctuaryEnforcement: text(record?.sanctuaryEnforcement, 'UNKNOWN'),
        okunStatus: text(record?.okun?.status, 'UNKNOWN').toUpperCase(),
        ledgerMutation: record?.ledgerMutation === true,
        execution: text(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `whole-house async sweep ${asyncDigest.slice(0, 12)}… reports ${projection.status} with ${verifiedTasks} verified / ${observedTasks} observed / ${unknownTasks} unknown tasks`
    : 'the sweep carries no known status or async digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ HOUSE sweeps its live subsystems concurrently and records each settlement',
    observation: record
      ? { source: 'whole-house-async-sweep', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ whole-house async sweep' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
