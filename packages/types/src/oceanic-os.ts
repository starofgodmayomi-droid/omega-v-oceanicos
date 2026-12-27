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
