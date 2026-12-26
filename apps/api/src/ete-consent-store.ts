/**
 * ETE Generational House — Slice 2 local-first SQLite Consent & Data Governance Store.
 *
 * Implements explicit opt-in, purpose-bound scopes, self-consent / guardian boundaries,
 * youth minimal-collection safeguards, retention expiry, revocation, portable export,
 * and verifiable metadata-tombstone deletion.
 *
 * Non-collapse invariants:
 * - One household member cannot silently consent for another adult or child
 * - Access to one purpose-bound scope does not grant household-wide access
 * - No advertising, profiling, hidden scoring, genealogy scraping, or model training by default
 * - Revoked / expired / deleted consents fail closed
 * - Deletion zeroes descriptive metadata and retains only a minimal redaction audit receipt
 */
import { createHash, randomUUID } from 'node:crypto';
import {
  ETE_ALLOWED_ROLES,
  ETE_HOUSEHOLD_ORGANS,
  type EteConsentRegistryStatus,
  type EteConsentRegistrySummary,
  type EteOrganId,
  type EteParticipantRole,
} from '@oceanicos/mini';
import { openDatabase, type SqliteDb } from './sqlite.js';

export type EteConsentStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'DELETED';

export const ETE_DELETION_MODEL = 'TOMBSTONE_METADATA_ERASED' as const;
const MAX_SCOPE_LENGTH = 120;
const MAX_PARTICIPANT_ID_LENGTH = 80;
const MAX_NOTE_LENGTH = 240;
const MAX_RETENTION_DAYS = 3650;
const DEFAULT_RETENTION_DAYS = 90;

const VALID_ROLE_SET = new Set<string>(ETE_ALLOWED_ROLES);
const VALID_ORGAN_SET = new Set<string>(ETE_HOUSEHOLD_ORGANS.map((organ) => organ.id));
const WILDCARD_SCOPES = new Set(['*', 'all', 'everything', 'household', 'all-household', 'full-house']);

export interface EteConsentRecord {
  readonly id: string;
  readonly participantId: string;
  readonly role: EteParticipantRole;
  readonly guardianId: string | null;
  readonly scope: string;
  readonly organIds: readonly EteOrganId[];
  readonly purposeNote: string | null;
  readonly optIn: boolean;
  readonly contributorAttributed: boolean;
  readonly ageSafeMinimalCollection: boolean;
  readonly retentionDays: number;
  readonly status: EteConsentStatus;
  readonly grantedAt: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly deletedAt: string | null;
  readonly deletionModel: string | null;
  readonly redactionDigest: string | null;
  readonly recordDigest: string;
}

export interface EteConsentAuditEntry {
  readonly id: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly action: 'GRANTED' | 'REVOKED' | 'DELETED';
  readonly actorId: string;
  readonly reason: string | null;
  readonly occurredAt: string;
  readonly eventDigest: string;
}

export interface EteConsentGrantInput {
  readonly participantId?: unknown;
  readonly actingParticipantId?: unknown;
  readonly actingRole?: unknown;
  readonly role?: unknown;
  readonly guardianId?: unknown;
  readonly scope?: unknown;
  readonly organIds?: unknown;
  readonly purposeNote?: unknown;
  readonly optIn?: unknown;
  readonly contributorAttributed?: unknown;
  readonly ageSafeMinimalCollection?: unknown;
  readonly retentionDays?: unknown;
  readonly expiresAt?: unknown;
  readonly nowIso?: unknown;
  readonly adExposure?: unknown;
  readonly modelTrainingOptIn?: unknown;
  readonly hiddenScoring?: unknown;
  readonly genealogyScraping?: unknown;
  readonly emotionInference?: unknown;
  readonly medicalDiagnosis?: unknown;
}

export type EteConsentResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly statusCode: number; readonly error: string; readonly detail: string };

type RawConsentRow = {
  id: string;
  participant_id: string;
  role: string;
  guardian_id: string | null;
  scope: string;
  organ_ids: string;
  purpose_note: string | null;
  opt_in: number;
  contributor_attributed: number;
  age_safe_minimal: number;
  retention_days: number;
  status: string;
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
  deleted_at: string | null;
  deletion_model: string | null;
  redaction_digest: string | null;
  record_digest: string;
};

type RawAuditRow = {
  id: string;
  consent_id: string;
  participant_id: string;
  action: 'GRANTED' | 'REVOKED' | 'DELETED';
  actor_id: string;
  reason: string | null;
  occurred_at: string;
  event_digest: string;
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeNowMs(nowIso?: unknown): number {
  if (typeof nowIso === 'string' && nowIso.trim().length > 0) {
    const parsed = Date.parse(nowIso);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function resolveEffectiveStatus(raw: RawConsentRow, nowMs: number): EteConsentStatus {
  if (raw.status === 'DELETED') return 'DELETED';
  if (raw.status === 'REVOKED') return 'REVOKED';
  const expMs = Date.parse(raw.expires_at);
  if (!Number.isFinite(expMs) || expMs <= nowMs) return 'EXPIRED';
  return 'ACTIVE';
}

function mapRowToRecord(raw: RawConsentRow, nowMs: number): EteConsentRecord {
  let organIds: EteOrganId[] = [];
  try {
    const parsed = JSON.parse(raw.organ_ids);
    if (Array.isArray(parsed)) {
      organIds = parsed.filter((id): id is EteOrganId => typeof id === 'string' && VALID_ORGAN_SET.has(id));
    }
  } catch {
    organIds = [];
  }
  return {
    id: raw.id,
    participantId: raw.participant_id,
    role: (VALID_ROLE_SET.has(raw.role) ? raw.role : 'adult') as EteParticipantRole,
    guardianId: raw.guardian_id,
    scope: raw.scope,
    organIds,
    purposeNote: raw.purpose_note,
    optIn: raw.opt_in === 1,
    contributorAttributed: raw.contributor_attributed === 1,
    ageSafeMinimalCollection: raw.age_safe_minimal === 1,
    retentionDays: raw.retention_days,
    status: resolveEffectiveStatus(raw, nowMs),
    grantedAt: raw.granted_at,
    expiresAt: raw.expires_at,
    revokedAt: raw.revoked_at,
    deletedAt: raw.deleted_at,
    deletionModel: raw.deletion_model,
    redactionDigest: raw.redaction_digest,
    recordDigest: raw.record_digest,
  };
}

export class EteConsentStore {
  private readonly db: SqliteDb;

  constructor(path = ':memory:') {
    this.db = openDatabase(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS "EteHouseholdConsents" (
        id TEXT PRIMARY KEY,
        participant_id TEXT NOT NULL,
        role TEXT NOT NULL,
        guardian_id TEXT,
        scope TEXT NOT NULL,
        organ_ids TEXT NOT NULL,
        purpose_note TEXT,
        opt_in INTEGER NOT NULL,
        contributor_attributed INTEGER NOT NULL,
        age_safe_minimal INTEGER NOT NULL,
        retention_days INTEGER NOT NULL,
        status TEXT NOT NULL,
        granted_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        deleted_at TEXT,
        deletion_model TEXT,
        redaction_digest TEXT,
        record_digest TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteHouseholdConsents_participant_idx"
        ON "EteHouseholdConsents" (participant_id, granted_at DESC);
      CREATE TABLE IF NOT EXISTS "EteConsentAudit" (
        id TEXT PRIMARY KEY,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        action TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        reason TEXT,
        occurred_at TEXT NOT NULL,
        event_digest TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteConsentAudit_consent_idx"
        ON "EteConsentAudit" (consent_id, occurred_at ASC);
    `);
  }

  private appendAudit(entry: Omit<EteConsentAuditEntry, 'id' | 'eventDigest'>): EteConsentAuditEntry {
    const id = `ete-audit-${randomUUID()}`;
    const eventDigest = sha256Hex(
      JSON.stringify({
        id,
        consentId: entry.consentId,
        participantId: entry.participantId,
        action: entry.action,
        actorId: entry.actorId,
        reason: entry.reason,
        occurredAt: entry.occurredAt,
      }),
    );
    this.db
      .prepare(
        'INSERT INTO "EteConsentAudit" (id, consent_id, participant_id, action, actor_id, reason, occurred_at, event_digest) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        id,
        entry.consentId,
        entry.participantId,
        entry.action,
        entry.actorId,
        entry.reason,
        entry.occurredAt,
        eventDigest,
      );
    return { id, ...entry, eventDigest };
  }

  grant(input: EteConsentGrantInput): EteConsentResult<EteConsentRecord> {
    if (
      input.adExposure === true ||
      input.modelTrainingOptIn === true ||
      input.hiddenScoring === true ||
      input.genealogyScraping === true ||
      input.emotionInference === true ||
      input.medicalDiagnosis === true
    ) {
      return {
        ok: false,
        statusCode: 400,
        error: 'PROHIBITED_HOUSEHOLD_PRACTICE',
        detail:
          'ETE prohibits advertising, default model training, hidden scoring/ranking, genealogy scraping, emotion inference, and medical diagnosis.',
      };
    }

    if (input.optIn !== true) {
      return {
        ok: false,
        statusCode: 400,
        error: 'OPT_IN_REQUIRED',
        detail: 'Consent requires explicit optIn: true.',
      };
    }

    const participantId = cleanString(input.participantId, MAX_PARTICIPANT_ID_LENGTH);
    if (!participantId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'PARTICIPANT_ID_REQUIRED',
        detail: 'Non-empty participantId is required.',
      };
    }

    const actingParticipantId =
      cleanString(input.actingParticipantId, MAX_PARTICIPANT_ID_LENGTH) || participantId;

    const rawRole = cleanString(input.role, 32);
    if (!VALID_ROLE_SET.has(rawRole)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'ROLE_INVALID',
        detail: `Role must be one of: ${ETE_ALLOWED_ROLES.join(', ')}.`,
      };
    }
    const role = rawRole as EteParticipantRole;

    const guardianId = cleanString(input.guardianId, MAX_PARTICIPANT_ID_LENGTH) || null;
    const actingRole = cleanString(input.actingRole, 32);

    if (role !== 'youth') {
      if (actingParticipantId !== participantId) {
        return {
          ok: false,
          statusCode: 403,
          error: 'SELF_CONSENT_REQUIRED',
          detail: 'One household member cannot grant consent on behalf of another adult, elder, steward, or guardian.',
        };
      }
    } else {
      const selfYouth = actingParticipantId === participantId;
      const validGuardian =
        actingRole === 'guardian' && Boolean(guardianId) && actingParticipantId === guardianId;
      if (!selfYouth && !validGuardian) {
        return {
          ok: false,
          statusCode: 403,
          error: 'GUARDIAN_AUTHORIZATION_REQUIRED',
          detail: 'Youth consent requires either the youth participant acting directly or a matching guardianId with actingRole="guardian".',
        };
      }
      if (input.ageSafeMinimalCollection !== true) {
        return {
          ok: false,
          statusCode: 400,
          error: 'YOUTH_SAFEGUARD_REQUIRED',
          detail: 'Youth consent requires ageSafeMinimalCollection: true.',
        };
      }
    }

    const scope = cleanString(input.scope, MAX_SCOPE_LENGTH);
    if (!scope || WILDCARD_SCOPES.has(scope.toLowerCase())) {
      return {
        ok: false,
        statusCode: 400,
        error: 'PURPOSE_SCOPE_INVALID',
        detail: 'Consent requires a specific, non-wildcard purpose-bound scope.',
      };
    }

    const organIds: EteOrganId[] = Array.isArray(input.organIds)
      ? [
          ...new Set(
            input.organIds.filter((item): item is EteOrganId => typeof item === 'string' && VALID_ORGAN_SET.has(item)),
          ),
        ]
      : ['origin'];
    if (organIds.length === 0) {
      return {
        ok: false,
        statusCode: 400,
        error: 'ORGAN_IDS_INVALID',
        detail: 'At least one valid ETE organ id (flow, delta, vitality, resonance, origin) is required.',
      };
    }

    const nowMs = normalizeNowMs(input.nowIso);
    let retentionDays = DEFAULT_RETENTION_DAYS;
    if (input.retentionDays !== undefined) {
      if (
        typeof input.retentionDays !== 'number' ||
        !Number.isInteger(input.retentionDays) ||
        input.retentionDays < 1 ||
        input.retentionDays > MAX_RETENTION_DAYS
      ) {
        return {
          ok: false,
          statusCode: 400,
          error: 'RETENTION_DAYS_INVALID',
          detail: `retentionDays must be an integer between 1 and ${MAX_RETENTION_DAYS}.`,
        };
      }
      retentionDays = input.retentionDays;
    }

    let expiresMs = nowMs + retentionDays * 86_400_000;
    if (typeof input.expiresAt === 'string' && input.expiresAt.trim().length > 0) {
      const parsedExp = Date.parse(input.expiresAt);
      if (!Number.isFinite(parsedExp) || parsedExp <= nowMs) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EXPIRES_AT_INVALID',
          detail: 'expiresAt must be a valid future ISO-8601 timestamp.',
        };
      }
      expiresMs = parsedExp;
    }

    const purposeNote = cleanString(input.purposeNote, MAX_NOTE_LENGTH) || null;
    const contributorAttributed = input.contributorAttributed === true;
    const ageSafeMinimalCollection = role === 'youth' || input.ageSafeMinimalCollection === true;
    const id = `ete-consent-${randomUUID()}`;
    const grantedAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(expiresMs).toISOString();
    const recordDigest = sha256Hex(
      JSON.stringify({
        id,
        participantId,
        role,
        guardianId,
        scope,
        organIds,
        optIn: true,
        contributorAttributed,
        ageSafeMinimalCollection,
        retentionDays,
        grantedAt,
        expiresAt,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "EteHouseholdConsents" (
          id, participant_id, role, guardian_id, scope, organ_ids, purpose_note,
          opt_in, contributor_attributed, age_safe_minimal, retention_days, status,
          granted_at, expires_at, revoked_at, deleted_at, deletion_model, redaction_digest, record_digest
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?)`,
      )
      .run(
        id,
        participantId,
        role,
        guardianId,
        scope,
        JSON.stringify(organIds),
        purposeNote,
        1,
        contributorAttributed ? 1 : 0,
        ageSafeMinimalCollection ? 1 : 0,
        retentionDays,
        'ACTIVE',
        grantedAt,
        expiresAt,
        recordDigest,
      );

    this.appendAudit({
      consentId: id,
      participantId,
      action: 'GRANTED',
      actorId: actingParticipantId,
      reason: `opt-in scope=${scope}`,
      occurredAt: grantedAt,
    });

    const created = this.getById(id, nowMs);
    if (!created) {
      return {
        ok: false,
        statusCode: 500,
        error: 'CONSENT_WRITE_FAILED',
        detail: 'Stored consent record could not be read back.',
      };
    }
    return { ok: true, data: created };
  }

  private getRaw(id: string): RawConsentRow | null {
    const cleanId = cleanString(id, 128);
    if (!cleanId) return null;
    const row = this.db
      .prepare('SELECT * FROM "EteHouseholdConsents" WHERE id = ?')
      .get(cleanId) as RawConsentRow | undefined;
    return row ?? null;
  }

  getById(id: string, nowMs = Date.now()): EteConsentRecord | null {
    const raw = this.getRaw(id);
    return raw ? mapRowToRecord(raw, nowMs) : null;
  }

  listForParticipant(participantIdInput: string, actorIdInput: string, nowMs = Date.now()): EteConsentResult<EteConsentRecord[]> {
    const participantId = cleanString(participantIdInput, MAX_PARTICIPANT_ID_LENGTH);
    const actorId = cleanString(actorIdInput, MAX_PARTICIPANT_ID_LENGTH);
    if (!participantId || !actorId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'ACTOR_AND_PARTICIPANT_REQUIRED',
        detail: 'Both participantId and actorId are required to query participant consent records.',
      };
    }
    const rows = this.db
      .prepare('SELECT * FROM "EteHouseholdConsents" WHERE participant_id = ? ORDER BY granted_at DESC LIMIT 200')
      .all(participantId) as RawConsentRow[];
    const authorizedRows = rows.filter(
      (row) => actorId === row.participant_id || (row.guardian_id !== null && actorId === row.guardian_id),
    );
    if (rows.length > 0 && authorizedRows.length === 0) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Caller actorId is not permitted to inspect this participant consent history.',
      };
    }
    if (actorId !== participantId && authorizedRows.length === 0) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Only the participant or authorized guardian may list participant consent records.',
      };
    }
    return { ok: true, data: authorizedRows.map((row) => mapRowToRecord(row, nowMs)) };
  }

  revoke(
    id: string,
    opts: { actorId?: unknown; reason?: unknown; nowIso?: unknown },
  ): EteConsentResult<EteConsentRecord> {
    const raw = this.getRaw(id);
    if (!raw) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(opts.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId || (actorId !== raw.participant_id && actorId !== raw.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Only the consenting participant or recorded guardian may revoke this consent.',
      };
    }
    if (raw.status === 'DELETED') {
      return {
        ok: false,
        statusCode: 409,
        error: 'CONSENT_DELETED',
        detail: 'Deleted consent records cannot be modified.',
      };
    }
    const nowMs = normalizeNowMs(opts.nowIso);
    const revokedAt = new Date(nowMs).toISOString();
    const reason = cleanString(opts.reason, MAX_NOTE_LENGTH) || 'participant-revoked';

    if (raw.status !== 'REVOKED') {
      this.db
        .prepare('UPDATE "EteHouseholdConsents" SET status = ?, revoked_at = ? WHERE id = ?')
        .run('REVOKED', revokedAt, raw.id);
      this.appendAudit({
        consentId: raw.id,
        participantId: raw.participant_id,
        action: 'REVOKED',
        actorId,
        reason,
        occurredAt: revokedAt,
      });
    }

    const updated = this.getById(raw.id, nowMs);
    if (!updated) {
      return { ok: false, statusCode: 500, error: 'CONSENT_REVOKE_FAILED', detail: 'Consent could not be loaded after revocation.' };
    }
    return { ok: true, data: updated };
  }

  erase(
    id: string,
    opts: { actorId?: unknown; reason?: unknown; nowIso?: unknown },
  ): EteConsentResult<EteConsentRecord> {
    const raw = this.getRaw(id);
    if (!raw) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(opts.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId || (actorId !== raw.participant_id && actorId !== raw.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Only the consenting participant or recorded guardian may delete this consent.',
      };
    }

    const nowMs = normalizeNowMs(opts.nowIso);
    const deletedAt = raw.deleted_at ?? new Date(nowMs).toISOString();
    const reason = cleanString(opts.reason, MAX_NOTE_LENGTH) || 'participant-erasure';

    if (raw.status !== 'DELETED') {
      const redactionDigest = sha256Hex(
        JSON.stringify({
          id: raw.id,
          priorDigest: raw.record_digest,
          deletedAt,
          deletionModel: ETE_DELETION_MODEL,
        }),
      );
      this.db
        .prepare(
          `UPDATE "EteHouseholdConsents"
             SET status = 'DELETED',
                 scope = '[ERASED]',
                 organ_ids = '[]',
                 purpose_note = NULL,
                 opt_in = 0,
                 deleted_at = ?,
                 deletion_model = ?,
                 redaction_digest = ?
           WHERE id = ?`,
        )
        .run(deletedAt, ETE_DELETION_MODEL, redactionDigest, raw.id);
      // Remove granted/revoked free-text reasons while preserving minimal tamper-evident audit timeline.
      this.db
        .prepare('UPDATE "EteConsentAudit" SET reason = NULL WHERE consent_id = ?')
        .run(raw.id);
      this.appendAudit({
        consentId: raw.id,
        participantId: raw.participant_id,
        action: 'DELETED',
        actorId,
        reason: reason === 'participant-erasure' ? 'erased' : 'erased-by-request',
        occurredAt: deletedAt,
      });
    }

    const erased = this.getById(raw.id, nowMs);
    if (!erased) {
      return { ok: false, statusCode: 500, error: 'CONSENT_DELETE_FAILED', detail: 'Consent could not be loaded after deletion.' };
    }
    return { ok: true, data: erased };
  }

  exportConsent(
    id: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<{
    exportedAt: string;
    version: 'ete-consent-export.v1';
    record: EteConsentRecord;
    audit: readonly EteConsentAuditEntry[];
  }> {
    const raw = this.getRaw(id);
    if (!raw) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(actorIdInput, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId || (actorId !== raw.participant_id && actorId !== raw.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Only the consenting participant or recorded guardian may export this consent record.',
      };
    }
    const auditRows = this.db
      .prepare('SELECT * FROM "EteConsentAudit" WHERE consent_id = ? ORDER BY occurred_at ASC')
      .all(raw.id) as RawAuditRow[];
    return {
      ok: true,
      data: {
        exportedAt: new Date(nowMs).toISOString(),
        version: 'ete-consent-export.v1',
        record: mapRowToRecord(raw, nowMs),
        audit: auditRows.map((entry) => ({
          id: entry.id,
          consentId: entry.consent_id,
          participantId: entry.participant_id,
          action: entry.action,
          actorId: entry.actor_id,
          reason: entry.reason,
          occurredAt: entry.occurred_at,
          eventDigest: entry.event_digest,
        })),
      },
    };
  }

  summary(nowMs = Date.now()): EteConsentRegistrySummary {
    const rows = this.db.prepare('SELECT status, expires_at FROM "EteHouseholdConsents"').all() as Array<{
      status: string;
      expires_at: string;
    }>;
    let active = 0;
    let revoked = 0;
    let expired = 0;
    let deleted = 0;
    for (const row of rows) {
      if (row.status === 'DELETED') {
        deleted += 1;
      } else if (row.status === 'REVOKED') {
        revoked += 1;
      } else {
        const expMs = Date.parse(row.expires_at);
        if (!Number.isFinite(expMs) || expMs <= nowMs) {
          expired += 1;
        } else {
          active += 1;
        }
      }
    }
    const total = rows.length;
    const status: EteConsentRegistryStatus =
      total === 0 ? 'LOCAL_STORE_EMPTY' : active > 0 ? 'LOCAL_STORE_ACTIVE' : 'LOCAL_STORE_INACTIVE';
    return {
      status,
      total,
      active,
      revoked,
      expired,
      deleted,
      deletionModel: ETE_DELETION_MODEL,
    };
  }

  close(): void {
    this.db.close?.();
  }
}
