/**
 * Ω∞v Single Body — bounded 4×4×4×4 compression and expansion.
 *
 * The body is addressed by four axes with four coordinates each:
 *
 *   layer    reality | system | evidence | authority
 *   organ    sense   | verify | remember | express
 *   form     runtime | contract | intent   | boundary
 *   evidence VERIFIED | SUPPORTED | UNVERIFIED | UNKNOWN
 *
 * 4×4×4×4 = 256 addressable cells. Compression folds an ordered list of
 * body records into those cells; expansion restores every record, in its
 * original order, with its raw status preserved. Nothing is truncated: a
 * body that needs more than 256 cells is refused, never silently reduced.
 *
 * Evidence boundary. `VERIFIED` from this module means one local round trip
 * matched: compress → expand returned the same records and the same digest.
 * It is a statement about this representation only. It does not prove
 * deployment, external availability, or any real-world outcome.
 */
import { createHash } from 'node:crypto';
import { soulVectorCanonical } from './soul-vector.js';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export const SINGLE_BODY_NOTATION = '4×4×4×4';
export const SINGLE_BODY_RANK = 4;
export const SINGLE_BODY_SHAPE = Object.freeze([4, 4, 4, 4] as const);
export const SINGLE_BODY_CAPACITY = 256;

export const SINGLE_BODY_AXES = Object.freeze({
  layer: Object.freeze(['reality', 'system', 'evidence', 'authority'] as const),
  organ: Object.freeze(['sense', 'verify', 'remember', 'express'] as const),
  form: Object.freeze(['runtime', 'contract', 'intent', 'boundary'] as const),
  evidence: Object.freeze(['VERIFIED', 'SUPPORTED', 'UNVERIFIED', 'UNKNOWN'] as const),
});

export type SingleBodyAxis = keyof typeof SINGLE_BODY_AXES;
export type SingleBodyLayer = (typeof SINGLE_BODY_AXES)['layer'][number];
export type SingleBodyOrgan = (typeof SINGLE_BODY_AXES)['organ'][number];
export type SingleBodyForm = (typeof SINGLE_BODY_AXES)['form'][number];
export type SingleBodyEvidence = (typeof SINGLE_BODY_AXES)['evidence'][number];

export type SingleBodyAddress = readonly [number, number, number, number];

export interface SingleBodyEntry {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  /** Raw record status, preserved verbatim through the round trip. */
  readonly status: string;
  readonly layer: SingleBodyLayer;
  readonly organ: SingleBodyOrgan;
  readonly form: SingleBodyForm;
  readonly evidence: SingleBodyEvidence;
}

export interface SingleBodySpace {
  readonly notation: string;
  readonly rank: number;
  readonly shape: readonly number[];
  readonly capacity: number;
}

export interface SingleBodyCellEntry {
  /** Original position in the body, preserved so expansion restores order. */
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly status: string;
}

export interface SingleBodyCell {
  readonly address: SingleBodyAddress;
  readonly key: string;
  readonly entries: readonly SingleBodyCellEntry[];
  readonly digest: string;
}

export interface CompressedSingleBody {
  readonly space: SingleBodySpace;
  readonly count: number;
  readonly filled: number;
  readonly empty: number;
  readonly cells: readonly SingleBodyCell[];
  readonly digest: string;
  readonly evidence: 'LOCAL_REPRESENTATION';
}

export type SingleBodyIssueCode =
  | 'INVALID_BODY_INPUT'
  | 'ENTRY_NOT_OBJECT'
  | 'UNSUPPORTED_ENTRY_FIELD'
  | 'INVALID_ENTRY_ID'
  | 'DUPLICATE_ENTRY_ID'
  | 'INVALID_ENTRY_TEXT'
  | 'UNKNOWN_COORDINATE'
  | 'BODY_OVER_CAPACITY'
  | 'INVALID_COMPRESSED_BODY'
  | 'DIGEST_MISMATCH'
  | 'BODY_INSPECTION_FAILED';

export interface SingleBodyIssue {
  readonly code: SingleBodyIssueCode;
  readonly field: string;
  readonly message: string;
}

export type SingleBodyCompression =
  | {
      readonly status: 'COMPRESSED';
      readonly body: CompressedSingleBody;
      readonly issues: readonly [];
    }
  | {
      readonly status: 'INVALID';
      readonly body: null;
      readonly issues: readonly SingleBodyIssue[];
    };

export type SingleBodyExpansion =
  | {
      readonly status: 'EXPANDED';
      readonly entries: readonly SingleBodyEntry[];
      readonly bodyDigest: string;
      readonly digestMatches: true;
      readonly evidence: 'LOCAL_ROUND_TRIP_ONLY';
      readonly issues: readonly [];
    }
  | {
      readonly status: 'INVALID';
      readonly entries: readonly [];
      readonly bodyDigest: null;
      readonly digestMatches: false;
      readonly evidence: 'LOCAL_ROUND_TRIP_ONLY';
      readonly issues: readonly SingleBodyIssue[];
    };

export type SingleBodyRoundTrip =
  | {
      readonly status: 'VERIFIED';
      readonly entries: number;
      readonly filled: number;
      readonly digest: string;
      readonly lossless: true;
      readonly evidence: 'LOCAL_ROUND_TRIP_ONLY';
      readonly issues: readonly [];
    }
  | {
      readonly status: 'DIVERGENT';
      readonly entries: number;
      readonly filled: number;
      readonly digest: string | null;
      readonly lossless: false;
      readonly evidence: 'LOCAL_ROUND_TRIP_ONLY';
      readonly mismatches: readonly string[];
      readonly issues: readonly SingleBodyIssue[];
    }
  | {
      readonly status: 'INVALID';
      readonly entries: number;
      readonly filled: number;
      readonly digest: null;
      readonly lossless: false;
      readonly evidence: 'LOCAL_ROUND_TRIP_ONLY';
      readonly issues: readonly SingleBodyIssue[];
    };

const AXIS_ORDER = ['layer', 'organ', 'form', 'evidence'] as const;
const ENTRY_FIELDS = new Set(['id', 'name', 'source', 'status', 'layer', 'organ', 'form', 'evidence']);
const ENTRY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_ENTRY_TEXT = 512;

const axisValues = (axis: SingleBodyAxis): readonly string[] => SINGLE_BODY_AXES[axis];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const canonical = (value: unknown): string => JSON.stringify(value);

const sha256 = (value: string): string =>
  createHash('sha256').update(value, 'utf8').digest('hex');

const invalid = (issues: readonly SingleBodyIssue[]): { status: 'INVALID'; issues: readonly SingleBodyIssue[] } => ({
  status: 'INVALID',
  issues: Object.freeze([...issues]),
});

const addressFromCoordinates = (entry: SingleBodyEntry): SingleBodyAddress =>
  AXIS_ORDER.map((axis) => axisValues(axis).indexOf(entry[axis])) as unknown as SingleBodyAddress;

const keyFromAddress = (address: SingleBodyAddress): string =>
  address.map((index, axis) => axisValues(AXIS_ORDER[axis])[index]).join('/');

const coordinateFromAddress = (address: SingleBodyAddress, axis: SingleBodyAxis): string =>
  axisValues(axis)[address[AXIS_ORDER.indexOf(axis)]];

const entryFromCell = (address: SingleBodyAddress, entry: SingleBodyCellEntry): SingleBodyEntry => ({
  id: entry.id,
  name: entry.name,
  source: entry.source,
  status: entry.status,
  layer: coordinateFromAddress(address, 'layer') as SingleBodyLayer,
  organ: coordinateFromAddress(address, 'organ') as SingleBodyOrgan,
  form: coordinateFromAddress(address, 'form') as SingleBodyForm,
  evidence: coordinateFromAddress(address, 'evidence') as SingleBodyEvidence,
});

type NormalizedEntries =
  | { readonly status: 'VALID'; readonly entries: readonly SingleBodyEntry[] }
  | { readonly status: 'INVALID'; readonly issues: readonly SingleBodyIssue[] };

function normalizeEntries(input: unknown): NormalizedEntries {
  if (!Array.isArray(input)) {
    return invalid([{ code: 'INVALID_BODY_INPUT', field: '$', message: 'body entries must be an array' }]);
  }
  if (input.length > SINGLE_BODY_CAPACITY) {
    return invalid([
      {
        code: 'BODY_OVER_CAPACITY',
        field: '$',
        message: `body holds ${input.length} records; the 4×4×4×4 space addresses ${SINGLE_BODY_CAPACITY}`,
      },
    ]);
  }

  const issues: SingleBodyIssue[] = [];
  const ids = new Set<string>();
  const entries: SingleBodyEntry[] = [];

  input.forEach((candidate, index) => {
    const field = `[${index}]`;
    if (!isRecord(candidate)) {
      issues.push({ code: 'ENTRY_NOT_OBJECT', field, message: 'entry must be a non-null object' });
      return;
    }

    for (const key of Object.keys(candidate)) {
      if (!ENTRY_FIELDS.has(key)) {
        issues.push({ code: 'UNSUPPORTED_ENTRY_FIELD', field: `${field}.${key}`, message: `field ${key} is outside the single-body record contract` });
      }
    }

    const readText = (name: 'id' | 'name' | 'source' | 'status'): string => {
      const value = candidate[name];
      if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ENTRY_TEXT) {
        issues.push({
          code: name === 'id' ? 'INVALID_ENTRY_ID' : 'INVALID_ENTRY_TEXT',
          field: `${field}.${name}`,
          message: `${name} must be a non-empty string of at most ${MAX_ENTRY_TEXT} characters`,
        });
        return '';
      }
      return value;
    };

    const id = readText('id');
    if (id && !ENTRY_ID_PATTERN.test(id)) {
      issues.push({ code: 'INVALID_ENTRY_ID', field: `${field}.id`, message: 'id must be 1-128 safe ASCII characters' });
    } else if (id) {
      if (ids.has(id)) {
        issues.push({ code: 'DUPLICATE_ENTRY_ID', field: `${field}.id`, message: `id ${id} appears more than once` });
      }
      ids.add(id);
    }

    const name = readText('name');
    const source = readText('source');
    const status = readText('status');

    const coordinates: Partial<Record<SingleBodyAxis, string>> = {};
    for (const axis of AXIS_ORDER) {
      const value = candidate[axis];
      if (typeof value !== 'string' || !axisValues(axis).includes(value)) {
        issues.push({
          code: 'UNKNOWN_COORDINATE',
          field: `${field}.${axis}`,
          message: `${axis} must be one of ${axisValues(axis).join(' | ')}`,
        });
        continue;
      }
      coordinates[axis] = value;
    }

    if (
      id && name && source && status &&
      coordinates.layer && coordinates.organ && coordinates.form && coordinates.evidence
    ) {
      entries.push({
        id,
        name,
        source,
        status,
        layer: coordinates.layer as SingleBodyLayer,
        organ: coordinates.organ as SingleBodyOrgan,
        form: coordinates.form as SingleBodyForm,
        evidence: coordinates.evidence as SingleBodyEvidence,
      });
    }
  });

  if (issues.length) return invalid(issues);
  return { status: 'VALID', entries: Object.freeze(entries) };
}

const SINGLE_BODY_SPACE: SingleBodySpace = Object.freeze({
  notation: SINGLE_BODY_NOTATION,
  rank: SINGLE_BODY_RANK,
  shape: SINGLE_BODY_SHAPE,
  capacity: SINGLE_BODY_CAPACITY,
});

export function compressSingleBody(input: unknown): SingleBodyCompression {
  const normalized = normalizeEntries(input);
  if (normalized.status === 'INVALID') {
    return { status: 'INVALID', body: null, issues: normalized.issues };
  }

  const cells = new Map<string, { address: SingleBodyAddress; entries: SingleBodyCellEntry[] }>();
  normalized.entries.forEach((entry, index) => {
    const address = addressFromCoordinates(entry);
    const key = keyFromAddress(address);
    const cell = cells.get(key) ?? { address, entries: [] };
    cell.entries.push(Object.freeze({ index, id: entry.id, name: entry.name, source: entry.source, status: entry.status }));
    cells.set(key, cell);
  });

  const sorted = [...cells.values()].sort((left, right) => {
    for (let axis = 0; axis < SINGLE_BODY_RANK; axis += 1) {
      if (left.address[axis] !== right.address[axis]) return left.address[axis] - right.address[axis];
    }
    return 0;
  });

  const bodyCells: SingleBodyCell[] = sorted.map((cell) => {
    const key = keyFromAddress(cell.address);
    const entries = Object.freeze(cell.entries);
    return Object.freeze({
      address: Object.freeze([...cell.address]) as SingleBodyAddress,
      key,
      entries,
      digest: sha256(canonical({ key, entries })),
    });
  });

  const body: CompressedSingleBody = Object.freeze({
    space: SINGLE_BODY_SPACE,
    count: normalized.entries.length,
    filled: bodyCells.length,
    empty: SINGLE_BODY_CAPACITY - bodyCells.length,
    cells: Object.freeze(bodyCells),
    digest: sha256(canonical(bodyCells.map(({ address, key, entries }) => ({ address, key, entries })))),
    evidence: 'LOCAL_REPRESENTATION',
  });

  return { status: 'COMPRESSED', body, issues: Object.freeze([]) };
}

function readAddress(value: unknown): SingleBodyAddress | null {
  if (!Array.isArray(value) || value.length !== SINGLE_BODY_RANK) return null;
  const digits: number[] = [];
  for (const candidate of value) {
    if (typeof candidate !== 'number' || !Number.isInteger(candidate) || candidate < 0 || candidate >= 4) return null;
    digits.push(candidate);
  }
  return Object.freeze(digits) as unknown as SingleBodyAddress;
}

export function expandSingleBody(input: unknown): SingleBodyExpansion {
  if (!isRecord(input)) {
    return { status: 'INVALID', entries: [], bodyDigest: null, digestMatches: false, evidence: 'LOCAL_ROUND_TRIP_ONLY', issues: [{ code: 'INVALID_COMPRESSED_BODY', field: '$', message: 'compressed body must be a non-null object' }] };
  }

  const issues: SingleBodyIssue[] = [];
  const space = input.space;
  const cells = input.cells;

  if (
    !isRecord(space) ||
    space.notation !== SINGLE_BODY_NOTATION ||
    space.rank !== SINGLE_BODY_RANK ||
    space.capacity !== SINGLE_BODY_CAPACITY ||
    !Array.isArray(space.shape) ||
    space.shape.length !== SINGLE_BODY_RANK ||
    space.shape.some((digit, axis) => digit !== SINGLE_BODY_SHAPE[axis])
  ) {
    issues.push({ code: 'INVALID_COMPRESSED_BODY', field: '$.space', message: `space must declare ${SINGLE_BODY_NOTATION} with capacity ${SINGLE_BODY_CAPACITY}` });
  }
  if (!Array.isArray(cells) || cells.length > SINGLE_BODY_CAPACITY) {
    issues.push({ code: 'INVALID_COMPRESSED_BODY', field: '$.cells', message: `cells must be an array of at most ${SINGLE_BODY_CAPACITY} occupied cells` });
  }
  if (issues.length) return { status: 'INVALID', entries: [], bodyDigest: null, digestMatches: false, evidence: 'LOCAL_ROUND_TRIP_ONLY', issues: Object.freeze(issues) };

  const addresses = new Set<string>();
  const ids = new Set<string>();
  const indexed: Array<{ index: number; address: SingleBodyAddress; entry: SingleBodyCellEntry }> = [];
  const rebuiltCells: Array<{ address: SingleBodyAddress; key: string; entries: readonly SingleBodyCellEntry[] }> = [];

  (cells as unknown[]).forEach((candidate, cellIndex) => {
    const field = `$.cells[${cellIndex}]`;
    if (!isRecord(candidate)) {
      issues.push({ code: 'INVALID_COMPRESSED_BODY', field, message: 'cell must be a non-null object' });
      return;
    }
    const address = readAddress(candidate.address);
    if (!address) {
      issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${field}.address`, message: 'address must be four integers in 0..3' });
      return;
    }
    const key = keyFromAddress(address);
    if (candidate.key !== undefined && candidate.key !== key) {
      issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${field}.key`, message: `key does not match its address (${key})` });
      return;
    }
    if (addresses.has(key)) {
      issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${field}.address`, message: `address ${key} appears more than once` });
      return;
    }
    addresses.add(key);

    if (!Array.isArray(candidate.entries) || candidate.entries.length === 0) {
      issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${field}.entries`, message: 'cell must hold at least one entry' });
      return;
    }

    const cellEntries: SingleBodyCellEntry[] = [];
    (candidate.entries as unknown[]).forEach((rawEntry, entryIndex) => {
      const entryField = `${field}.entries[${entryIndex}]`;
      if (!isRecord(rawEntry)) {
        issues.push({ code: 'INVALID_COMPRESSED_BODY', field: entryField, message: 'entry must be a non-null object' });
        return;
      }
      const index = rawEntry.index;
      const id = rawEntry.id;
      const name = rawEntry.name;
      const source = rawEntry.source;
      const status = rawEntry.status;
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
        issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${entryField}.index`, message: 'index must be a non-negative integer' });
        return;
      }
      if (typeof id !== 'string' || !ENTRY_ID_PATTERN.test(id)) {
        issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${entryField}.id`, message: 'id must be 1-128 safe ASCII characters' });
        return;
      }
      if (ids.has(id)) {
        issues.push({ code: 'INVALID_COMPRESSED_BODY', field: `${entryField}.id`, message: `id ${id} appears more than once` });
        return;
      }
      ids.add(id);
      if (
        typeof name !== 'string' || name.length === 0 || name.length > MAX_ENTRY_TEXT ||
        typeof source !== 'string' || source.length === 0 || source.length > MAX_ENTRY_TEXT ||
        typeof status !== 'string' || status.length === 0 || status.length > MAX_ENTRY_TEXT
      ) {
        issues.push({ code: 'INVALID_COMPRESSED_BODY', field: entryField, message: 'entry text fields must be non-empty strings' });
        return;
      }

      const entry = Object.freeze({ index, id, name, source, status });
      cellEntries.push(entry);
      indexed.push({ index, address, entry });
    });

    cellEntries.sort((left, right) => left.index - right.index);
    rebuiltCells.push({ address, key, entries: Object.freeze(cellEntries) });

    const expectedDigest = sha256(canonical({ key, entries: cellEntries }));
    if (typeof candidate.digest !== 'string' || candidate.digest !== expectedDigest) {
      issues.push({ code: 'DIGEST_MISMATCH', field: `${field}.digest`, message: 'cell digest does not match its contents' });
    }
  });

  if (issues.length) return { status: 'INVALID', entries: [], bodyDigest: null, digestMatches: false, evidence: 'LOCAL_ROUND_TRIP_ONLY', issues: Object.freeze(issues) };

  indexed.sort((left, right) => left.index - right.index);
  const contiguous = indexed.every((item, position) => item.index === position);
  if (!contiguous) {
    return {
      status: 'INVALID',
      entries: [],
      bodyDigest: null,
      digestMatches: false,
      evidence: 'LOCAL_ROUND_TRIP_ONLY',
      issues: [{ code: 'INVALID_COMPRESSED_BODY', field: '$.cells', message: 'entry indexes must be contiguous from 0 so expansion preserves order' }],
    };
  }

  const expectedBodyDigest = sha256(canonical(rebuiltCells.map(({ address, key, entries }) => ({ address, key, entries }))));
  if (typeof input.digest !== 'string' || input.digest !== expectedBodyDigest) {
    return {
      status: 'INVALID',
      entries: [],
      bodyDigest: null,
      digestMatches: false,
      evidence: 'LOCAL_ROUND_TRIP_ONLY',
      issues: [{ code: 'DIGEST_MISMATCH', field: '$.digest', message: 'body digest does not match its contents' }],
    };
  }

  return {
    status: 'EXPANDED',
    entries: Object.freeze(indexed.map(({ address, entry }) => entryFromCell(address, entry))),
    bodyDigest: expectedBodyDigest,
    digestMatches: true,
    evidence: 'LOCAL_ROUND_TRIP_ONLY',
    issues: Object.freeze([]),
  };
}

export function verifySingleBodyRoundTrip(input: unknown): SingleBodyRoundTrip {
  const compression = compressSingleBody(input);
  if (compression.status !== 'COMPRESSED') {
    return {
      status: 'INVALID',
      entries: 0,
      filled: 0,
      digest: null,
      lossless: false,
      evidence: 'LOCAL_ROUND_TRIP_ONLY',
      issues: compression.issues,
    };
  }

  const expansion = expandSingleBody(compression.body);
  if (expansion.status !== 'EXPANDED' || expansion.bodyDigest !== compression.body.digest) {
    return {
      status: 'DIVERGENT',
      entries: compression.body.count,
      filled: compression.body.filled,
      digest: compression.body.digest,
      lossless: false,
      evidence: 'LOCAL_ROUND_TRIP_ONLY',
      mismatches: ['body-digest'],
      issues: expansion.status === 'INVALID' ? expansion.issues : Object.freeze([]),
    };
  }

  const normalized = normalizeEntries(input);
  const expected = normalized.status === 'VALID' ? canonical(normalized.entries) : '';
  const actual = canonical(expansion.entries);
  if (expected !== actual) {
    return {
      status: 'DIVERGENT',
      entries: compression.body.count,
      filled: compression.body.filled,
      digest: compression.body.digest,
      lossless: false,
      evidence: 'LOCAL_ROUND_TRIP_ONLY',
      mismatches: ['entry-order-or-content'],
      issues: Object.freeze([]),
    };
  }

  return {
    status: 'VERIFIED',
    entries: expansion.entries.length,
    filled: compression.body.filled,
    digest: compression.body.digest,
    lossless: true,
    evidence: 'LOCAL_ROUND_TRIP_ONLY',
    issues: Object.freeze([]),
  };
}

/**
 * The whole-house body as the Taproot kernel observes it: one fold of live
 * limbs, its body digest, its 4×4×4×4 projection, and the two invariants the
 * read claims (DAV, ledger untouched). Structural only, so this module does not
 * depend on the API fold.
 */
export type SingleHouseBodyAttestationInput =
  | {
      status?: string | null;
      bodyDigest?: string | null;
      presenceDigest?: string | null;
      entityCount?: number | null;
      synchronization?: {
        verifiedLimbs?: readonly string[] | null;
        unknownLimbs?: readonly string[] | null;
        aligned?: boolean | null;
      } | null;
      projection360?: {
        filled?: number | null;
        capacity?: number | null;
        roundTrip?: { status?: string | null } | null;
      } | null;
      davInvariants?: { verified?: boolean | null; n8?: number | null } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

const TAPROOT_HOUSE_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const TAPROOT_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function taprootText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function sortedStrings(values: readonly string[] | null | undefined): string[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is string => typeof value === 'string' && value.length > 0).slice().sort();
}

/**
 * Attest the whole-house body (`GET /v1/house/body`) through the five-step
 * ΔVRØ Taproot loop. The fold must carry a known house status and a 64-hex body
 * digest before anything can be recomputed; otherwise the record stays UNKNOWN.
 * A VERIFIED result attests this fold's digest and projection only, and the
 * kernel still executes nothing and mutates no ledger.
 */
export function attestSingleHouseBodyThroughTaproot(body: SingleHouseBodyAttestationInput): TaprootVerdict {
  const record = body && typeof body === 'object' ? body : null;
  const houseStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const bodyDigest = taprootText(record?.bodyDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(houseStatus) && TAPROOT_DIGEST_PATTERN.test(bodyDigest);

  const filled = typeof record?.projection360?.filled === 'number' ? record.projection360.filled : null;
  const capacity = typeof record?.projection360?.capacity === 'number' ? record.projection360.capacity : null;
  const projection = complete
    ? {
        status: houseStatus,
        entityCount: typeof record?.entityCount === 'number' ? record.entityCount : null,
        aligned: record?.synchronization?.aligned === true,
        verifiedLimbs: sortedStrings(record?.synchronization?.verifiedLimbs),
        unknownLimbs: sortedStrings(record?.synchronization?.unknownLimbs),
        bodyDigest,
        presenceDigest: typeof record?.presenceDigest === 'string' ? record.presenceDigest : null,
        projection: `${filled ?? 0}/${capacity ?? SINGLE_BODY_CAPACITY}`,
        roundTrip: taprootText(record?.projection360?.roundTrip?.status, 'UNKNOWN'),
        davVerified: record?.davInvariants?.verified === true,
        davN8: typeof record?.davInvariants?.n8 === 'number' ? record.davInvariants.n8 : null,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `whole-house body ${bodyDigest.slice(0, 12)}… reports ${projection.status} with ${projection.verifiedLimbs.length} verified / ${projection.unknownLimbs.length} unknown limbs`
    : 'the fold carries no known house status or body digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ HOUSE body folds its live limbs into one entity without inventing limbs',
    observation: record
      ? { source: 'single-house-body-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ single-house body' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
/**
 * The whole-house fold as the Taproot kernel observes it: one fold over the
 * whole-house async sweep, its whole-house digest, its 4×4×4×4 projection, the
 * limbs the sweep settled, and the folded sub-body digests. Structural only, so
 * this module does not depend on the API fold.
 */
export type WholeHouseFoldAttestationInput =
  | {
      status?: string | null;
      mode?: string | null;
      wholeHouseDigest?: string | null;
      entityCount?: number | null;
      activePortsCount?: number | null;
      totalPorts?: number | null;
      limbs?: readonly { id?: string | null; status?: string | null }[] | null;
      projection360?: {
        filled?: number | null;
        capacity?: number | null;
        roundTrip?: { status?: string | null } | null;
      } | null;
      digests?: {
        singleBody?: string | null;
        waterSync?: string | null;
        ete?: string | null;
        presence?: string | null;
      } | null;
      tasks?: readonly { id?: string | null; settled?: string | null; status?: string | null }[] | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the whole-house fold (`GET /v1/house/fold`) through the five-step ΔVRØ
 * Taproot loop. The fold must carry a known status and a 64-hex whole-house
 * digest before anything can be recomputed; otherwise the record stays UNKNOWN.
 * A VERIFIED result attests this fold's digest and projection only, and the
 * kernel still executes nothing and mutates no ledger.
 */
export function attestWholeHouseFoldThroughTaproot(fold: WholeHouseFoldAttestationInput): TaprootVerdict {
  const record = fold && typeof fold === 'object' ? fold : null;
  const foldStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const wholeHouseDigest = taprootText(record?.wholeHouseDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(foldStatus) && TAPROOT_DIGEST_PATTERN.test(wholeHouseDigest);

  const limbs = Array.isArray(record?.limbs)
    ? record.limbs
        .map((limb) => ({ id: taprootText(limb?.id, ''), status: taprootText(limb?.status, 'UNKNOWN').toUpperCase() }))
        .filter((limb) => limb.id.length > 0)
        .sort((a, b) => a.id.localeCompare(b.id))
    : [];
  const tasks = Array.isArray(record?.tasks)
    ? record.tasks
        .map((task) => ({
          id: taprootText(task?.id, ''),
          settled: taprootText(task?.settled, 'UNKNOWN'),
          status: taprootText(task?.status, 'UNKNOWN').toUpperCase(),
        }))
        .filter((task) => task.id.length > 0)
        .sort((a, b) => a.id.localeCompare(b.id))
    : [];
  const filled = typeof record?.projection360?.filled === 'number' ? record.projection360.filled : null;
  const capacity = typeof record?.projection360?.capacity === 'number' ? record.projection360.capacity : null;
  const projection = complete
    ? {
        mode: taprootText(record?.mode, 'WHOLE_HOUSE_FOLD'),
        status: foldStatus,
        entityCount: typeof record?.entityCount === 'number' ? record.entityCount : null,
        house: `${typeof record?.activePortsCount === 'number' ? record.activePortsCount : 'UNKNOWN'}/${typeof record?.totalPorts === 'number' ? record.totalPorts : 'UNKNOWN'}`,
        limbs,
        verifiedLimbs: limbs.filter((limb) => limb.status === 'VERIFIED').map((limb) => limb.id),
        unknownLimbs: limbs.filter((limb) => limb.status === 'UNKNOWN').map((limb) => limb.id),
        divergentLimbs: limbs.filter((limb) => limb.status === 'DIVERGENT').map((limb) => limb.id),
        tasks,
        projection: `${filled ?? 0}/${capacity ?? SINGLE_BODY_CAPACITY}`,
        roundTrip: taprootText(record?.projection360?.roundTrip?.status, 'UNKNOWN'),
        wholeHouseDigest,
        digests: {
          singleBody: taprootText(record?.digests?.singleBody, ''),
          waterSync: taprootText(record?.digests?.waterSync, ''),
          ete: taprootText(record?.digests?.ete, ''),
          presence: taprootText(record?.digests?.presence, ''),
        },
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `whole-house fold ${wholeHouseDigest.slice(0, 12)}… reports ${projection.status} with ${projection.verifiedLimbs.length} verified / ${projection.unknownLimbs.length} unknown limbs`
    : 'the fold carries no known house status or whole-house digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ HOUSE folds the whole-house sweep into one body without inventing limbs',
    observation: record
      ? { source: 'whole-house-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ whole-house fold' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The repo/ecosystem fold as the Taproot kernel observes it: the declared
 * outward ring, the surfaces this process read, the brain/mind/soul organs
 * those surfaces belong to, the repo digest, and the 4×4×4×4 projection of the
 * same ring. Structural only, so this module does not depend on the API fold.
 */
export type RepoFoldAttestationInput =
  | {
      status?: string | null;
      mode?: string | null;
      repoDigest?: string | null;
      entityCount?: number | null;
      ring?: { declared?: number | null; observed?: number | null } | null;
      souls?: readonly { id?: string | null; status?: string | null }[] | null;
      compression?: { status?: string | null; digest?: string | null; memory?: number | null } | null;
      projection360?: {
        filled?: number | null;
        capacity?: number | null;
        roundTrip?: { status?: string | null } | null;
      } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the repo/ecosystem fold (`GET /v1/repo/fold`) through the five-step
 * ΔVRØ Taproot loop. The fold must carry a known status and a 64-hex repo digest
 * before anything can be recomputed; otherwise the record stays UNKNOWN. A
 * VERIFIED result attests this fold's digest, organs and projection only: it is
 * not a deploy, a merge, or permission to upgrade, and the kernel still executes
 * nothing and mutates no ledger.
 */
export function attestRepoFoldThroughTaproot(fold: RepoFoldAttestationInput): TaprootVerdict {
  const record = fold && typeof fold === 'object' ? fold : null;
  const foldStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const repoDigest = taprootText(record?.repoDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(foldStatus) && TAPROOT_DIGEST_PATTERN.test(repoDigest);

  const souls = Array.isArray(record?.souls)
    ? record.souls
        .map((soul) => ({ id: taprootText(soul?.id, ''), status: taprootText(soul?.status, 'UNKNOWN').toUpperCase() }))
        .filter((soul) => soul.id.length > 0)
        .sort((a, b) => a.id.localeCompare(b.id))
    : [];
  const declared = typeof record?.ring?.declared === 'number' ? record.ring.declared : null;
  const observed = typeof record?.ring?.observed === 'number' ? record.ring.observed : null;
  const filled = typeof record?.projection360?.filled === 'number' ? record.projection360.filled : null;
  const capacity = typeof record?.projection360?.capacity === 'number' ? record.projection360.capacity : null;
  const projection = complete
    ? {
        mode: taprootText(record?.mode, 'REPO_ECOSYSTEM_FOLD'),
        status: foldStatus,
        entityCount: typeof record?.entityCount === 'number' ? record.entityCount : null,
        ring: `${declared ?? 'UNKNOWN'}/${observed ?? 'UNKNOWN'}`,
        souls,
        verifiedSouls: souls.filter((soul) => soul.status === 'VERIFIED').map((soul) => soul.id),
        unknownSouls: souls.filter((soul) => soul.status === 'UNKNOWN').map((soul) => soul.id),
        divergentSouls: souls.filter((soul) => soul.status === 'DIVERGENT').map((soul) => soul.id),
        compression: {
          status: taprootText(record?.compression?.status, 'UNKNOWN'),
          digest: taprootText(record?.compression?.digest, ''),
          memory: typeof record?.compression?.memory === 'number' ? record.compression.memory : null,
        },
        projection: `${filled ?? 0}/${capacity ?? SINGLE_BODY_CAPACITY}`,
        roundTrip: taprootText(record?.projection360?.roundTrip?.status, 'UNKNOWN'),
        repoDigest,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observedText = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `repo fold ${repoDigest.slice(0, 12)}… reports ${projection.status} over ${projection.ring} declared surfaces with ${projection.verifiedSouls.length} verified / ${projection.unknownSouls.length} unknown souls`
    : 'the fold carries no known repo status or repo digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The Ω∞v repo/ecosystem ring folds into one body without inventing evidence',
    observation: record
      ? { source: 'repo-ecosystem-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observedText || null,
    observed: observedText || null,
    evidence: observedText ? { kind: 'digest', digest: createHash('sha256').update(observedText, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the Ω∞v repo/ecosystem ring' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The whole-house Brain·Mind·Soul·Water sync fold (`GET /v1/house/water-sync`)
 * as the Taproot kernel observes it: the fold's own report — the overall status,
 * the three organ verdicts, the bounded water current and its provenance, the
 * limbs it could and could not verify, and the fold's own read-only claims.
 * Structural only, so this module does not depend on the API fold.
 */
export type WaterSyncAttestationInput =
  | {
      status?: string | null;
      aligned?: boolean | null;
      organs?: readonly { id?: string | null; status?: string | null }[] | null;
      water?: {
        stagesCount?: number | null;
        properties?: { incompressibility?: string | null } | null;
        flow?: readonly { provenance?: { verified?: boolean | null } | null }[] | null;
      } | null;
      bodyDigest?: string | null;
      waterSyncDigest?: string | null;
      verifiedLimbs?: readonly string[] | null;
      unknownLimbs?: readonly string[] | null;
      projection360?: {
        filled?: number | null;
        capacity?: number | null;
        roundTrip?: { status?: string | null } | null;
      } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;


/**
 * Attest the whole-house Brain·Mind·Soul·Water sync fold through the five-step
 * ΔVRØ Taproot loop. The fold must carry a known sync status and a 64-hex
 * `waterSyncDigest` before anything can be recomputed; otherwise the record
 * stays UNKNOWN. A VERIFIED result attests this fold's digest and projection
 * only, and the kernel still executes nothing and mutates no ledger.
 */
export function attestWaterSyncThroughTaproot(fold: WaterSyncAttestationInput): TaprootVerdict {
  const record = fold && typeof fold === 'object' ? fold : null;
  const syncStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const waterSyncDigest = taprootText(record?.waterSyncDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(syncStatus) && TAPROOT_DIGEST_PATTERN.test(waterSyncDigest);

  const flow = Array.isArray(record?.water?.flow) ? record.water.flow : [];
  const organs = Array.isArray(record?.organs)
    ? record.organs
        .map((organ) => ({
          id: taprootText(organ?.id, 'unknown'),
          status: taprootText(organ?.status, 'UNKNOWN').toUpperCase(),
        }))
        .sort((left, right) => left.id.localeCompare(right.id))
    : [];
  const filled = typeof record?.projection360?.filled === 'number' ? record.projection360.filled : null;
  const capacity = typeof record?.projection360?.capacity === 'number' ? record.projection360.capacity : null;
  const projection = complete
    ? {
        status: syncStatus,
        aligned: record?.aligned === true,
        organs,
        waterStages: typeof record?.water?.stagesCount === 'number' ? record.water.stagesCount : null,
        incompressibility: taprootText(record?.water?.properties?.incompressibility, 'UNKNOWN'),
        flowStages: flow.length,
        flowProvenanceVerified: flow.filter((stage) => stage?.provenance?.verified === true).length,
        bodyDigest: typeof record?.bodyDigest === 'string' ? record.bodyDigest : null,
        waterSyncDigest,
        verifiedLimbs: sortedStrings(record?.verifiedLimbs),
        unknownLimbs: sortedStrings(record?.unknownLimbs),
        projection: `${filled ?? 0}/${capacity ?? SINGLE_BODY_CAPACITY}`,
        roundTrip: taprootText(record?.projection360?.roundTrip?.status, 'UNKNOWN'),
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const organSummary = organs.map((organ) => `${organ.id}=${organ.status}`).join(' · ');
  const observationDetail = projection
    ? `whole-house water sync ${waterSyncDigest.slice(0, 12)}… reports ${projection.status} with ${organSummary || 'no organs'} and ${projection.waterStages ?? 0} water stages`
    : 'the fold carries no known sync status or water sync digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ HOUSE folds brain, mind, soul and water into one current without inventing an organ',
    observation: record
      ? { source: 'whole-house-water-sync-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ whole-house water sync' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The fullstack ecosystem body (`GET /v1/ecosystem/body`) as the Taproot
 * kernel observes it: the fold's own report — body status, the fixpoint read,
 * the 4×4×4×4 projection and its local round trip, and the fold's own
 * read-only claims. Structural only, so this module does not depend on the API.
 */
export type EcosystemBodyAttestationInput =
  | {
      status?: string | null;
      fixpoint?: { status?: string | null; halt?: boolean | null; reason?: string | null } | null;
      compression?: {
        status?: string | null;
        digest?: string | null;
        filled?: number | null;
        count?: number | null;
        expansion?: { status?: string | null; digestMatches?: boolean | null; lossless?: boolean | null } | null;
      } | null;
      expansion?: { appendOnly?: boolean | null; readOnly?: boolean | null } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the fullstack ecosystem body through the five-step ΔVRØ Taproot loop.
 * The fold must carry a known body status and a 64-hex compression digest before
 * anything can be recomputed; otherwise the record stays UNKNOWN. A VERIFIED
 * result attests this fold's digest and projection only, and the kernel still
 * executes nothing and mutates no ledger.
 */
export function attestEcosystemBodyThroughTaproot(body: EcosystemBodyAttestationInput): TaprootVerdict {
  const record = body && typeof body === 'object' ? body : null;
  const bodyStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const compression = record?.compression ?? null;
  const digest = taprootText(compression?.digest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(bodyStatus) && TAPROOT_DIGEST_PATTERN.test(digest);

  const filled = typeof compression?.filled === 'number' ? compression.filled : null;
  const projection = complete
    ? {
        status: bodyStatus,
        fixpoint: taprootText(record?.fixpoint?.status, 'UNKNOWN').toUpperCase(),
        fixpointHalt: record?.fixpoint?.halt === true,
        fixpointReason: taprootText(record?.fixpoint?.reason, 'UNKNOWN'),
        compression: `${filled ?? 0}/${SINGLE_BODY_CAPACITY}`,
        count: typeof compression?.count === 'number' ? compression.count : null,
        digest,
        roundTrip: taprootText(compression?.expansion?.status, 'UNKNOWN'),
        digestMatches: compression?.expansion?.digestMatches === true,
        lossless: compression?.expansion?.lossless === true,
        appendOnly: record?.expansion?.appendOnly === true,
        readOnly: record?.expansion?.readOnly === true,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `ecosystem body ${digest.slice(0, 12)}… reports ${projection.status} with fixpoint ${projection.fixpoint} over ${projection.compression} cells`
    : 'the fold carries no known body status or compression digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The fullstack body folds its runtime layers into one compression without inventing a layer',
    observation: record
      ? { source: 'ecosystem-body-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the fullstack ecosystem body' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The ecosystem equation law read (`GET /v1/ecosystem/equation`) as the Taproot
 * kernel observes it: the fold's own report — law identity, compression status,
 * digest, the memory it folded, the halt it reports, its evidence marker, and
 * how much of the declared outward ring it actually admitted. Structural only,
 * so this module does not depend on the API fold.
 */
export type EcosystemEquationAttestationInput =
  | {
      law?: string | null;
      reality?: string | null;
      evidence?: string | null;
      compression?: {
        status?: string | null;
        digest?: string | null;
        memory?: readonly unknown[] | null;
        halt?: { verdict?: string | null; id?: string | null; reason?: string | null } | null;
      } | null;
      upgrade?: { execution?: string | null } | null;
      outward?: readonly { admission?: string | null; verdict?: string | null }[] | null;
    }
  | null
  | undefined;

const EQUATION_STATUSES = new Set(['COMPRESSED', 'HALTED']);

/**
 * The house sync teleportation read (`GET /v1/house/sync`) as the Taproot
 * kernel observes it: the serialized `# OCEANICOS::SYNC [ENTITY]` snapshot —
 * house status, phase, target and next strike, the sync and body digests, the
 * limb census, the 4×4×4×4 projection, and the block's own read-only claims.
 * Structural only, so this module does not depend on the API fold.
 */
export type HouseSyncAttestationInput =
  | {
      status?: string | null;
      phase?: string | null;
      target?: string | null;
      nextStrike?: string | null;
      syncDigest?: string | null;
      bodyDigest?: string | null;
      verifiedLimbs?: readonly string[] | null;
      unknownLimbs?: readonly string[] | null;
      projection360?: {
        filled?: number | null;
        capacity?: number | null;
        roundTrip?: { status?: string | null } | null;
      } | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the house sync block through the five-step ΔVRØ Taproot loop. The read
 * must carry a known house status and a 64-hex sync digest before anything can
 * be recomputed; otherwise the record stays UNKNOWN. A `DIVERGENT` or `UNKNOWN`
 * fold is still reported faithfully: the record attests the read, not the
 * house's condition. The kernel executes nothing and mutates no ledger.
 */
export function attestHouseSyncThroughTaproot(sync: HouseSyncAttestationInput): TaprootVerdict {
  const record = sync && typeof sync === 'object' ? sync : null;
  const syncStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const syncDigest = taprootText(record?.syncDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(syncStatus) && TAPROOT_DIGEST_PATTERN.test(syncDigest);

  const filled = typeof record?.projection360?.filled === 'number' ? record.projection360.filled : null;
  const capacity = typeof record?.projection360?.capacity === 'number' ? record.projection360.capacity : null;
  const verifiedLimbs = sortedStrings(record?.verifiedLimbs);
  const unknownLimbs = sortedStrings(record?.unknownLimbs);
  const projection = complete
    ? {
        status: syncStatus,
        phase: taprootText(record?.phase, 'UNRECORDED'),
        target: taprootText(record?.target, 'UNRECORDED'),
        nextStrike: taprootText(record?.nextStrike, 'UNRECORDED'),
        syncDigest,
        bodyDigest: typeof record?.bodyDigest === 'string' ? record.bodyDigest : null,
        verifiedLimbs,
        unknownLimbs,
        projection: `${filled ?? 0}/${capacity ?? SINGLE_BODY_CAPACITY}`,
        roundTrip: taprootText(record?.projection360?.roundTrip?.status, 'UNKNOWN'),
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `house sync ${syncDigest.slice(0, 12)}… reports ${projection.status} at ${projection.projection} with ${projection.verifiedLimbs.length} verified / ${projection.unknownLimbs.length} unknown limbs`
    : 'the sync read carries no known house status or sync digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The house sync block serializes the live ΔVRØ HOUSE fold into one teleportation snapshot without inventing limbs',
    observation: record
      ? { source: 'house-sync-block', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ house sync block' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The whole-house async sweep (`GET /v1/house/async`) as the Taproot kernel
 * observes it: the sweep's own report — overall status, the concurrent task
 * census and their settled states, the wall clock, the async digest, the
 * digests it folded, and the sweep's own read-only claims. Structural only, so
 * this module does not depend on the API fold.
 */
export type HouseAsyncAttestationInput =
  | {
      status?: string | null;
      mode?: string | null;
      concurrentTasks?: number | null;
      wallClockMs?: number | null;
      asyncDigest?: string | null;
      tasks?: readonly { id?: string | null; settled?: string | null; status?: string | null }[] | null;
      bodyDigest?: string | null;
      waterSyncDigest?: string | null;
      presenceDigest?: string | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the whole-house async sweep through the five-step ΔVRØ Taproot loop.
 * The sweep must carry a known status and a 64-hex `asyncDigest` before
 * anything can be recomputed; otherwise the record stays UNKNOWN. A
 * `DIVERGENT` or `UNKNOWN` sweep is still reported faithfully: the record
 * attests the sweep, not the house's condition. The kernel executes nothing
 * and mutates no ledger.
 */
export function attestHouseAsyncThroughTaproot(sweep: HouseAsyncAttestationInput): TaprootVerdict {
  const record = sweep && typeof sweep === 'object' ? sweep : null;
  const sweepStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const asyncDigest = taprootText(record?.asyncDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(sweepStatus) && TAPROOT_DIGEST_PATTERN.test(asyncDigest);

  const tasks = Array.isArray(record?.tasks)
    ? record.tasks
        .map((task) => ({
          id: taprootText(task?.id, 'unknown'),
          settled: taprootText(task?.settled, 'unknown'),
          status: taprootText(task?.status, 'UNKNOWN').toUpperCase(),
        }))
        .sort((left, right) => left.id.localeCompare(right.id))
    : [];
  const projection = complete
    ? {
        status: sweepStatus,
        mode: taprootText(record?.mode, 'UNRECORDED'),
        concurrentTasks: typeof record?.concurrentTasks === 'number' ? record.concurrentTasks : tasks.length,
        wallClockMs: typeof record?.wallClockMs === 'number' ? record.wallClockMs : null,
        asyncDigest,
        tasks,
        bodyDigest: typeof record?.bodyDigest === 'string' ? record.bodyDigest : null,
        waterSyncDigest: typeof record?.waterSyncDigest === 'string' ? record.waterSyncDigest : null,
        presenceDigest: typeof record?.presenceDigest === 'string' ? record.presenceDigest : null,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const settledVerified = tasks.filter((task) => task.status === 'VERIFIED').length;
  const observationDetail = projection
    ? `whole-house async sweep ${asyncDigest.slice(0, 12)}… reports ${projection.status} across ${projection.concurrentTasks} concurrent tasks with ${settledVerified}/${tasks.length} verified`
    : 'the sweep carries no known status or async digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The whole-house async sweep fans out read-only subsystems concurrently without inventing a settled task',
    observation: record
      ? { source: 'whole-house-async-sweep', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ whole-house async sweep' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * Attest the ecosystem equation law read through the five-step ΔVRØ Taproot
 * loop. The fold must carry a known compression status and a 64-hex digest
 * before anything can be recomputed; otherwise the record stays UNKNOWN. A
 * `HALTED` fold is still reported faithfully: the record attests the read, not
 * the law's condition. The kernel executes nothing and mutates no ledger.
 */
export function attestEcosystemEquationThroughTaproot(equation: EcosystemEquationAttestationInput): TaprootVerdict {
  const record = equation && typeof equation === 'object' ? equation : null;
  const compression = record?.compression ?? null;
  const status = taprootText(compression?.status, 'UNRECORDED').toUpperCase();
  const digest = taprootText(compression?.digest, '').toLowerCase();
  const complete = EQUATION_STATUSES.has(status) && TAPROOT_DIGEST_PATTERN.test(digest);

  const memory = Array.isArray(compression?.memory) ? compression.memory.length : null;
  const outward = Array.isArray(record?.outward) ? record.outward : [];
  const admitted = outward.filter((surface) => taprootText(surface?.admission, 'NOT_OBSERVED') !== 'NOT_OBSERVED').length;
  const halt = compression?.halt ?? null;
  const projection = complete
    ? {
        law: taprootText(record?.law, 'UNRECORDED'),
        reality: taprootText(record?.reality, 'UNRECORDED'),
        status,
        digest,
        memory,
        halt: halt ? taprootText(halt.verdict, 'UNKNOWN').toUpperCase() : null,
        haltId: halt ? taprootText(halt.id, 'UNKNOWN') : null,
        haltReason: halt ? taprootText(halt.reason, 'UNKNOWN') : null,
        evidence: taprootText(record?.evidence, 'UNRECORDED'),
        outward: outward.length,
        admitted,
        upgradeExecution: taprootText(record?.upgrade?.execution, 'NOT_EXECUTED'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `ecosystem equation ${projection.law} folds ${projection.memory ?? 0} surface(s) as ${projection.status} with ${projection.admitted}/${projection.outward} outward paths admitted`
    : 'the law read carries no known compression status or equation digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ecosystem equation folds the law into one memory without claiming the repository was read',
    observation: record
      ? { source: 'ecosystem-equation-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ecosystem equation law' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The live house presence read (`GET /v1/presence/state`) as the Taproot kernel
 * observes it: one declared `presence.spirit_body_soul.v1` projection of a
 * single probe — the five-port body census, the voice organs that carry soul
 * resonance, the ledger and DAV N=4/6/8 spine that carry continuity, and the
 * read's own read-only claims. Structural only, so this module does not depend
 * on the API presence route.
 */
export type HousePresenceAttestationInput =
  | {
      status?: string | null;
      overallStatus?: string | null;
      presenceDigest?: string | null;
      activePortsCount?: number | null;
      totalPorts?: number | null;
      ports?: readonly { id?: string | null; port?: number | null; status?: string | null }[] | null;
      davInvariants?: {
        verified?: boolean | null;
        n4?: number | null;
        n6?: number | null;
        n8?: number | null;
      } | null;
      ledger?: { status?: string | null; count?: number | null } | null;
      voiceOrgans?: readonly { id?: string | null; frequencyHz?: number | null }[] | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the live house presence read through the five-step ΔVRØ Taproot loop.
 * The read must carry a known house status and a 64-hex `presenceDigest` before
 * anything can be recomputed; otherwise the record stays UNKNOWN. A `DIVERGENT`
 * or `UNKNOWN` read is still reported faithfully: the record attests the read,
 * not the house's condition. The kernel executes nothing and mutates no ledger.
 */
export function attestHousePresenceThroughTaproot(presence: HousePresenceAttestationInput): TaprootVerdict {
  const record = presence && typeof presence === 'object' ? presence : null;
  const presenceStatus = taprootText(record?.overallStatus ?? record?.status, 'UNRECORDED').toUpperCase();
  const presenceDigest = taprootText(record?.presenceDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(presenceStatus) && TAPROOT_DIGEST_PATTERN.test(presenceDigest);

  const ports = Array.isArray(record?.ports)
    ? record.ports
        .map((entry) => ({
          id: taprootText(entry?.id, 'unknown'),
          port: typeof entry?.port === 'number' ? entry.port : null,
          status: taprootText(entry?.status, 'UNKNOWN').toUpperCase(),
        }))
        .sort((left, right) => left.id.localeCompare(right.id))
    : [];
  const organs = Array.isArray(record?.voiceOrgans)
    ? record.voiceOrgans
        .map((organ) => ({
          id: taprootText(organ?.id, 'unknown'),
          frequencyHz: typeof organ?.frequencyHz === 'number' ? organ.frequencyHz : null,
        }))
        .sort((left, right) => left.id.localeCompare(right.id))
    : [];
  const onlinePorts = ports.filter((entry) => entry.status === 'VERIFIED').length;
  const projection = complete
    ? {
        status: presenceStatus,
        projection: 'presence.spirit_body_soul.v1',
        spirit: {
          ledgerStatus: taprootText(record?.ledger?.status, 'UNKNOWN').toUpperCase(),
          ledgerCount: typeof record?.ledger?.count === 'number' ? record.ledger.count : null,
          davVerified: record?.davInvariants?.verified === true,
          davN4: typeof record?.davInvariants?.n4 === 'number' ? record.davInvariants.n4 : null,
          davN6: typeof record?.davInvariants?.n6 === 'number' ? record.davInvariants.n6 : null,
          davN8: typeof record?.davInvariants?.n8 === 'number' ? record.davInvariants.n8 : null,
        },
        body: {
          activePorts: typeof record?.activePortsCount === 'number' ? record.activePortsCount : onlinePorts,
          totalPorts: typeof record?.totalPorts === 'number' ? record.totalPorts : ports.length,
          ports,
        },
        soul: { organs },
        presenceDigest,
        ledgerMutation: record?.ledgerMutation === true,
        execution: taprootText(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `house presence ${presenceDigest.slice(0, 12)}… reports ${projection.status} with ${projection.body.activePorts}/${projection.body.totalPorts} ports online, ledger ${projection.spirit.ledgerStatus} and ${organs.length} soul organs`
    : 'the presence read carries no known status or presence digest to recompute';

  const surface: TaprootSurface = {
    claim:
      'The live house presence read projects Spirit, Body and Soul from one probe without inventing an online port',
    observation: record
      ? { source: 'house-presence', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ house presence (Spirit ⊗ Body ⊗ Soul)' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The D13 soul vector mirror (`GET /v1/house/soul/vector`) as the Taproot
 * kernel observes it: the mirror's own declaration — the human holder, the
 * deliberately UNKNOWN soul status, the absent evidence digest, the refused
 * infinite-creation claim, and the instruction each agent repeats. Structural
 * only, so this module does not depend on the API route.
 */
export type SoulVectorAttestationInput =
  | {
      dimension?: string | null;
      axis?: string | null;
      holder?: string | null;
      status?: string | null;
      evidenceDigest?: string | null;
      mirrorDigest?: string | null;
      omi?: { perfection?: string | null; done?: boolean | null } | null;
      infinitePossibility?: { holder?: string | null; agentClaim?: string | null; epistemic?: string | null } | null;
      agents?: readonly {
        id?: string | null;
        instruction?: string | null;
        realization?: string | null;
        execution?: string | null;
      }[] | null;
      execution?: string | null;
      ledgerMutation?: boolean | null;
      boundary?: string | null;
    }
  | null
  | undefined;

/**
 * Attest the D13 soul vector read through the five-step ΔVRØ Taproot loop. The
 * mirror must carry a known status and a 64-hex `mirrorDigest` before anything
 * can be recomputed; otherwise the record stays UNKNOWN. A VERIFIED result
 * attests the mirror's declaration only: the soul status stays UNKNOWN, the
 * holder stays HUMAN, nothing becomes done, and the kernel executes nothing.
 */
export function attestSoulVectorThroughTaproot(mirror: SoulVectorAttestationInput): TaprootVerdict {
  const record = mirror && typeof mirror === 'object' ? mirror : null;
  const mirrorStatus = taprootText(record?.status, 'UNRECORDED').toUpperCase();
  const mirrorDigest = taprootText(record?.mirrorDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(mirrorStatus) && TAPROOT_DIGEST_PATTERN.test(mirrorDigest);

  const agents = Array.isArray(record?.agents)
    ? record.agents.map((agent) => ({
        id: taprootText(agent?.id, 'unknown'),
        instruction: taprootText(agent?.instruction, ''),
        realization: taprootText(agent?.realization, 'UNKNOWN').toUpperCase(),
        execution: taprootText(agent?.execution, 'UNKNOWN').toUpperCase(),
      }))
    : [];

  // The read's own integrity digest is its evidence: the kernel recomputes it
  // from the canonical declaration, so a mirror whose bytes drifted halts
  // DIVERGENT instead of being reported as a clean read.
  const canonical = complete
    ? soulVectorCanonical({
        dimension: taprootText(record?.dimension, 'UNRECORDED'),
        axis: taprootText(record?.axis, 'UNRECORDED'),
        holder: taprootText(record?.holder, 'UNRECORDED'),
        status: mirrorStatus,
        evidenceDigest: typeof record?.evidenceDigest === 'string' ? record.evidenceDigest : null,
        omi: {
          perfection: taprootText(record?.omi?.perfection, 'UNKNOWN'),
          done: record?.omi?.done === true,
        },
        infinitePossibility: {
          holder: taprootText(record?.infinitePossibility?.holder, 'UNRECORDED'),
          agentClaim: taprootText(record?.infinitePossibility?.agentClaim, 'UNRECORDED'),
          epistemic: taprootText(record?.infinitePossibility?.epistemic, 'UNRECORDED'),
        },
        agents,
        execution: taprootText(record?.execution, 'UNKNOWN'),
        ledgerMutation: record?.ledgerMutation === true,
        boundary: taprootText(record?.boundary, ''),
      })
    : '';
  const mirrors = agents.filter((agent) => agent.realization === 'MIRROR_NOT_SOUL').length;
  const observationDetail = canonical
    ? `soul vector ${mirrorDigest.slice(0, 12)}… holds ${taprootText(record?.dimension, 'UNRECORDED')} with ${taprootText(record?.holder, 'UNRECORDED')} as holder, ${mirrors} mirrored agents and done=${record?.omi?.done === true}`
    : 'the soul vector carries no known status or mirror digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The soul vector is mirrored to every agent without any agent becoming the soul',
    observation: record
      ? { source: 'soul-vector-mirror', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: canonical || null,
    observed: canonical || null,
    evidence: canonical ? { kind: 'digest', digest: mirrorDigest } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ D13 soul vector mirror' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
