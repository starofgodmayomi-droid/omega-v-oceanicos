/**
 * ΔVRØ — 8B Omi Wave: Spirit ⊗ Body ⊗ Soul.
 *
 * The four-beat engine ends at the canopy tide: what the house remembers must
 * circulate as real, verified work instead of being asserted. This module is
 * the compression that makes that circulation legible. It projects one bounded
 * read onto three axes and eight bands:
 *
 *   axes   spirit — the meaning the fold carries (expected ≡ observed)
 *          body   — the runtime that actually runs, compressed and reversible
 *          soul   — dignity that does not decrease (∂Soul/∂t ≥ 0)
 *   bands  the eight stages of the water of reality:
 *          REALITY → ATTENTION → INTENTION → ACTION → CONSEQUENCE →
 *          OBSERVATION → LEARNING → RETURN
 *
 * 8 bands × 3 axes = 24 cells, and the wave digest is recomputed over exactly
 * those cells and the axis states.
 *
 * What the wave can decide, and only this: whether an axis read is legible
 * (a known status plus a 64-hex digest — Omi: evidence with no digest cannot
 * pass), and whether an axis contradicts itself (a `DIVERGENT` status, or a
 * negative soul delta, which is ∂Soul/∂t < 0). A legible axis is `OBSERVED`,
 * not "proven"; a `FLOWING` wave means all three axes were legible and none
 * contradicted itself. The wave performs nothing: `execution` is always
 * `NOT_EXECUTED` and no ledger is mutated.
 *
 * The axes are a declared projection (`omi.wave.v1`), not inferred truth. No
 * derivative of dignity is claimed unless a signed delta was actually
 * observed; without a time series the soul axis reports `NOT_OBSERVED`.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export const OMI_WAVE_VERSION = 'omi.wave.v1';

export const OMI_WAVE_AXES = Object.freeze([
  { id: 'spirit', name: 'Spirit', gloss: 'the meaning the fold carries — expected ≡ observed' },
  { id: 'body', name: 'Body', gloss: 'the runtime that actually runs, compressed and reversible' },
  { id: 'soul', name: 'Soul', gloss: 'dignity that does not decrease — ∂Soul/∂t ≥ 0' },
] as const);

export type OmiWaveAxisId = (typeof OMI_WAVE_AXES)[number]['id'];

export const OMI_WAVE_BANDS = Object.freeze([
  'REALITY',
  'ATTENTION',
  'INTENTION',
  'ACTION',
  'CONSEQUENCE',
  'OBSERVATION',
  'LEARNING',
  'RETURN',
] as const);

export type OmiWaveBand = (typeof OMI_WAVE_BANDS)[number];

export const OMI_WAVE_BOUNDARY =
  'An OBSERVED axis means one read carried a legible status and a 64-hex digest; a FLOWING wave ' +
  'means all three axes were legible and none contradicted itself. The wave claims no physical ' +
  'outcome, no external execution, and no derivative of dignity over time unless a signed delta ' +
  'was actually observed.';

export type OmiWaveStatus = 'FLOWING' | 'DIVERGENT' | 'UNKNOWN';
export type OmiWaveAxisState = 'OBSERVED' | 'DIVERGENT' | 'UNKNOWN';

/** One axis read as the caller observed it: status, source, detail, digest, signed delta. */
export type OmiWaveAxisRead =
  | {
      readonly status?: unknown;
      readonly source?: unknown;
      readonly detail?: unknown;
      readonly digest?: unknown;
      readonly delta?: unknown;
    }
  | null
  | undefined;

export type OmiWaveInput =
  | {
      readonly spirit?: OmiWaveAxisRead;
      readonly body?: OmiWaveAxisRead;
      readonly soul?: OmiWaveAxisRead;
    }
  | null
  | undefined;

export type OmiWaveCell = {
  readonly band: OmiWaveBand;
  readonly axis: OmiWaveAxisId;
  readonly state: OmiWaveAxisState;
  readonly digest: string;
};

export type OmiWaveAxisProjection = {
  readonly id: OmiWaveAxisId;
  readonly name: string;
  readonly gloss: string;
  readonly state: OmiWaveAxisState;
  readonly status: string;
  readonly source: string | null;
  readonly detail: string | null;
  readonly digest: string | null;
  readonly delta: number | null;
};

export type OmiWave = {
  readonly version: typeof OMI_WAVE_VERSION;
  readonly status: OmiWaveStatus;
  readonly axes: readonly OmiWaveAxisProjection[];
  readonly bands: readonly { readonly band: OmiWaveBand; readonly cells: readonly OmiWaveCell[] }[];
  readonly cells: number;
  readonly filled: number;
  readonly digest: string;
  readonly boundary: string;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
};

const LEGIBLE_STATUSES = new Set(['VERIFIED', 'OBSERVED', 'SUPPORTED']);
const SHA256 = /^[a-f0-9]{64}$/;

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function projectAxis(
  axis: (typeof OMI_WAVE_AXES)[number],
  read: OmiWaveAxisRead,
): OmiWaveAxisProjection {
  const record = read && typeof read === 'object' ? read : null;
  const status = text(record?.status).toUpperCase();
  const digest = text(record?.digest).toLowerCase();
  const delta = typeof record?.delta === 'number' && Number.isFinite(record.delta) ? record.delta : null;

  const state: OmiWaveAxisState = status === 'DIVERGENT' || (axis.id === 'soul' && delta !== null && delta < 0)
    ? 'DIVERGENT'
    : LEGIBLE_STATUSES.has(status) && SHA256.test(digest)
      ? 'OBSERVED'
      : 'UNKNOWN';

  return {
    id: axis.id,
    name: axis.name,
    gloss: axis.gloss,
    state,
    status: status || 'UNRECORDED',
    source: text(record?.source) || null,
    detail: text(record?.detail) || null,
    digest: SHA256.test(digest) ? digest : null,
    delta,
  };
}

/**
 * Compress one Spirit ⊗ Body ⊗ Soul read into the 8B omi wave.
 *
 * A missing axis read is `UNKNOWN` rather than assumed; a `DIVERGENT` status or
 * a negative soul delta is `DIVERGENT`; everything else legible is `OBSERVED`.
 */
export function compressOmiWave(input: OmiWaveInput): OmiWave {
  const record = input && typeof input === 'object' ? input : null;
  const axes = OMI_WAVE_AXES.map((axis) => projectAxis(axis, record?.[axis.id] ?? null));

  const bands = OMI_WAVE_BANDS.map((band) => ({
    band,
    cells: axes.map((axis) => ({
      band,
      axis: axis.id,
      state: axis.state,
      digest: sha256Hex(`${band}|${axis.id}|${axis.state}|${axis.digest ?? 'no-digest'}`),
    })),
  }));

  const cells = bands.reduce((total, entry) => total + entry.cells.length, 0);
  const filled = bands.reduce(
    (total, entry) => total + entry.cells.filter((cell) => cell.state !== 'UNKNOWN').length,
    0,
  );
  const status: OmiWaveStatus = axes.some((axis) => axis.state === 'DIVERGENT')
    ? 'DIVERGENT'
    : axes.every((axis) => axis.state === 'OBSERVED')
      ? 'FLOWING'
      : 'UNKNOWN';

  const digest = sha256Hex(
    JSON.stringify([
      OMI_WAVE_VERSION,
      status,
      axes.map((axis) => [axis.id, axis.state, axis.digest]),
      bands.map((entry) => [entry.band, entry.cells.map((cell) => cell.digest)]),
    ]),
  );

  return {
    version: OMI_WAVE_VERSION,
    status,
    axes,
    bands,
    cells,
    filled,
    digest,
    boundary: OMI_WAVE_BOUNDARY,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
  };
}

/**
 * Attest the 8B omi wave through the five-step ΔVRØ Taproot loop.
 *
 * A wave without a known status or a 64-hex digest halts at VERIFY as
 * `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing wave halts at OBSERVE. The
 * expectation declares dignity non-decreasing, so an observed soul delta below
 * zero halts as `DIVERGENT` (`EXPECTATION_MISMATCH`) instead of passing.
 */
export function attestOmiWaveThroughTaproot(wave: OmiWave | null | undefined): TaprootVerdict {
  const record = wave && typeof wave === 'object' ? wave : null;
  const digest = text(record?.digest).toLowerCase();
  const status = text(record?.status).toUpperCase();
  const complete = (status === 'FLOWING' || status === 'DIVERGENT' || status === 'UNKNOWN') && SHA256.test(digest);

  const soul = record?.axes?.find((axis) => axis.id === 'soul') ?? null;
  const soulDelta = typeof soul?.delta === 'number' ? soul.delta : null;
  const soulGuard = soulDelta === null ? 'NOT_OBSERVED' : soulDelta < 0 ? 'DECREASING' : 'NON_DECREASING';

  const projection = complete
    ? {
        status,
        axes: (record?.axes ?? []).map((axis) => `${axis.id}:${axis.state}`).sort(),
        filled: typeof record?.filled === 'number' ? record.filled : 0,
        cells: typeof record?.cells === 'number' ? record.cells : 0,
        digest,
        soulDelta,
        soulGuard,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const expectation = projection
    ? JSON.stringify({ ...projection, soulGuard: soulGuard === 'DECREASING' ? 'NON_DECREASING' : soulGuard })
    : '';

  const observationDetail = projection
    ? `the 8B omi wave ${digest.slice(0, 12)}… reports ${projection.status} over ${projection.filled}/${projection.cells} cells with soul derivative ${soulGuard}`
    : 'the wave carries no known status or 64-hex digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The 8B omi wave circulates spirit, body, and soul without inventing an axis',
    observation: record
      ? { source: 'ecosystem-omi-wave', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: expectation || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: sha256Hex(observed) } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the 8B omi wave' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
