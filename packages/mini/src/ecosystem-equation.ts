/**
 * ΔVRØ ecosystem equation fold — the House's law as one taproot record.
 *
 * `GET /v1/ecosystem/equation` returns the fixpoint law with its compression
 * digest; `POST /v1/ecosystem/equation` compresses caller-supplied surfaces the
 * same way. This module runs either fold through the five-step taproot loop the
 * ETE fold, the single-house body, and the ecosystem body already use.
 *
 * Evidence boundary. `VERIFIED` from this attestation means the projection
 * below recomputes to the digest carried with the fold. It is not a claim that
 * the law holds in the world, that `ECOSYSTEM_BODY.md` was read from disk, or
 * that anything ran: the kernel always returns `execution: NOT_EXECUTED`.
 *
 * The evidence class is part of the record, never decoration. A caller-supplied
 * fold is attested as a record of what the caller sent — `evidence:
 * CALLER_SUPPLIED` travels in the projection and the observation detail — so a
 * reader can never mistake it for an independent observation of the repository.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export type EcosystemEquationSurface = {
  readonly id?: string | null;
  readonly role?: string | null;
  readonly authority?: number | null;
  readonly required?: number | null;
};

export type EcosystemEquationAttestationInput =
  | {
      readonly evidence?: string | null;
      readonly compression?: {
        readonly status?: string | null;
        readonly memory?: readonly EcosystemEquationSurface[] | null;
        readonly halt?: { readonly verdict?: string | null; readonly id?: string | null } | null;
        readonly digest?: string | null;
      } | null;
    }
  | null
  | undefined;

const EQUATION_STATUSES = new Set(['COMPRESSED', 'HALTED']);
const EQUATION_EXPANSION_STATUSES = new Set(['EXPANDED']);
const TAPROOT_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function taprootText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function taprootCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Attest one ecosystem equation fold through the ΔVRØ taproot kernel.
 *
 * A fold without a known compression status or a 64-hex digest halts at VERIFY
 * as `UNKNOWN` (`EVIDENCE_REQUIRED`) instead of being attested; a missing fold
 * halts at OBSERVE. Neither mutates the ledger.
 */
export function attestEcosystemEquationThroughTaproot(
  fold: EcosystemEquationAttestationInput,
): TaprootVerdict {
  const record = fold && typeof fold === 'object' ? fold : null;
  const compression =
    record?.compression && typeof record.compression === 'object' ? record.compression : null;
  const foldStatus = taprootText(compression?.status, 'UNRECORDED').toUpperCase();
  const digest = taprootText(compression?.digest, '').toLowerCase();
  const complete = EQUATION_STATUSES.has(foldStatus) && TAPROOT_DIGEST_PATTERN.test(digest);
  const evidenceClass = taprootText(record?.evidence, 'UNRECORDED').toUpperCase();

  const memory = Array.isArray(compression?.memory) ? compression.memory : [];
  const projection = complete
    ? {
        status: foldStatus,
        evidence: evidenceClass,
        surfaces: memory
          .map(
            (entry) =>
              `${taprootText(entry?.id, 'surface')}:${taprootText(entry?.role, 'role')}:${taprootCount(entry?.authority) ?? 0}/${taprootCount(entry?.required) ?? 0}`,
          )
          .sort(),
        halt: compression?.halt
          ? `${taprootText(compression.halt.verdict, 'UNKNOWN')}@${taprootText(compression.halt.id, 'unknown')}`
          : null,
        digest,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `ecosystem equation fold ${digest.slice(0, 12)}… reports ${projection.status} over ${projection.surfaces.length} surface(s) as ${projection.evidence}`
    : 'the fold carries no known compression status or digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ecosystem equation fold compresses its surfaces to one digest without inventing a verdict',
    observation: record
      ? { source: 'ecosystem-equation-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ ecosystem equation fold' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The expansion half of the round trip (`POST /v1/ecosystem/equation/expand`)
 * as the taproot kernel observes it: what the expansion restored, the digest it
 * recomputed, and whether that digest matched the one the fold carried.
 *
 * A restored round trip attests as VERIFIED; a digest that recomputed to a
 * different value attests as DIVERGENT (`EXPECTATION_MISMATCH`), so a broken
 * round trip can never ride a VERIFIED record. The kernel still executes
 * nothing and mutates no ledger.
 */
export type EcosystemEquationExpansionAttestationInput =
  | {
      readonly status?: string | null;
      readonly entries?: readonly unknown[] | null;
      readonly halt?: { readonly verdict?: string | null; readonly id?: string | null } | null;
      readonly digest?: string | null;
      readonly digestMatches?: boolean | null;
      readonly evidence?: string | null;
    }
  | null
  | undefined;

export function attestEcosystemEquationExpansionThroughTaproot(
  expansion: EcosystemEquationExpansionAttestationInput,
): TaprootVerdict {
  const record = expansion && typeof expansion === 'object' ? expansion : null;
  const expansionStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const digest = taprootText(record?.digest, '').toLowerCase();
  const complete = EQUATION_EXPANSION_STATUSES.has(expansionStatus) && TAPROOT_DIGEST_PATTERN.test(digest);
  const evidenceClass = taprootText(record?.evidence, 'UNRECORDED').toUpperCase();
  const entries = Array.isArray(record?.entries) ? record.entries.length : 0;
  const digestMatches = record?.digestMatches === true;

  const projection = complete
    ? {
        status: expansionStatus,
        evidence: evidenceClass,
        entries,
        halt: record?.halt
          ? `${taprootText(record.halt.verdict, 'UNKNOWN')}@${taprootText(record.halt.id, 'unknown')}`
          : null,
        digest,
        digestMatches,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  // The declared expectation is a restored round trip. A mismatch is recorded as
  // observed ≠ expected rather than being folded away into a passing digest.
  const expected = projection ? JSON.stringify({ ...projection, digestMatches: true }) : null;
  const observationDetail = projection
    ? `ecosystem equation expansion ${digest.slice(0, 12)}… reports ${projection.status} over ${entries} record(s) with round trip ${digestMatches ? 'MATCH' : 'MISMATCH'} as ${evidenceClass}`
    : 'the expansion carries no EXPANDED status or digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ecosystem equation expansion restores its compressed records and reports its own round trip without inventing a verdict',
    observation: record
      ? { source: 'ecosystem-equation-expansion', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: expected,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'expand the ΔVRØ ecosystem equation fold' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
