/**
 * Ω∞v OMI SOULS — the worker·job·builder directive as one finite, pure kernel.
 *
 *   Ø_Void ─▶ Async(Seed_Intent ∥ Egg_Context) ─▶ Sync_FirstSpark
 *          ─▶ BoundedWorkerLease ─▶ MINI(Observe → Verify → Remember)
 *          ─▶ ProofOfFlow(receipt) ─▶ Canopy(Spirit ⊗ Body ⊗ Soul)
 *
 * What this module is: the directive's checkable claims as pure functions —
 * the 2N⁴(N−1) tensor declaration, the 11:11 symmetry (Expected ≡ Observed)
 * and the bounded job shape (Inspect → Bound(Δ) → … → Verify → Reconcile).
 *
 * What it is not: a soul, a consciousness, an observation, or authority. In
 * this kernel a "soul" is a bounded job record plus the hash of its verdict —
 * nothing more is claimed. `∂Soul/∂t ≥ 0` is intent, not a measured quantity,
 * and no function here returns VERIFIED except by Expected ≡ Observed as
 * supplied by the caller (see `reality-fixed-point.ts`).
 */
import { createHash } from 'node:crypto';
import { judgeDrop } from './reality-fixed-point.js';
import type { RealityJudgementReason, RealityLoopVerdict } from './reality-fixed-point.js';

export const OMI_SOULS_LAW = [
  'ALL / ALL = 1',
  'Bound Every Job: Inspect → Bound(Δ) → Impl → Verify → Reconcile',
  'Capability ≠ Authority',
  'Expected ≡ Observed  (11:11 symmetry)',
  'ATTEST, DON\'T ASSERT: PROPOSED/SIMULATED ≠ OBSERVED/VERIFIED; offline limbs = UNKNOWN',
].join('\n');

export const DAV_TENSOR_ORDERS = [4, 6, 8] as const;
export type DavTensorOrder = (typeof DAV_TENSOR_ORDERS)[number];

/** 2N⁴(N−1) — the directive's declared tensor cell count for an order N. */
export function davTensorCells(n: number): number {
  return 2 * n ** 4 * (n - 1);
}

export interface DavTensorReading {
  readonly order: number;
  readonly cells: number;
}

/**
 * The directive's declared readings (4:1536, 6:12960, 8:57344), computed from
 * the law rather than copied, so the numbers cannot drift from the formula.
 */
export function davTensorDeclaration(): readonly DavTensorReading[] {
  return DAV_TENSOR_ORDERS.map((order) => Object.freeze({ order, cells: davTensorCells(order) }));
}

export type SoulJobIssueCode = 'INTENT_MISSING' | 'SCOPE_MISSING' | 'STOP_CONDITION_MISSING';

export interface SoulJobIssue {
  readonly code: SoulJobIssueCode;
  readonly field: 'intent' | 'scope' | 'stopCondition';
  readonly message: string;
}

export interface SoulJobInput {
  /** 1 = Beginning / Now — what the builder intends. */
  readonly intent: string;
  /** Finite scope: what this job may touch. */
  readonly scope: string;
  /** Explicit stop condition. */
  readonly stopCondition: string;
  /** Declared expectation for the 11:11 symmetry check. Absent = undisputed. */
  readonly expectedOutcome?: string;
}

export interface SoulJob {
  readonly id: string;
  readonly intent: string;
  readonly scope: string;
  readonly stopCondition: string;
  readonly expectedOutcome: string | null;
  /** Version Zero — the first shippable form, not a finished one. */
  readonly version: 'VR0';
}

export type SoulJobBound =
  | { readonly status: 'BOUND'; readonly job: SoulJob }
  | { readonly status: 'INVALID'; readonly issues: readonly SoulJobIssue[] };

const sha256 = (text: string): string => `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;

const present = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Bound Every Job: a job without intent, scope and a stop condition is refused. */
export function boundSoulJob(input: SoulJobInput): SoulJobBound {
  const issues: SoulJobIssue[] = [];
  if (!present(input.intent)) {
    issues.push({ code: 'INTENT_MISSING', field: 'intent', message: 'a job needs an intent (1 = Beginning / Now)' });
  }
  if (!present(input.scope)) {
    issues.push({ code: 'SCOPE_MISSING', field: 'scope', message: 'a job needs a finite scope' });
  }
  if (!present(input.stopCondition)) {
    issues.push({ code: 'STOP_CONDITION_MISSING', field: 'stopCondition', message: 'a job needs an explicit stop condition' });
  }
  if (issues.length > 0) return { status: 'INVALID', issues: Object.freeze(issues) };

  const intent = input.intent.trim();
  const scope = input.scope.trim();
  const stopCondition = input.stopCondition.trim();
  const expectedOutcome = present(input.expectedOutcome) ? input.expectedOutcome.trim() : null;
  const job: SoulJob = Object.freeze({
    id: `soul-job-${sha256(`${intent}|${scope}|${stopCondition}`).slice('sha256:'.length, 'sha256:'.length + 16)}`,
    intent,
    scope,
    stopCondition,
    expectedOutcome,
    version: 'VR0',
  });
  return { status: 'BOUND', job };
}

export interface SoulFlowInput {
  readonly job: SoulJob;
  /** Evidence the caller observed. Empty means nothing was observed. */
  readonly evidence: readonly string[];
  /** What the caller observed, compared against the job's declared expectation. */
  readonly observed: string | null;
}

export interface SoulFlowReceipt {
  readonly jobId: string;
  readonly verdict: RealityLoopVerdict;
  /** True only when the verdict is VERIFIED — a receipt never upgrades a halt. */
  readonly admitted: boolean;
  readonly reason: RealityJudgementReason;
  /** SHA-256 Proof-of-Flow receipt over the job, the observation and the verdict. */
  readonly proofHash: string;
}

/**
 * Proof-of-Flow: the job goes through the same Ω∞v judgement as every other
 * drop. A missing observation is UNKNOWN, a divergent one is DIVERGENT, and
 * only Expected ≡ Observed is VERIFIED and admitted to the canopy.
 */
export function judgeSoulFlow(input: SoulFlowInput): SoulFlowReceipt {
  const judged = judgeDrop({
    id: input.job.id,
    scam: false,
    evidence: input.evidence,
    authority: { held: 1, required: 1 },
    expected: input.job.expectedOutcome,
    observed: input.observed,
  });
  const admitted = judged.verdict === 'VERIFIED';
  return Object.freeze({
    jobId: input.job.id,
    verdict: judged.verdict,
    admitted,
    reason: judged.reason,
    proofHash: sha256(JSON.stringify({
      jobId: input.job.id,
      intent: input.job.intent,
      observed: input.observed,
      verdict: judged.verdict,
      reason: judged.reason,
    })),
  });
}
