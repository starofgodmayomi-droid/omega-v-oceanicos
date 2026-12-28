import crypto from 'node:crypto';

/**
 * ∆VRØ HOUSE — OCEANICOS delta envelope (D1 consent + D7 KAI hash).
 *
 * A `DeltaEnvelope` is a claim about one bounded change. `computeKaiHash` is
 * the canonical SHA-256 over its content, so a verifier can check
 * expected ≡ observed without trusting the caller. This module computes and
 * compares; it does not authorize or execute anything.
 */
export type DeltaStatus = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export type DeltaAuthority = 'HUMAN' | 'AUTONOMOUS';

export interface DeltaEnvelope {
  /** Bounded intent, one line describing the change. */
  readonly intent: string;
  /** What was actually observed for this delta. */
  readonly observation: string;
  /** D1 consent lock — false means the change must not run. */
  readonly consent: boolean;
  /** ELION D13 dignity gate — false means the change is refused. */
  readonly dignitySafe: boolean;
  /** Granted authority; default HUMAN. */
  readonly authority: DeltaAuthority;
  /** FLIP_SWITCH is always false in this house; true is refused. */
  readonly flipSwitch?: boolean;
  /** Expected digest from computeKaiHash over the envelope content. */
  readonly kaiHash?: string;
}

export type DeltaEnvelopeContent = Omit<DeltaEnvelope, 'kaiHash'>;

export const KAI_HASH_PATTERN = /^[0-9a-f]{64}$/;

const canonical = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
};

/**
 * SHA-256 over the canonical envelope content. `kaiHash` itself is excluded so
 * a caller can hash the content first and attach the digest afterwards.
 */
export function computeKaiHash(envelope: DeltaEnvelopeContent | Record<string, unknown>): string {
  const { kaiHash: _ignored, ...content } = envelope as Record<string, unknown>;
  return crypto.createHash('sha256').update(canonical(content)).digest('hex');
}
