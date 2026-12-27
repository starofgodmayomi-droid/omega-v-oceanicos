import { randomUUID } from 'node:crypto';
import {
  DEFAULT_ASYNC_OUTBOX_BATCH_SIZE,
  DEFAULT_ASYNC_OUTBOX_LEASE_DURATION_MS,
  MAX_ASYNC_OUTBOX_BATCH_SIZE,
  MAX_ASYNC_OUTBOX_LEASE_DURATION_MS,
  type AsyncOutboxClaim,
  type AsyncOutboxDecision,
  type AsyncOutboxEntry,
  type AsyncOutboxPersistenceAdapter,
} from '@omega-v/worker';
import { decryptSensitivePayload, encryptSensitivePayload } from './persistence.js';
import type { SqliteDb } from './sqlite.js';

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_PARTICIPANT_ID_LENGTH = 80;
const MAX_SCOPE_LENGTH = 120;
const MAX_ENTRY_BYTES = 64 * 1024;
const MAX_OUTBOX_ROWS = 10_000;
const MAX_BATCH_ROWS = 10_000;
const WILDCARD_SCOPES = new Set(['*', 'all', 'everything', 'household', 'all-household', 'full-house']);
const CLAIMED_STATES = new Set(['CLAIMED', 'ATTEMPTING']);
const FINAL_STATES = new Set(['ATTEMPTED', 'NOT_EXECUTED', 'BLOCKED_UNKNOWN', 'BLOCKED_DIVERGENT']);

export type AsyncOutboxSqliteAdapterOptions = {
  readonly encryptionKey?: string;
  readonly previousEncryptionKey?: string;
  readonly now?: () => number;
};

type StoredOutboxRow = {
  id: string;
  participant_id: string;
  consent_id: string;
  purpose_scope: string;
  payload_ciphertext: string;
  state: string;
  batch_id: string | null;
  fencing_token: string | null;
  lease_expires_at: string | null;
  decision_status: string | null;
  decision_reason: string | null;
  created_at: string;
  updated_at: string;
};

type ConsentRow = {
  participant_id: string;
  scope: string;
  opt_in: number;
  status: string;
  expires_at: string;
  revoked_at: string | null;
  deleted_at: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isAsyncOutboxEntry(value: unknown): value is AsyncOutboxEntry {
  return isRecord(value)
    && typeof value.id === 'string'
    && isRecord(value.envelope)
    && ['PENDING', 'QUEUED', 'ATTEMPTED', 'BLOCKED', 'UNKNOWN'].includes(String(value.status))
    && (value.consentVerified === true || value.consentVerified === false || value.consentVerified === null)
    && (value.soulEvidenceVerified === true
      || value.soulEvidenceVerified === false
      || value.soulEvidenceVerified === null);
}

function requireText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength) {
    throw new Error(`${field} must be a non-empty string of at most ${maxLength} characters`);
  }
  return value.trim();
}

function isFinalDecision(value: AsyncOutboxDecision): boolean {
  return FINAL_STATES.has(value.status);
}

function outboxAssociatedData(
  id: string,
  participantId: string,
  consentId: string,
  purposeScope: string,
): string {
  return JSON.stringify([id, participantId, consentId, purposeScope]);
}

export class AsyncOutboxSqliteAdapter implements AsyncOutboxPersistenceAdapter {
  private readonly encryptionKey: string;
  private readonly previousEncryptionKey?: string;
  private readonly now: () => number;

  constructor(private readonly db: SqliteDb, options: AsyncOutboxSqliteAdapterOptions) {
    if (!options.encryptionKey?.trim()) {
      throw new Error('ASYNC_OUTBOX_ENCRYPTION_KEY_REQUIRED');
    }
    this.encryptionKey = options.encryptionKey.trim();
    this.previousEncryptionKey = options.previousEncryptionKey?.trim() || undefined;
    this.now = options.now ?? Date.now;
    this.nowMs();
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS "EteAsyncOutbox" (
        id TEXT PRIMARY KEY,
        participant_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        purpose_scope TEXT NOT NULL,
        payload_ciphertext TEXT NOT NULL,
        state TEXT NOT NULL,
        batch_id TEXT,
        fencing_token TEXT,
        lease_expires_at TEXT,
        decision_status TEXT,
        decision_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteAsyncOutbox_state_created_idx"
        ON "EteAsyncOutbox" (state, created_at, id);
      CREATE INDEX IF NOT EXISTS "EteAsyncOutbox_batch_idx"
        ON "EteAsyncOutbox" (batch_id, state);
      CREATE TABLE IF NOT EXISTS "EteAsyncOutboxBatch" (
        batch_id TEXT PRIMARY KEY,
        claim_limit INTEGER NOT NULL,
        lease_duration_ms INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  enqueue(input: {
    readonly entry: AsyncOutboxEntry;
    readonly participantId: string;
    readonly consentId: string;
    readonly purposeScope: string;
  }): void {
    if (!isAsyncOutboxEntry(input?.entry)
      || (input.entry.status !== 'PENDING' && input.entry.status !== 'QUEUED')) {
      throw new Error('ASYNC_OUTBOX_ENTRY_INVALID');
    }
    const participantId = requireText(input.participantId, 'participantId', MAX_PARTICIPANT_ID_LENGTH);
    const consentId = requireText(input.consentId, 'consentId', MAX_IDENTIFIER_LENGTH);
    const purposeScope = requireText(input.purposeScope, 'purposeScope', MAX_SCOPE_LENGTH);
    if (WILDCARD_SCOPES.has(purposeScope.toLowerCase())) {
      throw new Error('ASYNC_OUTBOX_SCOPE_INVALID');
    }
    requireText(input.entry.id, 'outbox id', MAX_IDENTIFIER_LENGTH);

    const entry: AsyncOutboxEntry = {
      ...input.entry,
      consentVerified: true,
      status: 'QUEUED',
    };
    const payload = JSON.stringify(entry);
    if (Buffer.byteLength(payload, 'utf8') > MAX_ENTRY_BYTES) {
      throw new Error('ASYNC_OUTBOX_ENTRY_TOO_LARGE');
    }
    const associatedData = outboxAssociatedData(entry.id, participantId, consentId, purposeScope);
    const ciphertext = encryptSensitivePayload(payload, this.encryptionKey, associatedData);
    const now = this.nowIso();

    this.transaction(() => {
      if (this.consentStatus(participantId, consentId, purposeScope, Date.parse(now)) !== true) {
        throw new Error('ASYNC_OUTBOX_CONSENT_REQUIRED');
      }

      const existing = this.db.prepare(
        'SELECT participant_id, consent_id, purpose_scope, payload_ciphertext FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id) as Pick<StoredOutboxRow, 'participant_id' | 'consent_id' | 'purpose_scope' | 'payload_ciphertext'> | undefined;
      if (existing) {
        if (existing.participant_id === participantId
          && existing.consent_id === consentId
          && existing.purpose_scope === purposeScope
          && this.decrypt(
            existing.payload_ciphertext,
            outboxAssociatedData(entry.id, participantId, consentId, purposeScope),
          ) === payload) {
          return;
        }
        throw new Error('ASYNC_OUTBOX_ID_CONFLICT');
      }

      const count = this.db.prepare('SELECT COUNT(*) AS count FROM "EteAsyncOutbox"').get() as { count: number };
      if (count.count >= MAX_OUTBOX_ROWS) throw new Error('ASYNC_OUTBOX_CAPACITY_EXCEEDED');
      this.db.prepare(`
        INSERT INTO "EteAsyncOutbox" (
          id, participant_id, consent_id, purpose_scope, payload_ciphertext,
          state, batch_id, fencing_token, lease_expires_at,
          decision_status, decision_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'QUEUED', NULL, NULL, NULL, NULL, NULL, ?, ?)
      `).run(entry.id, participantId, consentId, purposeScope, ciphertext, now, now);
    });
  }

  async claimPendingBatch(input: {
    readonly batchId: string;
    readonly limit: number;
    readonly leaseDurationMs: number;
  }): Promise<readonly AsyncOutboxClaim[]> {
    const batchId = requireText(input.batchId, 'batchId', MAX_IDENTIFIER_LENGTH);
    const limit = input.limit ?? DEFAULT_ASYNC_OUTBOX_BATCH_SIZE;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ASYNC_OUTBOX_BATCH_SIZE) {
      throw new Error(`limit must be an integer between 1 and ${MAX_ASYNC_OUTBOX_BATCH_SIZE}`);
    }
    const leaseDurationMs = input.leaseDurationMs ?? DEFAULT_ASYNC_OUTBOX_LEASE_DURATION_MS;
    if (!Number.isInteger(leaseDurationMs)
      || leaseDurationMs < 1
      || leaseDurationMs > MAX_ASYNC_OUTBOX_LEASE_DURATION_MS) {
      throw new Error(`leaseDurationMs must be an integer between 1 and ${MAX_ASYNC_OUTBOX_LEASE_DURATION_MS}`);
    }

    const now = this.nowMs();
    const nowIso = new Date(now).toISOString();
    const expiresAt = new Date(now + leaseDurationMs).toISOString();
    return this.transaction(() => {
      this.db.prepare(`
        UPDATE "EteAsyncOutbox"
        SET state = 'QUEUED', batch_id = NULL, fencing_token = NULL,
            lease_expires_at = NULL, updated_at = ?
        WHERE state = 'CLAIMED' AND lease_expires_at <= ?
      `).run(nowIso, nowIso);
      this.db.prepare(`
        UPDATE "EteAsyncOutbox"
        SET state = 'BLOCKED_UNKNOWN', decision_status = 'BLOCKED_UNKNOWN',
            decision_reason = 'ATTEMPT_LEASE_EXPIRED', updated_at = ?
        WHERE state = 'ATTEMPTING' AND lease_expires_at <= ?
      `).run(nowIso, nowIso);

      const existingBatch = this.db.prepare(
        'SELECT claim_limit, lease_duration_ms FROM "EteAsyncOutboxBatch" WHERE batch_id = ?',
      ).get(batchId) as { claim_limit: number; lease_duration_ms: number } | undefined;
      if (existingBatch) {
        if (existingBatch.claim_limit !== limit || existingBatch.lease_duration_ms !== leaseDurationMs) {
          throw new Error('ASYNC_OUTBOX_BATCH_ID_CONFLICT');
        }
        const rows = this.db.prepare(`
          SELECT * FROM "EteAsyncOutbox"
          WHERE batch_id = ? AND state = 'CLAIMED' AND lease_expires_at > ?
          ORDER BY created_at, id
        `).all(batchId, nowIso) as StoredOutboxRow[];
        return rows.map((row) => this.toClaim(row, now));
      }

      const batchCount = this.db.prepare('SELECT COUNT(*) AS count FROM "EteAsyncOutboxBatch"').get() as { count: number };
      if (batchCount.count >= MAX_BATCH_ROWS) throw new Error('ASYNC_OUTBOX_BATCH_CAPACITY_EXCEEDED');
      this.db.prepare(`
        INSERT INTO "EteAsyncOutboxBatch" (batch_id, claim_limit, lease_duration_ms, created_at)
        VALUES (?, ?, ?, ?)
      `).run(batchId, limit, leaseDurationMs, nowIso);

      const candidates = this.db.prepare(`
        SELECT * FROM "EteAsyncOutbox"
        WHERE state = 'QUEUED'
        ORDER BY created_at, id
        LIMIT ?
      `).all(limit) as StoredOutboxRow[];
      const claims: AsyncOutboxClaim[] = [];
      for (const row of candidates) {
        const fencingToken = randomUUID();
        const updated = this.db.prepare(`
          UPDATE "EteAsyncOutbox"
          SET state = 'CLAIMED', batch_id = ?, fencing_token = ?,
              lease_expires_at = ?, updated_at = ?
          WHERE id = ? AND state = 'QUEUED'
        `).run(batchId, fencingToken, expiresAt, nowIso, row.id);
        if (updated.changes !== 1) throw new Error('ASYNC_OUTBOX_CLAIM_RACE');
        claims.push(this.toClaim({
          ...row,
          state: 'CLAIMED',
          batch_id: batchId,
          fencing_token: fencingToken,
          lease_expires_at: expiresAt,
          updated_at: nowIso,
        }, now));
      }
      return claims;
    });
  }

  async markAttempting(claim: AsyncOutboxClaim): Promise<boolean> {
    const now = this.nowMs();
    const nowIso = new Date(now).toISOString();
    return this.transaction(() => {
      const row = this.db.prepare(
        'SELECT * FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(claim.entry.id) as StoredOutboxRow | undefined;
      if (!row
        || row.state !== 'CLAIMED'
        || row.batch_id !== claim.batchId
        || row.fencing_token !== claim.fencingToken
        || typeof row.lease_expires_at !== 'string'
        || row.lease_expires_at !== claim.leaseExpiresAt
        || Date.parse(row.lease_expires_at) <= now
        || this.consentStatus(row.participant_id, row.consent_id, row.purpose_scope, now) !== true) {
        return false;
      }
      const updated = this.db.prepare(`
        UPDATE "EteAsyncOutbox"
        SET state = 'ATTEMPTING', updated_at = ?
        WHERE id = ? AND state = 'CLAIMED' AND batch_id = ?
          AND fencing_token = ? AND lease_expires_at > ?
      `).run(nowIso, row.id, claim.batchId, claim.fencingToken, nowIso);
      return updated.changes === 1;
    });
  }

  async recordDecision(claim: AsyncOutboxClaim, decision: AsyncOutboxDecision): Promise<boolean> {
    if (decision.id !== claim.entry.id || !isFinalDecision(decision)) {
      throw new Error('ASYNC_OUTBOX_DECISION_INVALID');
    }
    const reason = 'reason' in decision ? requireText(decision.reason, 'decision reason', 512) : null;
    const nowIso = this.nowIso();
    return this.transaction(() => {
      const row = this.db.prepare(
        'SELECT state, batch_id, fencing_token, decision_status, decision_reason FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(decision.id) as Pick<StoredOutboxRow, 'state' | 'batch_id' | 'fencing_token' | 'decision_status' | 'decision_reason'> | undefined;
      if (!row || row.batch_id !== claim.batchId || row.fencing_token !== claim.fencingToken) return false;
      if (FINAL_STATES.has(row.state)) {
        return row.decision_status === decision.status && row.decision_reason === reason;
      }
      if (!CLAIMED_STATES.has(row.state)) return false;

      const updated = this.db.prepare(`
        UPDATE "EteAsyncOutbox"
        SET state = ?, decision_status = ?, decision_reason = ?, updated_at = ?
        WHERE id = ? AND batch_id = ? AND fencing_token = ? AND state IN ('CLAIMED', 'ATTEMPTING')
      `).run(decision.status, decision.status, reason, nowIso, decision.id, claim.batchId, claim.fencingToken);
      return updated.changes === 1;
    });
  }

  private toClaim(row: StoredOutboxRow, now: number): AsyncOutboxClaim {
    if (!row.batch_id || !row.fencing_token || !row.lease_expires_at) {
      throw new Error('ASYNC_OUTBOX_CLAIM_STATE_INVALID');
    }
    const parsed: unknown = JSON.parse(this.decrypt(
      row.payload_ciphertext,
      outboxAssociatedData(row.id, row.participant_id, row.consent_id, row.purpose_scope),
    ));
    if (!isAsyncOutboxEntry(parsed) || parsed.id !== row.id) {
      throw new Error('ASYNC_OUTBOX_PAYLOAD_INVALID');
    }
    const consentVerified = this.consentStatus(
      row.participant_id,
      row.consent_id,
      row.purpose_scope,
      now,
    );
    return {
      batchId: row.batch_id,
      fencingToken: row.fencing_token,
      leaseExpiresAt: row.lease_expires_at,
      state: 'CLAIMED',
      entry: {
        ...parsed,
        status: 'QUEUED',
        consentVerified,
      },
    };
  }

  private consentStatus(
    participantId: string,
    consentId: string,
    purposeScope: string,
    now: number,
  ): boolean | null {
    const consent = this.db.prepare(`
      SELECT participant_id, scope, opt_in, status, expires_at, revoked_at, deleted_at
      FROM "EteHouseholdConsents" WHERE id = ?
    `).get(consentId) as ConsentRow | undefined;
    if (!consent) return null;
    const expiresAt = Date.parse(consent.expires_at);
    return consent.participant_id === participantId
      && consent.scope === purposeScope
      && consent.opt_in === 1
      && consent.status === 'ACTIVE'
      && consent.revoked_at === null
      && consent.deleted_at === null
      && Number.isFinite(expiresAt)
      && expiresAt > now;
  }

  private decrypt(ciphertext: string, associatedData: string): string {
    return decryptSensitivePayload(
      ciphertext,
      this.encryptionKey,
      this.previousEncryptionKey,
      associatedData,
    );
  }

  private nowMs(): number {
    const now = this.now();
    if (!Number.isFinite(now)) throw new Error('ASYNC_OUTBOX_CLOCK_INVALID');
    return now;
  }

  private nowIso(): string {
    return new Date(this.nowMs()).toISOString();
  }

  private transaction<T>(operation: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], 'ASYNC_OUTBOX_TRANSACTION_FAILED');
      }
      throw error;
    }
  }
}
