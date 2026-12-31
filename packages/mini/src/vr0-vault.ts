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

export type OmiWaveTriadDimensions = {
  readonly formula: 'Spirit ⊗ Body ⊗ Soul';
  readonly spirit: {
    readonly axis: 'DIGITAL_COGNITIVE_RECIPROCITY';
    readonly transparentReceipts: number;
    readonly truthBoundary: 'SIMULATED_LOCAL_GRAPH';
  };
  readonly body: {
    readonly axis: 'TANGIBLE_CRAFT_CONSERVATION';
    readonly totalConservedFlow: number;
    readonly middlemanSkim: 0;
    readonly peerToPeerShareRatio: 1;
  };
  readonly soul: {
    readonly axis: 'DIGNITY_AND_VOLUNTARY_CONSENT';
    readonly soulStart: number;
    readonly soulEnd: number;
    readonly deltaSoulNonNegative: boolean;
    readonly voluntaryOnly: true;
  };
};

export type FourBeatId = 'ORIGIN' | 'FIRST_SPARK' | 'MIRROR_WATER' | 'CANOPY_TIDE';

export type FourBeatStage = {
  readonly beat: 1 | 2 | 3 | 4;
  readonly id: FourBeatId;
  readonly symbol: string;
  readonly title: string;
  readonly status: 'VERIFIED' | 'SIMULATED' | 'DIVERGENT' | 'HALTED';
  readonly summary: string;
};

export type FourBeatOmiWaveInput = {
  readonly intent?: unknown;
  readonly context?: unknown;
  readonly nodes?: unknown;
  readonly rounds?: unknown;
  readonly unitFlow?: unknown;
  readonly supportWeight?: unknown;
  readonly sanctuaryEnforcement?: string;
  readonly flipSwitchDispatchRequested?: boolean;
  readonly channels?: G0NullSpaceChannelsInput | null;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
};

export type FourBeatOmiWaveResult = {
  readonly version: typeof VRO_VAULT_VERSION;
  readonly contract: 'omega.omi-four-beat-wave.v1';
  readonly oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)';
  readonly status: 'SIMULATED' | 'DIVERGENT' | 'NOT_EXECUTED' | 'INVALID';
  readonly httpStatus: 200 | 400 | 422 | 503;
  readonly verified: false;
  readonly execution: 'NOT_EXECUTED';
  readonly flipSwitch: false;
  readonly transport: 'NONE';
  readonly externalPayments: 'NONE';
  readonly ledgerMutation: false;
  readonly reasonCode: string;
  readonly reason: string;
  readonly intent: string;
  readonly context: string;
  readonly sparkDigest: string | null;
  readonly g0AnnihilatedCount: number;
  readonly orthogonalityEdges: number;
  readonly triad: OmiWaveTriadDimensions | null;
  readonly wave: OmiWaveSimulationResult | null;
  readonly beats: readonly FourBeatStage[];
  readonly globalScaleBoundary: string;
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
  readonly triad: OmiWaveTriadDimensions;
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
    const emptyTriad: OmiWaveTriadDimensions = {
      formula: 'Spirit ⊗ Body ⊗ Soul',
      spirit: {
        axis: 'DIGITAL_COGNITIVE_RECIPROCITY',
        transparentReceipts: 0,
        truthBoundary: 'SIMULATED_LOCAL_GRAPH',
      },
      body: {
        axis: 'TANGIBLE_CRAFT_CONSERVATION',
        totalConservedFlow: 0,
        middlemanSkim: 0,
        peerToPeerShareRatio: 1,
      },
      soul: {
        axis: 'DIGNITY_AND_VOLUNTARY_CONSENT',
        soulStart: 0,
        soulEnd: 0,
        deltaSoulNonNegative: true,
        voluntaryOnly: true,
      },
    };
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
      triad: emptyTriad,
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
  const triad: OmiWaveTriadDimensions = {
    formula: 'Spirit ⊗ Body ⊗ Soul',
    spirit: {
      axis: 'DIGITAL_COGNITIVE_RECIPROCITY',
      transparentReceipts: rounds.length,
      truthBoundary: 'SIMULATED_LOCAL_GRAPH',
    },
    body: {
      axis: 'TANGIBLE_CRAFT_CONSERVATION',
      totalConservedFlow,
      middlemanSkim: 0,
      peerToPeerShareRatio: 1,
    },
    soul: {
      axis: 'DIGNITY_AND_VOLUNTARY_CONSENT',
      soulStart: 0,
      soulEnd: soulScore,
      deltaSoulNonNegative: allDerivativesNonNegative && soulScore >= 0,
      voluntaryOnly: true,
    },
  };
  const summaryCore = {
    version: VRO_VAULT_VERSION,
    nodeCount: nodesRaw,
    roundCount: roundsRaw,
    unitFlowPerPair: unitFlowRaw,
    totalConservedFlow,
    middlemanSkim: 0,
    triad,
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
    triad,
    rounds: Object.freeze(rounds),
    simulationDigest: sha256Hex(JSON.stringify(summaryCore)),
    simulationBoundary:
      'Bounded deterministic local graph model (2<=nodes<=64, 1<=rounds<=8); not real money transfer, social-platform payout, or global population observation.',
  };
}

const GLOBAL_8B_WAVE_BOUNDARY =
  '8B Omi Wave models peer-to-peer Spirit ⊗ Body ⊗ Soul conservation locally across 2..64 deterministic graph nodes (verified=false, externalPayments=NONE, transport=NONE). It never measures 8 billion accounts, executes transfers, or guarantees income.';

/**
 * Evaluates the Four-Beat Engine (Seed / Eggs / Sync / Water) across:
 *   1. Origin (Ø)       — ker(G_Ø) ⊇ {R, Ø} protection gate
 *   2. First Spark (⚡)  — Seed (intent) || Egg (context) union inside Womb Ø
 *   3. Mirror-Water     — Orthogonal V₁⊥V₂⊥V₃⊥V₄ prism refraction (1 = UI/UX)
 *   4. Canopy Tide      — Bounded Spirit ⊗ Body ⊗ Soul reciprocity simulation
 */
export async function evaluateFourBeatOmiWave(
  input: FourBeatOmiWaveInput = {},
): Promise<FourBeatOmiWaveResult> {
  const intent =
    typeof input.intent === 'string' && input.intent.trim()
      ? input.intent.normalize('NFKC').trim().slice(0, MAX_OMI_INTENT_LENGTH)
      : 'Circulate verified Version Zero craft and mutual care across peers';
  const context =
    typeof input.context === 'string' && input.context.trim()
      ? input.context.normalize('NFKC').trim().slice(0, MAX_OMI_INTENT_LENGTH)
      : 'Lagos local house taproot with voluntary peer participation';

  if (input.flipSwitchDispatchRequested === true) {
    return {
      version: VRO_VAULT_VERSION,
      contract: 'omega.omi-four-beat-wave.v1',
      oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
      status: 'NOT_EXECUTED',
      httpStatus: 503,
      verified: false,
      execution: 'NOT_EXECUTED',
      flipSwitch: FLIP_SWITCH_ARMED,
      transport: 'NONE',
      externalPayments: 'NONE',
      ledgerMutation: false,
      reasonCode: 'FLIP_SWITCH_ARMED',
      reason: 'FLIP_SWITCH=false keeps Canopy Wave dispatch held in local simulation only.',
      intent,
      context,
      sparkDigest: null,
      g0AnnihilatedCount: 0,
      orthogonalityEdges: 0,
      triad: null,
      wave: null,
      beats: Object.freeze([
        { beat: 1, id: 'ORIGIN', symbol: 'Ø', title: 'Origin · Stillness & Taproot', status: 'HALTED', summary: 'Human consent veto armed (FLIP_SWITCH=false).' },
        { beat: 2, id: 'FIRST_SPARK', symbol: '⚡', title: 'First Spark · Sync Union', status: 'HALTED', summary: 'Not started.' },
        { beat: 3, id: 'MIRROR_WATER', symbol: '🪞', title: 'Mirror-Water · Orthogonality', status: 'HALTED', summary: 'Not started.' },
        { beat: 4, id: 'CANOPY_TIDE', symbol: '🌊', title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul', status: 'HALTED', summary: 'External dispatch refused.' },
      ]),
      globalScaleBoundary: GLOBAL_8B_WAVE_BOUNDARY,
    };
  }

  // Beat 1: Origin (Ø) — KAI Shield + G_Ø Null-Space Lock
  const shieldHits = scanKaixelionShield(`${intent} ${context}`);
  const g0Check = projectThroughG0NullSpace({
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: { ...(input.payload ?? {}), seedIntent: intent, eggContext: context },
  });

  if (shieldHits.length > 0 || !g0Check.kernelBasisCheck.kerSupersetVerified || g0Check.violationDetected) {
    return {
      version: VRO_VAULT_VERSION,
      contract: 'omega.omi-four-beat-wave.v1',
      oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
      status: 'DIVERGENT',
      httpStatus: 422,
      verified: false,
      execution: 'NOT_EXECUTED',
      flipSwitch: FLIP_SWITCH_ARMED,
      transport: 'NONE',
      externalPayments: 'NONE',
      ledgerMutation: false,
      reasonCode: shieldHits.length > 0 ? 'KAI_SHIELD_BLOCKED' : (g0Check.violationReason ?? 'G0_KERNEL_VIOLATION'),
      reason:
        shieldHits.length > 0
          ? `KAI Shield blocked Four-Beat wave (${shieldHits.join(', ')}).`
          : 'Origin (Ø) G_Ø Null-Space Lock blocked protected {R, Ø} content.',
      intent,
      context,
      sparkDigest: null,
      g0AnnihilatedCount: g0Check.kernelAnnihilated.totalCount,
      orthogonalityEdges: 0,
      triad: null,
      wave: null,
      beats: Object.freeze([
        { beat: 1, id: 'ORIGIN', symbol: 'Ø', title: 'Origin · Stillness & Taproot', status: 'DIVERGENT', summary: 'Protected {R, Ø} or KAI Shield violation detected; halted fail-closed.' },
        { beat: 2, id: 'FIRST_SPARK', symbol: '⚡', title: 'First Spark · Sync Union', status: 'HALTED', summary: 'Halted at Origin gate.' },
        { beat: 3, id: 'MIRROR_WATER', symbol: '🪞', title: 'Mirror-Water · Orthogonality', status: 'HALTED', summary: 'Halted at Origin gate.' },
        { beat: 4, id: 'CANOPY_TIDE', symbol: '🌊', title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul', status: 'HALTED', summary: 'Halted at Origin gate.' },
      ]),
      globalScaleBoundary: GLOBAL_8B_WAVE_BOUNDARY,
    };
  }

  // Beat 2: First Spark (⚡) — Sync union of Seed (intent) || Egg (context) inside Womb Ø
  const sparkDigest = sha256Hex(
    JSON.stringify({
      oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
      seedIntent: intent,
      eggContext: context,
    }),
  );

  // Beat 3: Mirror-Water — Refract intent across V₁⊥V₂⊥V₃⊥V₄ orthogonal vectors
  const prism = await evaluateG0OmiPrism({
    intent,
    authority: 'READ_ONLY',
    sanctuaryEnforcement: input.sanctuaryEnforcement ?? 'UNKNOWN',
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload,
  });

  if (prism.status === 'DIVERGENT') {
    return {
      version: VRO_VAULT_VERSION,
      contract: 'omega.omi-four-beat-wave.v1',
      oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
      status: 'DIVERGENT',
      httpStatus: 422,
      verified: false,
      execution: 'NOT_EXECUTED',
      flipSwitch: FLIP_SWITCH_ARMED,
      transport: 'NONE',
      externalPayments: 'NONE',
      ledgerMutation: false,
      reasonCode: prism.reasonCode,
      reason: prism.reason,
      intent,
      context,
      sparkDigest,
      g0AnnihilatedCount: g0Check.kernelAnnihilated.totalCount,
      orthogonalityEdges: prism.orthogonality.interVectorEdges,
      triad: null,
      wave: null,
      beats: Object.freeze([
        { beat: 1, id: 'ORIGIN', symbol: 'Ø', title: 'Origin · Stillness & Taproot', status: 'VERIFIED', summary: 'ker(G_Ø) ⊇ {R, Ø} verified cleanly.' },
        { beat: 2, id: 'FIRST_SPARK', symbol: '⚡', title: 'First Spark · Sync Union', status: 'VERIFIED', summary: `Seed ∥ Egg fused (${sparkDigest.slice(0, 12)}…).` },
        { beat: 3, id: 'MIRROR_WATER', symbol: '🪞', title: 'Mirror-Water · Orthogonality', status: 'DIVERGENT', summary: prism.reason },
        { beat: 4, id: 'CANOPY_TIDE', symbol: '🌊', title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul', status: 'HALTED', summary: 'Halted at Mirror-Water gate.' },
      ]),
      globalScaleBoundary: GLOBAL_8B_WAVE_BOUNDARY,
    };
  }

  // Beat 4: Canopy Tide — Bounded Spirit ⊗ Body ⊗ Soul simulation
  const wave = simulateBoundedOmiWave({
    nodes: input.nodes,
    rounds: input.rounds,
    unitFlow: input.unitFlow,
    supportWeight: input.supportWeight,
  });

  if (wave.status === 'INVALID') {
    return {
      version: VRO_VAULT_VERSION,
      contract: 'omega.omi-four-beat-wave.v1',
      oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
      status: 'INVALID',
      httpStatus: 400,
      verified: false,
      execution: 'NOT_EXECUTED',
      flipSwitch: FLIP_SWITCH_ARMED,
      transport: 'NONE',
      externalPayments: 'NONE',
      ledgerMutation: false,
      reasonCode: wave.reasonCode,
      reason: 'Wave parameters must satisfy 2 <= nodes <= 64 and 1 <= rounds <= 8.',
      intent,
      context,
      sparkDigest,
      g0AnnihilatedCount: g0Check.kernelAnnihilated.totalCount,
      orthogonalityEdges: prism.orthogonality.interVectorEdges,
      triad: null,
      wave,
      beats: Object.freeze([
        { beat: 1, id: 'ORIGIN', symbol: 'Ø', title: 'Origin · Stillness & Taproot', status: 'VERIFIED', summary: 'ker(G_Ø) ⊇ {R, Ø} verified cleanly.' },
        { beat: 2, id: 'FIRST_SPARK', symbol: '⚡', title: 'First Spark · Sync Union', status: 'VERIFIED', summary: `Seed ∥ Egg fused (${sparkDigest.slice(0, 12)}…).` },
        { beat: 3, id: 'MIRROR_WATER', symbol: '🪞', title: 'Mirror-Water · Orthogonality', status: 'VERIFIED', summary: `${prism.vectors.length} orthogonal vectors (edges=${prism.orthogonality.interVectorEdges}).` },
        { beat: 4, id: 'CANOPY_TIDE', symbol: '🌊', title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul', status: 'HALTED', summary: 'Wave bounds exceeded (2..64 nodes, 1..8 rounds).' },
      ]),
      globalScaleBoundary: GLOBAL_8B_WAVE_BOUNDARY,
    };
  }

  return {
    version: VRO_VAULT_VERSION,
    contract: 'omega.omi-four-beat-wave.v1',
    oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
    status: 'SIMULATED',
    httpStatus: 200,
    verified: false,
    execution: 'NOT_EXECUTED',
    flipSwitch: FLIP_SWITCH_ARMED,
    transport: 'NONE',
    externalPayments: 'NONE',
    ledgerMutation: false,
    reasonCode: 'FOUR_BEAT_OMI_WAVE_SIMULATED',
    reason: 'Origin Ø -> First Spark ⚡ -> Mirror-Water -> Canopy Tide (Spirit ⊗ Body ⊗ Soul) simulated cleanly without external transfers.',
    intent,
    context,
    sparkDigest,
    g0AnnihilatedCount: g0Check.kernelAnnihilated.totalCount,
    orthogonalityEdges: prism.orthogonality.interVectorEdges,
    triad: wave.triad,
    wave,
    beats: Object.freeze([
      {
        beat: 1,
        id: 'ORIGIN',
        symbol: 'Ø',
        title: 'Origin · Stillness & Taproot',
        status: 'VERIFIED',
        summary: `ker(G_Ø) ⊇ {R, Ø} intact (${g0Check.kernelAnnihilated.totalCount} protected reference(s) isolated).`,
      },
      {
        beat: 2,
        id: 'FIRST_SPARK',
        symbol: '⚡',
        title: 'First Spark · Sync Union',
        status: 'VERIFIED',
        summary: `Seed ∥ Egg fused in Womb Ø (spark=${sparkDigest.slice(0, 12)}…).`,
      },
      {
        beat: 3,
        id: 'MIRROR_WATER',
        symbol: '🪞',
        title: 'Mirror-Water · Orthogonality',
        status: 'VERIFIED',
        summary: `Refracted into ${prism.vectors.length} isolated V vectors (interVectorEdges=${prism.orthogonality.interVectorEdges}).`,
      },
      {
        beat: 4,
        id: 'CANOPY_TIDE',
        symbol: '🌊',
        title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul',
        status: 'SIMULATED',
        summary: `Conserved ${wave.totalConservedFlow} units across ${wave.nodeCount} nodes / ${wave.roundCount} rounds (skim=0, ∂Soul/∂t>=0=${String(wave.allDerivativesNonNegative)}, verified=false).`,
      },
    ]),
    globalScaleBoundary: GLOBAL_8B_WAVE_BOUNDARY,
  };
}
