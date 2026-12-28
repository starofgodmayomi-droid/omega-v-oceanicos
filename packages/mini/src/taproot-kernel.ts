import { computeKaiHash, KAI_HASH_PATTERN } from '@oceanicos/types';
import type { DeltaEnvelope, DeltaStatus } from '@oceanicos/types';

/**
 * ∆VRØ HOUSE taproot kernel — Observe → Verify → Authorize → Execute → Remember.
 *
 * Fail-closed by construction: every step can halt the cycle with `UNKNOWN`,
 * `DIVERGENT`, or `NOT_EXECUTED`, and a halting cycle never runs the executor
 * and never reaches memory. Memory is not proof, and an answer is not an
 * upgrade: the cycle verifies a bounded envelope, nothing more.
 */
export const TAPROOT_KERNEL_VERSION = 'taproot.kernel.v1' as const;

const MAX_TEXT_LENGTH = 2000;

export type TaprootStepName = 'OBSERVE' | 'VERIFY' | 'AUTHORIZE' | 'EXECUTE' | 'REMEMBER';

export interface TaprootStep {
  step: TaprootStepName;
  passed: boolean;
  detail: string;
}

export interface TaprootCycleOptions {
  /** Bounded executor. Called only after Observe, Verify and Authorize pass. */
  execute?: (envelope: DeltaEnvelope) => string;
  /** Append-only memory hook. Called only for a VERIFIED cycle. */
  remember?: (receipt: { intent: string; evidenceHash: string }) => void;
}

export interface TaprootResult {
  version: typeof TAPROOT_KERNEL_VERSION;
  status: DeltaStatus;
  halt: boolean;
  reason: string;
  steps: TaprootStep[];
  evidenceHash: string | null;
  execution: 'EXECUTED' | 'NOT_EXECUTED';
  remembered: boolean;
  ledgerMutation: false;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export function runTaprootCycle(input: unknown, options: TaprootCycleOptions = {}): TaprootResult {
  const steps: TaprootStep[] = [];
  const envelope = (input ?? {}) as Partial<DeltaEnvelope>;
  const intent = text(envelope.intent);
  const observation = text(envelope.observation);

  const halt = (
    status: DeltaStatus,
    reason: string,
    evidenceHash: string | null = null,
    execution: 'EXECUTED' | 'NOT_EXECUTED' = 'NOT_EXECUTED'
  ): TaprootResult => ({
    version: TAPROOT_KERNEL_VERSION,
    status,
    halt: true,
    reason,
    steps,
    evidenceHash,
    execution,
    remembered: false,
    ledgerMutation: false,
  });

  // 1. OBSERVE — bounded, non-empty intent and observation.
  if (
    !intent ||
    intent.length > MAX_TEXT_LENGTH ||
    !observation ||
    observation.length > MAX_TEXT_LENGTH
  ) {
    steps.push({
      step: 'OBSERVE',
      passed: false,
      detail: 'intent and observation must be non-empty bounded text',
    });
    return halt('UNKNOWN', 'OBSERVE: intent and observation must be non-empty bounded text');
  }
  steps.push({ step: 'OBSERVE', passed: true, detail: 'intent and observation observed' });

  // 2. VERIFY — expected ≡ observed (D7 KAI SHA-256).
  const supplied = typeof envelope.kaiHash === 'string' ? envelope.kaiHash.trim().toLowerCase() : '';
  if (!KAI_HASH_PATTERN.test(supplied)) {
    steps.push({ step: 'VERIFY', passed: false, detail: 'kaiHash missing or malformed' });
    return halt('UNKNOWN', 'VERIFY: kaiHash is required to check expected ≡ observed');
  }
  const observed = computeKaiHash(envelope as Record<string, unknown>);
  if (observed !== supplied) {
    steps.push({ step: 'VERIFY', passed: false, detail: 'expected ≠ observed' });
    return halt('DIVERGENT', 'VERIFY: kaiHash mismatch (expected ≠ observed)', observed);
  }
  steps.push({ step: 'VERIFY', passed: true, detail: 'expected ≡ observed' });

  // 3. AUTHORIZE — D1 consent, ELION D13 dignity, FLIP_SWITCH false.
  if (envelope.consent !== true) {
    steps.push({ step: 'AUTHORIZE', passed: false, detail: 'D1 consent missing' });
    return halt('NOT_EXECUTED', 'AUTHORIZE: D1 consent is required', observed);
  }
  if (envelope.dignitySafe !== true) {
    steps.push({ step: 'AUTHORIZE', passed: false, detail: 'ELION D13 refused: not dignity-safe' });
    return halt('DIVERGENT', 'AUTHORIZE: ELION D13 refused a change that is not dignity-safe', observed);
  }
  if (envelope.flipSwitch === true) {
    steps.push({ step: 'AUTHORIZE', passed: false, detail: 'FLIP_SWITCH is false in this house' });
    return halt('NOT_EXECUTED', 'AUTHORIZE: FLIP_SWITCH is false in this house', observed);
  }
  if (envelope.authority !== undefined && envelope.authority !== 'HUMAN' && envelope.authority !== 'AUTONOMOUS') {
    steps.push({ step: 'AUTHORIZE', passed: false, detail: 'authority must be HUMAN or AUTONOMOUS' });
    return halt('NOT_EXECUTED', 'AUTHORIZE: unknown authority level', observed);
  }
  steps.push({ step: 'AUTHORIZE', passed: true, detail: 'consent, dignity and authority verified' });

  // 4. EXECUTE — bounded executor only after authorization; absent executor = NOT_EXECUTED.
  let execution: 'EXECUTED' | 'NOT_EXECUTED' = 'NOT_EXECUTED';
  if (typeof options.execute === 'function') {
    try {
      options.execute(envelope as DeltaEnvelope);
      execution = 'EXECUTED';
      steps.push({ step: 'EXECUTE', passed: true, detail: 'bounded executor ran after authorization' });
    } catch (error) {
      steps.push({ step: 'EXECUTE', passed: false, detail: 'executor failed' });
      return halt('UNKNOWN', `EXECUTE: ${(error as Error).message}`, observed);
    }
  } else {
    steps.push({
      step: 'EXECUTE',
      passed: true,
      detail: 'no executor configured; execution NOT_EXECUTED',
    });
  }

  // 5. REMEMBER — only a VERIFIED cycle reaches memory; memory is not proof.
  let remembered = false;
  if (typeof options.remember === 'function') {
    try {
      options.remember({ intent, evidenceHash: observed });
      remembered = true;
      steps.push({ step: 'REMEMBER', passed: true, detail: 'VERIFIED cycle appended' });
    } catch (error) {
      steps.push({ step: 'REMEMBER', passed: false, detail: 'memory hook failed' });
      return halt('UNKNOWN', `REMEMBER: ${(error as Error).message}`, observed, execution);
    }
  } else {
    steps.push({ step: 'REMEMBER', passed: true, detail: 'no memory hook configured; not persisted' });
  }

  return {
    version: TAPROOT_KERNEL_VERSION,
    status: 'VERIFIED',
    halt: false,
    reason: 'Observe → Verify → Authorize → Execute → Remember completed',
    steps,
    evidenceHash: observed,
    execution,
    remembered,
    ledgerMutation: false,
  };
}

export const executeDeltaPipeline = runTaprootCycle;
