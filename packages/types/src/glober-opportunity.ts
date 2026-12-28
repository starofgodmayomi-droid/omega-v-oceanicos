export type GloberOpportunityEvidenceState =
  | 'PROPOSED'
  | 'OBSERVED'
  | 'VERIFIED'
  | 'UNKNOWN'
  | 'DIVERGENT';

export type GloberOpportunityCategory =
  | 'ENGINEERING'
  | 'DESIGN'
  | 'PRODUCT'
  | 'OPERATIONS'
  | 'SUPPORT'
  | 'SALES'
  | 'TRAINING'
  | 'RESEARCH'
  | 'CIVIC_GOOD';

export type GloberOpportunity = {
  readonly id: string;
  readonly source: 'GLOBAL_BOARD' | 'FREELANCE_NETWORK' | 'AI_TRAINING_RAIL' | 'DIRECT_CONTRACT';
  readonly title: string;
  readonly category: GloberOpportunityCategory;
  readonly location: string | null;
  readonly workMode: 'REMOTE' | 'HYBRID' | 'ONSITE' | 'UNKNOWN';
  readonly settlementCurrencies: readonly string[];
  readonly state: GloberOpportunityEvidenceState;
  readonly evidenceDigest: string | null;
  readonly sourceUrl: string | null;
  readonly observedAt: string | null;
  readonly humanAuthorized: false;
  readonly execution: 'NOT_EXECUTED';
};

export type GloberOpportunityValidation =
  | { readonly valid: true; readonly opportunity: GloberOpportunity }
  | { readonly valid: false; readonly reason: 'INVALID_GLOBER_OPPORTUNITY' | 'VERIFIED_REQUIRES_EVIDENCE' };

const HEX_64 = /^[0-9a-f]{64}$/;

export function validateGloberOpportunity(input: unknown): GloberOpportunityValidation {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' };
  }
  const value = input as Record<string, unknown>;
  if (
    typeof value.id !== 'string' ||
    !value.id.trim() ||
    typeof value.title !== 'string' ||
    !value.title.trim() ||
    typeof value.category !== 'string' ||
    typeof value.workMode !== 'string' ||
    !Array.isArray(value.settlementCurrencies) ||
    typeof value.state !== 'string'
  ) {
    return { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' };
  }
  if (value.humanAuthorized !== false || value.execution !== 'NOT_EXECUTED') {
    return { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' };
  }
  if (value.state === 'VERIFIED') {
    if (typeof value.evidenceDigest !== 'string' || !HEX_64.test(value.evidenceDigest)) {
      return { valid: false, reason: 'VERIFIED_REQUIRES_EVIDENCE' };
    }
  }
  return { valid: true, opportunity: value as unknown as GloberOpportunity };
}
