import {
  DEFAULT_ASYNC_OUTBOX_BATCH_SIZE,
  MAX_ASYNC_OUTBOX_BATCH_SIZE,
  processAsyncOutboxBatch,
  type AsyncOutboxBatchResult,
  type AsyncOutboxDecision,
  type AsyncOutboxEntry,
  type AsyncOutboxOptions,
} from './async-outbox.ts';

export const DEFAULT_ASYNC_OUTBOX_LEASE_DURATION_MS = 30_000;
export const MAX_ASYNC_OUTBOX_LEASE_DURATION_MS = 86_400_000;
const MAX_IDENTIFIER_LENGTH = 128;

/** Entry status is the claim-time snapshot; state is the durable claim state. */
export type AsyncOutboxClaim = {
  readonly batchId: string;
  readonly fencingToken: string;
  readonly leaseExpiresAt: string;
  readonly state: 'CLAIMED';
  readonly entry: Omit<AsyncOutboxEntry, 'status'> & {
    readonly status: 'PENDING' | 'QUEUED';
  };
};

/**
 * Durable adapters must atomically claim only pending entries. Reusing a batchId
 * with the same parameters may return only its still-valid CLAIMED entries; it
 * must never reissue ATTEMPTING or final entries, or claim additional entries.
 * Fencing tokens guard every state transition.
 * `markAttempting` must atomically confirm the fencing token and unexpired lease,
 * and be durable before returning true. Expired ATTEMPTING entries must become
 * UNKNOWN for reconciliation, never automatically requeue.
 * `recordDecision` must compare the fencing token, persist idempotently, and
 * allow only CLAIMED or ATTEMPTING to transition to a final decision. This
 * contract does not provide exactly-once delivery. Adapters own encryption,
 * access control, retention, and payload-size enforcement.
 */
export interface AsyncOutboxPersistenceAdapter {
  claimPendingBatch(input: {
    readonly batchId: string;
    readonly limit: number;
    readonly leaseDurationMs: number;
  }): Promise<readonly AsyncOutboxClaim[]>;
  markAttempting(claim: AsyncOutboxClaim): Promise<boolean>;
  recordDecision(claim: AsyncOutboxClaim, decision: AsyncOutboxDecision): Promise<boolean>;
}

export type PersistentAsyncOutboxOptions = AsyncOutboxOptions & {
  readonly adapter: AsyncOutboxPersistenceAdapter;
  readonly batchId: string;
  readonly leaseDurationMs?: number;
};

function unknownDecision(id: string, reason: string): AsyncOutboxDecision {
  return { id, status: 'BLOCKED_UNKNOWN', reason };
}

function summarize(decisions: readonly AsyncOutboxDecision[]): AsyncOutboxBatchResult {
  return {
    decisions,
    attempted: decisions.filter((item) => item.status === 'ATTEMPTED').map((item) => item.id),
    blocked: decisions.filter((item) => item.status === 'BLOCKED_UNKNOWN' || item.status === 'BLOCKED_DIVERGENT'),
    unknown: decisions.filter((item) => item.status === 'BLOCKED_UNKNOWN').map((item) => item.id),
    notExecuted: decisions.filter((item) => item.status === 'NOT_EXECUTED').map((item) => item.id),
  };
}

function validateClaims(
  claims: readonly AsyncOutboxClaim[],
  batchId: string,
  limit: number,
): Map<string, AsyncOutboxClaim> {
  if (!Array.isArray(claims) || claims.length > limit) {
    throw new Error('OUTBOX_CLAIM_BATCH_INVALID');
  }

  const byId = new Map<string, AsyncOutboxClaim>();
  const fencingTokens = new Set<string>();
  for (const claim of claims) {
    if (!claim || typeof claim !== 'object'
      || claim.batchId !== batchId
      || typeof claim.fencingToken !== 'string'
      || !claim.fencingToken.trim()
      || claim.fencingToken.length > MAX_IDENTIFIER_LENGTH
      || typeof claim.leaseExpiresAt !== 'string'
      || !Number.isFinite(Date.parse(claim.leaseExpiresAt))
      || claim.state !== 'CLAIMED'
      || !claim.entry || typeof claim.entry !== 'object'
      || (claim.entry.status !== 'PENDING' && claim.entry.status !== 'QUEUED')
      || typeof claim.entry.id !== 'string' || !claim.entry.id.trim()
      || claim.entry.id.length > MAX_IDENTIFIER_LENGTH) {
      throw new Error('OUTBOX_CLAIM_INVALID');
    }
    if (byId.has(claim.entry.id) || fencingTokens.has(claim.fencingToken)) {
      throw new Error('OUTBOX_CLAIM_DUPLICATE');
    }
    byId.set(claim.entry.id, claim);
    fencingTokens.add(claim.fencingToken);
  }
  return byId;
}

export async function processPersistentAsyncOutboxBatch(
  options: PersistentAsyncOutboxOptions,
): Promise<AsyncOutboxBatchResult> {
  const maxBatchSize = options.maxBatchSize ?? DEFAULT_ASYNC_OUTBOX_BATCH_SIZE;
  if (!Number.isInteger(maxBatchSize) || maxBatchSize < 1 || maxBatchSize > MAX_ASYNC_OUTBOX_BATCH_SIZE) {
    throw new Error(`maxBatchSize must be an integer between 1 and ${MAX_ASYNC_OUTBOX_BATCH_SIZE}`);
  }
  const leaseDurationMs = options.leaseDurationMs ?? DEFAULT_ASYNC_OUTBOX_LEASE_DURATION_MS;
  if (!Number.isInteger(leaseDurationMs) || leaseDurationMs < 1 || leaseDurationMs > MAX_ASYNC_OUTBOX_LEASE_DURATION_MS) {
    throw new Error(`leaseDurationMs must be an integer between 1 and ${MAX_ASYNC_OUTBOX_LEASE_DURATION_MS}`);
  }
  if (typeof options.batchId !== 'string' || !options.batchId.trim()
    || options.batchId.length > MAX_IDENTIFIER_LENGTH) {
    throw new Error(`batchId must be a non-empty string of at most ${MAX_IDENTIFIER_LENGTH} characters`);
  }
  if (typeof options.adapter?.claimPendingBatch !== 'function'
    || typeof options.adapter.markAttempting !== 'function'
    || typeof options.adapter.recordDecision !== 'function') {
    throw new Error('a complete async outbox persistence adapter is required');
  }
  if (typeof options.verifyEnvelope !== 'function' || typeof options.dispatch !== 'function') {
    throw new Error('verifyEnvelope and dispatch callbacks are required before claiming entries');
  }

  const claims = await options.adapter.claimPendingBatch({
    batchId: options.batchId,
    limit: maxBatchSize,
    leaseDurationMs,
  });
  const claimById = validateClaims(claims, options.batchId, maxBatchSize);
  const entries = [...claimById.values()].map((claim) => claim.entry);
  const dispatchPhaseEntered = new Set<string>();
  const expired = new Set<string>();
  const fenced = new Set<string>();
  const persistenceUnknown = new Set<string>();

  const result = await processAsyncOutboxBatch(entries, {
    verifyEnvelope: options.verifyEnvelope,
    maxBatchSize,
    dispatch: async (entry) => {
      const claim = claimById.get(entry.id);
      if (!claim) throw new Error('OUTBOX_CLAIM_NOT_FOUND');
      dispatchPhaseEntered.add(entry.id);
      if (Date.parse(claim.leaseExpiresAt) <= Date.now()) {
        expired.add(entry.id);
        throw new Error('OUTBOX_CLAIM_EXPIRED');
      }

      let attempting: boolean;
      try {
        attempting = await options.adapter.markAttempting(claim);
      } catch {
        persistenceUnknown.add(entry.id);
        throw new Error('OUTBOX_ATTEMPT_STATE_UNKNOWN');
      }
      if (attempting !== true) {
        fenced.add(entry.id);
        throw new Error('OUTBOX_CLAIM_FENCED');
      }

      let accepted: boolean;
      try {
        accepted = await options.dispatch(entry);
      } catch (error) {
        try {
          const saved = await options.adapter.recordDecision(
            claim,
            unknownDecision(entry.id, 'DISPATCH_OUTCOME_UNKNOWN'),
          );
          if (saved !== true) persistenceUnknown.add(entry.id);
        } catch {
          persistenceUnknown.add(entry.id);
        }
        throw error;
      }

      const decision: AsyncOutboxDecision = accepted === true
        ? { id: entry.id, status: 'ATTEMPTED' }
        : { id: entry.id, status: 'NOT_EXECUTED', reason: 'DISPATCH_NOT_ACCEPTED' };
      try {
        const saved = await options.adapter.recordDecision(claim, decision);
        if (saved !== true) {
          persistenceUnknown.add(entry.id);
          throw new Error('OUTBOX_DECISION_PERSISTENCE_UNKNOWN');
        }
      } catch {
        persistenceUnknown.add(entry.id);
        throw new Error('OUTBOX_DECISION_PERSISTENCE_UNKNOWN');
      }
      return accepted === true;
    },
  });

  const decisions: AsyncOutboxDecision[] = [];
  for (const current of result.decisions) {
    if (expired.has(current.id)) {
      decisions.push(unknownDecision(current.id, 'OUTBOX_CLAIM_EXPIRED'));
      continue;
    }
    if (fenced.has(current.id)) {
      decisions.push(unknownDecision(current.id, 'OUTBOX_CLAIM_FENCED'));
      continue;
    }
    if (persistenceUnknown.has(current.id)) {
      decisions.push(unknownDecision(current.id, 'OUTBOX_PERSISTENCE_OUTCOME_UNKNOWN'));
      continue;
    }
    if (dispatchPhaseEntered.has(current.id)) {
      decisions.push(current);
      continue;
    }

    const claim = claimById.get(current.id);
    if (!claim) throw new Error(`OUTBOX_CLAIM_NOT_FOUND: ${current.id}`);
    try {
      const saved = await options.adapter.recordDecision(claim, current);
      decisions.push(saved === true
        ? current
        : unknownDecision(current.id, 'OUTBOX_DECISION_PERSISTENCE_UNKNOWN'));
    } catch {
      decisions.push(unknownDecision(current.id, 'OUTBOX_DECISION_PERSISTENCE_UNKNOWN'));
    }
  }

  return summarize(decisions);
}
