/**
 * ΔVRØ whole-house async sweep — the D11/D12 async plane as one taproot record.
 *
 * `GET /v1/house/async` fans out one concurrent `Promise.allSettled` sweep over
 * the house's read-only limbs and returns its own report with an `asyncDigest`.
 * This module runs that report through the same five-step taproot loop the ETE
 * fold, the single-house body, and the ecosystem body already use.
 *
 * Evidence boundary. `VERIFIED` from this attestation means the projection
 * below recomputes to the digest carried with the sweep. It is not a claim that
 * the limbs are healthy, that the sweep was deployed, or that anything ran:
 * the kernel always returns `execution: NOT_EXECUTED`, and a `DIVERGENT` or
 * `UNKNOWN` sweep is still attested faithfully — the record attests the read,
 * not the house's condition.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export type WholeHouseAsyncTask = {
  readonly id?: string | null;
  readonly settled?: string | null;
  readonly status?: string | null;
};

export type WholeHouseAsyncAttestationInput =
  | {
      readonly status?: string | null;
      readonly mode?: string | null;
      readonly asyncDigest?: string | null;
      readonly concurrentTasks?: number | null;
      readonly wallClockMs?: number | null;
      readonly organ?: { readonly id?: string | null; readonly frequencyHz?: number | null } | null;
      readonly tasks?: readonly WholeHouseAsyncTask[] | null;
      readonly ledgerMutation?: boolean | null;
      readonly execution?: string | null;
    }
  | null
  | undefined;

const TAPROOT_HOUSE_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const TAPROOT_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function taprootText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * Attest one whole-house async sweep through the ΔVRØ taproot kernel.
 *
 * A sweep without a known status or a 64-hex `asyncDigest` halts at VERIFY as
 * `UNKNOWN` (`EVIDENCE_REQUIRED`) instead of being attested; a missing sweep
 * halts at OBSERVE. Neither mutates the ledger.
 */
export function attestWholeHouseAsyncThroughTaproot(
  sweep: WholeHouseAsyncAttestationInput,
): TaprootVerdict {
  const record = sweep && typeof sweep === 'object' ? sweep : null;
  const sweepStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const asyncDigest = taprootText(record?.asyncDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(sweepStatus) && TAPROOT_DIGEST_PATTERN.test(asyncDigest);

  const tasks = Array.isArray(record?.tasks) ? record.tasks : [];
  const projection = complete
    ? {
        mode: taprootText(record?.mode, 'UNRECORDED'),
        status: sweepStatus,
        organ: taprootText(record?.organ?.id, 'UNKNOWN'),
        frequencyHz: typeof record?.organ?.frequencyHz === 'number' ? record.organ.frequencyHz : null,
        concurrentTasks: typeof record?.concurrentTasks === 'number' ? record.concurrentTasks : tasks.length,
        settledTasks: tasks
          .map((task) => `${taprootText(task?.id, 'task')}=${taprootText(task?.status, 'UNKNOWN')}`)
          .sort(),
        wallClockMs: typeof record?.wallClockMs === 'number' ? record.wallClockMs : null,
        asyncDigest,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `whole-house async sweep ${asyncDigest.slice(0, 12)}… reports ${projection.status} over ${projection.concurrentTasks} concurrent tasks`
    : 'the sweep carries no known status or async digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The whole-house async sweep settles its limbs concurrently without inventing a limb',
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
