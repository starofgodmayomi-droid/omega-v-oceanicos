/**
 * Ecosystem body equation (compress → expand) as the Taproot kernel observes it.
 *
 * `GET /v1/ecosystem/equation` compresses the in-process law constant;
 * `POST /v1/ecosystem/equation` compresses caller-supplied surfaces;
 * `POST /v1/ecosystem/equation/expand` restores a caller-supplied body. These
 * folds turn the outward-ring equation into ΔVRØ Taproot records, so the
 * ecosystem equation carries the same five-step verdict as the ETE, single
 * body, async, water, and body-compression folds.
 *
 * Evidence boundary: the attested projection is the fold's own report — its
 * status, evidence label, law, memory count, digest, halt, and the round trip's
 * own claims. `VERIFIED` means that projection recomputes to the digest carried
 * with it AND that the compressed body expands back to the memory it carries
 * with a matching body digest. A body that says COMPRESSED or HALTED but does
 * not restore itself is DIVERGENT: the record contradicts itself.
 *
 * A halted fold (a surface that did not reconcile) is reported faithfully: the
 * attestation records the halt inside the projection, and it is still VERIFIED
 * as a record. The kernel executes nothing and mutates no ledger.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';
import { expandRepoEquation } from './ecosystem-body-equation.js';

export type EcosystemEquationCompressionAttestationInput =
  | {
      status?: string | null;
      evidence?: string | null;
      body?: {
        law?: string | null;
        status?: string | null;
        memory?: readonly unknown[] | null;
        halt?: { verdict?: string | null; id?: string | null; reason?: string | null } | null;
        digest?: string | null;
      } | null;
    }
  | null
  | undefined;

export type EcosystemEquationExpansionAttestationInput =
  | {
      status?: string | null;
      entries?: number | readonly unknown[] | null;
      digest?: string | null;
      digestMatches?: boolean | null;
      evidence?: string | null;
      halt?: { verdict?: string | null } | null;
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
 * Attest `GET`/`POST /v1/ecosystem/equation` through the five-step ΔVRØ Taproot
 * loop. The compression must carry a 64-hex body digest and a memory list, and
 * its own expansion must restore that memory with the same digest; a body that
 * does not restore itself halts at VERIFY as `DIVERGENT`.
 */
export function attestEcosystemEquationCompressionThroughTaproot(
  record: EcosystemEquationCompressionAttestationInput
): TaprootVerdict {
  const r = record && typeof record === 'object' ? record : null;
  const body = r?.body ?? null;
  const status = text(r?.status, '').toUpperCase();
  const digest = digestText(body?.digest);
  const memory = Array.isArray(body?.memory) ? body.memory : null;
  const complete = (status === 'COMPRESSED' || status === 'HALTED') && Boolean(digest) && memory !== null;

  // The round trip is recomputed here, from the body the fold returned.
  const expansion = complete && body ? expandRepoEquation(body) : null;
  const restored = expansion && expansion.status === 'EXPANDED' ? expansion : null;
  const roundTripOk =
    restored !== null &&
    restored.digestMatches === true &&
    restored.digest === digest &&
    restored.entries.length === (memory?.length ?? -1);

  const halt = body?.halt && typeof body.halt === 'object'
    ? {
        verdict: text(body.halt.verdict, 'UNKNOWN').toUpperCase(),
        id: text(body.halt.id, 'UNRECORDED'),
      }
    : null;

  const projection = complete
    ? {
        status,
        evidence: text(r?.evidence, 'UNRECORDED'),
        law: text(body?.law, 'UNRECORDED'),
        records: memory?.length ?? null,
        digest,
        halt,
        roundTrip: roundTripOk ? 'VERIFIED' : 'DIVERGENT',
        expansion: {
          status: restored ? 'EXPANDED' : expansion?.status === 'INVALID' ? 'INVALID' : 'UNRECORDED',
          entries: restored ? restored.entries.length : 0,
          digestMatches: restored?.digestMatches === true,
          evidence: expansion?.evidence ?? 'UNRECORDED',
        },
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  // A body that says COMPRESSED or HALTED must expand back to the memory it carries.
  const expectation = projection ? JSON.stringify({ ...projection, roundTrip: 'VERIFIED' }) : null;
  const observationDetail = projection
    ? `ecosystem equation ${String(digest).slice(0, 12)}… compresses ${projection.records ?? '?'} records as ${status}${
        halt ? ` (halt ${halt.verdict})` : ''
      } and ${roundTripOk ? 'expands back to the same memory' : 'does not expand back to the same memory'}`
    : 'the equation compression carries no digest or memory to recompute';

  const surface: TaprootSurface = {
    claim: 'The Ω∞v ecosystem equation compresses the outward ring into one body and expands it back',
    observation: r
      ? { source: 'ecosystem-equation-compression', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ ecosystem equation compression' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * Attest `POST /v1/ecosystem/equation/expand` through the same loop. The
 * expected record is an expansion that restores its entries with a matching
 * digest; a refusal (`INVALID`) or a digest mismatch is `DIVERGENT`.
 */
export function attestEcosystemEquationExpansionThroughTaproot(
  record: EcosystemEquationExpansionAttestationInput
): TaprootVerdict {
  const r = record && typeof record === 'object' ? record : null;
  const status = text(r?.status, '').toUpperCase();
  const complete = status === 'EXPANDED' || status === 'INVALID';

  const entries = Array.isArray(r?.entries) ? r.entries.length : count(r?.entries);
  const projection = complete
    ? {
        status,
        entries,
        digest: digestText(r?.digest),
        digestMatches: r?.digestMatches === true,
        evidence: text(r?.evidence, 'UNRECORDED'),
        halt: r?.halt && typeof r.halt === 'object' ? text(r.halt.verdict, 'UNKNOWN').toUpperCase() : 'NONE',
        issues: issueCodes(r?.issues),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const expectation = projection
    ? JSON.stringify({ ...projection, status: 'EXPANDED', digestMatches: true, issues: [] })
    : null;
  const observationDetail = projection
    ? `ecosystem equation expansion reports ${status} with ${entries ?? 0} entries${
        projection.issues.length > 0 ? ` and ${projection.issues.join(', ')}` : ''
      }`
    : 'the equation expansion reports no known status to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ ecosystem equation expands a compressed ring back to the records it carries',
    observation: r
      ? { source: 'ecosystem-equation-expansion', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ ecosystem equation expansion' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
