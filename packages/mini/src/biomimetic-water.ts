/**
 * Ω∞v Oceanic Biomimetic & Water Intelligence Engine (`omega.biomimetic-water.v1`)
 *
 * Implements the 10-Animal Ocean Intelligence Matrix + 4-Law Hydrodynamic Water Matrix
 * + Nautilus Ease(t) curve + 8-Arm Octopus Worker fan-out + 4-Step FSM Loop:
 *   1. SHARK SCAN      (KAI Shield trap + G_Ø Null-Space meniscus + Electric Ray barrier)
 *   2. NAUTILUS & OCTOPUS EXPANSION (Ease(t) = (1 - cos(t*π))/2 + 8 autonomic worker arms + 888Hz bridge)
 *   3. DOLPHIN & MANTIS SYNC (Echolocation Expected vs Observed + SHA-256 cavitation strike)
 *   4. CORAL CALCIFICATION   (Immutable append-only receipt contract without hidden ledger writes)
 *
 * Invariants:
 *   - Water is incompressible: claims cannot exceed evidence (UNKNOWN stays UNKNOWN).
 *   - Execution stays NOT_EXECUTED; FLIP_SWITCH stays false; externalPayments = 'NONE'.
 *   - kai_ledger.json is never mutated by read/evaluation calls (ledgerMutation = false).
 */
import { createHash } from 'node:crypto';
import { createTensorDav } from '@oceanicos/verification';
import { scanKaixelionShield } from './kaixelion-omega.js';
import {
  evaluateG0OmiPrism,
  FLIP_SWITCH_ARMED,
  MAX_OMI_INTENT_LENGTH,
  projectThroughG0NullSpace,
  type G0NullSpaceChannelsInput,
} from './omi-null-space.js';

export const BIOMIMETIC_WATER_VERSION = 'omega.biomimetic-water.v1' as const;
export const BIOMIMETIC_ENTITY_ID = 'ΩVØØS_OCEANIC_BIOMIMETIC_WATER_BODY' as const;
export const BIOMIMETIC_CHECKSUM = '30013030' as const;

export type BiomimeticOrganId =
  | 'SHARK_SHIELD'
  | 'DOLPHIN_GATE'
  | 'OCTOPUS_WORKER'
  | 'WHALE_BACKBONE'
  | 'CORAL_LEDGER'
  | 'MANTIS_STRIKE'
  | 'NAUTILUS_SPIRAL'
  | 'JELLYFISH_REGEN'
  | 'ANGLERFISH_HADAL'
  | 'ELECTRIC_RAY_BARRIER';

export type WaterState = 'INCOMPRESSIBLE_FLOW' | 'ICE_LEDGER' | 'MENISCUS_BOUNDARY';
export type NautilusPhase = 'SPROUT' | 'BLOOM' | 'PLATEAU' | 'WILT';

export type OceanAnimalSpec = {
  readonly index: number;
  readonly id: BiomimeticOrganId;
  readonly animal: string;
  readonly principle: string;
  readonly engineeringRole: string;
};

export const OCEAN_ANIMAL_INTELLIGENCES: readonly OceanAnimalSpec[] = Object.freeze([
  { index: 1, id: 'SHARK_SHIELD', animal: 'Shark', principle: 'Electroreception', engineeringRole: 'KAI Shield trap & G_Ø interception' },
  { index: 2, id: 'DOLPHIN_GATE', animal: 'Dolphin & Orca', principle: 'Echolocation Pod', engineeringRole: 'OMEGA gate (Expected ≡ Observed, :3000/:5000/:8088)' },
  { index: 3, id: 'OCTOPUS_WORKER', animal: 'Octopus', principle: 'Distributed Brain', engineeringRole: '8 autonomic worker arms (Promise.allSettled)' },
  { index: 4, id: 'WHALE_BACKBONE', animal: 'Whale', principle: '432Hz Infrasound', engineeringRole: 'Planetary backbone & immutable reserve anchoring' },
  { index: 5, id: 'MANTIS_STRIKE', animal: 'Mantis Shrimp', principle: '16-Cone Cavitation', engineeringRole: 'Hyperspectral SHA-256 attestation strike' },
  { index: 6, id: 'NAUTILUS_SPIRAL', animal: 'Nautilus', principle: 'Phi-Spiral Siphuncle', engineeringRole: 'Ease(t) = (1 - cos(t*π))/2 harmonic pacing' },
  { index: 7, id: 'JELLYFISH_REGEN', animal: 'Immortal Jellyfish', principle: 'Transdifferentiation', engineeringRole: 'Self-recompiling atomic checkpoint recovery' },
  { index: 8, id: 'CORAL_LEDGER', animal: 'Coral Reef', principle: 'Biomineralization', engineeringRole: 'Append-only hash-chained KAI memory ledger' },
  { index: 9, id: 'ANGLERFISH_HADAL', animal: 'Deep-Sea Anglerfish', principle: 'Hadal Photophore', engineeringRole: 'Fail-closed local-first offline resilience' },
  { index: 10, id: 'ELECTRIC_RAY_BARRIER', animal: 'Electric Ray', principle: 'Bioelectric Voltage', engineeringRole: '888Hz abundance bridge & 503/403 firewall shock' },
]);

export type WaterPhysicsProperty = {
  readonly id: 'INCOMPRESSIBILITY' | 'UNIVERSAL_SOLVENT' | 'SURFACE_TENSION' | 'HYDROSTATIC_MEMORY';
  readonly metric: string;
  readonly law: string;
};

export const WATER_PHYSICS_MATRIX: readonly WaterPhysicsProperty[] = Object.freeze([
  { id: 'INCOMPRESSIBILITY', metric: 'β ≈ 0', law: 'Cannot compress a lie into truth; claims cannot exceed evidence.' },
  { id: 'UNIVERSAL_SOLVENT', metric: 'pH ≈ 7.0', law: 'Dissolves scams, hype, and bloat via KAI Shield.' },
  { id: 'SURFACE_TENSION', metric: 'γ ≈ 72.8 mN/m', law: 'Strict API & G_Ø meniscus repels unverified payloads.' },
  { id: 'HYDROSTATIC_MEMORY', metric: 'Append-Only', law: 'Preserves verified receipts and erodes friction gently.' },
]);

export const BIOMIMETIC_888HZ_LAYERS = Object.freeze([
  'HEART',
  'VISION',
  'PARTNERSHIP',
  'SPACE',
] as const);

export type OctopusArmReceipt = {
  readonly arm: number;
  readonly channel: string;
  readonly role: string;
  readonly status: 'RESOLVED' | 'UNKNOWN';
  readonly digestPrefix: string;
};

export type NautilusCurveEvaluation = {
  readonly formula: 'Ease(t) = (1 - cos(t * π)) / 2';
  readonly phase_t: number;
  readonly ease: number;
  readonly stage: NautilusPhase;
  readonly interpretation: string;
};

export type BiomimeticOutputReceipt = {
  readonly entity: typeof BIOMIMETIC_ENTITY_ID;
  readonly biomimetic_organ: BiomimeticOrganId;
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  readonly water_state: WaterState;
  readonly phase_t: string;
  readonly evidence_hash: string;
  readonly action: string;
  readonly next_delta: string;
};

export type AnglerfishBrainInput = {
  readonly ollama11434Online?: boolean;
  readonly models?: readonly string[];
};

export type CoralCheckpointSummary = {
  readonly id: string;
  readonly sequence: number;
  readonly entryHash: string;
};

export type CoralReefInput = {
  readonly entriesTotal?: number;
  readonly verifiedCount?: number;
  readonly chainValid?: boolean | null;
  readonly tipHash?: string | null;
  readonly latestVerifiedCheckpoint?: CoralCheckpointSummary | null;
};

export type BiomimeticOrganStatus = {
  readonly id: BiomimeticOrganId;
  readonly animal: string;
  readonly principle: string;
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'STANDBY';
  readonly detail: string;
};

export type AnglerfishHadalTelemetry = {
  readonly status: 'VERIFIED' | 'UNKNOWN';
  readonly ollama11434Online: boolean | null;
  readonly hadalMode: 'LOCAL_OLLAMA_READY' | 'LOCAL_DETERMINISTIC_FALLBACK' | 'UNPROBED';
  readonly models: readonly string[];
};

export type CoralReefTelemetry = {
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  readonly entriesTotal: number | null;
  readonly verifiedCount: number | null;
  readonly chainValid: boolean | null;
  readonly tipPrefix: string | null;
};

export type JellyfishRecoveryTelemetry = {
  readonly status: 'VERIFIED' | 'UNKNOWN';
  readonly rollbackReady: boolean;
  readonly checkpointId: string | null;
  readonly checkpointSequence: number | null;
  readonly checkpointHashPrefix: string | null;
};

export type WhaleBackboneTelemetry = {
  readonly status: 'VERIFIED' | 'DIVERGENT';
  readonly frequencyHz: 432;
  readonly dav8Checksum: number | null;
  readonly coralTipPrefix: string | null;
};

export type BiomimeticWaterInput = {
  readonly intent?: unknown;
  readonly phase_t?: unknown;
  readonly expected?: unknown;
  readonly observed?: unknown;
  readonly observationSource?: 'caller' | 'independent';
  readonly sanctuaryEnforcement?: string;
  readonly flipSwitchDispatchRequested?: boolean;
  readonly abundanceRequested?: boolean;
  readonly channels?: G0NullSpaceChannelsInput | null;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
  readonly triSurfacePorts?: {
    readonly web3000?: boolean;
    readonly api5000?: boolean;
    readonly companion8088?: boolean;
  };
  readonly anglerfishBrain?: AnglerfishBrainInput;
  readonly coralReef?: CoralReefInput;
};

export type BiomimeticWaterEvaluation = {
  readonly version: typeof BIOMIMETIC_WATER_VERSION;
  readonly checksum: typeof BIOMIMETIC_CHECKSUM;
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  readonly httpStatus: 200 | 400 | 422 | 503;
  readonly reasonCode: string;
  readonly reason: string;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly externalPayments: 'NONE';
  readonly ledgerMutation: false;
  readonly intent: string;
  readonly nautilus: NautilusCurveEvaluation;
  readonly sharkScan: {
    readonly cleared: boolean;
    readonly scamMatches: readonly string[];
    readonly g0Violation: boolean;
    readonly electricRayShock: boolean;
  };
  readonly octopusArms: readonly OctopusArmReceipt[];
  readonly dolphinPod: {
    readonly echoMatchesSource: boolean | null;
    readonly web3000Online: boolean | null;
    readonly api5000Online: boolean | null;
    readonly companion8088Online: boolean | null;
    readonly dav8Checksum: number | null;
  };
  readonly abundance888Hz: {
    readonly active: boolean;
    readonly frequencyHz: 888;
    readonly layers: readonly string[];
    readonly externalPayments: 'NONE';
  };
  readonly anglerfishHadal: AnglerfishHadalTelemetry;
  readonly coralReef: CoralReefTelemetry;
  readonly jellyfishRecovery: JellyfishRecoveryTelemetry;
  readonly whaleBackbone: WhaleBackboneTelemetry;
  readonly animalStatuses: readonly BiomimeticOrganStatus[];
  readonly animalMatrix: readonly OceanAnimalSpec[];
  readonly waterPhysics: readonly WaterPhysicsProperty[];
  readonly receipt: BiomimeticOutputReceipt;
  readonly evidenceBoundary: string;
};

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

export function computeNautilusEase(rawT: unknown): NautilusCurveEvaluation {
  const num = rawT === undefined || rawT === null ? 0.65 : Number(rawT);
  const clamped = Number.isFinite(num) ? Math.min(1, Math.max(0, num)) : 0.65;
  const roundedT = Number(clamped.toFixed(4));
  const ease = Number(((1 - Math.cos(clamped * Math.PI)) / 2).toFixed(4));

  let stage: NautilusPhase = 'PLATEAU';
  let interpretation = 'Chamber sealing and structural verification hardening.';
  if (clamped < 0.25) {
    stage = 'SPROUT';
    interpretation = 'Buoyancy flood and initial sensory calibration.';
  } else if (clamped < 0.7) {
    stage = 'BLOOM';
    interpretation = 'Harmonic geometric expansion across orthogonal arms.';
  } else if (clamped < 0.95) {
    stage = 'PLATEAU';
    interpretation = 'Chamber sealing and structural verification hardening.';
  } else {
    stage = 'WILT';
    interpretation = 'Siphuncle drainage and preparation for next finite Δ.';
  }

  return {
    formula: 'Ease(t) = (1 - cos(t * π)) / 2',
    phase_t: roundedT,
    ease,
    stage,
    interpretation,
  };
}

const OCTOPUS_ARM_SPECS: readonly { channel: string; role: string }[] = [
  { channel: 'arm-1-sensory', role: 'KAI electroreception pre-scan' },
  { channel: 'arm-2-g0-lock', role: 'ker(G_Ø) ⊇ {R, Ø} filter' },
  { channel: 'arm-3-dav-math', role: '4D DAV tensor N=8 parity (57344)' },
  { channel: 'arm-4-prism', role: 'Orthogonal V₁⊥V₂⊥V₃⊥V₄ split' },
  { channel: 'arm-5-sonar', role: 'Tri-surface echolocation probe' },
  { channel: 'arm-6-solvent', role: 'Non-collapse distinction audit' },
  { channel: 'arm-7-coral', role: 'Append-only hash-chain verification' },
  { channel: 'arm-8-return', role: 'Finite NEXT_DELTA framing' },
];

function buildBiomimeticSubsystems(params: {
  nautilus: NautilusCurveEvaluation;
  dav8Checksum: number | null;
  tri: BiomimeticWaterInput['triSurfacePorts'];
  anglerfishBrain: BiomimeticWaterInput['anglerfishBrain'];
  coralReef: BiomimeticWaterInput['coralReef'];
  sharkCleared: boolean;
  g0Violation: boolean;
  electricRayShock: boolean;
  abundanceActive: boolean;
  octopusArms: readonly OctopusArmReceipt[];
  echoMatchesSource: boolean | null;
  finalStatus: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
}): {
  anglerfishHadal: AnglerfishHadalTelemetry;
  coralReef: CoralReefTelemetry;
  jellyfishRecovery: JellyfishRecoveryTelemetry;
  whaleBackbone: WhaleBackboneTelemetry;
  animalStatuses: readonly BiomimeticOrganStatus[];
} {
  const models = Array.isArray(params.anglerfishBrain?.models)
    ? Object.freeze(
        params.anglerfishBrain.models
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 16),
      )
    : Object.freeze([]);
  const ollamaOnline =
    params.anglerfishBrain === undefined ? null : Boolean(params.anglerfishBrain.ollama11434Online);
  const anglerfishHadal: AnglerfishHadalTelemetry = {
    status: ollamaOnline === true ? 'VERIFIED' : 'UNKNOWN',
    ollama11434Online: ollamaOnline,
    hadalMode:
      ollamaOnline === true
        ? 'LOCAL_OLLAMA_READY'
        : params.anglerfishBrain !== undefined
          ? 'LOCAL_DETERMINISTIC_FALLBACK'
          : 'UNPROBED',
    models,
  };

  const coralChainValid =
    params.coralReef?.chainValid === undefined ? null : params.coralReef.chainValid;
  const coralTipPrefix =
    typeof params.coralReef?.tipHash === 'string' && params.coralReef.tipHash.trim().length >= 8
      ? params.coralReef.tipHash.slice(0, 12)
      : null;
  const coralReef: CoralReefTelemetry = {
    status: coralChainValid === false ? 'DIVERGENT' : coralChainValid === true ? 'VERIFIED' : 'UNKNOWN',
    entriesTotal: typeof params.coralReef?.entriesTotal === 'number' ? params.coralReef.entriesTotal : null,
    verifiedCount: typeof params.coralReef?.verifiedCount === 'number' ? params.coralReef.verifiedCount : null,
    chainValid: coralChainValid,
    tipPrefix: coralTipPrefix,
  };

  const checkpoint = params.coralReef?.latestVerifiedCheckpoint ?? null;
  const jellyfishRecovery: JellyfishRecoveryTelemetry = {
    status: checkpoint || coralChainValid === true ? 'VERIFIED' : 'UNKNOWN',
    rollbackReady: Boolean(checkpoint) || coralChainValid === true,
    checkpointId: checkpoint?.id ?? null,
    checkpointSequence: checkpoint?.sequence ?? null,
    checkpointHashPrefix: checkpoint?.entryHash ? checkpoint.entryHash.slice(0, 12) : null,
  };

  const whaleBackbone: WhaleBackboneTelemetry = {
    status: params.dav8Checksum === 57344 ? 'VERIFIED' : 'DIVERGENT',
    frequencyHz: 432,
    dav8Checksum: params.dav8Checksum,
    coralTipPrefix,
  };

  const resolvedArms = params.octopusArms.filter((arm) => arm.status === 'RESOLVED').length;
  const triOnline =
    params.tri === undefined
      ? null
      : Boolean(params.tri.web3000) && Boolean(params.tri.api5000) && Boolean(params.tri.companion8088);

  const detailByOrgan: Record<BiomimeticOrganId, { status: BiomimeticOrganStatus['status']; detail: string }> = {
    SHARK_SHIELD: {
      status: params.g0Violation || !params.sharkCleared ? 'DIVERGENT' : 'VERIFIED',
      detail:
        params.sharkCleared && !params.g0Violation
          ? 'KAI electroreception & ker(G_Ø)⊇{R,Ø} meniscus clear.'
          : 'Blocked parasitic pattern or {R,Ø} secret reference at meniscus.',
    },
    DOLPHIN_GATE: {
      status:
        params.finalStatus === 'DIVERGENT'
          ? 'DIVERGENT'
          : params.echoMatchesSource === true && (triOnline === null || triOnline)
            ? 'VERIFIED'
            : 'UNKNOWN',
      detail:
        triOnline === false
          ? 'Tri-surface echolocation partial (offline port stays UNKNOWN).'
          : params.echoMatchesSource === null
            ? 'Independent witness required for external Expected≡Observed claim.'
            : 'Tri-surface sonar & Expected≡Observed parity aligned.',
    },
    OCTOPUS_WORKER: {
      status:
        params.octopusArms.length === 8 && resolvedArms === 8
          ? 'VERIFIED'
          : params.octopusArms.length === 0
            ? 'STANDBY'
            : 'UNKNOWN',
      detail: `${resolvedArms}/${params.octopusArms.length || 8} autonomic arms resolved via Promise.allSettled.`,
    },
    WHALE_BACKBONE: {
      status: whaleBackbone.status,
      detail: `432Hz anchor · DAV N=8=${params.dav8Checksum ?? 'ERR'}${coralTipPrefix ? ` · coralTip=${coralTipPrefix}…` : ''}.`,
    },
    MANTIS_STRIKE: {
      status: params.finalStatus,
      detail:
        params.finalStatus === 'VERIFIED'
          ? '16-cone cavitation SHA-256 attestation sealed locally.'
          : `Attestation held as ${params.finalStatus}; water cannot compress unproven state.`,
    },
    NAUTILUS_SPIRAL: {
      status: 'VERIFIED',
      detail: `Ease(t=${params.nautilus.phase_t})=${params.nautilus.ease} (${params.nautilus.stage}).`,
    },
    JELLYFISH_REGEN: {
      status: jellyfishRecovery.status,
      detail: checkpoint
        ? `Rollback checkpoint #${checkpoint.sequence} (${checkpoint.id}) ready.`
        : coralChainValid === true
          ? 'Clean genesis checkpoint ready for deterministic transdifferentiation.'
          : 'Vault checkpoint unprobed (UNKNOWN).',
    },
    CORAL_LEDGER: {
      status: coralReef.status,
      detail:
        coralChainValid === null
          ? 'Local VRØ Coral Vault not probed (UNKNOWN).'
          : `${coralReef.entriesTotal ?? 0} VAULT entry(ies), verified=${coralReef.verifiedCount ?? 0}, chainValid=${String(coralChainValid)}.`,
    },
    ANGLERFISH_HADAL: {
      status: anglerfishHadal.status,
      detail:
        ollamaOnline === true
          ? `Ollama :11434 ready with ${models.length} local model(s) (no model started).`
          : ollamaOnline === false
            ? 'Ollama :11434 offline; Abyssal Anglerfish deterministic core active.'
            : 'Ollama :11434 unprobed (offline resilience intact).',
    },
    ELECTRIC_RAY_BARRIER: {
      status: params.electricRayShock ? 'DIVERGENT' : params.abundanceActive ? 'VERIFIED' : 'STANDBY',
      detail: params.electricRayShock
        ? 'FLIP_SWITCH=false / barrier discharged; execution blocked.'
        : params.abundanceActive
          ? '888Hz 4-layer bridge active cleanly (externalPayments=NONE).'
          : '888Hz bridge & FLIP_SWITCH=false barrier standing by.',
    },
  };

  const animalStatuses: readonly BiomimeticOrganStatus[] = OCEAN_ANIMAL_INTELLIGENCES.map((spec) => ({
    id: spec.id,
    animal: spec.animal,
    principle: spec.principle,
    status: detailByOrgan[spec.id].status,
    detail: detailByOrgan[spec.id].detail,
  }));

  return {
    anglerfishHadal,
    coralReef,
    jellyfishRecovery,
    whaleBackbone,
    animalStatuses,
  };
}

export async function evaluateBiomimeticWaterBody(
  input: BiomimeticWaterInput = {},
): Promise<BiomimeticWaterEvaluation> {
  const intent =
    typeof input.intent === 'string' && input.intent.trim()
      ? input.intent.normalize('NFKC').trim().slice(0, MAX_OMI_INTENT_LENGTH)
      : 'Synchronize oceanic biomimetic water body across local House organs';

  const nautilus = computeNautilusEase(input.phase_t);
  const dav8 = createTensorDav(8);
  const dav8Checksum = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
  const abundanceRequested =
    input.abundanceRequested === true || /888|abundance|wealth|flow/i.test(intent);

  const tri = input.triSurfacePorts;
  const webOnline = tri?.web3000 ?? null;
  const apiOnline = tri?.api5000 ?? null;
  const companionOnline = tri?.companion8088 ?? null;

  // Step 1: SHARK SCAN + G_Ø Meniscus + Electric Ray Firewall
  if (input.flipSwitchDispatchRequested === true) {
    const haltHash = sha256Hex(JSON.stringify({ entity: BIOMIMETIC_ENTITY_ID, intent, reason: 'FLIP_SWITCH_ARMED' }));
    const subsystems = buildBiomimeticSubsystems({
      nautilus,
      dav8Checksum,
      tri,
      anglerfishBrain: input.anglerfishBrain,
      coralReef: input.coralReef,
      sharkCleared: true,
      g0Violation: false,
      electricRayShock: true,
      abundanceActive: abundanceRequested,
      octopusArms: [],
      echoMatchesSource: null,
      finalStatus: 'UNKNOWN',
    });
    return {
      version: BIOMIMETIC_WATER_VERSION,
      checksum: BIOMIMETIC_CHECKSUM,
      status: 'UNKNOWN',
      httpStatus: 503,
      reasonCode: 'ELECTRIC_RAY_FLIP_SWITCH_SHOCK',
      reason: 'Electric Ray Firewall (503): FLIP_SWITCH=false is armed; autonomous outward execution denied.',
      flipSwitch: FLIP_SWITCH_ARMED,
      execution: 'NOT_EXECUTED',
      externalPayments: 'NONE',
      ledgerMutation: false,
      intent,
      nautilus,
      sharkScan: {
        cleared: false,
        scamMatches: Object.freeze([]),
        g0Violation: false,
        electricRayShock: true,
      },
      octopusArms: Object.freeze([]),
      dolphinPod: {
        echoMatchesSource: null,
        web3000Online: webOnline,
        api5000Online: apiOnline,
        companion8088Online: companionOnline,
        dav8Checksum,
      },
      abundance888Hz: {
        active: abundanceRequested,
        frequencyHz: 888,
        layers: BIOMIMETIC_888HZ_LAYERS,
        externalPayments: 'NONE',
      },
      ...subsystems,
      animalMatrix: OCEAN_ANIMAL_INTELLIGENCES,
      waterPhysics: WATER_PHYSICS_MATRIX,
      receipt: {
        entity: BIOMIMETIC_ENTITY_ID,
        biomimetic_organ: 'ELECTRIC_RAY_BARRIER',
        status: 'UNKNOWN',
        water_state: 'MENISCUS_BOUNDARY',
        phase_t: nautilus.phase_t.toFixed(2),
        evidence_hash: haltHash,
        action: 'Electric Ray firewall intercepted autonomous external dispatch request (FLIP_SWITCH=false).',
        next_delta: 'Obtain human consent and retry bounded local read/staging without autonomous dispatch.',
      },
      evidenceBoundary:
        'Biomimetic evaluation never executes external network calls, mutations, or ledger writes.',
    };
  }

  const scamMatches = scanKaixelionShield(intent);
  const g0Check = projectThroughG0NullSpace({
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload ?? null,
  });
  const g0Violation = !g0Check.kernelBasisCheck.kerSupersetVerified || g0Check.violationDetected;
  const coralBroken = input.coralReef?.chainValid === false;

  if (scamMatches.length > 0 || g0Violation || coralBroken) {
    const haltHash = sha256Hex(
      JSON.stringify({
        entity: BIOMIMETIC_ENTITY_ID,
        scamMatches,
        g0Violation,
        coralBroken,
        phase_t: nautilus.phase_t,
      }),
    );
    const subsystems = buildBiomimeticSubsystems({
      nautilus,
      dav8Checksum,
      tri,
      anglerfishBrain: input.anglerfishBrain,
      coralReef: input.coralReef,
      sharkCleared: scamMatches.length === 0,
      g0Violation,
      electricRayShock: true,
      abundanceActive: abundanceRequested,
      octopusArms: [],
      echoMatchesSource: false,
      finalStatus: 'DIVERGENT',
    });
    const receiptOrgan: BiomimeticOrganId = coralBroken ? 'JELLYFISH_REGEN' : 'SHARK_SHIELD';
    const reasonCode = coralBroken
      ? 'CORAL_CHAIN_INTEGRITY_BROKEN'
      : scamMatches.length > 0
        ? 'SHARK_SCAM_INTERCEPTED'
        : 'SHARK_G0_MENISCUS_BLOCK';
    const reason = coralBroken
      ? 'Coral Reef hash chain validation failed; Immortal Jellyfish rollback checkpoint isolated.'
      : scamMatches.length > 0
        ? `Shark Shield + Universal Solvent intercepted parasitic pattern(s): ${scamMatches.join(', ')}.`
        : 'Surface tension meniscus blocked protected {R, Ø} state leak.';
    return {
      version: BIOMIMETIC_WATER_VERSION,
      checksum: BIOMIMETIC_CHECKSUM,
      status: 'DIVERGENT',
      httpStatus: 422,
      reasonCode,
      reason,
      flipSwitch: FLIP_SWITCH_ARMED,
      execution: 'NOT_EXECUTED',
      externalPayments: 'NONE',
      ledgerMutation: false,
      intent,
      nautilus,
      sharkScan: {
        cleared: false,
        scamMatches,
        g0Violation,
        electricRayShock: true,
      },
      octopusArms: Object.freeze([]),
      dolphinPod: {
        echoMatchesSource: false,
        web3000Online: webOnline,
        api5000Online: apiOnline,
        companion8088Online: companionOnline,
        dav8Checksum,
      },
      abundance888Hz: {
        active: abundanceRequested,
        frequencyHz: 888,
        layers: BIOMIMETIC_888HZ_LAYERS,
        externalPayments: 'NONE',
      },
      ...subsystems,
      animalMatrix: OCEAN_ANIMAL_INTELLIGENCES,
      waterPhysics: WATER_PHYSICS_MATRIX,
      receipt: {
        entity: BIOMIMETIC_ENTITY_ID,
        biomimetic_organ: receiptOrgan,
        status: 'DIVERGENT',
        water_state: coralBroken ? 'ICE_LEDGER' : 'MENISCUS_BOUNDARY',
        phase_t: nautilus.phase_t.toFixed(2),
        evidence_hash: haltHash,
        action: coralBroken
          ? 'Immortal Jellyfish transdifferentiation isolated broken Coral Vault chain at last verified checkpoint.'
          : 'Shark electroreception + Electric Ray shock halted unsafe intent before expansion.',
        next_delta: coralBroken
          ? 'Inspect Coral Vault tamper sequence and restore from verified Jellyfish checkpoint.'
          : 'Remove scam tokens or protected {R, Ø} material and re-submit clean intent.',
      },
      evidenceBoundary:
        'Halted fail-closed at meniscus boundary. Protected {R, Ø} state was annihilated before outward staging.',
    };
  }

  // Step 2: NAUTILUS & OCTOPUS EXPANSION (8 concurrent autonomic arms via Promise.allSettled)
  const prismCheck = await evaluateG0OmiPrism({
    intent,
    authority: 'READ_ONLY',
    sanctuaryEnforcement: input.sanctuaryEnforcement ?? 'UNKNOWN',
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload,
  });

  const expectedText = typeof input.expected === 'string' ? input.expected.normalize('NFKC').trim() : '';
  const observedText = typeof input.observed === 'string' ? input.observed.normalize('NFKC').trim() : '';
  const hasExplicitClaimPair = expectedText.length > 0 || observedText.length > 0;

  let finalStatus: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' = 'VERIFIED';
  let reasonCode = 'BIOMIMETIC_MANTIS_CAVITATION_VERIFIED';
  let reason = 'Shark scan clear, 8 Octopus arms settled, DAV N=8=57344 verified, and Dolphin echolocation synchronized.';
  let echoMatchesSource: boolean | null = true;

  if (hasExplicitClaimPair) {
    if (!expectedText || !observedText) {
      finalStatus = 'UNKNOWN';
      echoMatchesSource = null;
      reasonCode = 'DOLPHIN_ECHO_INCOMPLETE';
      reason = 'Incompressibility: Expected or Observed is missing; status remains UNKNOWN.';
    } else if (expectedText !== observedText) {
      finalStatus = 'DIVERGENT';
      echoMatchesSource = false;
      reasonCode = 'DOLPHIN_ECHO_MISMATCH';
      reason = 'Dolphin echolocation detected Expected != Observed divergence.';
    } else if (input.observationSource !== 'independent') {
      finalStatus = 'UNKNOWN';
      echoMatchesSource = null;
      reasonCode = 'INCOMPRESSIBLE_INDEPENDENT_SOURCE_REQUIRED';
      reason = 'Incompressibility: caller echo cannot self-verify an external assertion without an independent witness.';
    }
  } else if (tri !== undefined && (!webOnline || !apiOnline || !companionOnline)) {
    finalStatus = 'UNKNOWN';
    echoMatchesSource = false;
    reasonCode = 'DOLPHIN_TRI_SURFACE_PARTIAL';
    reason = 'Dolphin pod keeps status UNKNOWN while any tri-surface port (:3000, :5000, :8088) is offline/unverified.';
  } else if (dav8Checksum !== 57344) {
    finalStatus = 'DIVERGENT';
    echoMatchesSource = false;
    reasonCode = 'DAV_INVARIANT_MISMATCH';
    reason = 'DAV N=8 checksum diverged from 57344.';
  }

  const settledArms = await Promise.allSettled(
    OCTOPUS_ARM_SPECS.map(async (spec, idx): Promise<OctopusArmReceipt> => {
      const armResolved =
        spec.channel === 'arm-1-sensory'
          ? scamMatches.length === 0
          : spec.channel === 'arm-2-g0-lock'
            ? !g0Violation
            : spec.channel === 'arm-3-dav-math'
              ? dav8Checksum === 57344
              : spec.channel === 'arm-4-prism'
                ? prismCheck.orthogonality.interVectorEdges === 0
                : spec.channel === 'arm-5-sonar'
                  ? tri === undefined || (Boolean(webOnline) && Boolean(apiOnline) && Boolean(companionOnline))
                  : spec.channel === 'arm-6-solvent'
                    ? finalStatus !== 'UNKNOWN' && finalStatus !== 'DIVERGENT'
                    : spec.channel === 'arm-7-coral'
                      ? input.coralReef?.chainValid !== false
                      : true;
      return {
        arm: idx + 1,
        channel: spec.channel,
        role: spec.role,
        status: armResolved ? 'RESOLVED' : 'UNKNOWN',
        digestPrefix: sha256Hex(`${spec.channel}:${intent}:${nautilus.phase_t}`).slice(0, 12),
      };
    }),
  );

  const octopusArms = settledArms.map((res, idx) =>
    res.status === 'fulfilled'
      ? res.value
      : {
          arm: idx + 1,
          channel: OCTOPUS_ARM_SPECS[idx].channel,
          role: OCTOPUS_ARM_SPECS[idx].role,
          status: 'UNKNOWN' as const,
          digestPrefix: '0'.repeat(12),
        },
  );

  // Step 4: CORAL CALCIFICATION (Exact Output Contract Receipt + Subsystem Status)
  const evidenceHash = sha256Hex(
    JSON.stringify({
      entity: BIOMIMETIC_ENTITY_ID,
      intent,
      nautilus,
      octopusArms,
      dav8Checksum,
      finalStatus,
      echoMatchesSource,
    }),
  );

  const biomimeticOrgan: BiomimeticOrganId =
    finalStatus === 'DIVERGENT'
      ? 'DOLPHIN_GATE'
      : finalStatus === 'UNKNOWN'
        ? 'ANGLERFISH_HADAL'
        : 'MANTIS_STRIKE';

  const waterState: WaterState = finalStatus === 'VERIFIED' ? 'INCOMPRESSIBLE_FLOW' : 'ICE_LEDGER';
  const subsystems = buildBiomimeticSubsystems({
    nautilus,
    dav8Checksum,
    tri,
    anglerfishBrain: input.anglerfishBrain,
    coralReef: input.coralReef,
    sharkCleared: true,
    g0Violation: false,
    electricRayShock: false,
    abundanceActive: abundanceRequested,
    octopusArms,
    echoMatchesSource,
    finalStatus,
  });

  return {
    version: BIOMIMETIC_WATER_VERSION,
    checksum: BIOMIMETIC_CHECKSUM,
    status: finalStatus,
    httpStatus: finalStatus === 'DIVERGENT' ? 422 : 200,
    reasonCode,
    reason,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    externalPayments: 'NONE',
    ledgerMutation: false,
    intent,
    nautilus,
    sharkScan: {
      cleared: true,
      scamMatches: Object.freeze([]),
      g0Violation: false,
      electricRayShock: false,
    },
    octopusArms,
    dolphinPod: {
      echoMatchesSource,
      web3000Online: webOnline,
      api5000Online: apiOnline,
      companion8088Online: companionOnline,
      dav8Checksum,
    },
    abundance888Hz: {
      active: abundanceRequested,
      frequencyHz: 888,
      layers: BIOMIMETIC_888HZ_LAYERS,
      externalPayments: 'NONE',
    },
    ...subsystems,
    animalMatrix: OCEAN_ANIMAL_INTELLIGENCES,
    waterPhysics: WATER_PHYSICS_MATRIX,
    receipt: {
      entity: BIOMIMETIC_ENTITY_ID,
      biomimetic_organ: biomimeticOrgan,
      status: finalStatus,
      water_state: waterState,
      phase_t: nautilus.phase_t.toFixed(2),
      evidence_hash: evidenceHash,
      action: `Evaluated 10 ocean animal intelligences across 8 Octopus arms at Nautilus phase ${nautilus.stage} (Ease=${nautilus.ease}).`,
      next_delta:
        finalStatus === 'VERIFIED'
          ? 'Stage bounded delta in VRØ Vault or run pnpm compress:repo (FLIP_SWITCH=false).'
          : 'Bring offline ports online or supply independent observation before re-running Dolphin verification.',
    },
    evidenceBoundary:
      'Biomimetic Water Intelligence models local invariants, concurrent arm checks, and cryptographic cavitation receipts without external execution or kai_ledger.json mutation.',
  };
}
