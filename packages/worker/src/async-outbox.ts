import { computeKaiHash, type DeltaEnvelope } from '@oceanicos/types';

export type AsyncOutboxEntry = {
  readonly id: string;
  readonly envelope: DeltaEnvelope;
  readonly status: 'PENDING' | 'QUEUED' | 'ATTEMPTED' | 'BLOCKED' | 'UNKNOWN';
  readonly consentVerified: boolean | null;
  readonly soulEvidenceVerified: boolean | null;
};

export type AsyncOutboxDecision =
  | { readonly id: string; readonly status: 'ATTEMPTED' }
  | { readonly id: string; readonly status: 'NOT_EXECUTED'; readonly reason: string }
  | { readonly id: string; readonly status: 'BLOCKED_UNKNOWN'; readonly reason: string }
  | { readonly id: string; readonly status: 'BLOCKED_DIVERGENT'; readonly reason: string };

export type AsyncOutboxBatchResult = {
  readonly decisions: readonly AsyncOutboxDecision[];
  readonly attempted: readonly string[];
  readonly blocked: readonly AsyncOutboxDecision[];
  readonly unknown: readonly string[];
  readonly notExecuted: readonly string[];
};

export type AsyncOutboxOptions = {
  readonly verifyEnvelope: (envelope: DeltaEnvelope) => boolean | Promise<boolean>;
  readonly dispatch: (entry: AsyncOutboxEntry) => boolean | Promise<boolean>;
  readonly maxBatchSize?: number;
};

export const DEFAULT_ASYNC_OUTBOX_BATCH_SIZE = 50;
export const MAX_ASYNC_OUTBOX_BATCH_SIZE = 100;
const ORIGIN_DIMENSIONS = new Set(['D0_ORIGIN', 'D0_ORIGIN_VOID']);
const CIVIC_DIMENSIONS = new Set([
  'D11_BODY', 'D11_CIVIC_BODY',
  'D12_SPIRIT', 'D12_CIVIC_SPIRIT',
  'D13_SOUL', 'D13_CIVIC_SOUL',
]);

function digestMatches(envelope: DeltaEnvelope): boolean {
  if (!/^[a-f0-9]{64}$/.test(envelope.hash)) return false;

  return computeKaiHash({
    timestamp: envelope.timestamp,
    pillar: envelope.pillar,
    dimension: envelope.dimension,
    prevHash: envelope.prevHash,
    vector: envelope.vector,
    zeroSignal: envelope.zeroSignal,
  }) === envelope.hash;
}

function decision(
  id: string,
  status: Extract<AsyncOutboxDecision['status'], 'NOT_EXECUTED' | 'BLOCKED_UNKNOWN' | 'BLOCKED_DIVERGENT'>,
  reason: string,
): AsyncOutboxDecision {
  return { id, status, reason };
}

export async function processAsyncOutboxBatch(
  entries: readonly AsyncOutboxEntry[],
  options: AsyncOutboxOptions,
): Promise<AsyncOutboxBatchResult> {
  const maxBatchSize = options.maxBatchSize ?? DEFAULT_ASYNC_OUTBOX_BATCH_SIZE;
  if (!Number.isInteger(maxBatchSize) || maxBatchSize < 1 || maxBatchSize > MAX_ASYNC_OUTBOX_BATCH_SIZE) {
    throw new Error(`maxBatchSize must be an integer between 1 and ${MAX_ASYNC_OUTBOX_BATCH_SIZE}`);
  }
  if (entries.length > maxBatchSize) {
    throw new Error(`batch exceeds maxBatchSize (${maxBatchSize})`);
  }
  if (typeof options.verifyEnvelope !== 'function' || typeof options.dispatch !== 'function') {
    throw new Error('verifyEnvelope and dispatch callbacks are required');
  }

  const ids = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') {
      throw new Error('OUTBOX_ENTRY_INVALID');
    }
    if (!entry.id.trim()) throw new Error('OUTBOX_ID_REQUIRED');
    if (!entry.envelope || typeof entry.envelope !== 'object') {
      throw new Error(`OUTBOX_ENVELOPE_INVALID: ${entry.id}`);
    }
    if (ids.has(entry.id)) throw new Error(`OUTBOX_ID_DUPLICATE: ${entry.id}`);
    ids.add(entry.id);
  }

  const decisions: AsyncOutboxDecision[] = [];
  for (const entry of entries) {
    const { envelope } = entry;

    if (ORIGIN_DIMENSIONS.has(envelope.dimension)) {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'ORIGIN_EGRESS_PROHIBITED'));
      continue;
    }
    if (entry.status !== 'PENDING' && entry.status !== 'QUEUED') {
      decisions.push(decision(entry.id, 'NOT_EXECUTED', 'ENTRY_NOT_PENDING'));
      continue;
    }
    if (entry.consentVerified === false || entry.soulEvidenceVerified === false) {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'CONSENT_OR_SOUL_EVIDENCE_REJECTED'));
      continue;
    }
    if (entry.consentVerified !== true || entry.soulEvidenceVerified !== true) {
      decisions.push(decision(entry.id, 'BLOCKED_UNKNOWN', 'CONSENT_OR_SOUL_EVIDENCE_UNKNOWN'));
      continue;
    }
    if (!envelope.humanAuthorized) {
      decisions.push(decision(entry.id, 'NOT_EXECUTED', 'HUMAN_AUTHORIZATION_REQUIRED'));
      continue;
    }
    if (envelope.evidence === 'DIVERGENT') {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'ENVELOPE_DIVERGENT'));
      continue;
    }
    if (envelope.evidence !== 'VERIFIED') {
      decisions.push(decision(entry.id, 'BLOCKED_UNKNOWN', 'ENVELOPE_NOT_VERIFIED'));
      continue;
    }
    if (CIVIC_DIMENSIONS.has(envelope.dimension)
      && (!Number.isFinite(envelope.soulImpactScore) || envelope.soulImpactScore <= 0)) {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'SOUL_IMPACT_NOT_POSITIVE'));
      continue;
    }
    let matchesDigest: boolean;
    try {
      matchesDigest = digestMatches(envelope);
    } catch {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'ENVELOPE_HASH_INVALID'));
      continue;
    }
    if (!matchesDigest) {
      decisions.push(decision(entry.id, 'BLOCKED_DIVERGENT', 'ENVELOPE_HASH_MISMATCH'));
      continue;
    }

    let verified: boolean;
    try {
      verified = await options.verifyEnvelope(envelope);
    } catch {
      decisions.push(decision(entry.id, 'BLOCKED_UNKNOWN', 'ENVELOPE_VERIFIER_FAILED'));
      continue;
    }
    if (verified !== true) {
      decisions.push(decision(entry.id, verified === false ? 'BLOCKED_DIVERGENT' : 'BLOCKED_UNKNOWN',
        verified === false ? 'ENVELOPE_VERIFICATION_REJECTED' : 'ENVELOPE_VERIFICATION_UNKNOWN'));
      continue;
    }

    try {
      const dispatched = await options.dispatch(entry);
      decisions.push(dispatched === true
        ? { id: entry.id, status: 'ATTEMPTED' }
        : decision(entry.id, 'NOT_EXECUTED', 'DISPATCH_NOT_ACCEPTED'));
    } catch {
      decisions.push(decision(entry.id, 'BLOCKED_UNKNOWN', 'DISPATCH_OUTCOME_UNKNOWN'));
    }
  }

  return {
    decisions,
    attempted: decisions.filter((item) => item.status === 'ATTEMPTED').map((item) => item.id),
    blocked: decisions.filter((item) => item.status === 'BLOCKED_UNKNOWN' || item.status === 'BLOCKED_DIVERGENT'),
    unknown: decisions.filter((item) => item.status === 'BLOCKED_UNKNOWN').map((item) => item.id),
    notExecuted: decisions.filter((item) => item.status === 'NOT_EXECUTED').map((item) => item.id),
  };
}
