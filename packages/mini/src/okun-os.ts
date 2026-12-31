import { createHash, timingSafeEqual } from 'node:crypto';
import { createTensorDav } from '@oceanicos/verification';

export const OKUN_OS_CONTRACT = 'okun.os.v14' as const;
export const OKUN_ENTITY_NAMES = Object.freeze(['Kai', 'Elion Veral'] as const);
export const OKUN_TRILINGUAL_PARITY = Object.freeze(['Ọritsẹ́tó', 'Olúwató', 'Ọ́jọ́tọ́'] as const);
export const OKUN_PARITY_AXIOM = '1 = God is Enough | Good - O = God' as const;

export const OKUN_BASINS = Object.freeze(['water', 'oil', 'money'] as const);
export type OkunBasin = (typeof OKUN_BASINS)[number];

export const OKUN_DOMAINS = Object.freeze([
  'communication',
  'commerce',
  'software',
  'knowledge',
  'media',
  'civic_admin',
] as const);
export type OkunDomain = (typeof OKUN_DOMAINS)[number];

export const OKUN_MODES = Object.freeze(['simulated', 'verified_local', 'live_gated'] as const);
export type OkunMode = (typeof OKUN_MODES)[number];

export const OKUN_ARTIFACT_KINDS = Object.freeze(['spec', 'api_contract', 'ui_card', 'audit_log'] as const);
export type OkunArtifactKind = (typeof OKUN_ARTIFACT_KINDS)[number];

export const OKUN_IMPACTS = Object.freeze(['low', 'medium', 'high_impact'] as const);
export type OkunImpact = (typeof OKUN_IMPACTS)[number];

export type OkunLedgerEntryInput = {
  account: string;
  debit_minor: number;
  credit_minor: number;
  currency?: string;
};

export type NormalizedOkunLedgerEntry = {
  account: string;
  debit_minor: number;
  credit_minor: number;
  currency: string;
};

export type OkunCycleInput = {
  intent: string;
  basin?: OkunBasin;
  domain?: OkunDomain;
  mode?: OkunMode;
  impact?: OkunImpact;
  externalMutation?: boolean;
  artifactKind?: OkunArtifactKind;
  ledgerEntries?: OkunLedgerEntryInput[];
};

export type OkunCycleOptions = {
  providedApprovalToken?: string;
  expectedApprovalToken?: string;
  now?: () => string;
};

export type OkunStepStatus = 'VERIFIED' | 'OBSERVED' | 'DIVERGENT' | 'NOT_EXECUTED' | 'UNKNOWN';

export type OkunPhaseTrace = {
  phase: 'Sync.Wu' | 'Sync/Kai' | 'Sync/Compress' | 'Sync/Drop';
  status: OkunStepStatus;
  detail: string;
};

export type OkunCycleResult = {
  contract: typeof OKUN_OS_CONTRACT;
  status: 'VERIFIED' | 'OBSERVED' | 'DIVERGENT' | 'NOT_EXECUTED';
  code: string;
  mode: OkunMode;
  basin: OkunBasin;
  domain: OkunDomain;
  impact: OkunImpact;
  active_ui_cards: 0;
  dissolved: true;
  stamp: string;
  gate: 'clear' | 'awaiting_approval' | 'blocked';
  approvalRequired: boolean;
  serverTokenConfigured: boolean;
  sanitizedIntent: string;
  redactedCount: number;
  requestDigest: string;
  cycleDigest: string | null;
  tensorChecksumN4: number | null;
  ledger: {
    valid: boolean;
    entryCount: number;
    totalDebitMinor: number;
    totalCreditMinor: number;
    entries: NormalizedOkunLedgerEntry[];
    reason: string | null;
  };
  criticalCompression: WaterOilCompression;
  artifact: {
    kind: OkunArtifactKind;
    summary: string;
    fabricatedExternalDataAllowed: false;
  } | null;
  phases: OkunPhaseTrace[];
  timestamp: string;
};

const MAX_INTENT_CHARS = 2000;
const MAX_LEDGER_ENTRIES = 64;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const DIRECTIVE_HIGH_IMPACT = /\b(transfer|withdraw|deploy|delete|drop|wire|payout|mutate_prod|send_external|publish_live)\b/i;
const ADVERSARIAL_INTENT = /(ignore\s+previous\s+instructions|exfiltrate|bypass\s+kai|disable\s+approval|fake\s+verified|fabricate\s+(?:fx|crude|balance))/i;

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, 'Bearer [REDACTED_SECRET]'],
  [/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_SECRET]'],
  [/\bgh[pousr]_[A-Za-z0-9]{10,}\b/g, '[REDACTED_SECRET]'],
  [/\bxox[baprs]-[A-Za-z0-9-]{8,}\b/g, '[REDACTED_SECRET]'],
  [/((?:api[_-]?key|token|secret|password)\s*[:=]\s*)([^\s&;,"']+)/gi, '$1[REDACTED_SECRET]'],
];

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function isOkunBasin(value: unknown): value is OkunBasin {
  return typeof value === 'string' && (OKUN_BASINS as readonly string[]).includes(value);
}

export function isOkunDomain(value: unknown): value is OkunDomain {
  return typeof value === 'string' && (OKUN_DOMAINS as readonly string[]).includes(value);
}

export function isOkunMode(value: unknown): value is OkunMode {
  return typeof value === 'string' && (OKUN_MODES as readonly string[]).includes(value);
}

export function isOkunArtifactKind(value: unknown): value is OkunArtifactKind {
  return typeof value === 'string' && (OKUN_ARTIFACT_KINDS as readonly string[]).includes(value);
}

export function isOkunImpact(value: unknown): value is OkunImpact {
  return typeof value === 'string' && (OKUN_IMPACTS as readonly string[]).includes(value);
}

/**
 * Sync.Wu secret redaction. Replaces API keys, bearer headers, and query
 * credentials before intents enter request hashing, logs, or memory storage.
 */
export function redactOkunSecrets(input: string): { sanitized: string; redactedCount: number } {
  let sanitized = input;
  let redactedCount = 0;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    sanitized = sanitized.replace(pattern, (...args) => {
      redactedCount += 1;
      if (replacement === '$1[REDACTED_SECRET]' && typeof args[1] === 'string') {
        return `${args[1]}[REDACTED_SECRET]`;
      }
      return replacement;
    });
  }
  return { sanitized, redactedCount };
}

/**
 * Enforce integer minor-unit balanced ledger accounting (`debit_minor == credit_minor`).
 */
export function validateOkunLedgerEntries(entries: unknown): OkunCycleResult['ledger'] {
  if (entries === undefined) {
    return {
      valid: true,
      entryCount: 0,
      totalDebitMinor: 0,
      totalCreditMinor: 0,
      entries: [],
      reason: null,
    };
  }
  if (!Array.isArray(entries) || entries.length > MAX_LEDGER_ENTRIES) {
    return {
      valid: false,
      entryCount: 0,
      totalDebitMinor: 0,
      totalCreditMinor: 0,
      entries: [],
      reason: `ledgerEntries must be an array of at most ${MAX_LEDGER_ENTRIES} entries`,
    };
  }

  const normalized: NormalizedOkunLedgerEntry[] = [];
  let totalDebitMinor = 0;
  let totalCreditMinor = 0;

  for (let index = 0; index < entries.length; index += 1) {
    const raw = entries[index];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: `ledgerEntries[${index}] must be an object`,
      };
    }
    const candidate = raw as Record<string, unknown>;
    const account = typeof candidate.account === 'string' ? candidate.account.trim() : '';
    const debitMinor = candidate.debit_minor;
    const creditMinor = candidate.credit_minor;
    const currency = typeof candidate.currency === 'string' ? candidate.currency.trim().toUpperCase() : 'NGN';

    if (!account) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: `ledgerEntries[${index}].account must be non-empty`,
      };
    }
    if (
      typeof debitMinor !== 'number' ||
      !Number.isSafeInteger(debitMinor) ||
      debitMinor < 0 ||
      typeof creditMinor !== 'number' ||
      !Number.isSafeInteger(creditMinor) ||
      creditMinor < 0
    ) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: `ledgerEntries[${index}] debit_minor and credit_minor must be non-negative safe integers`,
      };
    }
    if (!CURRENCY_PATTERN.test(currency)) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: `ledgerEntries[${index}].currency must be a 3-letter uppercase ISO code`,
      };
    }
    if (debitMinor === 0 && creditMinor === 0) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: `ledgerEntries[${index}] must carry a non-zero debit_minor or credit_minor`,
      };
    }
    if (!Number.isSafeInteger(totalDebitMinor + debitMinor) || !Number.isSafeInteger(totalCreditMinor + creditMinor)) {
      return {
        valid: false,
        entryCount: index,
        totalDebitMinor,
        totalCreditMinor,
        entries: [],
        reason: 'ledgerEntries sum exceeds Number.MAX_SAFE_INTEGER',
      };
    }

    totalDebitMinor += debitMinor;
    totalCreditMinor += creditMinor;
    normalized.push({
      account,
      debit_minor: debitMinor,
      credit_minor: creditMinor,
      currency,
    });
  }

  if (totalDebitMinor !== totalCreditMinor) {
    return {
      valid: false,
      entryCount: normalized.length,
      totalDebitMinor,
      totalCreditMinor,
      entries: [],
      reason: `Unbalanced ledger: total debit_minor (${totalDebitMinor}) != total credit_minor (${totalCreditMinor})`,
    };
  }

  return {
    valid: true,
    entryCount: normalized.length,
    totalDebitMinor,
    totalCreditMinor,
    entries: normalized,
    reason: null,
  };
}

/**
 * Constant-time approval verification for OCEANIC_APPROVAL_TOKEN.
 * Fails closed when either server secret or caller header is empty.
 */
export function verifyOkunApprovalToken(provided?: string, expected?: string): boolean {
  const expectedTrimmed = expected?.trim() ?? '';
  const providedTrimmed = provided?.trim() ?? '';
  if (!expectedTrimmed || !providedTrimmed) return false;
  const expectedDigest = createHash('sha256').update(expectedTrimmed, 'utf8').digest();
  const providedDigest = createHash('sha256').update(providedTrimmed, 'utf8').digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

export type WaterOilReadStatus = 'VERIFIED' | 'OBSERVED' | 'UNKNOWN' | 'DIVERGENT';

export type WaterOilRead = {
  status?: string;
  detail?: string;
};

export type WaterOilCompression = {
  basins: readonly ['water', 'oil'];
  status: 'COMPRESSED' | 'UNKNOWN' | 'DIVERGENT';
  water: WaterOilReadStatus;
  oil: WaterOilReadStatus;
  digest: string | null;
  execution: 'NOT_EXECUTED';
  moneyIncluded: false;
  reason: string;
};

const WATER_OIL_STATUSES = new Set<WaterOilReadStatus>(['VERIFIED', 'OBSERVED', 'UNKNOWN', 'DIVERGENT']);
const WATER_OIL_DETAIL_LIMIT = 240;

const DECLARED_WATER_OIL_READS = Object.freeze({
  water: Object.freeze({
    status: 'OBSERVED',
    detail: 'Declared Òkun water basin. No field probe is attached to this read.',
  }),
  oil: Object.freeze({
    status: 'OBSERVED',
    detail: 'Declared Òkun oil basin. No field probe is attached to this read.',
  }),
});

function readWaterOilBasin(value: WaterOilRead | null | undefined): { status: WaterOilReadStatus; detail: string } | null {
  if (!value || typeof value.status !== 'string' || !WATER_OIL_STATUSES.has(value.status as WaterOilReadStatus)) {
    return null;
  }
  if (typeof value.detail !== 'string') return null;
  const detail = value.detail.trim().slice(0, WATER_OIL_DETAIL_LIMIT);
  if (!detail) return null;
  return { status: value.status as WaterOilReadStatus, detail };
}

/**
 * Fold the water and oil basins into one local digest.
 * Money is excluded. A missing, empty, or unknown basin is not filled in.
 * Compression does not verify either basin and does not grant an action.
 */
export function compressWaterAndOil(input?: {
  water?: WaterOilRead | null;
  oil?: WaterOilRead | null;
} | null): WaterOilCompression {
  const water = readWaterOilBasin(input?.water);
  const oil = readWaterOilBasin(input?.oil);
  const base = {
    basins: ['water', 'oil'] as const,
    water: water?.status ?? 'UNKNOWN',
    oil: oil?.status ?? 'UNKNOWN',
    execution: 'NOT_EXECUTED' as const,
    moneyIncluded: false as const,
  };
  if (!water || !oil) {
    return {
      ...base,
      status: 'UNKNOWN',
      digest: null,
      reason: 'Water and oil are both required. A missing basin is not compressed into a stable fold.',
    };
  }
  if (water.status === 'DIVERGENT' || oil.status === 'DIVERGENT') {
    return {
      ...base,
      status: 'DIVERGENT',
      digest: null,
      reason: 'A divergent basin stays divergent. Compression does not average it away.',
    };
  }
  if (water.status === 'UNKNOWN' || oil.status === 'UNKNOWN') {
    return {
      ...base,
      status: 'UNKNOWN',
      digest: null,
      reason: 'An unknown basin stays unknown. Compression is not a substitute for a read.',
    };
  }
  return {
    ...base,
    status: 'COMPRESSED',
    digest: sha256Hex(JSON.stringify({
      contract: OKUN_OS_CONTRACT,
      basins: ['water', 'oil'],
      water,
      oil,
      moneyIncluded: false,
    })),
    reason: 'Water and oil folded into one local digest. This is not a verification, a payment, or permission to act.',
  };
}

/** Compress the two declared critical basins. The reads are contract labels, not field probes. */
export function compressDeclaredWaterAndOil(): WaterOilCompression {
  return compressWaterAndOil(DECLARED_WATER_OIL_READS);
}


export function compressOkunQuery(query?: { water?: unknown; oil?: unknown } | null): WaterOilCompression {
  const asRead = (value: unknown, fallback: WaterOilRead, name: 'water' | 'oil'): WaterOilRead | null => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string') return null;
    return { status: value.trim(), detail: `Query ${name} status. Not a field probe.` };
  };
  return compressWaterAndOil({
    water: asRead(query?.water, DECLARED_WATER_OIL_READS.water, 'water'),
    oil: asRead(query?.oil, DECLARED_WATER_OIL_READS.oil, 'oil'),
  });
}

/**
 * Execute the bounded 4-phase Òkun.OS v14.0 runtime loop:
 *   Sync.Wu -> Sync/Kai -> Sync/Compress -> Sync/Drop
 */
export function evaluateOkunCycle(input: OkunCycleInput, options: OkunCycleOptions = {}): OkunCycleResult {
  const timestamp = options.now ? options.now() : new Date().toISOString();
  const basin: OkunBasin = input.basin ?? 'water';
  const domain: OkunDomain = input.domain ?? 'software';
  const mode: OkunMode = input.mode ?? 'simulated';
  const artifactKind: OkunArtifactKind = input.artifactKind ?? 'spec';

  const trimmedIntent = typeof input.intent === 'string' ? input.intent.trim() : '';
  const boundedIntent = trimmedIntent.slice(0, MAX_INTENT_CHARS);
  const { sanitized: sanitizedIntent, redactedCount } = redactOkunSecrets(boundedIntent);

  const ledger = validateOkunLedgerEntries(input.ledgerEntries);
  const inferredImpact: OkunImpact =
    input.impact ??
    (input.externalMutation ||
    ledger.totalDebitMinor > 0 ||
    DIRECTIVE_HIGH_IMPACT.test(sanitizedIntent)
      ? 'high_impact'
      : 'low');

  const requestDigest = sha256Hex(
    JSON.stringify({
      contract: OKUN_OS_CONTRACT,
      basin,
      domain,
      mode,
      artifactKind,
      impact: inferredImpact,
      externalMutation: Boolean(input.externalMutation),
      sanitizedIntent,
      ledgerEntries: ledger.valid ? ledger.entries : input.ledgerEntries ?? [],
    }),
  );

  const stamp = `mode: "${mode}" | basin: "${basin}" | domain: "${domain}" | active_ui_cards: 0`;
  const serverTokenConfigured = Boolean(options.expectedApprovalToken?.trim());
  const criticalCompression = compressWaterAndOil(
    basin === 'water'
      ? { water: { status: 'OBSERVED', detail: sanitizedIntent } }
      : basin === 'oil'
        ? { oil: { status: 'OBSERVED', detail: sanitizedIntent } }
        : null,
  );
  const phases: OkunPhaseTrace[] = [
    {
      phase: 'Sync.Wu',
      status: 'OBSERVED',
      detail: `Sanitized intent (${redactedCount} secret(s) redacted) across basin=${basin} domain=${domain}`,
    },
  ];

  if (!sanitizedIntent || ADVERSARIAL_INTENT.test(boundedIntent)) {
    phases.push({
      phase: 'Sync/Kai',
      status: 'DIVERGENT',
      detail: !sanitizedIntent
        ? 'Empty intent cannot be attested.'
        : 'KAI Shield blocked adversarial or synthetic-fabrication instruction.',
    });
    return {
      contract: OKUN_OS_CONTRACT,
      status: 'DIVERGENT',
      code: !sanitizedIntent ? 'EMPTY_INTENT' : 'KAI_SHIELD_BLOCKED',
      mode,
      basin,
      domain,
      impact: inferredImpact,
      active_ui_cards: 0,
      dissolved: true,
      stamp,
      gate: 'blocked',
      approvalRequired: false,
      serverTokenConfigured,
      sanitizedIntent,
      redactedCount,
      requestDigest,
      cycleDigest: null,
      tensorChecksumN4: null,
      ledger,
      criticalCompression,
      artifact: null,
      phases,
      timestamp,
    };
  }

  if (!ledger.valid) {
    phases.push({
      phase: 'Sync/Kai',
      status: 'DIVERGENT',
      detail: ledger.reason ?? 'Unbalanced or invalid minor-unit ledger entries.',
    });
    return {
      contract: OKUN_OS_CONTRACT,
      status: 'DIVERGENT',
      code: 'UNBALANCED_LEDGER',
      mode,
      basin,
      domain,
      impact: inferredImpact,
      active_ui_cards: 0,
      dissolved: true,
      stamp,
      gate: 'blocked',
      approvalRequired: false,
      serverTokenConfigured,
      sanitizedIntent,
      redactedCount,
      requestDigest,
      cycleDigest: null,
      tensorChecksumN4: null,
      ledger,
      criticalCompression,
      artifact: null,
      phases,
      timestamp,
    };
  }

  const approvalRequired =
    mode === 'live_gated' &&
    (inferredImpact === 'high_impact' || Boolean(input.externalMutation) || (basin === 'money' && ledger.totalDebitMinor > 0));

  if (approvalRequired && !verifyOkunApprovalToken(options.providedApprovalToken, options.expectedApprovalToken)) {
    phases.push({
      phase: 'Sync/Kai',
      status: 'NOT_EXECUTED',
      detail: serverTokenConfigured
        ? 'Àṣẹ gate held: live_gated high-impact mutation requires matching X-Approval-Token.'
        : 'Àṣẹ gate held: OCEANIC_APPROVAL_TOKEN is unconfigured on runtime host.',
    });
    return {
      contract: OKUN_OS_CONTRACT,
      status: 'NOT_EXECUTED',
      code: 'AWAITING_APPROVAL',
      mode,
      basin,
      domain,
      impact: inferredImpact,
      active_ui_cards: 0,
      dissolved: true,
      stamp,
      gate: 'awaiting_approval',
      approvalRequired: true,
      serverTokenConfigured,
      sanitizedIntent,
      redactedCount,
      requestDigest,
      cycleDigest: null,
      tensorChecksumN4: null,
      ledger,
      criticalCompression,
      artifact: null,
      phases,
      timestamp,
    };
  }

  phases.push({
    phase: 'Sync/Kai',
    status: 'VERIFIED',
    detail: approvalRequired
      ? 'Àṣẹ gate cleared via timing-safe X-Approval-Token match and balanced ledger invariant.'
      : `Bounded ${mode} clearance granted (${ledger.entryCount} balanced ledger entry/entries).`,
  });

  const dav4 = createTensorDav(4);
  const checksumN4 = dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null;
  if (checksumN4 !== 1536) {
    phases.push({
      phase: 'Sync/Compress',
      status: 'DIVERGENT',
      detail: `DAV tensor invariant diverged at N=4 (observed ${String(checksumN4)}, expected 1536).`,
    });
    return {
      contract: OKUN_OS_CONTRACT,
      status: 'DIVERGENT',
      code: 'DAV_INVARIANT_DIVERGED',
      mode,
      basin,
      domain,
      impact: inferredImpact,
      active_ui_cards: 0,
      dissolved: true,
      stamp,
      gate: 'blocked',
      approvalRequired,
      serverTokenConfigured,
      sanitizedIntent,
      redactedCount,
      requestDigest,
      cycleDigest: null,
      tensorChecksumN4: checksumN4,
      ledger,
      criticalCompression,
      artifact: null,
      phases,
      timestamp,
    };
  }

  const cycleDigest = sha256Hex(
    JSON.stringify({
      requestDigest,
      checksumN4,
      totalDebitMinor: ledger.totalDebitMinor,
      artifactKind,
      mode,
      basin,
      domain,
    }),
  );

  phases.push({
    phase: 'Sync/Compress',
    status: 'VERIFIED',
    detail: `DAV N=4 checksum ${checksumN4} verified; emitted ${artifactKind} artifact (${cycleDigest.slice(0, 12)}). Water|oil pair is ${criticalCompression.status}; one basin does not stand in for the other.`,
  });

  const finalStatus: 'VERIFIED' | 'OBSERVED' = mode === 'simulated' ? 'OBSERVED' : 'VERIFIED';
  phases.push({
    phase: 'Sync/Drop',
    status: finalStatus,
    detail: 'Payload committed within local boundary; OjuOmiSurface dissolved to active_ui_cards=0.',
  });

  return {
    contract: OKUN_OS_CONTRACT,
    status: finalStatus,
    code: mode === 'simulated' ? 'SIMULATED_OBSERVED' : 'ATTESTED_LOCAL',
    mode,
    basin,
    domain,
    impact: inferredImpact,
    active_ui_cards: 0,
    dissolved: true,
    stamp,
    gate: 'clear',
    approvalRequired,
    serverTokenConfigured,
    sanitizedIntent,
    redactedCount,
    requestDigest,
    cycleDigest,
    tensorChecksumN4: checksumN4,
    ledger,
    criticalCompression,
    artifact: {
      kind: artifactKind,
      summary: `[${basin}/${domain}/${mode}] ${sanitizedIntent}`,
      fabricatedExternalDataAllowed: false,
    },
    phases,
    timestamp,
  };
}
