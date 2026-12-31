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

export type HarmonicPreflightResult = {
  status: HarmonicPreflightStatus;
  actionId: string;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  reasons: string[];
  evaluatedAt: string;
};

const UNIT_INTERVAL = (value: number | null): value is number =>
  typeof value === 'number'
  && Number.isFinite(value)
  && value >= 0
  && value <= 1;

/**
 * Fail-closed SOUL pre-flight for a proposed macro action.
 *
 * This gate evaluates evidence; it grants no authority and executes no action.
 * Caller-supplied booleans and scores are not upgraded to observation by this
 * function. Missing evidence remains UNKNOWN.
 */
export function evaluateHarmonicPreflight(
  input: HarmonicPreflightInput,
  now: () => string = () => new Date().toISOString(),
): HarmonicPreflightResult {
  const reasons: string[] = [];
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

  if (evidence.some((value) => value === null) || impacts.some((value) => !UNIT_INTERVAL(value))) {
    reasons.push('SOUL_PRE_FLIGHT_EVIDENCE_INCOMPLETE');
  }
  if (evidence.some((value) => value === false)) {
    reasons.push('REQUIRED_AUTHORITY_CONSENT_OR_OBSERVATION_MISSING');
  }

  if (reasons.length > 0) {
    return {
      status: evidence.some((value) => value === false) ? 'NOT_EXECUTED' : 'UNKNOWN',
      actionId: input.actionId,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons,
      evaluatedAt: now(),
    };
  }

  if (
    (input.presenceImpact as number) < 0.6
    || (input.mentalWellbeingImpact as number) < 0.6
    || (input.culturalVitalityImpact as number) < 0.6
    || (input.harmRisk as number) > 0.1
  ) {
    reasons.push('SOUL_METRIC_THRESHOLD_NOT_MET');
    return {
      status: 'BLOCK_DIVERGENT',
      actionId: input.actionId,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons,
      evaluatedAt: now(),
    };
  }

  return {
    status: 'ALLOW',
    actionId: input.actionId,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    reasons: [],
    evaluatedAt: now(),
  };
}

export type SoulHarmonicGateStatus =
  | 'ALLOW'
  | 'VERIFIED'
  | 'OBSERVED'
  | 'UNKNOWN'
  | 'DIVERGENT'
  | 'NOT_EXECUTED';

export type SoulHarmonicGateResult = {
  status: SoulHarmonicGateStatus;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  reasons: string[];
};

/**
 * Admission-only middleware contract for a proposed macro action.
 * A form that passes the local thresholds is still caller-declared. The gate
 * returns UNKNOWN for that case. It does not observe the soul, and it never
 * executes a transition.
 */
export function soulHarmonicGate(input: HarmonicPreflightInput): SoulHarmonicGateResult {
  const preflight = evaluateHarmonicPreflight(input);
  if (preflight.status === 'ALLOW') {
    return {
      status: 'UNKNOWN',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons: ['CALLER_DECLARED_NOT_SOUL_EVIDENCE'],
    };
  }
  if (preflight.status === 'BLOCK_DIVERGENT') {
    return { status: 'DIVERGENT', execution: 'NOT_EXECUTED', ledgerMutation: false, reasons: preflight.reasons };
  }
  if (preflight.status === 'NOT_EXECUTED') {
    return { status: 'NOT_EXECUTED', execution: 'NOT_EXECUTED', ledgerMutation: false, reasons: preflight.reasons };
  }
  return { status: 'UNKNOWN', execution: 'NOT_EXECUTED', ledgerMutation: false, reasons: preflight.reasons };
}
