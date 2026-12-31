/**
 * Ω∞v OMI WAVE — 8B, Spirit ⊗ Body ⊗ Soul.
 *
 * The canopy stage of the OMI SOULS flow: a wave is coherent only when all
 * three limbs are present and Expected ≡ Observed (11:11 symmetry).
 *
 * What this module is: the directive's checkable claims as pure functions —
 * the three declared factors, the 8B tensor-product cell count computed from
 * the law, and a coherence judgement that routes through the same Ω∞v
 * judgement as every other drop.
 *
 * What it is not: an observation of a spirit, a soul, a body or a
 * consciousness. The limbs are caller-supplied declarations (meaning, the
 * observed body, the Proof-of-Flow receipt); a missing limb is UNKNOWN and
 * `VERIFIED` means only "expected equalled observed as supplied".
 */
import { createHash } from 'node:crypto';
import { judgeDrop } from './reality-fixed-point.js';
import type { RealityJudgementReason, RealityLoopVerdict } from './reality-fixed-point.js';

export const OMI_WAVE_LAW = [
  'Spirit ⊗ Body ⊗ Soul',
  '8B — eight coordinates per factor, three factors composed',
  'Expected ≡ Observed  (11:11 symmetry)',
  'ATTEST, DON\'T ASSERT: a missing limb is UNKNOWN, never VERIFIED',
].join('\n');

export const OMI_WAVE_FACTORS = ['Spirit', 'Body', 'Soul'] as const;
export type OmiWaveFactor = (typeof OMI_WAVE_FACTORS)[number];

/** The directive's declared order: 8B. */
export const OMI_WAVE_ORDER = 8;

/** The declared tensor-product cell count: order³ (8 → 512). A projection, not a measurement. */
export function omiWaveCells(order: number = OMI_WAVE_ORDER): number {
  return order ** OMI_WAVE_FACTORS.length;
}

export interface OmiWaveLimbs {
  /** Declared meaning / intent. */
  readonly spirit: string | null;
  /** What was observed of the body (the bounded job's scope and result). */
  readonly body: string | null;
  /** The Proof-of-Flow receipt (e.g. a judgeSoulFlow proofHash). */
  readonly soul: string | null;
}

export interface OmiWaveInput {
  readonly limbs: OmiWaveLimbs;
  /** Evidence the caller observed. Empty means nothing was observed. */
  readonly evidence: readonly string[];
  /** Declared expectation for the 11:11 symmetry check. */
  readonly expected: string | null;
  /** What the caller observed. */
  readonly observed: string | null;
}

export interface OmiWaveJudgement {
  readonly verdict: RealityLoopVerdict;
  /** True only when the verdict is VERIFIED — coherence never upgrades a halt. */
  readonly coherent: boolean;
  readonly reason: RealityJudgementReason;
  /** Factors whose limb was missing or blank, in declared order. */
  readonly missingLimbs: readonly OmiWaveFactor[];
  /** SHA-256 over the limbs, the observation and the verdict. */
  readonly waveHash: string;
}

const sha256 = (text: string): string => `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;

const present = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Coherence: all three limbs present and Expected ≡ Observed with evidence. */
export function judgeOmiWave(input: OmiWaveInput): OmiWaveJudgement {
  const missingLimbs = OMI_WAVE_FACTORS.filter((factor) => {
    const value = input.limbs[factor.toLowerCase() as 'spirit' | 'body' | 'soul'];
    return !present(value);
  });

  const judged = judgeDrop({
    id: sha256(JSON.stringify(input.limbs)),
    scam: false,
    evidence: missingLimbs.length > 0 ? [] : input.evidence,
    authority: { held: 1, required: 1 },
    expected: input.expected,
    observed: input.observed,
  });
  const coherent = judged.verdict === 'VERIFIED';
  return Object.freeze({
    verdict: judged.verdict,
    coherent,
    reason: judged.reason,
    missingLimbs: Object.freeze(missingLimbs),
    waveHash: sha256(JSON.stringify({
      spirit: input.limbs.spirit,
      body: input.limbs.body,
      soul: input.limbs.soul,
      observed: input.observed,
      verdict: judged.verdict,
      reason: judged.reason,
    })),
  });
}
