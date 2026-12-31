/**
 * Ecosystem body compression and expansion as the Taproot kernel observes them.
 *
 * `GET /v1/ecosystem/body` compresses the ecosystem's runtime layers into the
 * 4×4×4×4 (256-cell) matrix and expands them back; `POST /v1/ecosystem/body/expand`
 * restores a caller-supplied compression. These two folds turn both directions
 * into ΔVRØ Taproot records, so the ecosystem ring carries the same five-step
 * verdict as the ETE, single-body, async, and water folds.
 *
 * Evidence boundary: the attested projection is the fold's own report — the
 * space, record counts, compression digest, the round trip's own claims, and
 * the fixpoint. `VERIFIED` means that projection recomputes to the digest
 * carried with it AND that a body which says COMPRESSED expands back to the
 * records it compressed. A round trip that does not restore them is DIVERGENT:
 * the record contradicts itself. The kernel executes nothing and mutates no
 * ledger.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export type EcosystemBodyCompressionAttestationInput =
  | {
      status?: string | null;
      bodyVersion?: string | null;
      fixpoint?: { status?: string | null; reason?: string | null; ledgerMutation?: boolean | null } | null;
      compression?: {
        space?: { notation?: string | null; capacity?: number | null } | null;
        projection?: string | null;
        count?: number | null;
        filled?: number | null;
        empty?: number | null;
        digest?: string | null;
        expansion?: {
          status?: string | null;
          entries?: number | null;
          digestMatches?: boolean | null;
          lossless?: boolean | null;
          evidence?: string | null;
        } | null;
      } | null;
    }
  | null
  | undefined;

export type EcosystemBodyExpansionAttestationInput =
  | {
      ok?: boolean | null;
      status?: string | null;
      entries?: number | readonly unknown[] | null;
      digest?: string | null;
      digestMatches?: boolean | null;
      evidence?: string | null;
      issues?: readonly { code?: string | null }[] | null;
    }
  | null
  | undefined;

const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function digestText(value: unknown): string | null {
  const digest = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return DIGEST_PATTERN.test(digest) ? digest : null;
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function issueCodes(issues: readonly { code?: string | null }[] | null | undefined): string[] {
  if (!Array.isArray(issues)) return [];
  return issues
    .map((issue) => text(issue?.code, 'UNKNOWN_ISSUE'))
    .filter((code) => code.length > 0);
}

/**
 * Attest `GET /v1/ecosystem/body` through the five-step ΔVRØ Taproot loop. The
 * compression must carry a 64-hex digest and a recorded expansion; a round trip
 * that does not restore its records halts at VERIFY as `DIVERGENT`.
 */
export function attestEcosystemBodyCompressionThroughTaproot(
  body: EcosystemBodyCompressionAttestationInput
): TaprootVerdict {
  const record = body && typeof body === 'object' ? body : null;
  const compression = record?.compression ?? null;
  const expansion = compression?.expansion ?? null;
  const compressionDigest = digestText(compression?.digest);
  const expansionStatus = text(expansion?.status, '').toUpperCase();
  const complete = Boolean(compressionDigest) && expansionStatus.length > 0;

  const records = count(compression?.count);
  const expandedEntries = count(expansion?.entries);
  const roundTripOk =
    expansionStatus === 'VERIFIED' &&
    expansion?.digestMatches === true &&
    expansion?.lossless === true &&
    (records === null || expandedEntries === records);

  const projection = complete
    ? {
        status: text(record?.status, 'UNKNOWN').toUpperCase(),
        bodyVersion: text(record?.bodyVersion, 'UNRECORDED'),
        projection: text(compression?.projection, 'UNRECORDED'),
        space: `${text(compression?.space?.notation, 'UNRECORDED')}(${count(compression?.space?.capacity) ?? 0})`,
        records,
        filled: count(compression?.filled),
        empty: count(compression?.empty),
        digest: compressionDigest,
        roundTrip: roundTripOk ? 'VERIFIED' : 'DIVERGENT',
        expansion: {
          status: expansionStatus,
          entries: expandedEntries,
          digestMatches: expansion?.digestMatches === true,
          lossless: expansion?.lossless === true,
          evidence: text(expansion?.evidence, 'UNRECORDED'),
        },
        fixpoint: {
          status: text(record?.fixpoint?.status, 'UNKNOWN').toUpperCase(),
          reason: text(record?.fixpoint?.reason, 'UNRECORDED'),
          ledgerMutation: record?.fixpoint?.ledgerMutation === true,
        },
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  // A body that says COMPRESSED must expand back to the records it compressed.
  const expectation = projection ? JSON.stringify({ ...projection, roundTrip: 'VERIFIED' }) : null;
  const observationDetail = projection
    ? `ecosystem body ${String(compressionDigest).slice(0, 12)}… compresses ${records ?? '?'} records into ${
        projection.space
      } and ${roundTripOk ? 'expands back losslessly' : `does not expand back (${expansionStatus})`}`
    : 'the compression carries no digest or recorded expansion to recompute';

  const surface: TaprootSurface = {
    claim: 'The Ω∞v ecosystem body compresses its runtime layers into the 4×4×4×4 matrix and expands them back',
    observation: record
      ? { source: 'ecosystem-body-compression', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ ecosystem body compression' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * Attest `POST /v1/ecosystem/body/expand` through the same loop. The expected
 * record is an expansion that restores its entries with a matching digest; a
 * refusal (`INVALID`) or a digest mismatch is `DIVERGENT`.
 */
export function attestEcosystemBodyExpansionThroughTaproot(
  result: EcosystemBodyExpansionAttestationInput
): TaprootVerdict {
  const record = result && typeof result === 'object' ? result : null;
  const expansionStatus = text(record?.status, '').toUpperCase();
  const complete = expansionStatus === 'EXPANDED' || expansionStatus === 'INVALID';

  const entries = Array.isArray(record?.entries)
    ? record.entries.length
    : count(record?.entries);
  const projection = complete
    ? {
        status: expansionStatus,
        entries,
        digest: digestText(record?.digest),
        digestMatches: record?.digestMatches === true,
        evidence: text(record?.evidence, 'UNRECORDED'),
        issues: issueCodes(record?.issues),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const expectation = projection
    ? JSON.stringify({ ...projection, status: 'EXPANDED', digestMatches: true, issues: [] })
    : null;
  const observationDetail = projection
    ? `ecosystem body expansion reports ${expansionStatus} with ${entries ?? 0} entries${
        projection.issues.length > 0 ? ` and ${projection.issues.join(', ')}` : ''
      }`
    : 'the expansion reports no known status to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ ecosystem body expands a compressed body back to the records it carries',
    observation: record
      ? { source: 'ecosystem-body-expansion', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ ecosystem body expansion' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
