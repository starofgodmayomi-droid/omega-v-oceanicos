import crypto from 'node:crypto';

/**
 * ∆VRØ HOUSE async outbox guard (ASYNC plane, D11–D13).
 *
 * `processAsyncOutboxBatch` decides which outbox items may leave the house.
 * It is a pure guard: it never sends, retries, or mutates an item. Blocked
 * items stay where they are — fail closed, not fail open.
 */
export type AsyncOutboxStatus = 'ACCEPTED' | 'REJECTED';

export type AsyncOutboxRejectReason =
  | 'ORIGIN_VOID_LEAK'
  | 'INTENT_MISSING'
  | 'CONSENT_MISSING'
  | 'KAI_HASH_MISSING'
  | 'KAI_HASH_MISMATCH';

export interface AsyncOutboxItem {
  readonly id: string;
  readonly origin: string;
  readonly intent: string;
  readonly consent: boolean;
  readonly kaiHash?: string;
  readonly [key: string]: unknown;
}

export interface AsyncOutboxDecision {
  readonly id: string;
  readonly status: AsyncOutboxStatus;
  readonly reason: AsyncOutboxRejectReason | 'OK';
}

export interface AsyncOutboxBatchResult {
  readonly accepted: readonly AsyncOutboxItem[];
  readonly rejected: readonly { id: string; reason: AsyncOutboxRejectReason }[];
  readonly decisions: readonly AsyncOutboxDecision[];
  readonly execution: 'NOT_EXECUTED';
}

const MAX_BATCH = 256;
const MAX_TEXT_LENGTH = 2000;
const KAI_HASH_PATTERN = /^[0-9a-f]{64}$/;
const VOID_ORIGIN_PATTERN = /^d0(\b|_)/i;

const canonical = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
};

export function computeOutboxKaiHash(item: Record<string, unknown>): string {
  const { kaiHash: _ignored, ...content } = item;
  return crypto.createHash('sha256').update(canonical(content)).digest('hex');
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const rejectReason = (item: Partial<AsyncOutboxItem>): AsyncOutboxRejectReason | null => {
  const origin = text(item.origin);
  if (VOID_ORIGIN_PATTERN.test(origin) || JSON.stringify(item).includes('D0_ORIGIN_VOID')) {
    return 'ORIGIN_VOID_LEAK';
  }
  const intent = text(item.intent);
  if (!intent || intent.length > MAX_TEXT_LENGTH) return 'INTENT_MISSING';
  if (item.consent !== true) return 'CONSENT_MISSING';
  const supplied = typeof item.kaiHash === 'string' ? item.kaiHash.trim().toLowerCase() : '';
  if (!KAI_HASH_PATTERN.test(supplied)) return 'KAI_HASH_MISSING';
  if (computeOutboxKaiHash(item as Record<string, unknown>) !== supplied) return 'KAI_HASH_MISMATCH';
  return null;
};

export function processAsyncOutboxBatch(
  items: readonly unknown[],
  options: { maxBatch?: number } = {},
): AsyncOutboxBatchResult {
  const limit = Math.min(options.maxBatch ?? MAX_BATCH, MAX_BATCH);
  const accepted: AsyncOutboxItem[] = [];
  const rejected: { id: string; reason: AsyncOutboxRejectReason }[] = [];
  const decisions: AsyncOutboxDecision[] = [];

  for (const raw of items.slice(0, limit)) {
    const item = (raw ?? {}) as Partial<AsyncOutboxItem>;
    const id = text(item.id) || 'unknown';
    const reason = rejectReason(item);
    if (reason) {
      rejected.push({ id, reason });
      decisions.push({ id, status: 'REJECTED', reason });
    } else {
      accepted.push(item as AsyncOutboxItem);
      decisions.push({ id, status: 'ACCEPTED', reason: 'OK' });
    }
  }

  return { accepted, rejected, decisions, execution: 'NOT_EXECUTED' };
}
