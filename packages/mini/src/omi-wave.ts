import { createHash } from 'node:crypto';
import { ETE_MACRO_DIMENSIONS, type EteMacroDimensionId } from './ete-house.js';

/**
 * 8B Omi Wave — Spirit ⊗ Body ⊗ Soul.
 *
 * One wave over the three macro dimensions the House already names (ETE
 * `BODY | SPIRIT | SOUL`). Each axis keeps the verdict its own surface reached:
 *
 *   SPIRIT  the declared runtime handoff (`taproot/state.json`), digest recomputed
 *   BODY    the repo/ecosystem fold, digest computed over the ring it read
 *   SOUL    the D13 mirror, held by a human, carrying no digest an agent can recompute
 *
 * The wave composes verdicts; it does not upgrade one. A composition is
 * VERIFIED when every axis record is consistent with its own evidence (a
 * VERIFIED axis must carry a 64-hex digest) and the composition digest
 * recomputes over those records. Because the soul is human-held, the wave
 * itself never reads VERIFIED: at best it is UNKNOWN with a verified
 * composition, and the soul is reported as UNKNOWN with `holder: HUMAN`.
 *
 * `8B` is the declared name of this wave. It is not a model size, a
 * measurement, or a capability claim.
 */

export const OMI_WAVE_NAME = '8B Omi Wave' as const;
export const OMI_WAVE_NOTATION = 'SPIRIT ⊗ BODY ⊗ SOUL' as const;
export const OMI_WAVE_VERSION = 'omi-wave.v1' as const;
export const OMI_WAVE_AXES = Object.freeze(['SPIRIT', 'BODY', 'SOUL'] as const);
export type OmiWaveAxisId = (typeof OMI_WAVE_AXES)[number];

export const OMI_WAVE_BOUNDARY =
  'The wave composes three declared verdicts and recomputes its own composition digest. ' +
  'It does not re-derive another surface’s evidence, execute anything, or write a ledger. ' +
  'The soul is held by a human, so the wave never reads VERIFIED.';

export type OmiWaveAxisStatus = 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT';
export type OmiWaveAxisEvidence = 'DIGEST_VERIFIED' | 'NO_DIGEST' | 'MISMATCH';
export type OmiWaveAxisHolder = 'AGENT' | 'HUMAN';

export type OmiWaveAxisInput = {
  id: OmiWaveAxisId;
  source: string;
  status: OmiWaveAxisStatus;
  digest: string | null;
  detail: string;
  holder?: OmiWaveAxisHolder;
};

export type OmiWaveAxis = {
  readonly id: OmiWaveAxisId;
  readonly label: string;
  readonly scope: string;
  readonly decisionTest: string;
  readonly source: string;
  readonly status: OmiWaveAxisStatus;
  readonly holder: OmiWaveAxisHolder;
  readonly digest: string | null;
  readonly detail: string;
  readonly evidence: OmiWaveAxisEvidence;
};

export type OmiWaveRead = {
  readonly name: typeof OMI_WAVE_NAME;
  readonly notation: typeof OMI_WAVE_NOTATION;
  readonly version: typeof OMI_WAVE_VERSION;
  /** Never VERIFIED: the soul is human-held and carries no agent-recomputable digest. */
  readonly status: 'UNKNOWN' | 'DIVERGENT';
  readonly composition: 'VERIFIED' | 'DIVERGENT';
  readonly reason: string | null;
  readonly axes: readonly OmiWaveAxis[];
  readonly soulVerified: false;
  readonly soulHolder: 'HUMAN';
  readonly digest: string | null;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly boundary: string;
};

const DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const AXIS_STATUSES = new Set<OmiWaveAxisStatus>(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const AXIS_IDS = new Set<string>(OMI_WAVE_AXES);

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const macroDimension = (id: EteMacroDimensionId) => ETE_MACRO_DIMENSIONS.find((entry) => entry.id === id)!;

function readAxes(input: unknown): unknown[] | null {
  if (Array.isArray(input)) return input;
  if (isRecord(input) && Array.isArray(input.axes)) return input.axes;
  return null;
}

function evidenceFor(status: OmiWaveAxisStatus, digest: string | null): OmiWaveAxisEvidence {
  if (status === 'DIVERGENT') return 'MISMATCH';
  if (status === 'VERIFIED' && digest && DIGEST_PATTERN.test(digest)) return 'DIGEST_VERIFIED';
  return 'NO_DIGEST';
}

/**
 * Compose the wave from three declared axis records. A structural defect — a
 * missing or duplicated axis, a VERIFIED axis with no digest, or any attempt to
 * hand the wave a soul digest — is DIVERGENT: the wave refuses rather than
 * filling the gap.
 */
export function composeOmiWave(input: unknown): OmiWaveRead {
  const base = {
    name: OMI_WAVE_NAME,
    notation: OMI_WAVE_NOTATION,
    version: OMI_WAVE_VERSION,
    soulVerified: false as const,
    soulHolder: 'HUMAN' as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    boundary: OMI_WAVE_BOUNDARY,
  };

  const candidates = readAxes(input);
  if (!candidates) {
    return {
      ...base,
      status: 'DIVERGENT',
      composition: 'DIVERGENT',
      reason: 'AXES_REQUIRED',
      axes: [],
      digest: null,
    };
  }

  const problems: string[] = [];
  const seen = new Set<string>();
  const axes: OmiWaveAxis[] = [];

  for (const candidate of candidates) {
    if (!isRecord(candidate)) {
      problems.push('AXIS_NOT_AN_OBJECT');
      continue;
    }
    const id = typeof candidate.id === 'string' ? candidate.id.trim().toUpperCase() : '';
    if (!AXIS_IDS.has(id)) {
      problems.push('AXIS_UNKNOWN');
      continue;
    }
    if (seen.has(id)) {
      problems.push(`AXIS_DUPLICATED:${id}`);
      continue;
    }
    seen.add(id);

    const status = typeof candidate.status === 'string' ? candidate.status.trim().toUpperCase() : '';
    if (!AXIS_STATUSES.has(status as OmiWaveAxisStatus)) {
      problems.push(`AXIS_STATUS_INVALID:${id}`);
      continue;
    }
    const axisStatus = status as OmiWaveAxisStatus;
    const rawDigest = typeof candidate.digest === 'string' ? candidate.digest.trim().toLowerCase() : '';
    const digest = rawDigest.length > 0 ? rawDigest : null;
    const holder: OmiWaveAxisHolder = candidate.holder === 'HUMAN' ? 'HUMAN' : 'AGENT';

    // The soul is held by a human: a digest for it, or an agent holding it, is
    // exactly the claim the soul vector exists to refuse.
    if (id === 'SOUL' && (digest !== null || holder === 'AGENT')) {
      problems.push('SOUL_EVIDENCE_REFUSED');
      continue;
    }
    // A VERIFIED axis without a 64-hex digest is a claim with no evidence.
    if (axisStatus === 'VERIFIED' && (!digest || !DIGEST_PATTERN.test(digest))) {
      problems.push(`AXIS_WITHOUT_EVIDENCE:${id}`);
      continue;
    }
    if (digest !== null && !DIGEST_PATTERN.test(digest)) {
      problems.push(`AXIS_DIGEST_INVALID:${id}`);
      continue;
    }
    if (axisStatus === 'DIVERGENT') {
      problems.push(`AXIS_DIVERGENT:${id}`);
    }

    const dimension = macroDimension(id as EteMacroDimensionId);
    axes.push(
      Object.freeze({
        id: id as OmiWaveAxisId,
        label: dimension.label,
        scope: dimension.scope,
        decisionTest: dimension.decisionTest,
        source: typeof candidate.source === 'string' ? candidate.source : 'UNRECORDED',
        status: axisStatus,
        holder,
        digest,
        detail: typeof candidate.detail === 'string' ? candidate.detail : '',
        evidence: evidenceFor(axisStatus, digest),
      })
    );
  }

  for (const id of OMI_WAVE_AXES) {
    if (!seen.has(id)) problems.push(`AXIS_MISSING:${id}`);
  }

  if (problems.length > 0) {
    return {
      ...base,
      status: 'DIVERGENT',
      composition: 'DIVERGENT',
      reason: problems[0],
      axes: Object.freeze(axes.sort(byWaveOrder)),
      digest: null,
    };
  }

  const digest = sha256Hex(
    JSON.stringify({
      version: OMI_WAVE_VERSION,
      axes: axes
        .sort(byWaveOrder)
        .map((axis) => ({ id: axis.id, status: axis.status, holder: axis.holder, digest: axis.digest, source: axis.source })),
    })
  );

  return {
    ...base,
    status: 'UNKNOWN',
    composition: 'VERIFIED',
    reason: 'SOUL_IS_HELD_BY_A_HUMAN',
    axes: Object.freeze(axes),
    digest,
  };
}

function byWaveOrder(left: OmiWaveAxis, right: OmiWaveAxis): number {
  return OMI_WAVE_AXES.indexOf(left.id) - OMI_WAVE_AXES.indexOf(right.id);
}
