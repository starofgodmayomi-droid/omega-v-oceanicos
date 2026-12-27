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
const ISO_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const SOURCES = ['GLOBAL_BOARD', 'FREELANCE_NETWORK', 'AI_TRAINING_RAIL', 'DIRECT_CONTRACT'] as const;
const CATEGORIES = [
  'ENGINEERING',
  'DESIGN',
  'PRODUCT',
  'OPERATIONS',
  'SUPPORT',
  'SALES',
  'TRAINING',
  'RESEARCH',
  'CIVIC_GOOD',
] as const;
const WORK_MODES = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'] as const;
const EVIDENCE_STATES = ['PROPOSED', 'OBSERVED', 'VERIFIED', 'UNKNOWN', 'DIVERGENT'] as const;

function isOneOf<const T extends readonly string[]>(value: unknown, values: T): value is T[number] {
  return typeof value === 'string' && values.includes(value);
}

function isBoundedText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function isNullableBoundedText(value: unknown, maxLength: number): value is string | null {
  return value === null || isBoundedText(value, maxLength);
}

function isSafeSourceUrl(value: string | null): boolean {
  if (value === null) return true;
  if (value !== value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isIsoTimestamp(value: string | null): boolean {
  if (value === null) return true;
  const match = ISO_TIMESTAMP.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && hour <= 23
    && minute <= 59
    && second <= 59;
}

export function validateGloberOpportunity(input: unknown): GloberOpportunityValidation {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' };
  }
  const value = input as Record<string, unknown>;
  if (
    !isBoundedText(value.id, 128) ||
    !isBoundedText(value.title, 240) ||
    !isOneOf(value.source, SOURCES) ||
    !isOneOf(value.category, CATEGORIES) ||
    !isOneOf(value.workMode, WORK_MODES) ||
    !isOneOf(value.state, EVIDENCE_STATES) ||
    !Array.isArray(value.settlementCurrencies) ||
    value.settlementCurrencies.length > 16 ||
    !value.settlementCurrencies.every((currency) => isBoundedText(currency, 16)) ||
    !isNullableBoundedText(value.location, 120) ||
    !isNullableBoundedText(value.sourceUrl, 2048) ||
    !isSafeSourceUrl(value.sourceUrl) ||
    !isNullableBoundedText(value.observedAt, 64) ||
    !isIsoTimestamp(value.observedAt) ||
    (value.evidenceDigest !== null && typeof value.evidenceDigest !== 'string')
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
  if (value.evidenceDigest !== null && !HEX_64.test(value.evidenceDigest)) {
    return { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' };
  }
  return {
    valid: true,
    opportunity: {
      id: value.id.trim(),
      source: value.source,
      title: value.title.trim(),
      category: value.category,
      location: value.location === null ? null : value.location.trim(),
      workMode: value.workMode,
      settlementCurrencies: value.settlementCurrencies.map((currency) => currency.trim()),
      state: value.state,
      evidenceDigest: value.evidenceDigest,
      sourceUrl: value.sourceUrl,
      observedAt: value.observedAt,
      humanAuthorized: false,
      execution: 'NOT_EXECUTED',
    },
  };
}
