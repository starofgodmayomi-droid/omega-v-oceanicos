/**
 * Ω∞v Spark — Seed ∥ Egg (contract C1, `docs/ECOSYSTEM-BEAT-CONTRACTS.md`).
 *
 * A present moment is a fresh genesis when human intent meets living context:
 * two lineages unite inside `Ø`, and neither absorbs the other. This module is
 * the smallest finite form of that claim.
 *
 *   VERIFIED  both lineages were supplied; the record carries both digests
 *   UNKNOWN   a lineage is missing; nothing is folded and nothing is copied in
 *
 * Evidence boundary. A spark opens a cycle; it is not evidence of an outcome.
 * `VERIFIED` here means only that both lineage digests were computed from the
 * supplied values. It does not prove an intent was good, a context was real, or
 * that anything ran. `EXECUTE` stays `NOT_EXECUTED` and no ledger is touched.
 */
import { createHash } from 'node:crypto';

export const SPARK_CONTRACT_ID = 'omega.spark.seed-egg.v1' as const;
export const SPARK_NOTATION = 'Seed ∥ Egg' as const;
export const SPARK_BOUNDARY =
  'A spark opens a cycle. It is not evidence of an outcome, it executes nothing, and it never mutates a ledger.' as const;

export type SparkLineage = 'seed' | 'egg';
export type SparkStatus = 'VERIFIED' | 'UNKNOWN';

export type SparkInput = {
  readonly seed?: unknown;
  readonly egg?: unknown;
  readonly foldedAt?: unknown;
};

export type SparkRecord = {
  readonly contract: typeof SPARK_CONTRACT_ID;
  readonly notation: typeof SPARK_NOTATION;
  readonly status: SparkStatus;
  readonly seedDigest: string | null;
  readonly eggDigest: string | null;
  readonly foldedAt: string | null;
  readonly missing: readonly SparkLineage[];
  readonly reason: string | null;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly boundary: typeof SPARK_BOUNDARY;
};

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const lineageValue = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

/** Fail closed: a halted spark names what is absent and carries no digest. */
function haltSpark(
  missing: readonly SparkLineage[],
  reason: string,
  foldedAt: string | null
): SparkRecord {
  return {
    contract: SPARK_CONTRACT_ID,
    notation: SPARK_NOTATION,
    status: 'UNKNOWN',
    seedDigest: null,
    eggDigest: null,
    foldedAt,
    missing,
    reason,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    boundary: SPARK_BOUNDARY,
  };
}

/**
 * Fold one seed lineage and one egg lineage into a single spark record.
 *
 * The digests are computed from the supplied values and returned unchanged.
 * A missing lineage halts the record `UNKNOWN`; it is never completed from a
 * copy of the other, and the present lineage's digest is withheld rather than
 * returned as a partial spark.
 */
export function foldSpark(input: unknown): SparkRecord {
  const source =
    typeof input === 'object' && input !== null && !Array.isArray(input)
      ? (input as SparkInput)
      : null;

  if (!source) {
    return haltSpark(
      ['seed', 'egg'],
      'A spark needs an object carrying both lineages; nothing was folded.',
      null
    );
  }

  const foldedAt =
    typeof source.foldedAt === 'string' && source.foldedAt.trim().length > 0
      ? source.foldedAt.trim()
      : new Date().toISOString();

  const seed = lineageValue(source.seed);
  const egg = lineageValue(source.egg);

  const missing: SparkLineage[] = [];
  if (!seed) missing.push('seed');
  if (!egg) missing.push('egg');

  if (!seed || !egg) {
    return haltSpark(
      missing,
      `A spark carries both lineages; ${missing.join(' and ')} absent, so nothing was folded and nothing was copied in.`,
      foldedAt
    );
  }

  return {
    contract: SPARK_CONTRACT_ID,
    notation: SPARK_NOTATION,
    status: 'VERIFIED',
    seedDigest: sha256Hex(seed),
    eggDigest: sha256Hex(egg),
    foldedAt,
    missing: [],
    reason: null,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    boundary: SPARK_BOUNDARY,
  };
}
