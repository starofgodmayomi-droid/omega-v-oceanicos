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
