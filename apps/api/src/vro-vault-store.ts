import { createHash, randomUUID } from 'node:crypto';
import type { VroObservationSource, VroSymmetryStatus } from '@oceanicos/mini';
import { openDatabase, type SqliteDb } from './sqlite.js';

/**
 * VroVaultStore — local SQLite storage with hash-chain integrity for VRØ deltas
 * and Canopy AsyncOutbox records (separate from kai_ledger.json).
 *
 * A local hash chain checks sequential tamper resistance inside this store; it
 * never turns a proposal into verified external reality or executes an outbox.
 */

export type VroVaultRecord = {
  readonly id: string;
  readonly sequence: number;
  readonly timestamp: string;
  readonly intent: string;
  readonly expected: string;
  readonly expectedDigest: string;
  readonly observed: string | null;
  readonly observedDigest: string | null;
  readonly source: VroObservationSource | null;
  readonly target: string;
  readonly status: VroSymmetryStatus;
  readonly outboxState: 'STAGED_ONLY' | 'HALTED';
  readonly transport: 'NONE';
  readonly vr0Digest: string;
  readonly vectorCount: number;
  readonly g0AnnihilatedCount: number;
  readonly prevHash: string;
  readonly entryHash: string;
  readonly reconciledAt: string | null;
};

export type VroChainVerification = {
  readonly valid: boolean;
  readonly total: number;
  readonly tipHash: string | null;
  readonly brokenAtSequence: number | null;
  readonly reason: string;
};

export type VroVaultSummary = {
  readonly total: number;
  readonly stagedOnly: number;
  readonly verified: number;
  readonly divergent: number;
  readonly unknown: number;
  readonly externalSendsExecuted: 0;
  readonly chain: VroChainVerification;
};

const GENESIS_PREV_HASH = '0'.repeat(64);
const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

function canonicalEntryHashPayload(entry: {
  id: string;
  sequence: number;
  timestamp: string;
  intent: string;
  expectedDigest: string;
  target: string;
  vr0Digest: string;
  prevHash: string;
}): string {
  return JSON.stringify(entry);
}

type RawVroRow = {
  id: string;
  sequence: number;
  timestamp: string;
  intent: string;
  expected: string;
  expected_digest: string;
  observed: string | null;
  observed_digest: string | null;
  source: string | null;
  target: string;
  status: string;
  outbox_state: string;
  transport: string;
  vr0_digest: string;
  vector_count: number;
  g0_annihilated_count: number;
  prev_hash: string;
  entry_hash: string;
  reconciled_at: string | null;
};

function mapRow(row: RawVroRow): VroVaultRecord {
  const status: VroSymmetryStatus =
    row.status === 'VERIFIED' ||
    row.status === 'DIVERGENT' ||
    row.status === 'UNKNOWN' ||
    row.status === 'NOT_EXECUTED'
      ? row.status
      : 'UNKNOWN';
  const source: VroObservationSource | null =
    row.source === 'independent' ? 'independent' : row.source === 'caller' ? 'caller' : null;
  return {
    id: row.id,
    sequence: row.sequence,
    timestamp: row.timestamp,
    intent: row.intent,
    expected: row.expected,
    expectedDigest: row.expected_digest,
    observed: row.observed,
    observedDigest: row.observed_digest,
    source,
    target: row.target,
    status,
    outboxState: row.outbox_state === 'HALTED' ? 'HALTED' : 'STAGED_ONLY',
    transport: 'NONE',
    vr0Digest: row.vr0_digest,
    vectorCount: row.vector_count,
    g0AnnihilatedCount: row.g0_annihilated_count,
    prevHash: row.prev_hash,
    entryHash: row.entry_hash,
    reconciledAt: row.reconciled_at,
  };
}

export class VroVaultStore {
  private readonly db: SqliteDb;

  constructor(path = ':memory:') {
    this.db = openDatabase(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS "VroVaultEntries" (
        id TEXT PRIMARY KEY,
        sequence INTEGER NOT NULL UNIQUE,
        timestamp TEXT NOT NULL,
        intent TEXT NOT NULL,
        expected TEXT NOT NULL,
        expected_digest TEXT NOT NULL,
        observed TEXT,
        observed_digest TEXT,
        source TEXT,
        target TEXT NOT NULL,
        status TEXT NOT NULL,
        outbox_state TEXT NOT NULL,
        transport TEXT NOT NULL,
        vr0_digest TEXT NOT NULL,
        vector_count INTEGER NOT NULL,
        g0_annihilated_count INTEGER NOT NULL,
        prev_hash TEXT NOT NULL,
        entry_hash TEXT NOT NULL,
        reconciled_at TEXT
      );
      CREATE INDEX IF NOT EXISTS "VroVaultEntries_seq_idx" ON "VroVaultEntries" (sequence DESC);
    `);
  }

  appendStaged(input: {
    intent: string;
    expected: string;
    expectedDigest: string;
    target: string;
    vr0Digest: string;
    vectorCount: number;
    g0AnnihilatedCount: number;
  }): VroVaultRecord {
    const lastRow = this.db
      .prepare('SELECT sequence, entry_hash FROM "VroVaultEntries" ORDER BY sequence DESC LIMIT 1')
      .get() as { sequence: number; entry_hash: string } | undefined;

    const sequence = (lastRow?.sequence ?? 0) + 1;
    const prevHash = lastRow?.entry_hash ?? GENESIS_PREV_HASH;
    const id = `vr0-${randomUUID()}`;
    const timestamp = new Date().toISOString();
    const entryHash = sha256Hex(
      canonicalEntryHashPayload({
        id,
        sequence,
        timestamp,
        intent: input.intent,
        expectedDigest: input.expectedDigest,
        target: input.target,
        vr0Digest: input.vr0Digest,
        prevHash,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "VroVaultEntries" (
          id, sequence, timestamp, intent, expected, expected_digest,
          observed, observed_digest, source, target, status, outbox_state,
          transport, vr0_digest, vector_count, g0_annihilated_count,
          prev_hash, entry_hash, reconciled_at
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      )
      .run(
        id,
        sequence,
        timestamp,
        input.intent,
        input.expected,
        input.expectedDigest,
        input.target,
        'NOT_EXECUTED',
        'STAGED_ONLY',
        'NONE',
        input.vr0Digest,
        input.vectorCount,
        input.g0AnnihilatedCount,
        prevHash,
        entryHash,
      );

    return this.getById(id)!;
  }

  getById(id: string): VroVaultRecord | null {
    const row = this.db.prepare('SELECT * FROM "VroVaultEntries" WHERE id = ?').get(id) as
      | RawVroRow
      | undefined;
    return row ? mapRow(row) : null;
  }

  recordReconciliation(input: {
    id: string;
    observed: string;
    observedDigest: string | null;
    source: VroObservationSource;
    status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  }): VroVaultRecord | null {
    const existing = this.getById(input.id);
    if (!existing) return null;
    const reconciledAt = new Date().toISOString();
    const outboxState = input.status === 'DIVERGENT' ? 'HALTED' : 'STAGED_ONLY';
    this.db
      .prepare(
        `UPDATE "VroVaultEntries"
         SET observed = ?, observed_digest = ?, source = ?, status = ?, outbox_state = ?, reconciled_at = ?
         WHERE id = ?`,
      )
      .run(
        input.observed,
        input.observedDigest,
        input.source,
        input.status,
        outboxState,
        reconciledAt,
        input.id,
      );
    return this.getById(input.id);
  }

  list(limit = 20): VroVaultRecord[] {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const rows = this.db
      .prepare('SELECT * FROM "VroVaultEntries" ORDER BY sequence DESC LIMIT ?')
      .all(safeLimit) as RawVroRow[];
    return rows.map(mapRow);
  }

  verifyChain(): VroChainVerification {
    const rows = this.db
      .prepare('SELECT * FROM "VroVaultEntries" ORDER BY sequence ASC')
      .all() as RawVroRow[];
    if (rows.length === 0) {
      return {
        valid: true,
        total: 0,
        tipHash: null,
        brokenAtSequence: null,
        reason: 'Empty local VRØ Vault.',
      };
    }

    let expectedPrev = GENESIS_PREV_HASH;
    for (let idx = 0; idx < rows.length; idx += 1) {
      const row = rows[idx];
      if (row.sequence !== idx + 1 || row.prev_hash !== expectedPrev) {
        return {
          valid: false,
          total: rows.length,
          tipHash: rows[rows.length - 1]?.entry_hash ?? null,
          brokenAtSequence: row.sequence,
          reason: `VRØ Vault chain link broken at sequence ${row.sequence}.`,
        };
      }
      const recomputedExpected = sha256Hex(row.expected);
      if (recomputedExpected !== row.expected_digest) {
        return {
          valid: false,
          total: rows.length,
          tipHash: rows[rows.length - 1]?.entry_hash ?? null,
          brokenAtSequence: row.sequence,
          reason: `VRØ Vault expected text tamper detected at sequence ${row.sequence}.`,
        };
      }
      const recomputed = sha256Hex(
        canonicalEntryHashPayload({
          id: row.id,
          sequence: row.sequence,
          timestamp: row.timestamp,
          intent: row.intent,
          expectedDigest: row.expected_digest,
          target: row.target,
          vr0Digest: row.vr0_digest,
          prevHash: row.prev_hash,
        }),
      );
      if (recomputed !== row.entry_hash) {
        return {
          valid: false,
          total: rows.length,
          tipHash: rows[rows.length - 1]?.entry_hash ?? null,
          brokenAtSequence: row.sequence,
          reason: `VRØ Vault digest mismatch at sequence ${row.sequence}.`,
        };
      }
      expectedPrev = row.entry_hash;
    }

    return {
      valid: true,
      total: rows.length,
      tipHash: expectedPrev,
      brokenAtSequence: null,
      reason: 'Local VRØ Vault SHA-256 chain recomputes.',
    };
  }

  summary(): VroVaultSummary {
    const rows = this.db.prepare('SELECT status, outbox_state FROM "VroVaultEntries"').all() as Array<{
      status: string;
      outbox_state: string;
    }>;
    let stagedOnly = 0;
    let verified = 0;
    let divergent = 0;
    let unknown = 0;
    for (const row of rows) {
      if (row.outbox_state === 'STAGED_ONLY' && row.status === 'NOT_EXECUTED') stagedOnly += 1;
      if (row.status === 'VERIFIED') verified += 1;
      else if (row.status === 'DIVERGENT') divergent += 1;
      else if (row.status === 'UNKNOWN') unknown += 1;
    }
    return {
      total: rows.length,
      stagedOnly,
      verified,
      divergent,
      unknown,
      externalSendsExecuted: 0,
      chain: this.verifyChain(),
    };
  }

  close(): void {
    this.db.close?.();
  }
}
