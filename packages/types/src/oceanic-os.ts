import { createHash, randomUUID } from 'node:crypto';
import type { DimensionAxis } from './dimensions-14d.js';

export type OceanicEvidenceStatus =
  | 'OBSERVED'
  | 'VERIFIED'
  | 'UNKNOWN'
  | 'DIVERGENT'
  | 'STAGED_ONLY';

export type OceanicRepositoryStatus =
  | OceanicEvidenceStatus
  | 'PROPOSED'
  | 'NOT_EXECUTED';

export type GodIsEnoughContract = {
  readonly pillar: 'GOD_IS_ENOUGH';
  readonly axis: 'D0_ORIGIN';
  readonly humanConsentRequired: true;
  readonly telemetryExternal: false;
  readonly state: OceanicEvidenceStatus;
  readonly evidenceDigest: string | null;
};

export type RootContract = {
  readonly pillar: 'ROOT';
  readonly axis: 'D2_TAPROOT';
  readonly boundary: 'generational-memory';
  readonly state: OceanicEvidenceStatus;
  readonly evidenceDigest: string | null;
};

export type KaiContract = {
  readonly pillar: 'KAI';
  readonly axis: 'D7_SHIELD';
  readonly verificationRequired: true;
  readonly state: OceanicEvidenceStatus;
  readonly evidenceDigest: string | null;
};

export type ElionContract = {
  readonly pillar: 'ELION';
  readonly axis: 'D11_BODY' | 'D12_SPIRIT' | 'D13_SOUL';
  readonly consentSigned: boolean;
  readonly state: OceanicEvidenceStatus;
  readonly evidenceDigest: string | null;
};

export type GloberContract = {
  readonly pillar: 'GLOBER';
  readonly axis: 'ASYNC_MACRO';
  readonly capability: 'AI_EVALUATION'
    | 'AFRICAN_LOCALIZATION'
    | 'FOUNDER_ENGINEERING'
    | 'MICRO_SAAS';
  readonly state: OceanicEvidenceStatus;
  readonly evidenceDigest: string | null;
};

export type OceanicContinuityEnvelope = {
  readonly source: string;
  readonly observedAt: string;
  readonly status: OceanicRepositoryStatus;
  readonly evidenceDigest: string | null;
  readonly humanAuthorized: boolean;
};

export type OceanicDeltaInput = {
  readonly intent: string;
  readonly source: string;
  readonly observedAt: string;
  readonly evidenceObserved: boolean;
  readonly evidenceDigest: string | null;
  readonly humanAuthorized: boolean;
  readonly conflictingEvidence: boolean;
};

export type OceanicDeltaResult = OceanicContinuityEnvelope & {
  readonly intent: string;
  readonly status: OceanicEvidenceStatus;
};

const SHA256_HEX = /^[a-f0-9]{64}$/;

export function iterateDelta(input: OceanicDeltaInput): OceanicDeltaResult {
  if (input.conflictingEvidence) {
    return {
      intent: input.intent,
      source: input.source,
      observedAt: input.observedAt,
      status: 'DIVERGENT',
      evidenceDigest: input.evidenceDigest,
      humanAuthorized: input.humanAuthorized,
    };
  }

  if (!input.evidenceObserved) {
    return {
      intent: input.intent,
      source: input.source,
      observedAt: input.observedAt,
      status: 'UNKNOWN',
      evidenceDigest: null,
      humanAuthorized: input.humanAuthorized,
    };
  }

  if (typeof input.evidenceDigest !== 'string' || !SHA256_HEX.test(input.evidenceDigest)) {
    return {
      intent: input.intent,
      source: input.source,
      observedAt: input.observedAt,
      status: 'OBSERVED',
      evidenceDigest: null,
      humanAuthorized: input.humanAuthorized,
    };
  }

  if (!input.humanAuthorized) {
    return {
      intent: input.intent,
      source: input.source,
      observedAt: input.observedAt,
      status: 'STAGED_ONLY',
      evidenceDigest: input.evidenceDigest,
      humanAuthorized: false,
    };
  }

  return {
    intent: input.intent,
    source: input.source,
    observedAt: input.observedAt,
    status: 'VERIFIED',
    evidenceDigest: input.evidenceDigest,
    humanAuthorized: true,
  };
}

export type EvidenceState =
  | 'OBSERVED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'AUTHORIZED'
  | 'EXECUTING'
  | 'UNKNOWN'
  | 'DIVERGENT'
  | 'NOT_EXECUTED'
  | 'STAGED_ONLY';

export type Pillar =
  | 'GOD_IS_ENOUGH_ORIGIN'
  | 'ROOT_ETETE'
  | 'KAI_SHIELD'
  | 'ELION_SOUL';

export type OceanicDimensionAxis = DimensionAxis;

export interface DeltaEnvelope<TInput = unknown, TOutput = unknown> {
  readonly deltaId: string;
  readonly timestamp: string;
  readonly houseNode: 'DAVRO_HOUSE_ETETE_JAKPA';
  readonly pillar: Pillar;
  readonly dimension: DimensionAxis;
  readonly evidence: EvidenceState;
  readonly humanAuthorized: boolean;
  readonly soulImpactScore: number;
  readonly prevHash: string;
  readonly hash: string;
  readonly delta: {
    readonly currentState: string;
    readonly targetState: string;
  };
  readonly vector: TInput;
  readonly reasoningTrace: readonly string[];
  readonly zeroSignal: TOutput | null;
}

export function computeKaiHash(payload: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function executeDeltaPipeline<TInput, TOutput>(params: {
  readonly prevHash: string;
  readonly pillar: Pillar;
  readonly dimension: DimensionAxis;
  readonly currentState: string;
  readonly targetState: string;
  readonly vector: TInput;
  readonly reasoningTrace: readonly string[];
  readonly synthesize: (vector: TInput) => TOutput;
  readonly humanAuthorized?: boolean;
  readonly soulImpactScore?: number;
  readonly timestamp?: string;
  readonly deltaId?: string;
}): DeltaEnvelope<TInput, TOutput> {
  const timestamp = params.timestamp ?? new Date().toISOString();
  const deltaId = params.deltaId ?? `delta_${randomUUID()}`;
  const humanAuthorized = params.humanAuthorized ?? false;
  const soulImpactScore = params.soulImpactScore ?? 0;
  const civicDimension = params.dimension === 'D11_CIVIC_BODY'
    || params.dimension === 'D12_CIVIC_SPIRIT'
    || params.dimension === 'D13_CIVIC_SOUL';
  const positiveSoulImpact = Number.isFinite(soulImpactScore) && soulImpactScore > 0;

  if (civicDimension && (!humanAuthorized || !positiveSoulImpact)) {
    const blockedPayload = {
      timestamp,
      pillar: params.pillar,
      dimension: params.dimension,
      prevHash: params.prevHash,
      status: 'DIVERGENT',
    };
    return {
      deltaId,
      timestamp,
      houseNode: 'DAVRO_HOUSE_ETETE_JAKPA',
      pillar: params.pillar,
      dimension: params.dimension,
      evidence: 'DIVERGENT',
      humanAuthorized,
      soulImpactScore,
      prevHash: params.prevHash,
      hash: computeKaiHash(blockedPayload),
      delta: { currentState: params.currentState, targetState: params.targetState },
      vector: params.vector,
      reasoningTrace: [
        ...params.reasoningTrace,
        '422 DIVERGENT: Blocked by ELION (D13 SOUL) or missing D1 human authorization.',
      ],
      zeroSignal: null,
    };
  }

  if (!humanAuthorized) {
    const stagedPayload = {
      timestamp,
      pillar: params.pillar,
      dimension: params.dimension,
      prevHash: params.prevHash,
      status: 'STAGED_ONLY',
    };
    return {
      deltaId,
      timestamp,
      houseNode: 'DAVRO_HOUSE_ETETE_JAKPA',
      pillar: params.pillar,
      dimension: params.dimension,
      evidence: 'STAGED_ONLY',
      humanAuthorized: false,
      soulImpactScore,
      prevHash: params.prevHash,
      hash: computeKaiHash(stagedPayload),
      delta: { currentState: params.currentState, targetState: params.targetState },
      vector: params.vector,
      reasoningTrace: [
        ...params.reasoningTrace,
        'STAGED_ONLY: No synthesis executed without explicit D1 human authorization.',
      ],
      zeroSignal: null,
    };
  }

  const zeroSignal = params.synthesize(params.vector);
  const evidence: EvidenceState = 'OBSERVED';
  const hash = computeKaiHash({
    timestamp,
    pillar: params.pillar,
    dimension: params.dimension,
    prevHash: params.prevHash,
    vector: params.vector,
    zeroSignal,
  });

  return {
    deltaId,
    timestamp,
    houseNode: 'DAVRO_HOUSE_ETETE_JAKPA',
    pillar: params.pillar,
    dimension: params.dimension,
    evidence,
    humanAuthorized,
    soulImpactScore,
    prevHash: params.prevHash,
    hash,
    delta: { currentState: params.currentState, targetState: params.targetState },
    vector: params.vector,
    reasoningTrace: params.reasoningTrace,
    zeroSignal,
  };
}
