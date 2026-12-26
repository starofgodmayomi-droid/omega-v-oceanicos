import { randomUUID } from 'node:crypto';
import { openDatabase, type SqliteDb } from './sqlite.js';

export type EncryptedHouseRecord = {
  id: string;
  houseId: string;
  consentId: string;
  ciphertext: string;
  createdAt: string;
  updatedAt: string;
};

export type ThresholdDreamRecord = EncryptedHouseRecord & {
  capturedAt: string;
  symbolsCiphertext: string;
};

export type OriginVaultRecord = {
  id: string;
  houseId: string;
  consentId: string;
  keyEnvelopeCiphertext: string;
  algorithm: string;
  status: 'ACTIVE' | 'SEALED';
  createdAt: string;
  sealedAt: string | null;
};

export type EteHouseOutboxScope =
  | 'ANONYMIZED_ECOLOGICAL_TELEMETRY'
  | 'ANONYMIZED_RESOURCE_SURPLUS'
  | 'ANONYMIZED_MUTUAL_AID';

export type EteHouseOutboxRecord = {
  id: string;
  houseId: string;
  consentId: string;
  scope: EteHouseOutboxScope;
  payloadCiphertext: string;
  status: 'QUEUED' | 'SENT' | 'FAILED';
  createdAt: string;
  attemptedAt: string | null;
};

export type LineageRecordState = 'PROPOSED' | 'OBSERVED' | 'REVOKED';

export type LineageRecord = {
  id: string;
  houseId: string;
  consentId: string;
  kind: string;
  ciphertext: string;
  state: LineageRecordState;
  observedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EteteLineageRecordState = 'OBSERVED' | 'VERIFIED' | 'UNKNOWN';

export type EteteLineageRecordKind =
  | 'oral-history'
  | 'proverb'
  | 'voice-note'
  | 'dream-thread'
  | 'family-memory';

export type EteteLineageRecord = {
  id: string;
  houseId: string;
  consentId: string;
  kind: EteteLineageRecordKind;
  ciphertext: string;
  state: EteteLineageRecordState;
  evidenceDigest: string | null;
  observedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PresenceSessionState =
  | 'OBSERVED'
  | 'VERIFIED'
  | 'UNKNOWN'
  | 'DIVERGENT';

export type PresenceSession = {
  id: string;
  houseId: string;
  consentId: string;
  presenceState: PresenceSessionState;
  attentionFocus: string;
  evidenceDigest: string | null;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export class EteHouseStore {
  private readonly db: SqliteDb;

  constructor(path = ':memory:') {
    this.db = openDatabase(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS ete_flow_states (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_threshold_dreams (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        symbols_ciphertext TEXT NOT NULL,
        captured_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_vision_nodes (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_lineage_roots (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_origin_vaults (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        key_envelope_ciphertext TEXT NOT NULL,
        algorithm TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sealed_at TEXT
      );
      CREATE TABLE IF NOT EXISTS ete_house_outbox (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        scope TEXT NOT NULL,
        payload_ciphertext TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS ete_lineage_records (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        state TEXT NOT NULL,
        observed_at TEXT,
        revoked_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_etete_lineage_records (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        ciphertext TEXT NOT NULL,
        state TEXT NOT NULL,
        evidence_digest TEXT,
        observed_at TEXT,
        verified_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ete_presence_sessions (
        id TEXT PRIMARY KEY,
        house_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        presence_state TEXT NOT NULL,
        attention_focus TEXT NOT NULL,
        evidence_digest TEXT,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  close(): void {
    this.db.close?.();
  }

  private requireConsent(houseId: string, consentId: string): void {
    if (!houseId.trim()) throw new Error('ETE_HOUSE_ID_REQUIRED');
    if (!consentId.trim()) throw new Error('ETE_CONSENT_ID_REQUIRED');
  }

  putFlowState(input: { houseId: string; consentId: string; ciphertext: string }): EncryptedHouseRecord {
    return this.putEncryptedRecord('ete_flow_states', input);
  }

  putVisionNode(input: { houseId: string; consentId: string; ciphertext: string }): EncryptedHouseRecord {
    return this.putEncryptedRecord('ete_vision_nodes', input);
  }

  putLineageRoot(input: { houseId: string; consentId: string; ciphertext: string }): EncryptedHouseRecord {
    return this.putEncryptedRecord('ete_lineage_roots', input);
  }

  private putEncryptedRecord(
    table: 'ete_flow_states' | 'ete_vision_nodes' | 'ete_lineage_roots',
    input: { houseId: string; consentId: string; ciphertext: string },
  ): EncryptedHouseRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.ciphertext.trim()) throw new Error('ETE_CIPHERTEXT_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ${table}(id, house_id, consent_id, ciphertext, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, input.houseId, input.consentId, input.ciphertext, now, now);
    return { id, houseId: input.houseId, consentId: input.consentId, ciphertext: input.ciphertext, createdAt: now, updatedAt: now };
  }

  putThresholdDream(input: {
    houseId: string;
    consentId: string;
    ciphertext: string;
    symbolsCiphertext: string;
    capturedAt: string;
  }): ThresholdDreamRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.ciphertext.trim()) throw new Error('ETE_DREAM_CIPHERTEXT_REQUIRED');
    if (!input.symbolsCiphertext.trim()) throw new Error('ETE_SYMBOLS_CIPHERTEXT_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_threshold_dreams(
        id, house_id, consent_id, ciphertext, symbols_ciphertext, captured_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, input.houseId, input.consentId, input.ciphertext, input.symbolsCiphertext, input.capturedAt, now, now);
    return {
      id,
      houseId: input.houseId,
      consentId: input.consentId,
      ciphertext: input.ciphertext,
      symbolsCiphertext: input.symbolsCiphertext,
      capturedAt: input.capturedAt,
      createdAt: now,
      updatedAt: now,
    };
  }

  putOriginVault(input: {
    houseId: string;
    consentId: string;
    keyEnvelopeCiphertext: string;
    algorithm: string;
  }): OriginVaultRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.keyEnvelopeCiphertext.trim()) throw new Error('ETE_VAULT_CIPHERTEXT_REQUIRED');
    if (!input.algorithm.trim()) throw new Error('ETE_VAULT_ALGORITHM_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_origin_vaults(
        id, house_id, consent_id, key_envelope_ciphertext, algorithm, status, created_at, sealed_at
      ) VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, NULL)
    `).run(id, input.houseId, input.consentId, input.keyEnvelopeCiphertext, input.algorithm, now);
    return {
      id,
      houseId: input.houseId,
      consentId: input.consentId,
      keyEnvelopeCiphertext: input.keyEnvelopeCiphertext,
      algorithm: input.algorithm,
      status: 'ACTIVE',
      createdAt: now,
      sealedAt: null,
    };
  }

  sealOriginVault(id: string): OriginVaultRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_origin_vaults WHERE id = ?').get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare("UPDATE ete_origin_vaults SET status = 'SEALED', sealed_at = ? WHERE id = ?").run(now, id);
    return this.getOriginVault(id);
  }

  queueCitySync(input: {
    houseId: string;
    consentId: string;
    scope: EteHouseOutboxScope;
    payloadCiphertext: string;
  }): EteHouseOutboxRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.payloadCiphertext.trim()) throw new Error('ETE_CITY_SYNC_CIPHERTEXT_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_house_outbox(
        id, house_id, consent_id, scope, payload_ciphertext, status, created_at, attempted_at
      ) VALUES (?, ?, ?, ?, ?, 'QUEUED', ?, NULL)
    `).run(id, input.houseId, input.consentId, input.scope, input.payloadCiphertext, now);
    return {
      id,
      houseId: input.houseId,
      consentId: input.consentId,
      scope: input.scope,
      payloadCiphertext: input.payloadCiphertext,
      status: 'QUEUED',
      createdAt: now,
      attemptedAt: null,
    };
  }

  markCitySyncAttempted(id: string, status: 'SENT' | 'FAILED'): EteHouseOutboxRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_house_outbox WHERE id = ?').get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare('UPDATE ete_house_outbox SET status = ?, attempted_at = ? WHERE id = ?').run(status, now, id);
    return this.getCitySync(id);
  }

  proposeLineageRecord(input: {
    houseId: string;
    consentId: string;
    kind: string;
    ciphertext: string;
  }): LineageRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.kind.trim()) throw new Error('ETE_LINEAGE_KIND_REQUIRED');
    if (!input.ciphertext.trim()) throw new Error('ETE_LINEAGE_CIPHERTEXT_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_lineage_records(
        id, house_id, consent_id, kind, ciphertext, state, observed_at, revoked_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'PROPOSED', NULL, NULL, ?, ?)
    `).run(id, input.houseId, input.consentId, input.kind, input.ciphertext, now, now);
    return this.getLineageRecord(id)!;
  }

  observeLineageRecord(id: string): LineageRecord | undefined {
    const row = this.db.prepare(
      "SELECT * FROM ete_lineage_records WHERE id = ? AND state = 'PROPOSED'",
    ).get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare(
      "UPDATE ete_lineage_records SET state = 'OBSERVED', observed_at = ?, updated_at = ? WHERE id = ?",
    ).run(now, now, id);
    return this.getLineageRecord(id);
  }

  revokeLineageRecord(id: string): LineageRecord | undefined {
    const row = this.db.prepare(
      "SELECT * FROM ete_lineage_records WHERE id = ? AND state != 'REVOKED'",
    ).get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare(
      "UPDATE ete_lineage_records SET state = 'REVOKED', revoked_at = ?, updated_at = ? WHERE id = ?",
    ).run(now, now, id);
    return this.getLineageRecord(id);
  }

  createUnknownEteteLineageRecord(input: {
    houseId: string;
    consentId: string;
    kind: EteteLineageRecordKind;
    ciphertext: string;
  }): EteteLineageRecord {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.ciphertext.trim()) throw new Error('ETETE_LINEAGE_CIPHERTEXT_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_etete_lineage_records(
        id, house_id, consent_id, kind, ciphertext, state, evidence_digest,
        observed_at, verified_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'UNKNOWN', NULL, NULL, NULL, ?, ?)
    `).run(id, input.houseId, input.consentId, input.kind, input.ciphertext, now, now);
    return this.getEteteLineageRecord(id)!;
  }

  observeEteteLineageRecord(id: string): EteteLineageRecord | undefined {
    const row = this.db.prepare(
      "SELECT * FROM ete_etete_lineage_records WHERE id = ?",
    ).get(id);
    if (!row) return undefined;
    if (row.state === 'VERIFIED') return this.getEteteLineageRecord(id);
    const now = new Date().toISOString();
    this.db.prepare(
      "UPDATE ete_etete_lineage_records SET state = 'OBSERVED', observed_at = ?, updated_at = ? WHERE id = ?",
    ).run(now, now, id);
    return this.getEteteLineageRecord(id);
  }

  verifyEteteLineageRecord(id: string, evidenceDigest: string): EteteLineageRecord | undefined {
    if (!/^[0-9a-f]{64}$/i.test(evidenceDigest)) return this.getEteteLineageRecord(id);
    const row = this.db.prepare(
      "SELECT * FROM ete_etete_lineage_records WHERE id = ?",
    ).get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE ete_etete_lineage_records
      SET state = 'VERIFIED', evidence_digest = ?, verified_at = ?, observed_at = COALESCE(observed_at, ?), updated_at = ?
      WHERE id = ?
    `).run(evidenceDigest.toLowerCase(), now, now, now, id);
    return this.getEteteLineageRecord(id);
  }

  createPresenceSession(input: {
    houseId: string;
    consentId: string;
    attentionFocus: string;
  }): PresenceSession {
    this.requireConsent(input.houseId, input.consentId);
    if (!input.attentionFocus.trim()) throw new Error('PRESENCE_FOCUS_REQUIRED');
    const now = new Date().toISOString();
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO ete_presence_sessions(
        id, house_id, consent_id, presence_state, attention_focus, evidence_digest,
        started_at, ended_at, created_at, updated_at
      ) VALUES (?, ?, ?, 'UNKNOWN', ?, NULL, ?, NULL, ?, ?)
    `).run(id, input.houseId, input.consentId, input.attentionFocus, now, now, now);
    return this.getPresenceSession(id)!;
  }

  observePresenceSession(id: string): PresenceSession | undefined {
    const row = this.db.prepare('SELECT * FROM ete_presence_sessions WHERE id = ?').get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare(
      "UPDATE ete_presence_sessions SET presence_state = 'OBSERVED', updated_at = ? WHERE id = ?",
    ).run(now, id);
    return this.getPresenceSession(id);
  }

  verifyPresenceSession(id: string, evidenceDigest: string): PresenceSession | undefined {
    if (!/^[0-9a-f]{64}$/i.test(evidenceDigest)) return this.getPresenceSession(id);
    const row = this.db.prepare('SELECT * FROM ete_presence_sessions WHERE id = ?').get(id);
    if (!row) return undefined;
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE ete_presence_sessions
      SET presence_state = 'VERIFIED', evidence_digest = ?, ended_at = ?, updated_at = ?
      WHERE id = ?
    `).run(evidenceDigest.toLowerCase(), now, now, id);
    return this.getPresenceSession(id);
  }

  getPresenceSession(id: string): PresenceSession | undefined {
    const row = this.db.prepare('SELECT * FROM ete_presence_sessions WHERE id = ?').get(id);
    return row ? {
      id: row.id,
      houseId: row.house_id,
      consentId: row.consent_id,
      presenceState: row.presence_state,
      attentionFocus: row.attention_focus,
      evidenceDigest: row.evidence_digest,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } : undefined;
  }

  getEteteLineageRecord(id: string): EteteLineageRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_etete_lineage_records WHERE id = ?').get(id);
    return row ? {
      id: row.id,
      houseId: row.house_id,
      consentId: row.consent_id,
      kind: row.kind,
      ciphertext: row.ciphertext,
      state: row.state,
      evidenceDigest: row.evidence_digest,
      observedAt: row.observed_at,
      verifiedAt: row.verified_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } : undefined;
  }

  getLineageRecord(id: string): LineageRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_lineage_records WHERE id = ?').get(id);
    return row ? {
      id: row.id,
      houseId: row.house_id,
      consentId: row.consent_id,
      kind: row.kind,
      ciphertext: row.ciphertext,
      state: row.state,
      observedAt: row.observed_at,
      revokedAt: row.revoked_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } : undefined;
  }

  getCitySync(id: string): EteHouseOutboxRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_house_outbox WHERE id = ?').get(id);
    return row ? {
      id: row.id,
      houseId: row.house_id,
      consentId: row.consent_id,
      scope: row.scope,
      payloadCiphertext: row.payload_ciphertext,
      status: row.status,
      createdAt: row.created_at,
      attemptedAt: row.attempted_at,
    } : undefined;
  }

  getOriginVault(id: string): OriginVaultRecord | undefined {
    const row = this.db.prepare('SELECT * FROM ete_origin_vaults WHERE id = ?').get(id);
    return row ? {
      id: row.id,
      houseId: row.house_id,
      consentId: row.consent_id,
      keyEnvelopeCiphertext: row.key_envelope_ciphertext,
      algorithm: row.algorithm,
      status: row.status,
      createdAt: row.created_at,
      sealedAt: row.sealed_at,
    } : undefined;
  }
}
