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
  ETE_RESOURCE_ORGANS,
  ETE_SANCTUARY_ENFORCED_ROUTES,
  evaluateEteResourceVisibility,
  type EteConsentRegistryStatus,
  type EteConsentRegistrySummary,
  type EteOrganId,
  type EteParticipantRole,
  type EteResourceFreshnessStatus,
  type EteResourceOrganId,
  type EteResourceVisibilityStatus,
  type EteResourceVisibilitySummary,
  type EteSanctuaryRoute,
  type EteSanctuaryRuntimeSummary,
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
const VALID_SANCTUARY_ROUTE_SET = new Set<string>(ETE_SANCTUARY_ENFORCED_ROUTES);
const WILDCARD_SCOPES = new Set(['*', 'all', 'everything', 'household', 'all-household', 'full-house']);

export interface EteSanctuaryEmergencyException {
  readonly configured: true;
  readonly visible: true;
  readonly narrow: true;
  readonly auditable: true;
  readonly allowedRoutes: readonly EteSanctuaryRoute[];
  readonly allowedHosts: readonly string[];
  readonly reason: string;
  readonly approvedBy: string;
  readonly expiresAt: string | null;
}

export interface EteSanctuaryPolicyState extends EteSanctuaryRuntimeSummary {
  readonly emergencyException: EteSanctuaryEmergencyException | null;
  readonly auditCount: number;
}

export interface EteSanctuaryAuditEntry {
  readonly id: string;
  readonly action: 'POLICY_UPDATED' | 'EGRESS_BLOCKED' | 'EMERGENCY_EGRESS_ALLOWED';
  readonly route: string | null;
  readonly host: string | null;
  readonly actorId: string;
  readonly reason: string | null;
  readonly occurredAt: string;
  readonly eventDigest: string;
}

export type EteOutboundCheckResult =
  | {
      readonly allowed: true;
      readonly enforcement: 'STANDBY_OPEN' | 'NO_EGRESS_ENFORCED';
      readonly emergencyExceptionUsed: boolean;
      readonly reason: 'SANCTUARY_STANDBY_OPEN' | 'EMERGENCY_EXCEPTION_PERMITTED';
    }
  | {
      readonly allowed: false;
      readonly enforcement: 'NO_EGRESS_ENFORCED';
      readonly emergencyExceptionUsed: false;
      readonly error: 'SANCTUARY_NO_EGRESS_BLOCK';
      readonly detail: string;
    };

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

export interface EteResourceObserveInput {
  readonly consentId?: unknown;
  readonly actorId?: unknown;
  readonly organId?: unknown;
  readonly resourceKey?: unknown;
  readonly sourceId?: unknown;
  readonly sourceKind?: unknown;
  readonly value?: unknown;
  readonly unit?: unknown;
  readonly uncertainty?: unknown;
  readonly observedAt?: unknown;
  readonly maxAgeSeconds?: unknown;
  readonly expectedValue?: unknown;
  readonly medicalDiagnosisClaim?: unknown;
  readonly nowIso?: unknown;
}

export interface EteResourceObservationRecord {
  readonly id: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly organId: EteResourceOrganId | string;
  readonly resourceKey: string;
  readonly sourceId: string;
  readonly sourceKind: string;
  readonly valueText: string;
  readonly unit: string | null;
  readonly uncertainty: string;
  readonly observedAt: string;
  readonly maxAgeSeconds: number;
  readonly ageSeconds: number;
  readonly freshnessStatus: EteResourceFreshnessStatus;
  readonly status: EteResourceVisibilityStatus;
  readonly readOnly: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly recordDigest: string;
  readonly recordedAt: string;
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

  constructor(path = ':memory:', options: { defaultSanctuaryEnabled?: boolean } = {}) {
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
      CREATE TABLE IF NOT EXISTS "EteSanctuaryPolicy" (
        id TEXT PRIMARY KEY,
        enabled INTEGER NOT NULL,
        updated_at TEXT,
        updated_by TEXT,
        reason TEXT,
        emergency_exception TEXT,
        blocked_attempts INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS "EteSanctuaryAudit" (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        route TEXT,
        host TEXT,
        actor_id TEXT NOT NULL,
        reason TEXT,
        occurred_at TEXT NOT NULL,
        event_digest TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteSanctuaryAudit_occurred_idx"
        ON "EteSanctuaryAudit" (occurred_at DESC);
      CREATE TABLE IF NOT EXISTS "EteResourceObservations" (
        id TEXT PRIMARY KEY,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        organ_id TEXT NOT NULL,
        resource_key TEXT NOT NULL,
        source_id TEXT NOT NULL,
        source_kind TEXT NOT NULL,
        value_text TEXT NOT NULL,
        unit TEXT,
        uncertainty TEXT NOT NULL,
        max_age_seconds INTEGER NOT NULL,
        observed_at TEXT NOT NULL,
        expected_value TEXT,
        status TEXT NOT NULL,
        freshness_status TEXT NOT NULL,
        record_digest TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteResourceObservations_consent_idx"
        ON "EteResourceObservations" (consent_id, observed_at DESC);
    `);

    const existingPolicy = this.db
      .prepare('SELECT id, enabled FROM "EteSanctuaryPolicy" WHERE id = ?')
      .get('default') as { id: string; enabled: number } | undefined;
    if (!existingPolicy) {
      const initialEnabled = options.defaultSanctuaryEnabled === true;
      const nowIso = new Date().toISOString();
      this.db
        .prepare(
          'INSERT INTO "EteSanctuaryPolicy" (id, enabled, updated_at, updated_by, reason, emergency_exception, blocked_attempts) VALUES (?, ?, ?, ?, ?, NULL, 0)',
        )
        .run(
          'default',
          initialEnabled ? 1 : 0,
          initialEnabled ? nowIso : null,
          initialEnabled ? 'system-config' : null,
          initialEnabled ? 'Configured at startup via sanctuary option/env' : null,
        );
    } else if (options.defaultSanctuaryEnabled === true && existingPolicy.enabled === 0) {
      const nowIso = new Date().toISOString();
      this.db
        .prepare(
          'UPDATE "EteSanctuaryPolicy" SET enabled = 1, updated_at = ?, updated_by = ?, reason = ? WHERE id = ?',
        )
        .run(nowIso, 'system-config', 'Enforced at startup via sanctuary option/env', 'default');
    }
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
      this.db
        .prepare(
          `UPDATE "EteResourceObservations"
              SET value_text = '[ERASED]',
                  expected_value = NULL,
                  source_id = '[ERASED]',
                  source_kind = '[ERASED]',
                  unit = NULL,
                  uncertainty = '[ERASED]',
                  status = 'NOT_EXECUTED',
                  freshness_status = 'UNKNOWN'
            WHERE consent_id = ?`,
        )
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

  private appendSanctuaryAudit(entry: Omit<EteSanctuaryAuditEntry, 'id' | 'eventDigest'>): EteSanctuaryAuditEntry {
    const id = `ete-sanctuary-${randomUUID()}`;
    const eventDigest = sha256Hex(
      JSON.stringify({
        id,
        action: entry.action,
        route: entry.route,
        host: entry.host,
        actorId: entry.actorId,
        reason: entry.reason,
        occurredAt: entry.occurredAt,
      }),
    );
    this.db
      .prepare(
        'INSERT INTO "EteSanctuaryAudit" (id, action, route, host, actor_id, reason, occurred_at, event_digest) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, entry.action, entry.route, entry.host, entry.actorId, entry.reason, entry.occurredAt, eventDigest);
    return { id, ...entry, eventDigest };
  }

  private readEmergencyException(rawJson: string | null, nowMs: number): {
    exception: EteSanctuaryEmergencyException | null;
    active: boolean;
  } {
    if (!rawJson) return { exception: null, active: false };
    try {
      const parsed = JSON.parse(rawJson) as EteSanctuaryEmergencyException;
      const active =
        parsed.configured === true &&
        parsed.visible === true &&
        parsed.narrow === true &&
        parsed.auditable === true &&
        Array.isArray(parsed.allowedRoutes) &&
        parsed.allowedRoutes.length > 0 &&
        (!parsed.expiresAt || (Number.isFinite(Date.parse(parsed.expiresAt)) && Date.parse(parsed.expiresAt) > nowMs));
      return { exception: parsed, active };
    } catch {
      return { exception: null, active: false };
    }
  }

  getSanctuaryStatus(nowMs = Date.now()): EteSanctuaryPolicyState {
    const row = this.db
      .prepare(
        'SELECT enabled, updated_at, updated_by, reason, emergency_exception, blocked_attempts FROM "EteSanctuaryPolicy" WHERE id = ?',
      )
      .get('default') as
      | {
          enabled: number;
          updated_at: string | null;
          updated_by: string | null;
          reason: string | null;
          emergency_exception: string | null;
          blocked_attempts: number;
        }
      | undefined;
    const auditRow = this.db.prepare('SELECT COUNT(*) AS count FROM "EteSanctuaryAudit"').get() as
      | { count: number }
      | undefined;
    const enabled = row?.enabled === 1;
    const { exception, active } = this.readEmergencyException(row?.emergency_exception ?? null, nowMs);
    return {
      enabled,
      enforcement: enabled ? 'NO_EGRESS_ENFORCED' : 'STANDBY_OPEN',
      enforcedRoutesCount: ETE_SANCTUARY_ENFORCED_ROUTES.length,
      enforcedRoutes: ETE_SANCTUARY_ENFORCED_ROUTES,
      blockedAttemptsCount: row?.blocked_attempts ?? 0,
      emergencyExceptionActive: enabled && active,
      updatedAt: row?.updated_at ?? null,
      updatedBy: row?.updated_by ?? null,
      reason: row?.reason ?? null,
      emergencyException: exception,
      auditCount: Number(auditRow?.count ?? 0),
    };
  }

  listSanctuaryAudit(limit = 50): EteSanctuaryAuditEntry[] {
    const boundedLimit = Math.max(1, Math.min(200, Math.trunc(limit)));
    const rows = this.db
      .prepare('SELECT * FROM "EteSanctuaryAudit" ORDER BY occurred_at DESC LIMIT ?')
      .all(boundedLimit) as Array<{
      id: string;
      action: EteSanctuaryAuditEntry['action'];
      route: string | null;
      host: string | null;
      actor_id: string;
      reason: string | null;
      occurred_at: string;
      event_digest: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      route: row.route,
      host: row.host,
      actorId: row.actor_id,
      reason: row.reason,
      occurredAt: row.occurred_at,
      eventDigest: row.event_digest,
    }));
  }

  updateSanctuaryPolicy(input: {
    enabled?: unknown;
    actorId?: unknown;
    reason?: unknown;
    emergencyException?: unknown;
    nowIso?: unknown;
  }): EteConsentResult<EteSanctuaryPolicyState> {
    if (typeof input.enabled !== 'boolean') {
      return {
        ok: false,
        statusCode: 400,
        error: 'SANCTUARY_ENABLED_REQUIRED',
        detail: 'enabled must be a boolean.',
      };
    }
    const actorId = cleanString(input.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'SANCTUARY_ACTOR_REQUIRED',
        detail: 'Non-empty actorId is required to update Sanctuary mode.',
      };
    }
    const nowMs = normalizeNowMs(input.nowIso);
    const reason = cleanString(input.reason, MAX_NOTE_LENGTH) || (input.enabled ? 'sanctuary-enabled' : 'sanctuary-standby');

    let parsedException: EteSanctuaryEmergencyException | null = null;
    if (input.emergencyException !== undefined && input.emergencyException !== null) {
      if (typeof input.emergencyException !== 'object' || Array.isArray(input.emergencyException)) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EMERGENCY_EXCEPTION_INVALID',
          detail: 'emergencyException must be an object or null.',
        };
      }
      const ex = input.emergencyException as Record<string, unknown>;
      if (ex.configured !== true || ex.visible !== true || ex.narrow !== true || ex.auditable !== true) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EMERGENCY_EXCEPTION_UNBOUNDED',
          detail: 'Sanctuary emergencyException requires configured=true, visible=true, narrow=true, and auditable=true.',
        };
      }
      const exReason = cleanString(ex.reason, MAX_NOTE_LENGTH);
      const approvedBy = cleanString(ex.approvedBy, MAX_PARTICIPANT_ID_LENGTH) || actorId;
      if (!exReason) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EMERGENCY_EXCEPTION_REASON_REQUIRED',
          detail: 'Emergency exception requires an explicit reason.',
        };
      }
      const rawRoutes = Array.isArray(ex.allowedRoutes) ? ex.allowedRoutes : [];
      const allowedRoutes = [
        ...new Set(
          rawRoutes.filter((r): r is EteSanctuaryRoute => typeof r === 'string' && VALID_SANCTUARY_ROUTE_SET.has(r)),
        ),
      ];
      if (allowedRoutes.length === 0 || allowedRoutes.length !== rawRoutes.length) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EMERGENCY_EXCEPTION_ROUTES_INVALID',
          detail: `allowedRoutes must be a non-empty subset of: ${ETE_SANCTUARY_ENFORCED_ROUTES.join(', ')}.`,
        };
      }
      const rawHosts = Array.isArray(ex.allowedHosts) ? ex.allowedHosts : [];
      const allowedHosts: string[] = [];
      for (const h of rawHosts) {
        if (typeof h !== 'string' || !h.trim() || h.includes('*') || h.trim().length > 120) {
          return {
            ok: false,
            statusCode: 400,
            error: 'EMERGENCY_EXCEPTION_HOSTS_INVALID',
            detail: 'allowedHosts must list explicit non-wildcard hostnames.',
          };
        }
        allowedHosts.push(h.trim().toLowerCase());
      }
      if (allowedRoutes.includes('reality-browser-public-web') && allowedHosts.length === 0) {
        return {
          ok: false,
          statusCode: 400,
          error: 'EMERGENCY_EXCEPTION_HOSTS_REQUIRED',
          detail: 'Public web emergency exceptions must pin explicit allowedHosts.',
        };
      }
      let expiresAt: string | null = null;
      if (typeof ex.expiresAt === 'string' && ex.expiresAt.trim().length > 0) {
        const expMs = Date.parse(ex.expiresAt);
        if (!Number.isFinite(expMs) || expMs <= nowMs) {
          return {
            ok: false,
            statusCode: 400,
            error: 'EMERGENCY_EXCEPTION_EXPIRES_INVALID',
            detail: 'Emergency exception expiresAt must be a future ISO-8601 timestamp.',
          };
        }
        expiresAt = new Date(expMs).toISOString();
      }
      parsedException = {
        configured: true,
        visible: true,
        narrow: true,
        auditable: true,
        allowedRoutes,
        allowedHosts: [...new Set(allowedHosts)],
        reason: exReason,
        approvedBy,
        expiresAt,
      };
    }

    const updatedAt = new Date(nowMs).toISOString();
    this.db
      .prepare(
        'UPDATE "EteSanctuaryPolicy" SET enabled = ?, updated_at = ?, updated_by = ?, reason = ?, emergency_exception = ? WHERE id = ?',
      )
      .run(
        input.enabled ? 1 : 0,
        updatedAt,
        actorId,
        reason,
        parsedException ? JSON.stringify(parsedException) : null,
        'default',
      );
    this.appendSanctuaryAudit({
      action: 'POLICY_UPDATED',
      route: null,
      host: null,
      actorId,
      reason: `${input.enabled ? 'NO_EGRESS_ENFORCED' : 'STANDBY_OPEN'}: ${reason}`,
      occurredAt: updatedAt,
    });

    return { ok: true, data: this.getSanctuaryStatus(nowMs) };
  }

  checkOutboundEgress(input: {
    route: EteSanctuaryRoute;
    host?: string;
    url?: string;
    nowMs?: number;
  }): EteOutboundCheckResult {
    const nowMs = input.nowMs ?? Date.now();
    const status = this.getSanctuaryStatus(nowMs);
    if (!status.enabled) {
      return {
        allowed: true,
        enforcement: 'STANDBY_OPEN',
        emergencyExceptionUsed: false,
        reason: 'SANCTUARY_STANDBY_OPEN',
      };
    }

    const host = input.host?.trim().toLowerCase() || null;
    const occurredAt = new Date(nowMs).toISOString();
    const ex = status.emergencyException;
    const routeMatch = Boolean(ex && status.emergencyExceptionActive && ex.allowedRoutes.includes(input.route));
    const hostMatch = Boolean(
      ex &&
        (ex.allowedHosts.length === 0
          ? input.route !== 'reality-browser-public-web'
          : host !== null && ex.allowedHosts.includes(host)),
    );

    if (ex && routeMatch && hostMatch) {
      this.appendSanctuaryAudit({
        action: 'EMERGENCY_EGRESS_ALLOWED',
        route: input.route,
        host,
        actorId: ex.approvedBy,
        reason: `Emergency exception (${ex.reason})`,
        occurredAt,
      });
      return {
        allowed: true,
        enforcement: 'NO_EGRESS_ENFORCED',
        emergencyExceptionUsed: true,
        reason: 'EMERGENCY_EXCEPTION_PERMITTED',
      };
    }

    this.db
      .prepare('UPDATE "EteSanctuaryPolicy" SET blocked_attempts = blocked_attempts + 1 WHERE id = ?')
      .run('default');
    this.appendSanctuaryAudit({
      action: 'EGRESS_BLOCKED',
      route: input.route,
      host,
      actorId: 'sanctuary-guard',
      reason: `Blocked outbound egress on ${input.route}${host ? ` (${host})` : ''}`,
      occurredAt,
    });

    return {
      allowed: false,
      enforcement: 'NO_EGRESS_ENFORCED',
      emergencyExceptionUsed: false,
      error: 'SANCTUARY_NO_EGRESS_BLOCK',
      detail: `Sanctuary Mode (NO_EGRESS_ENFORCED) blocked external egress on ${input.route}${host ? ` (${host})` : ''}.`,
    };
  }

  close(): void {
    this.db.close?.();
  }

  private mapResourceRow(
    row: {
      id: string;
      consent_id: string;
      participant_id: string;
      organ_id: string;
      resource_key: string;
      source_id: string;
      source_kind: string;
      value_text: string;
      unit: string | null;
      uncertainty: string;
      max_age_seconds: number;
      observed_at: string;
      expected_value: string | null;
      status: string;
      freshness_status: string;
      record_digest: string;
      recorded_at: string;
    },
    nowMs: number,
  ): EteResourceObservationRecord {
    const obsMs = Date.parse(row.observed_at);
    const ageSeconds = Number.isFinite(obsMs) ? Math.max(0, Math.floor((nowMs - obsMs) / 1000)) : 0;
    let freshnessStatus: EteResourceFreshnessStatus = 'UNKNOWN';
    if (row.status === 'NOT_EXECUTED' || !Number.isFinite(obsMs) || obsMs - nowMs > 300_000) {
      freshnessStatus = 'UNKNOWN';
    } else if (ageSeconds <= row.max_age_seconds) {
      freshnessStatus = 'FRESH';
    } else {
      freshnessStatus = 'STALE';
    }

    let status: EteResourceVisibilityStatus;
    if (row.status === 'NOT_EXECUTED') {
      status = 'NOT_EXECUTED';
    } else if (row.status === 'DIVERGENT') {
      status = 'DIVERGENT';
    } else if (freshnessStatus === 'STALE') {
      status = 'STALE';
    } else if (freshnessStatus === 'FRESH') {
      status = 'OBSERVED';
    } else {
      status = 'UNKNOWN';
    }

    return {
      id: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      organId: row.organ_id,
      resourceKey: row.resource_key,
      sourceId: row.source_id,
      sourceKind: row.source_kind,
      valueText: row.value_text,
      unit: row.unit,
      uncertainty: row.uncertainty,
      observedAt: row.observed_at,
      maxAgeSeconds: row.max_age_seconds,
      ageSeconds,
      freshnessStatus,
      status,
      readOnly: true,
      physicalControl: 'NOT_EXECUTED',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      recordDigest: row.record_digest,
      recordedAt: row.recorded_at,
    };
  }

  recordResourceObservation(
    input: EteResourceObserveInput,
  ): EteConsentResult<EteResourceObservationRecord> {
    const consentId = cleanString(input?.consentId, 80);
    if (!consentId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'CONSENT_ID_REQUIRED',
        detail: 'consentId is required before recording household resource visibility.',
      };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const consent = this.getById(consentId, nowMs);
    if (!consent) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(input?.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId || (actorId !== consent.participantId && actorId !== consent.guardianId)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    if (consent.status !== 'ACTIVE' || !consent.optIn) {
      return {
        ok: false,
        statusCode: 403,
        error: `CONSENT_${consent.status}`,
        detail: `Consent status ${consent.status} denies resource observation intake.`,
      };
    }

    const organId = cleanString(input?.organId, 32).toLowerCase();
    if (consent.organIds.length > 0 && !(consent.organIds as readonly string[]).includes(organId)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ORGAN_SCOPE_MISMATCH',
        detail: `Consent scope restricts organs to [${consent.organIds.join(', ')}]; "${organId || 'unknown'}" is outside scope.`,
      };
    }

    const resourceKey = cleanString(input?.resourceKey, 80);
    const latestPrior = resourceKey
      ? (this.db
          .prepare(
            `SELECT value_text, observed_at, max_age_seconds, status
               FROM "EteResourceObservations"
              WHERE consent_id = ? AND resource_key = ? AND status != 'NOT_EXECUTED'
              ORDER BY recorded_at DESC
              LIMIT 1`,
          )
          .get(consent.id, resourceKey) as
          | { value_text: string; observed_at: string; max_age_seconds: number; status: string }
          | undefined)
      : undefined;

    let priorValue: string | undefined;
    if (latestPrior) {
      const priorObsMs = Date.parse(latestPrior.observed_at);
      if (Number.isFinite(priorObsMs) && Math.floor((nowMs - priorObsMs) / 1000) <= latestPrior.max_age_seconds) {
        priorValue = latestPrior.value_text;
      }
    }

    const evaluation = evaluateEteResourceVisibility({
      organId,
      resourceKey,
      sourceId: cleanString(input?.sourceId, 80),
      sourceKind: cleanString(input?.sourceKind, 80) || 'authorized-local-source',
      value:
        typeof input?.value === 'number' || typeof input?.value === 'string'
          ? input.value
          : undefined,
      unit: cleanString(input?.unit, 40) || undefined,
      uncertainty: cleanString(input?.uncertainty, 80) || undefined,
      observedAt: typeof input?.observedAt === 'string' ? input.observedAt : undefined,
      maxAgeSeconds: typeof input?.maxAgeSeconds === 'number' ? input.maxAgeSeconds : undefined,
      nowIso: new Date(nowMs).toISOString(),
      priorValue,
      expectedValue: cleanString(input?.expectedValue, 120) || undefined,
      medicalDiagnosisClaim: input?.medicalDiagnosisClaim === true,
      consent: {
        optIn: consent.optIn,
        participantId: consent.participantId,
        contributorAttributed: consent.contributorAttributed,
        scope: consent.scope,
        revoked: false,
        deleted: false,
        expiresAt: consent.expiresAt,
        nowIso: new Date(nowMs).toISOString(),
      },
    });

    if (evaluation.status === 'NOT_EXECUTED' || evaluation.status === 'UNKNOWN') {
      const statusCode =
        evaluation.reason === 'MEDICAL_DIAGNOSIS_PROHIBITED' ||
        evaluation.reason === 'RESOURCE_ORGAN_INVALID' ||
        evaluation.reason === 'RESOURCE_KEY_REQUIRED' ||
        evaluation.reason === 'RESOURCE_OBSERVATION_UNKNOWN'
          ? 400
          : 403;
      return {
        ok: false,
        statusCode,
        error: evaluation.reason,
        detail: evaluation.detail,
      };
    }

    if (!(ETE_RESOURCE_ORGANS as readonly string[]).includes(evaluation.organId)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'RESOURCE_ORGAN_INVALID',
        detail: 'Invalid resource organ.',
      };
    }

    const id = `ete-res-${randomUUID()}`;
    const recordedAt = new Date(nowMs).toISOString();
    const recordDigest = sha256Hex(
      JSON.stringify({
        id,
        consentId: consent.id,
        organId: evaluation.organId,
        resourceKey: evaluation.resourceKey,
        sourceId: evaluation.sourceId,
        valueText: evaluation.valueText,
        observedAt: evaluation.observedAt,
        status: evaluation.status,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "EteResourceObservations" (
           id, consent_id, participant_id, organ_id, resource_key, source_id, source_kind,
           value_text, unit, uncertainty, max_age_seconds, observed_at, expected_value,
           status, freshness_status, record_digest, recorded_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        consent.id,
        consent.participantId,
        evaluation.organId,
        evaluation.resourceKey,
        evaluation.sourceId,
        evaluation.sourceKind,
        evaluation.valueText ?? '',
        evaluation.unit,
        evaluation.uncertainty,
        evaluation.maxAgeSeconds,
        evaluation.observedAt ?? recordedAt,
        cleanString(input?.expectedValue, 120) || null,
        evaluation.status,
        evaluation.freshnessStatus,
        recordDigest,
        recordedAt,
      );

    const row = this.db
      .prepare('SELECT * FROM "EteResourceObservations" WHERE id = ?')
      .get(id) as Parameters<EteConsentStore['mapResourceRow']>[0];
    return { ok: true, data: this.mapResourceRow(row, nowMs) };
  }

  listResourceObservations(
    consentIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<EteResourceObservationRecord[]> {
    const consentId = cleanString(consentIdInput, 80);
    if (!consentId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'CONSENT_ID_REQUIRED',
        detail: 'consentId query parameter is required.',
      };
    }
    const raw = this.getRaw(consentId);
    if (!raw) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(actorIdInput, MAX_PARTICIPANT_ID_LENGTH);
    if (!actorId || (actorId !== raw.participant_id && actorId !== raw.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    const consent = mapRowToRecord(raw, nowMs);
    if (consent.status !== 'ACTIVE') {
      return {
        ok: false,
        statusCode: 403,
        error: `CONSENT_${consent.status}`,
        detail: `Consent status ${consent.status} denies reading resource observations.`,
      };
    }
    const rows = this.db
      .prepare('SELECT * FROM "EteResourceObservations" WHERE consent_id = ? ORDER BY recorded_at DESC LIMIT 100')
      .all(consent.id) as Array<Parameters<EteConsentStore['mapResourceRow']>[0]>;
    return {
      ok: true,
      data: rows.map((row) => this.mapResourceRow(row, nowMs)),
    };
  }

  resourceSummary(nowMs = Date.now()): EteResourceVisibilitySummary {
    const rows = this.db
      .prepare(
        `SELECT r.status, r.observed_at, r.max_age_seconds, c.status AS consent_status, c.expires_at AS consent_expires_at
           FROM "EteResourceObservations" r
           JOIN "EteHouseholdConsents" c ON c.id = r.consent_id`,
      )
      .all() as Array<{
      status: string;
      observed_at: string;
      max_age_seconds: number;
      consent_status: string;
      consent_expires_at: string;
    }>;

    let observed = 0;
    let fresh = 0;
    let stale = 0;
    let divergent = 0;
    let unknown = 0;
    let visibleTotal = 0;

    for (const row of rows) {
      if (row.consent_status === 'DELETED' || row.status === 'NOT_EXECUTED') continue;
      const expMs = Date.parse(row.consent_expires_at);
      if (row.consent_status === 'REVOKED' || !Number.isFinite(expMs) || expMs <= nowMs) continue;
      visibleTotal += 1;

      const obsMs = Date.parse(row.observed_at);
      const isFresh =
        Number.isFinite(obsMs) &&
        obsMs - nowMs <= 300_000 &&
        Math.max(0, Math.floor((nowMs - obsMs) / 1000)) <= row.max_age_seconds;

      if (row.status === 'DIVERGENT') {
        divergent += 1;
      } else if (!Number.isFinite(obsMs) || obsMs - nowMs > 300_000) {
        unknown += 1;
      } else if (isFresh) {
        observed += 1;
        fresh += 1;
      } else {
        stale += 1;
      }
    }

    const status: EteConsentRegistryStatus =
      visibleTotal === 0
        ? 'LOCAL_STORE_EMPTY'
        : fresh > 0 || divergent > 0 || stale > 0
          ? 'LOCAL_STORE_ACTIVE'
          : 'LOCAL_STORE_INACTIVE';

    return {
      status,
      total: visibleTotal,
      observed,
      fresh,
      stale,
      divergent,
      unknown,
    };
  }
}
