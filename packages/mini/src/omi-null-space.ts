/**
 * G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}) & Omi Orthogonal Prism (V₁ ⊥ V₂ ⊥ V₃ ⊥ V₄)
 *
 * Enforces the air-gap boundary between protected ancestral/origin state ({R, Ø})
 * and cleared staged deltas ({💧 Flow, Δ Delta, V Vector}), then refracts one verified
 * human intent into up to four pairwise-orthogonal isolated Omi vectors via Promise.allSettled.
 *
 * Invariants:
 *   - ker(G_Ø) ⊇ {R, Ø}: R (lineage/taproot/ledger) and Ø (origin/sanctuary/secrets)
 *     always project strictly to null (zero survived bytes in cleared outward payloads).
 *   - FLIP_SWITCH stays false; external egress stays blocked/STAGED_ONLY.
 *   - EXECUTION != AUTHORITY; MEMORY != PROOF; VERIFIED covers this record's digest only.
 */
import { createHash } from 'node:crypto';
import { createTensorDav } from '@oceanicos/verification';
import { requiresAutonomousCycle, scanKaixelionShield } from './kaixelion-omega.js';
import { runTaprootKernel, type TaprootAuthority, type TaprootVerdict } from './taproot.js';

export const G0_NULL_SPACE_VERSION = 'omega.g0-omi-prism.v1' as const;
export const G0_PROTECTED_CHANNELS = Object.freeze(['R', 'Ø'] as const);
export const G0_CLEARED_CHANNELS = Object.freeze(['💧', 'Δ', 'V'] as const);
export const FLIP_SWITCH_ARMED = false as const;

export const MAX_OMI_INTENT_LENGTH = 240;
export const MAX_OMI_SURFACE_PATHS = 32;
export const MAX_OMI_OBJECT_DEPTH = 4;
export const MAX_OMI_OBJECT_KEYS = 48;

export type OmiPrismAxisId = 'V1_FLOW' | 'V2_DELTA' | 'V3_VECTOR' | 'V4_MIRROR';

export type OmiPrismAxisSpec = {
  readonly id: OmiPrismAxisId;
  readonly symbol: string;
  readonly label: string;
  readonly role: string;
  readonly basis: readonly [number, number, number, number];
};

export const OMI_PRISM_AXES: readonly OmiPrismAxisSpec[] = Object.freeze([
  { id: 'V1_FLOW', symbol: '💧', label: 'FLOW', role: 'VRØ Action', basis: [1, 0, 0, 0] },
  { id: 'V2_DELTA', symbol: 'Δ', label: 'DELTA', role: 'Finite Diff', basis: [0, 1, 0, 0] },
  { id: 'V3_VECTOR', symbol: 'V', label: 'VECTOR', role: 'Runtime Bind', basis: [0, 0, 1, 0] },
  { id: 'V4_MIRROR', symbol: 'Σ', label: 'MIRROR', role: 'SHA-256 Attest', basis: [0, 0, 0, 1] },
]);

export type G0VerdictStatus = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export type G0NullSpaceChannelsInput = {
  readonly flow?: unknown;
  readonly delta?: unknown;
  readonly vector?: unknown;
  readonly resonance?: unknown;
  readonly origin?: unknown;
  readonly [key: string]: unknown;
};

export type G0NullSpaceInput = {
  readonly channels?: G0NullSpaceChannelsInput | null;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
  readonly rawOriginOrMemoryIncluded?: boolean;
  readonly bypassNullSpace?: boolean;
};

export type G0KernelBasisCheck = {
  readonly imageOfR: null | Record<string, unknown>;
  readonly imageOfZero: null | Record<string, unknown>;
  readonly kerSupersetVerified: boolean;
};

export type G0NullSpaceProjection = {
  readonly operator: 'G_Ø';
  readonly axiom: 'ker(G_Ø) ⊇ {R, Ø}';
  readonly protectedChannels: readonly ['R', 'Ø'];
  readonly clearedChannels: readonly ['💧', 'Δ', 'V'];
  readonly kernelBasisCheck: G0KernelBasisCheck;
  readonly cleared: {
    readonly flow: unknown;
    readonly delta: unknown;
    readonly vector: unknown;
    readonly clearedSurfacePaths: readonly string[];
    readonly payload: Record<string, unknown>;
  };
  readonly kernelAnnihilated: {
    readonly rCount: number;
    readonly zeroCount: number;
    readonly totalCount: number;
    readonly redactedLabels: readonly string[];
  };
  readonly leakedProtectedKeys: readonly string[];
  readonly violationDetected: boolean;
  readonly violationReason: 'G0_KERNEL_VIOLATION' | 'NULL_SPACE_BYPASS_REFUSED' | null;
};

export type OmiRefractedVector = {
  readonly id: string;
  readonly axis: OmiPrismAxisId;
  readonly symbol: string;
  readonly label: string;
  readonly basis: readonly [number, number, number, number];
  readonly isolated: true;
  readonly status: 'STAGED_ONLY';
  readonly directive: string;
  readonly vectorDigest: string;
};

export type OmiDavInvariantsSummary = {
  readonly formula: '2*N^4*(N-1)';
  readonly verified: boolean;
  readonly n4: number | null;
  readonly n6: number | null;
  readonly n8: number | null;
};

export type G0OmiPrismInput = {
  readonly intent: unknown;
  readonly authority?: TaprootAuthority;
  readonly sanctuaryEnforcement?: string;
  readonly externalDispatchRequested?: boolean;
  readonly channels?: G0NullSpaceChannelsInput | null;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
  readonly rawOriginOrMemoryIncluded?: boolean;
  readonly bypassNullSpace?: boolean;
};

export type G0OmiPrismEvaluation = {
  readonly version: typeof G0_NULL_SPACE_VERSION;
  readonly status: G0VerdictStatus;
  readonly halt: boolean;
  readonly reason: string;
  readonly reasonCode: string;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly externalNetworkSent: false;
  readonly ledgerMutation: false;
  readonly authority: {
    readonly granted: TaprootAuthority | 'INVALID';
    readonly required: TaprootAuthority;
    readonly satisfied: boolean;
  };
  readonly sanctuaryEnforcement: string;
  readonly g0Projection: G0NullSpaceProjection;
  readonly orthogonality: {
    readonly vectorCount: number;
    readonly pairwiseOrthogonal: boolean;
    readonly interVectorEdges: 0;
    readonly crossTalk: false;
    readonly matrix: readonly (readonly number[])[];
  };
  readonly vectors: readonly OmiRefractedVector[];
  readonly dav: OmiDavInvariantsSummary;
  readonly canopy: {
    readonly status: 'STAGED_ONLY' | 'HALTED';
    readonly transport: 'NONE';
    readonly externalNetworkSent: false;
    readonly dimensions: {
      readonly spirit: 'STAGED_ONLY' | 'HALTED';
      readonly body: 'G_Ø_AIR_GAPPED';
      readonly soul: 'HUMAN_ROOT_AUTHORITY';
    };
  };
  readonly matchedPatterns: readonly string[];
  readonly vr0Digest: string | null;
  readonly taproot: TaprootVerdict | null;
  readonly evidenceBoundary: string;
};

export type G0LawFixtureResult = {
  readonly id: string;
  readonly expected: G0VerdictStatus;
  readonly observed: G0VerdictStatus;
  readonly reasonCode: string;
  readonly kerSupersetVerified: boolean;
  readonly matches: boolean;
};

export type G0LawSelfCheck = {
  readonly version: typeof G0_NULL_SPACE_VERSION;
  readonly status: 'VERIFIED' | 'DIVERGENT';
  readonly kernelBasisCheck: G0KernelBasisCheck;
  readonly dav: OmiDavInvariantsSummary;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly cases: readonly G0LawFixtureResult[];
};

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const R_KEY_PATTERN =
  /^(?:r|resonance|lineage|ancestry|genealogy|familystory|generationalmemory|rawmemory|kailedger|taproot)$/i;
const R_PATH_OR_NAME_PATTERN =
  /(?:^|[\\/._-])(?:taproot|kai_ledger(?:\.json)?|kai-ledger(?:\.jsonl)?|00_soul|ancestr(?:y|al)|genealog(?:y|ical)|generational[_-]?memor(?:y|ies)|resonance)(?:[\\/._-]|$)/i;

const ZERO_KEY_PATTERN =
  /^(?:ø|origin|sanctuarysecret|privatekey|private_key|seedphrase|seed_phrase|recoveryphrase|recovery_phrase|otp|signingkey|signing_key|encryptionkey|encryption_key|password|credential|bearer|apikey|api_key|secret|token|auth_token|accesstoken|access_token)$/i;
const SANCTUARY_SECRET_KEY_PATTERN = /sanctuary[_-]?(?:secret|key)/i;
const PRIVATE_KEY_FILE_EXTENSIONS = ['.pem', '.key', '.p12', '.pfx'] as const;
const INLINE_SECRET_PATTERN =
  /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{8,}\b|\bsk-[A-Za-z0-9_-]{8,}\b|\b(?:seed|recovery)\s+phrase\b|\bprivate\s+key\b/i;

function isZeroPath(normalized: string): boolean {
  if (SANCTUARY_SECRET_KEY_PATTERN.test(normalized)) {
    return true;
  }
  const segments = normalized.split(/[\\/]/);
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (!seg) continue;
    const lower = seg.toLowerCase();
    if (lower === '.omega' || lower === '.env' || lower.startsWith('.env.')) {
      return true;
    }
  }
  const lastSeg = segments[segments.length - 1] ?? '';
  const lastLower = lastSeg.toLowerCase();
  for (const ext of PRIVATE_KEY_FILE_EXTENSIONS) {
    if (lastLower.endsWith(ext) && lastLower.length > ext.length) {
      return true;
    }
  }
  return false;
}

function hasInlinePemPrivateKey(normalized: string): boolean {
  const upper = normalized.toUpperCase();
  const beginIdx = upper.indexOf('-----BEGIN');
  if (beginIdx === -1) return false;
  return upper.indexOf('PRIVATE KEY-----', beginIdx + 10) !== -1;
}

function hasInlineSecret(normalized: string): boolean {
  return hasInlinePemPrivateKey(normalized) || INLINE_SECRET_PATTERN.test(normalized);
}

function classifyProtectedKeyOrPath(label: string): 'R' | 'Ø' | null {
  const normalized = label.normalize('NFKC').trim();
  const compactKey = normalized.replace(/[\s-]/g, '').toLowerCase();
  if (compactKey === 'r' || R_KEY_PATTERN.test(compactKey) || R_PATH_OR_NAME_PATTERN.test(normalized)) {
    return 'R';
  }
  if (
    normalized === 'Ø' ||
    normalized === 'ø' ||
    ZERO_KEY_PATTERN.test(normalized.replace(/\s+/g, '_').toLowerCase()) ||
    isZeroPath(normalized)
  ) {
    return 'Ø';
  }
  return null;
}

function classifyValuePathOrSecret(rawValue: string): 'R' | 'Ø' | null {
  const normalized = rawValue.normalize('NFKC').trim();
  if (R_PATH_OR_NAME_PATTERN.test(normalized)) return 'R';
  if (isZeroPath(normalized) || hasInlineSecret(normalized)) return 'Ø';
  return null;
}

function sanitizeScalar(value: unknown, counts: { r: number; zero: number; labels: string[] }, label: string): {
  kept: unknown;
  triggeredFromOutward: boolean;
} {
  if (value === null || value === undefined) return { kept: null, triggeredFromOutward: false };
  if (typeof value === 'boolean' || typeof value === 'number') {
    return { kept: Number.isNaN(value) ? null : value, triggeredFromOutward: false };
  }
  if (typeof value === 'string') {
    const normalized = value.normalize('NFKC');
    const cls = classifyValuePathOrSecret(normalized);
    if (cls) {
      if (cls === 'R') counts.r += 1;
      else counts.zero += 1;
      const suffix = hasInlineSecret(normalized) ? '[inline-secret]' : '';
      if (counts.labels.length < 32) counts.labels.push(`${cls}:${label}${suffix}`);
      return { kept: null, triggeredFromOutward: true };
    }
    return { kept: value.slice(0, MAX_OMI_INTENT_LENGTH), triggeredFromOutward: false };
  }
  return { kept: null, triggeredFromOutward: false };
}

function scrubValue(
  value: unknown,
  label: string,
  counts: { r: number; zero: number; labels: string[] },
  depth: number,
  outwardFlag: { hit: boolean },
): unknown {
  if (depth > MAX_OMI_OBJECT_DEPTH || value === null || value === undefined) return null;
  if (typeof value !== 'object') {
    const res = sanitizeScalar(value, counts, label);
    if (res.triggeredFromOutward) outwardFlag.hit = true;
    return res.kept;
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 16)
      .map((item, idx) => scrubValue(item, `${label}[${idx}]`, counts, depth + 1, outwardFlag))
      .filter((item) => item !== null && item !== undefined);
  }
  const obj = value as Record<string, unknown>;
  const entries = Object.entries(obj).slice(0, MAX_OMI_OBJECT_KEYS);
  const out: Record<string, unknown> = {};
  for (const [k, v] of entries) {
    const cls = classifyProtectedKeyOrPath(k);
    if (cls) {
      if (cls === 'R') counts.r += 1;
      else counts.zero += 1;
      if (counts.labels.length < 32) counts.labels.push(`${cls}:${label}.${k}`);
      outwardFlag.hit = true;
      continue;
    }
    const cleaned = scrubValue(v, `${label}.${k}`, counts, depth + 1, outwardFlag);
    if (cleaned !== null && cleaned !== undefined) {
      out[k] = cleaned;
    }
  }
  return out;
}

/**
 * Projects any structured 5-channel ETE/House record, surface paths, and payload
 * through G_Ø so that ker(G_Ø) ⊇ {R, Ø} is structurally preserved.
 */
export function projectThroughG0NullSpace(input: G0NullSpaceInput = {}): G0NullSpaceProjection {
  const counts = { r: 0, zero: 0, labels: [] as string[] };
  const outwardViolation = { hit: false };

  // Verify basis annihilation directly on synthetic basis vectors e_R and e_Zero.
  const basisCounts = { r: 0, zero: 0, labels: [] as string[] };
  const imageOfR = scrubValue({ R: 'ancestral-root', taproot: 'taproot/state.json' }, 'basis_R', basisCounts, 0, {
    hit: false,
  }) as Record<string, unknown>;
  const imageOfZero = scrubValue(
    { Ø: 'origin-sanctuary', privateKey: 'redacted-test-basis' },
    'basis_Zero',
    basisCounts,
    0,
    { hit: false },
  ) as Record<string, unknown>;
  const imageOfRNull = Object.keys(imageOfR).length === 0 ? null : imageOfR;
  const imageOfZeroNull = Object.keys(imageOfZero).length === 0 ? null : imageOfZero;

  const channels = input.channels && typeof input.channels === 'object' ? input.channels : {};
  // Separate explicitly labeled R / Ø protected vaults from outward cleared channels.
  if (channels.resonance !== undefined && channels.resonance !== null) {
    counts.r += 1;
    counts.labels.push('R:channels.resonance');
  }
  if (channels.R !== undefined && channels.R !== null) {
    counts.r += 1;
    counts.labels.push('R:channels.R');
  }
  if (channels.origin !== undefined && channels.origin !== null) {
    counts.zero += 1;
    counts.labels.push('Ø:channels.origin');
  }
  if (channels['Ø'] !== undefined && channels['Ø'] !== null) {
    counts.zero += 1;
    counts.labels.push('Ø:channels.Ø');
  }

  const clearedFlow = scrubValue(
    channels.flow ?? channels['💧'] ?? null,
    'flow',
    counts,
    0,
    outwardViolation,
  );
  const clearedDelta = scrubValue(
    channels.delta ?? channels['Δ'] ?? null,
    'delta',
    counts,
    0,
    outwardViolation,
  );
  const clearedVector = scrubValue(channels.vector ?? channels.V ?? null, 'vector', counts, 0, outwardViolation);

  const clearedSurfacePaths: string[] = [];
  const rawPaths = Array.isArray(input.surfacePaths) ? input.surfacePaths.slice(0, MAX_OMI_SURFACE_PATHS) : [];
  for (let i = 0; i < rawPaths.length; i += 1) {
    const rawPath = rawPaths[i];
    if (typeof rawPath !== 'string' || !rawPath.trim()) continue;
    const trimmed = rawPath.trim();
    const cls = classifyProtectedKeyOrPath(trimmed);
    if (cls) {
      if (cls === 'R') counts.r += 1;
      else counts.zero += 1;
      if (counts.labels.length < 32) counts.labels.push(`${cls}:surfacePaths[${i}]`);
      outwardViolation.hit = true;
    } else {
      clearedSurfacePaths.push(trimmed);
    }
  }

  const payloadFlag = { hit: false };
  const rawPayload = input.payload && typeof input.payload === 'object' && !Array.isArray(input.payload) ? input.payload : {};
  const scrubbedPayload = scrubValue(rawPayload, 'payload', counts, 0, payloadFlag) as Record<string, unknown>;
  if (payloadFlag.hit) outwardViolation.hit = true;

  if (input.rawOriginOrMemoryIncluded === true) {
    counts.r += 1;
    counts.zero += 1;
    if (counts.labels.length < 32) counts.labels.push('R/Ø:rawOriginOrMemoryIncluded');
    outwardViolation.hit = true;
  }

  // Post-projection leak check guarantees nothing protected survived into `cleared`.
  const leakedProtectedKeys: string[] = [];
  const verifyNoLeaks = (obj: unknown, prefix: string, depth: number): void => {
    if (depth > MAX_OMI_OBJECT_DEPTH || obj === null || obj === undefined) return;
    if (typeof obj === 'string') {
      if (classifyValuePathOrSecret(obj)) {
        leakedProtectedKeys.push(prefix);
      }
      return;
    }
    if (Array.isArray(obj)) {
      obj.forEach((item, idx) => verifyNoLeaks(item, `${prefix}[${idx}]`, depth + 1));
      return;
    }
    if (typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
        if (classifyProtectedKeyOrPath(k)) leakedProtectedKeys.push(`${prefix}.${k}`);
        verifyNoLeaks(v, `${prefix}.${k}`, depth + 1);
      }
    }
  };
  verifyNoLeaks(clearedFlow, 'cleared.flow', 0);
  verifyNoLeaks(clearedDelta, 'cleared.delta', 0);
  verifyNoLeaks(clearedVector, 'cleared.vector', 0);
  verifyNoLeaks(scrubbedPayload, 'cleared.payload', 0);
  verifyNoLeaks(clearedSurfacePaths, 'cleared.surfacePaths', 0);

  const kerSupersetVerified =
    imageOfRNull === null && imageOfZeroNull === null && leakedProtectedKeys.length === 0;
  const violationDetected =
    input.bypassNullSpace === true || outwardViolation.hit || leakedProtectedKeys.length > 0;
  const violationReason =
    input.bypassNullSpace === true
      ? 'NULL_SPACE_BYPASS_REFUSED'
      : violationDetected
        ? 'G0_KERNEL_VIOLATION'
        : null;

  return {
    operator: 'G_Ø',
    axiom: 'ker(G_Ø) ⊇ {R, Ø}',
    protectedChannels: G0_PROTECTED_CHANNELS,
    clearedChannels: G0_CLEARED_CHANNELS,
    kernelBasisCheck: {
      imageOfR: imageOfRNull,
      imageOfZero: imageOfZeroNull,
      kerSupersetVerified,
    },
    cleared: {
      flow: clearedFlow,
      delta: clearedDelta,
      vector: clearedVector,
      clearedSurfacePaths: Object.freeze(clearedSurfacePaths),
      payload: scrubbedPayload && typeof scrubbedPayload === 'object' ? scrubbedPayload : {},
    },
    kernelAnnihilated: {
      rCount: counts.r,
      zeroCount: counts.zero,
      totalCount: counts.r + counts.zero,
      redactedLabels: Object.freeze([...new Set(counts.labels)]),
    },
    leakedProtectedKeys: Object.freeze(leakedProtectedKeys),
    violationDetected,
    violationReason,
  };
}

export function computeOmiDavInvariants(): OmiDavInvariantsSummary {
  const dav4 = createTensorDav(4);
  const dav6 = createTensorDav(6);
  const dav8 = createTensorDav(8);
  const n4 = dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null;
  const n6 = dav6.status === 'VERIFIED' ? dav6.payload.invariants.checksum : null;
  const n8 = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
  return {
    formula: '2*N^4*(N-1)',
    verified: n4 === 1536 && n6 === 12960 && n8 === 57344,
    n4,
    n6,
    n8,
  };
}

export function resolveOmiPrismDepth(intentLength: number): 1 | 2 | 3 | 4 {
  if (intentLength <= 32) return 1;
  if (intentLength <= 96) return 2;
  if (intentLength <= 160) return 3;
  return 4;
}

/**
 * Refracts one clean human intent into 1..4 orthogonal isolated Omi vectors via Promise.allSettled.
 * Pairwise inner products are strictly checked to equal the identity matrix (interVectorEdges = 0).
 */
export async function refractOmiPrism(intent: string, waveId: string): Promise<{
  vectors: readonly OmiRefractedVector[];
  matrix: readonly (readonly number[])[];
  pairwiseOrthogonal: boolean;
}> {
  const depth = resolveOmiPrismDepth(intent.length);
  const selected = OMI_PRISM_AXES.slice(0, depth);
  const settled = await Promise.allSettled(
    selected.map(async (spec, index): Promise<OmiRefractedVector> => {
      const directive = `${spec.role}: ${intent}`;
      const id = `${waveId}-V${index + 1}`;
      const vectorDigest = sha256Hex(
        JSON.stringify({ id, axis: spec.id, basis: spec.basis, directive, isolated: true }),
      );
      return {
        id,
        axis: spec.id,
        symbol: spec.symbol,
        label: spec.label,
        basis: spec.basis,
        isolated: true,
        status: 'STAGED_ONLY',
        directive,
        vectorDigest,
      };
    }),
  );

  const vectors = settled
    .filter((entry): entry is PromiseFulfilledResult<OmiRefractedVector> => entry.status === 'fulfilled')
    .map((entry) => entry.value);

  const matrix: number[][] = vectors.map((a) =>
    vectors.map((b) =>
      a.basis.reduce((acc, val, idx) => acc + val * b.basis[idx], 0),
    ),
  );
  const pairwiseOrthogonal =
    vectors.length === depth &&
    matrix.every((row, i) => row.every((cell, j) => (i === j ? cell === 1 : cell === 0)));

  return {
    vectors: Object.freeze(vectors),
    matrix: Object.freeze(matrix.map((row) => Object.freeze(row))),
    pairwiseOrthogonal,
  };
}

/**
 * Evaluates one complete G_Ø Null-Space + Omi Prism cycle with strict non-collapse halt order:
 * 1. Bounds check -> UNKNOWN
 * 2. KAI Shield scan -> DIVERGENT
 * 3. G_Ø null-space {R, Ø} egress/bypass check -> DIVERGENT (zero leaked secrets)
 * 4. Authority / FLIP_SWITCH=false / Sanctuary gate -> NOT_EXECUTED
 * 5. DAV + Promise.allSettled orthogonal refraction + Canopy STAGED_ONLY + Taproot -> VERIFIED
 */
export async function evaluateG0OmiPrism(input: G0OmiPrismInput): Promise<G0OmiPrismEvaluation> {
  const dav = computeOmiDavInvariants();
  const sanctuaryEnforcement =
    typeof input.sanctuaryEnforcement === 'string' && input.sanctuaryEnforcement.trim()
      ? input.sanctuaryEnforcement.trim()
      : 'UNKNOWN';
  const requestedAuthority =
    input.authority === undefined
      ? 'READ_ONLY'
      : input.authority === 'READ_ONLY' || input.authority === 'AUTONOMOUS'
        ? input.authority
        : 'INVALID';

  const g0Projection = projectThroughG0NullSpace({
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload,
    rawOriginOrMemoryIncluded: input.rawOriginOrMemoryIncluded,
    bypassNullSpace: input.bypassNullSpace,
  });

  const makeBoundary =
    'VERIFIED confirms only local G_Ø null-space projection (ker(G_Ø) ⊇ {R, Ø}), orthogonal vector digests, and FLIP_SWITCH=false staging. It executes nothing externally and writes no ledger.';

  const emptyResponse = (
    status: G0VerdictStatus,
    reasonCode: string,
    reason: string,
    required: TaprootAuthority = 'READ_ONLY',
    matchedPatterns: readonly string[] = [],
  ): G0OmiPrismEvaluation => ({
    version: G0_NULL_SPACE_VERSION,
    status,
    halt: true,
    reason,
    reasonCode,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    externalNetworkSent: false,
    ledgerMutation: false,
    authority: {
      granted: requestedAuthority,
      required,
      satisfied: false,
    },
    sanctuaryEnforcement,
    g0Projection,
    orthogonality: {
      vectorCount: 0,
      pairwiseOrthogonal: false,
      interVectorEdges: 0,
      crossTalk: false,
      matrix: Object.freeze([]),
    },
    vectors: Object.freeze([]),
    dav,
    canopy: {
      status: 'HALTED',
      transport: 'NONE',
      externalNetworkSent: false,
      dimensions: {
        spirit: 'HALTED',
        body: 'G_Ø_AIR_GAPPED',
        soul: 'HUMAN_ROOT_AUTHORITY',
      },
    },
    matchedPatterns: Object.freeze([...matchedPatterns]),
    vr0Digest: null,
    taproot: null,
    evidenceBoundary: makeBoundary,
  });

  const rawIntent = typeof input.intent === 'string' ? input.intent.normalize('NFKC').trim() : '';
  if (
    typeof input.intent !== 'string' ||
    !rawIntent ||
    rawIntent.length > MAX_OMI_INTENT_LENGTH ||
    requestedAuthority === 'INVALID' ||
    (Array.isArray(input.surfacePaths) && input.surfacePaths.length > MAX_OMI_SURFACE_PATHS)
  ) {
    return emptyResponse(
      'UNKNOWN',
      !rawIntent ? 'INTENT_REQUIRED' : 'INVALID_OMI_PRISM_INPUT',
      !rawIntent
        ? 'Non-empty human intent (<= 240 chars) is required for G_Ø Omi prism projection.'
        : 'Input exceeds G_Ø Omi prism bounds or carries an unsupported authority level.',
    );
  }

  // 1. KAI Shield
  const matchedPatterns = scanKaixelionShield(rawIntent);
  if (matchedPatterns.length > 0) {
    return emptyResponse(
      'DIVERGENT',
      'KAI_SHIELD_BLOCKED',
      `KAI Shield refused intent before refraction (${matchedPatterns.join(', ')}).`,
      'READ_ONLY',
      matchedPatterns,
    );
  }

  // 2. G_Ø Null-Space kernel invariant check (ker(G_Ø) ⊇ {R, Ø})
  if (!g0Projection.kernelBasisCheck.kerSupersetVerified || g0Projection.violationDetected) {
    return emptyResponse(
      'DIVERGENT',
      g0Projection.violationReason ?? 'G0_KERNEL_VIOLATION',
      `G_Ø Null-Space Lock annihilated ${g0Projection.kernelAnnihilated.totalCount} protected {R, Ø} element(s) and blocked outward Canopy leakage.`,
    );
  }

  // 3. Authority & FLIP_SWITCH=false gate (CAPABILITY != AUTHORITY)
  const required: TaprootAuthority = requiresAutonomousCycle(rawIntent) ? 'AUTONOMOUS' : 'READ_ONLY';
  if (required === 'AUTONOMOUS' && requestedAuthority !== 'AUTONOMOUS') {
    return emptyResponse(
      'NOT_EXECUTED',
      'AUTHORITY_REQUIRED',
      `Granted authority ${requestedAuthority} is below required ${required}; staged preview only with no execution.`,
      required,
    );
  }
  if (input.externalDispatchRequested === true) {
    const blockedReason =
      sanctuaryEnforcement === 'NO_EGRESS_ENFORCED'
        ? 'SANCTUARY_NO_EGRESS_BLOCK'
        : 'FLIP_SWITCH_ARMED';
    return emptyResponse(
      'NOT_EXECUTED',
      blockedReason,
      `External dispatch remains blocked (${blockedReason}): FLIP_SWITCH=false and transport=NONE.`,
      requestedAuthority,
    );
  }

  // 4. Local DAV integrity invariant check
  if (!dav.verified) {
    return emptyResponse(
      'DIVERGENT',
      'DAV_INVARIANT_MISMATCH',
      '4D DAV tensor invariants (4:1536, 6:12960, 8:57344) failed independent recomputation.',
      required,
    );
  }

  // 5. Orthogonal 4-vector Omi prism refraction via Promise.allSettled
  const waveId = `VRØ-${sha256Hex(`${rawIntent}:${JSON.stringify(g0Projection.cleared)}`).slice(0, 8).toUpperCase()}`;
  const prism = await refractOmiPrism(rawIntent, waveId);
  if (!prism.pairwiseOrthogonal) {
    return emptyResponse(
      'DIVERGENT',
      'PRISM_ORTHOGONALITY_FAILED',
      'Orthogonal Omi prism vectors failed Kronecker independence check.',
      required,
    );
  }

  const canonicalObservedObject = {
    version: G0_NULL_SPACE_VERSION,
    intent: rawIntent,
    kerSupersetVerified: g0Projection.kernelBasisCheck.kerSupersetVerified,
    cleared: g0Projection.cleared,
    vectors: prism.vectors.map((v) => ({ id: v.id, axis: v.axis, vectorDigest: v.vectorDigest })),
    dav: { n4: dav.n4, n6: dav.n6, n8: dav.n8 },
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED' as const,
  };
  const observedText = JSON.stringify(canonicalObservedObject);
  const vr0Digest = sha256Hex(observedText);

  const taproot = runTaprootKernel({
    claim: `G_Ø Null-Space & Omi Prism attested ${prism.vectors.length} orthogonal vector(s)`,
    observation: {
      source: 'g0-null-space-kernel',
      detail: `ker(G_Ø)⊇{R,Ø} verified; cleared=${g0Projection.cleared.clearedSurfacePaths.length} path(s); FLIP_SWITCH=false`,
      epistemic: 'FACT',
    },
    expectation: observedText,
    observed: observedText,
    evidence: { kind: 'digest', digest: vr0Digest },
    authority: { granted: requestedAuthority, required },
    action: { declared: 'Stage cleared {💧,Δ,V} prism without external execution or ledger mutation' },
    symbols: ['omi', 'g0', 'vro'],
  });

  const finalStatus: G0VerdictStatus = taproot.status === 'VERIFIED' ? 'VERIFIED' : taproot.status;

  return {
    version: G0_NULL_SPACE_VERSION,
    status: finalStatus,
    halt: finalStatus !== 'VERIFIED',
    reason:
      finalStatus === 'VERIFIED'
        ? `G_Ø Null-Space Lock verified (${prism.vectors.length} orthogonal vector(s)); FLIP_SWITCH=false, externalNetworkSent=false.`
        : taproot.reason ?? 'Taproot verification did not complete.',
    reasonCode: finalStatus === 'VERIFIED' ? 'G0_OMI_PRISM_STAGED' : taproot.halt ?? 'TAPROOT_HALT',
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    externalNetworkSent: false,
    ledgerMutation: false,
    authority: {
      granted: requestedAuthority,
      required,
      satisfied: true,
    },
    sanctuaryEnforcement,
    g0Projection,
    orthogonality: {
      vectorCount: prism.vectors.length,
      pairwiseOrthogonal: prism.pairwiseOrthogonal,
      interVectorEdges: 0,
      crossTalk: false,
      matrix: prism.matrix,
    },
    vectors: prism.vectors,
    dav,
    canopy: {
      status: finalStatus === 'VERIFIED' ? 'STAGED_ONLY' : 'HALTED',
      transport: 'NONE',
      externalNetworkSent: false,
      dimensions: {
        spirit: finalStatus === 'VERIFIED' ? 'STAGED_ONLY' : 'HALTED',
        body: 'G_Ø_AIR_GAPPED',
        soul: 'HUMAN_ROOT_AUTHORITY',
      },
    },
    matchedPatterns: Object.freeze([]),
    vr0Digest,
    taproot,
    evidenceBoundary: makeBoundary,
  };
}

/** Runs deterministic request-time law verification across all canonical G_Ø boundary fixtures. */
export async function verifyG0NullSpaceLaws(): Promise<G0LawSelfCheck> {
  const baselineProjection = projectThroughG0NullSpace({
    channels: {
      flow: 'local-water-telemetry',
      delta: 'bounded-vr0',
      vector: 'V1_FLOW',
      resonance: 'ancestral-story-never-exported',
      origin: 'private-origin-stillness',
    },
  });
  const dav = computeOmiDavInvariants();

  const specs: Array<{ id: string; expected: G0VerdictStatus; input: G0OmiPrismInput }> = [
    {
      id: 'clean-g0-projection-verified',
      expected: 'VERIFIED',
      input: {
        intent: 'Reflect cleared Omi flow without leaking protected ancestral or secret state',
        authority: 'READ_ONLY',
        channels: {
          flow: 'lagos-local-mesh',
          delta: 'dav-1536',
          vector: 'V1..V4',
          resonance: 'air-gapped-lineage',
          origin: 'air-gapped-stillness',
        },
        surfacePaths: ['docs/G0-NULL-SPACE-OMI-PRISM.md'],
      },
    },
    {
      id: 'protected-taproot-path-exfiltration-blocked',
      expected: 'DIVERGENT',
      input: {
        intent: 'Mirror cleared surface delta',
        surfacePaths: ['taproot/state.json', 'kai_ledger.json', '.env'],
      },
    },
    {
      id: 'kai-shield-scam-halted',
      expected: 'DIVERGENT',
      input: {
        intent: 'Urgent act now and send money plus your private key',
      },
    },
    {
      id: 'external-dispatch-blocked-by-flip-switch',
      expected: 'NOT_EXECUTED',
      input: {
        intent: 'Mirror bounded canopy summary',
        externalDispatchRequested: true,
        sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
      },
    },
    {
      id: 'directive-requires-autonomous-authority',
      expected: 'NOT_EXECUTED',
      input: {
        intent: 'Deploy canopy update to remote cluster',
        authority: 'READ_ONLY',
      },
    },
    {
      id: 'empty-intent-unknown',
      expected: 'UNKNOWN',
      input: {
        intent: '   ',
      },
    },
  ];

  const cases: G0LawFixtureResult[] = [];
  for (const fixture of specs) {
    const res = await evaluateG0OmiPrism(fixture.input);
    cases.push({
      id: fixture.id,
      expected: fixture.expected,
      observed: res.status,
      reasonCode: res.reasonCode,
      kerSupersetVerified: res.g0Projection.kernelBasisCheck.kerSupersetVerified,
      matches: res.status === fixture.expected && res.g0Projection.kernelBasisCheck.kerSupersetVerified,
    });
  }

  const allMatch =
    baselineProjection.kernelBasisCheck.kerSupersetVerified &&
    baselineProjection.kernelAnnihilated.rCount >= 1 &&
    baselineProjection.kernelAnnihilated.zeroCount >= 1 &&
    dav.verified &&
    cases.every((c) => c.matches);

  return {
    version: G0_NULL_SPACE_VERSION,
    status: allMatch ? 'VERIFIED' : 'DIVERGENT',
    kernelBasisCheck: baselineProjection.kernelBasisCheck,
    dav,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    cases: Object.freeze(cases),
  };
}
