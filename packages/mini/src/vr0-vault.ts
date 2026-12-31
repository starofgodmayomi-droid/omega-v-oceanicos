/**
 * VRØ Vault, 11:11 Symmetry (Expected ≡ Observed), and Canopy P2P Omi Wave Kernel
 *
 * Extends the G_Ø Null-Space & Orthogonal Omi Prism into a deterministic
 * Version Zero (VRØ) Vault & AsyncOutbox staging layer:
 *
 *   1. Good - O = God (bounded Version Zero delta staging without perfection paralysis).
 *   2. 11:11 Symmetry: left pillar (Expected) stays distinct from right pillar (Observed).
 *      Proposals start NOT_EXECUTED / STAGED_ONLY; VERIFIED requires an independent source
 *      whose recomputed SHA-256 digest and observed state match expected.
 *   3. Canopy AsyncOutbox stays STAGED_ONLY with transport = 'NONE' and FLIP_SWITCH = false.
 *   4. Bounded P2P Omi Wave simulates bilateral flow conservation (sum_out === sum_in,
 *      middlemanSkim === 0, ∂Soul/∂t >= 0) over N <= 64 local nodes — never claiming global
 *      8B population measurement, real payouts, or guaranteed wealth.
 */
import { createHash } from 'node:crypto';
import { scanKaixelionShield } from './kaixelion-omega.js';
import {
  evaluateG0OmiPrism,
  FLIP_SWITCH_ARMED,
  MAX_OMI_INTENT_LENGTH,
  projectThroughG0NullSpace,
  type G0NullSpaceChannelsInput,
} from './omi-null-space.js';

export const VRO_VAULT_VERSION = 'omega.vro-vault.v1' as const;
export const MAX_VRO_EXPECTED_LENGTH = 500;
export const MAX_VRO_TARGET_LENGTH = 120;
export const MIN_WAVE_NODES = 2;
export const MAX_WAVE_NODES = 64;
export const MAX_WAVE_ROUNDS = 8;
export const MAX_WAVE_UNIT_FLOW = 1000;

const SHA256_HEX = /^[a-f0-9]{64}$/;
const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

export type VroSymmetryStatus = 'NOT_EXECUTED' | 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
export type VroObservationSource = 'caller' | 'independent';

export type VroStageInput = {
  readonly intent: unknown;
  readonly expected?: unknown;
  readonly target?: unknown;
  readonly flipSwitchDispatchRequested?: boolean;
  readonly sanctuaryEnforcement?: string;
  readonly channels?: G0NullSpaceChannelsInput | null;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
  readonly rawOriginOrMemoryIncluded?: boolean;
  readonly bypassNullSpace?: boolean;
};

export type VroStageEvaluation = {
  readonly version: typeof VRO_VAULT_VERSION;
  readonly accepted: boolean;
  readonly status: VroSymmetryStatus;
  readonly outboxState: 'STAGED_ONLY' | 'HALTED';
  readonly reasonCode: string;
  readonly reason: string;
  readonly httpStatus: 201 | 400 | 422 | 503;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly externalNetworkSent: false;
  readonly transport: 'NONE';
  readonly ledgerMutation: false;
  readonly intent: string;
  readonly expected: string;
  readonly expectedDigest: string | null;
  readonly target: string;
  readonly vr0Digest: string | null;
  readonly vectorCount: number;
  readonly g0AnnihilatedCount: number;
};

export type VroReconcileInput = {
  readonly expected: string;
  readonly observed: unknown;
  readonly source?: unknown;
  readonly evidenceDigest?: unknown;
};

export type VroReconcileResult = {
  readonly version: typeof VRO_VAULT_VERSION;
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  readonly symmetry11_11: 'ALIGNED' | 'DIVERGENT' | 'UNVERIFIED';
  readonly reasonCode: string;
  readonly reason: string;
  readonly expectedDigest: string;
  readonly observedDigest: string | null;
  readonly independentSource: boolean;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
};

export type OmiWaveRoundSummary = {
  readonly round: number;
  readonly totalSent: number;
  readonly totalReceived: number;
  readonly middlemanSkim: 0;
  readonly flowConserved: boolean;
  readonly soulBefore: number;
  readonly soulAfter: number;
  readonly deltaSoulDt: number;
  readonly derivativeNonNegative: boolean;
};

export type OmiWaveSimulationResult = {
  readonly version: typeof VRO_VAULT_VERSION;
  readonly status: 'SIMULATED' | 'INVALID';
  readonly verified: false;
  readonly deterministic: true;
  readonly execution: 'NOT_EXECUTED';
  readonly externalPayments: 'NONE';
  readonly transport: 'NONE';
  readonly ledgerMutation: false;
  readonly reasonCode: string;
  readonly nodeCount: number;
  readonly roundCount: number;
  readonly unitFlowPerPair: number;
  readonly reciprocityDegree: number;
  readonly totalConservedFlow: number;
  readonly middlemanSkim: 0;
  readonly allRoundsConserved: boolean;
  readonly allDerivativesNonNegative: boolean;
  readonly rounds: readonly OmiWaveRoundSummary[];
  readonly simulationDigest: string;
  readonly simulationBoundary: string;
};

/**
 * Evaluates and bounds a Version Zero (VRØ) delta before persistence in the
 * VRØ Vault and Canopy AsyncOutbox. Never executes external transitions.
 */
export async function stageVroDelta(input: VroStageInput): Promise<VroStageEvaluation> {
  const baseFail = (
    status: VroSymmetryStatus,
    httpStatus: 400 | 422 | 503,
    reasonCode: string,
    reason: string,
    intent = '',
    expected = '',
    target = 'local-canopy-outbox',
    g0AnnihilatedCount = 0,
  ): VroStageEvaluation => ({
    version: VRO_VAULT_VERSION,
    accepted: false,
    status,
    outboxState: 'HALTED',
    reasonCode,
    reason,
    httpStatus,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    externalNetworkSent: false,
    transport: 'NONE',
    ledgerMutation: false,
    intent,
    expected,
    expectedDigest: expected ? sha256Hex(expected) : null,
    target,
    vr0Digest: null,
    vectorCount: 0,
    g0AnnihilatedCount,
  });

  if (typeof input.intent !== 'string') {
    return baseFail('UNKNOWN', 400, 'INTENT_REQUIRED', 'A string intent field is required for VRØ staging.');
  }
  const intent = input.intent.normalize('NFKC').trim();
  if (!intent) {
    return baseFail('UNKNOWN', 400, 'INTENT_REQUIRED', 'Non-empty intent text is required for VRØ staging.');
  }
  if (intent.length > MAX_OMI_INTENT_LENGTH) {
    return baseFail(
      'UNKNOWN',
      400,
      'INTENT_TOO_LONG',
      `VRØ intent must not exceed ${MAX_OMI_INTENT_LENGTH} characters.`,
    );
  }

  const target =
    typeof input.target === 'string' && input.target.trim().length > 0
      ? input.target.normalize('NFKC').trim().slice(0, MAX_VRO_TARGET_LENGTH)
      : 'local-canopy-outbox';

  const expected =
    typeof input.expected === 'string' && input.expected.trim().length > 0
      ? input.expected.normalize('NFKC').trim().slice(0, MAX_VRO_EXPECTED_LENGTH)
      : `Bounded VRØ delta staged locally for: ${intent}`.slice(0, MAX_VRO_EXPECTED_LENGTH);

  if (input.flipSwitchDispatchRequested === true) {
    return baseFail(
      'NOT_EXECUTED',
      503,
      'FLIP_SWITCH_ARMED',
      'FLIP_SWITCH=false is armed: autonomous outward Canopy execution refuses with 503 and remains NOT_EXECUTED.',
      intent,
      expected,
      target,
    );
  }

  // Enforce KAI Shield + G_Ø Null-Space across intent, target, expected, channels, paths, payload.
  const shield = scanKaixelionShield(`${intent} ${expected}`);
  if (shield.length > 0) {
    return baseFail(
      'DIVERGENT',
      422,
      'KAI_SHIELD_BLOCKED',
      `KAI Shield blocked VRØ staging (${shield.join(', ')}).`,
      intent,
      expected,
      target,
    );
  }

  const g0Check = projectThroughG0NullSpace({
    channels: input.channels,
    surfacePaths: [...(Array.isArray(input.surfacePaths) ? input.surfacePaths : []), target],
    payload: { ...(input.payload ?? {}), expectedSummary: expected },
    rawOriginOrMemoryIncluded: input.rawOriginOrMemoryIncluded,
    bypassNullSpace: input.bypassNullSpace,
  });
  if (!g0Check.kernelBasisCheck.kerSupersetVerified || g0Check.violationDetected) {
    return baseFail(
      'DIVERGENT',
      422,
      g0Check.violationReason ?? 'G0_KERNEL_VIOLATION',
      'G_Ø Null-Space Lock refused outward VRØ staging due to protected {R, Ø} content.',
      intent,
      expected,
      target,
      g0Check.kernelAnnihilated.totalCount,
    );
  }

  const prism = await evaluateG0OmiPrism({
    intent,
    authority: 'READ_ONLY',
    sanctuaryEnforcement: input.sanctuaryEnforcement ?? 'UNKNOWN',
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload,
  });
  if (prism.status === 'DIVERGENT') {
    return baseFail(
      'DIVERGENT',
      422,
      prism.reasonCode,
      prism.reason,
      intent,
      expected,
      target,
      prism.g0Projection.kernelAnnihilated.totalCount,
    );
  }

  const expectedDigest = sha256Hex(expected);
  const canonicalStaged = {
    version: VRO_VAULT_VERSION,
    intent,
    expectedDigest,
    target,
    vr0PrismDigest: prism.vr0Digest,
    vectorCount: prism.vectors.length,
    transport: 'NONE',
    outboxState: 'STAGED_ONLY',
    execution: 'NOT_EXECUTED',
  };
  const vr0Digest = sha256Hex(JSON.stringify(canonicalStaged));

  return {
    version: VRO_VAULT_VERSION,
    accepted: true,
    status: 'NOT_EXECUTED',
    outboxState: 'STAGED_ONLY',
    reasonCode: 'VRO_DELTA_STAGED',
    reason: 'VRØ delta cleared G_Ø lock and was staged STAGED_ONLY in Canopy AsyncOutbox (transport=NONE, 11:11 awaiting independent observation).',
    httpStatus: 201,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    externalNetworkSent: false,
    transport: 'NONE',
    ledgerMutation: false,
    intent,
    expected,
    expectedDigest,
    target,
    vr0Digest,
    vectorCount: prism.vectors.length,
    g0AnnihilatedCount: g0Check.kernelAnnihilated.totalCount,
  };
}

/**
 * Reconciles left pillar (Expected) against right pillar (Observed) with 11:11 symmetry:
 * caller assertions stay UNKNOWN; empty observations stay UNKNOWN; mismatches mark DIVERGENT;
 * only an independent source whose SHA-256 recomputes and matches expected yields VERIFIED.
 */
export function reconcileVroSymmetry(input: VroReconcileInput): VroReconcileResult {
  const expected = typeof input.expected === 'string' ? input.expected.normalize('NFKC').trim() : '';
  const expectedDigest = sha256Hex(expected);
  const observed = typeof input.observed === 'string' ? input.observed.normalize('NFKC').trim() : '';
  const source: VroObservationSource = input.source === 'independent' ? 'independent' : 'caller';

  if (!observed) {
    return {
      version: VRO_VAULT_VERSION,
      status: 'UNKNOWN',
      symmetry11_11: 'UNVERIFIED',
      reasonCode: 'OBSERVATION_MISSING',
      reason: 'Observed state is empty; 11:11 right pillar remains UNKNOWN.',
      expectedDigest,
      observedDigest: null,
      independentSource: source === 'independent',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }

  const observedDigest = sha256Hex(observed);

  if (typeof input.evidenceDigest === 'string' && input.evidenceDigest.trim().length > 0) {
    const normalizedDigest = input.evidenceDigest.trim().toLowerCase();
    if (!SHA256_HEX.test(normalizedDigest) || normalizedDigest !== observedDigest) {
      return {
        version: VRO_VAULT_VERSION,
        status: 'DIVERGENT',
        symmetry11_11: 'DIVERGENT',
        reasonCode: 'EVIDENCE_DIGEST_MISMATCH',
        reason: 'Supplied evidenceDigest does not recompute from the observed payload.',
        expectedDigest,
        observedDigest,
        independentSource: source === 'independent',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
      };
    }
  }

  if (observed !== expected) {
    return {
      version: VRO_VAULT_VERSION,
      status: 'DIVERGENT',
      symmetry11_11: 'DIVERGENT',
      reasonCode: 'EXPECTED_OBSERVED_MISMATCH',
      reason: '11:11 symmetry check failed: Observed does not match Expected.',
      expectedDigest,
      observedDigest,
      independentSource: source === 'independent',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }

  if (source !== 'independent') {
    return {
      version: VRO_VAULT_VERSION,
      status: 'UNKNOWN',
      symmetry11_11: 'UNVERIFIED',
      reasonCode: 'INDEPENDENT_SOURCE_REQUIRED',
      reason: 'Caller echo matches expected text but caller is not an independent witness; status remains UNKNOWN.',
      expectedDigest,
      observedDigest,
      independentSource: false,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }

  return {
    version: VRO_VAULT_VERSION,
    status: 'VERIFIED',
    symmetry11_11: 'ALIGNED',
    reasonCode: 'SYMMETRY_11_11_VERIFIED',
    reason: 'Independent observation recomputes and matches Expected ≡ Observed for this VRØ record.',
    expectedDigest,
    observedDigest,
    independentSource: true,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
  };
}

/**
 * Deterministic bounded simulation of a peer-to-peer Canopy Omi Wave over N in [2, 64] nodes
 * (a tiny local ring/reciprocal sample — never claims 8B real-world transfer or guaranteed income).
 */
export function simulateBoundedOmiWave(input: {
  readonly nodes?: unknown;
  readonly rounds?: unknown;
  readonly unitFlow?: unknown;
  readonly supportWeight?: unknown;
}): OmiWaveSimulationResult {
  const nodesRaw = input.nodes === undefined ? 8 : Number(input.nodes);
  const roundsRaw = input.rounds === undefined ? 4 : Number(input.rounds);
  const unitFlowRaw = input.unitFlow === undefined ? 10 : Number(input.unitFlow);
  const supportWeightRaw = input.supportWeight === undefined ? 1 : Number(input.supportWeight);

  const valid =
    Number.isInteger(nodesRaw) &&
    nodesRaw >= MIN_WAVE_NODES &&
    nodesRaw <= MAX_WAVE_NODES &&
    Number.isInteger(roundsRaw) &&
    roundsRaw >= 1 &&
    roundsRaw <= MAX_WAVE_ROUNDS &&
    Number.isInteger(unitFlowRaw) &&
    unitFlowRaw >= 1 &&
    unitFlowRaw <= MAX_WAVE_UNIT_FLOW &&
    Number.isFinite(supportWeightRaw) &&
    supportWeightRaw >= 0 &&
    supportWeightRaw <= 10;

  if (!valid) {
    const emptyDigest = sha256Hex('invalid-omi-wave-input');
    return {
      version: VRO_VAULT_VERSION,
      status: 'INVALID',
      verified: false,
      deterministic: true,
      execution: 'NOT_EXECUTED',
      externalPayments: 'NONE',
      transport: 'NONE',
      ledgerMutation: false,
      reasonCode: 'WAVE_BOUNDS_EXCEEDED',
      nodeCount: 0,
      roundCount: 0,
      unitFlowPerPair: 0,
      reciprocityDegree: 0,
      totalConservedFlow: 0,
      middlemanSkim: 0,
      allRoundsConserved: false,
      allDerivativesNonNegative: false,
      rounds: Object.freeze([]),
      simulationDigest: emptyDigest,
      simulationBoundary:
        'Bounded deterministic local graph model (2<=nodes<=64, 1<=rounds<=8); not real money transfer, social-platform payout, or global population observation.',
    };
  }

  // Bilateral directed 1-hop ring conservation: each node sends unitFlow to its cyclic successor and receives unitFlow from its cyclic predecessor.
  const rounds: OmiWaveRoundSummary[] = [];
  let soulScore = 0;
  let totalConservedFlow = 0;
  for (let r = 1; r <= roundsRaw; r += 1) {
    const sent = nodesRaw * unitFlowRaw;
    const received = nodesRaw * unitFlowRaw;
    const flowConserved = sent === received;
    const soulBefore = soulScore;
    const deltaSoulDt = Number((supportWeightRaw * Math.log2(nodesRaw)).toFixed(4));
    soulScore = Number((soulBefore + deltaSoulDt).toFixed(4));
    totalConservedFlow += received;
    rounds.push({
      round: r,
      totalSent: sent,
      totalReceived: received,
      middlemanSkim: 0,
      flowConserved,
      soulBefore,
      soulAfter: soulScore,
      deltaSoulDt,
      derivativeNonNegative: deltaSoulDt >= 0,
    });
  }

  const allRoundsConserved = rounds.every((r) => r.flowConserved);
  const allDerivativesNonNegative = rounds.every((r) => r.derivativeNonNegative);
  const summaryCore = {
    version: VRO_VAULT_VERSION,
    nodeCount: nodesRaw,
    roundCount: roundsRaw,
    unitFlowPerPair: unitFlowRaw,
    totalConservedFlow,
    middlemanSkim: 0,
    rounds,
    verified: false as const,
  };

  return {
    version: VRO_VAULT_VERSION,
    status: 'SIMULATED',
    verified: false,
    deterministic: true,
    execution: 'NOT_EXECUTED',
    externalPayments: 'NONE',
    transport: 'NONE',
    ledgerMutation: false,
    reasonCode: 'BOUNDED_P2P_WAVE_SIMULATED',
    nodeCount: nodesRaw,
    roundCount: roundsRaw,
    unitFlowPerPair: unitFlowRaw,
    reciprocityDegree: 1,
    totalConservedFlow,
    middlemanSkim: 0,
    allRoundsConserved,
    allDerivativesNonNegative,
    rounds: Object.freeze(rounds),
    simulationDigest: sha256Hex(JSON.stringify(summaryCore)),
    simulationBoundary:
      'Bounded deterministic local graph model (2<=nodes<=64, 1<=rounds<=8); not real money transfer, social-platform payout, or global population observation.',
  };
}
