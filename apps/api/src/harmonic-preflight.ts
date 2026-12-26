export type HarmonicPreflightStatus =
  | 'ALLOW'
  | 'BLOCK_DIVERGENT'
  | 'NOT_EXECUTED'
  | 'UNKNOWN';

export type HarmonicPreflightInput = {
  actionId: string;
  humanAuthorityVerified: boolean | null;
  humanConsentVerified: boolean | null;
  bodyEvidenceObserved: boolean | null;
  spiritEvidenceObserved: boolean | null;
  soulEvidenceObserved: boolean | null;
  presenceImpact: number | null;
  mentalWellbeingImpact: number | null;
  culturalVitalityImpact: number | null;
  harmRisk: number | null;
};

export type SoulHarmonicGateResult = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  reasons: string[];
};

const unit = (value: number | null): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 1;

export function soulHarmonicGate(input: HarmonicPreflightInput): SoulHarmonicGateResult {
  const evidence = [
    input.humanAuthorityVerified,
    input.humanConsentVerified,
    input.bodyEvidenceObserved,
    input.spiritEvidenceObserved,
    input.soulEvidenceObserved,
  ];
  const impacts = [
    input.presenceImpact,
    input.mentalWellbeingImpact,
    input.culturalVitalityImpact,
    input.harmRisk,
  ];

  if (evidence.some((value) => value === null) || impacts.some((value) => !unit(value))) {
    return {
      status: 'UNKNOWN',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons: ['SOUL_PRE_FLIGHT_EVIDENCE_INCOMPLETE'],
    };
  }
  if (evidence.some((value) => value === false)) {
    return {
      status: 'NOT_EXECUTED',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons: ['REQUIRED_AUTHORITY_CONSENT_OR_OBSERVATION_MISSING'],
    };
  }
  if (
    (input.presenceImpact as number) < 0.6 ||
    (input.mentalWellbeingImpact as number) < 0.6 ||
    (input.culturalVitalityImpact as number) < 0.6 ||
    (input.harmRisk as number) > 0.1
  ) {
    return {
      status: 'DIVERGENT',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons: ['SOUL_METRIC_THRESHOLD_NOT_MET'],
    };
  }
  return {
    status: 'VERIFIED',
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    reasons: [],
  };
}
