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
  ETE_MEMORY_CLAIM_TYPES,
  ETE_MEMORY_KINDS,
  ETE_MEMORY_ORGANS,
  ETE_RESOURCE_ORGANS,
  ETE_SANCTUARY_ENFORCED_ROUTES,
  evaluateEteActionSafety,
  evaluateEteCivicBridge,
  evaluateEteGenerationalMemory,
  evaluateEteResourceVisibility,
  type EteActionExecutionMode,
  type EteActionGovernanceSummary,
  type EteActionHazardClass,
  type EteActionLifecycleStatus,
  type EteBridgeResourceCategory,
  type EteCivicBridgeDispatchStatus,
  type EteCivicBridgeSummary,
  type EteConsentRegistryStatus,
  type EteConsentRegistrySummary,
  type EteGenerationalMemorySummary,
  type EteMemoryClaimType,
  type EteMemoryEpistemicStatus,
  type EteMemoryKind,
  type EteOrganId,
  type EteParticipantRole,
  type EteResourceFreshnessStatus,
  type EteResourceOrganId,
  type EteResourceVisibilityStatus,
  type EteResourceVisibilitySummary,
  type EteSanctuaryRoute,
  type EteSanctuaryRuntimeSummary,
} from '@oceanicos/mini';
import { soulHarmonicGate } from './harmonic-preflight.js';
import { openDatabase, type SqliteDb } from './sqlite.js';
import {
  AsyncOutboxSqliteAdapter,
  type AsyncOutboxSqliteAdapterOptions,
} from './async-outbox-sqlite-adapter.js';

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

export interface EteActionRecord {
  readonly id: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly organId: string;
  readonly resourceId: string | null;
  readonly deviceId: string;
  readonly capability: string;
  readonly requestedScope: string;
  readonly grantedScope: string;
  readonly hazardClass: EteActionHazardClass;
  readonly proposedMagnitude: number;
  readonly minMagnitude: number;
  readonly maxMagnitude: number;
  readonly safeFailureBehavior: string;
  readonly recoveryPath: string;
  readonly executionMode: EteActionExecutionMode;
  readonly lifecycleStatus: EteActionLifecycleStatus;
  readonly safetyStatus: EteResourceVisibilityStatus;
  readonly safetyReason: string;
  readonly soulPreflightStatus: string;
  readonly proposedBy: string;
  readonly proposedAt: string;
  readonly approvedBy: string | null;
  readonly approvedAt: string | null;
  readonly approvalNote: string | null;
  readonly overriddenBy: string | null;
  readonly overriddenAt: string | null;
  readonly overrideReason: string | null;
  readonly runBy: string | null;
  readonly runAt: string | null;
  readonly runOutcome: string | null;
  readonly runDetail: string | null;
  readonly recoveredBy: string | null;
  readonly recoveredAt: string | null;
  readonly recoveryNote: string | null;
  readonly humanApprovalRequired: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly recordDigest: string;
  readonly updatedAt: string;
}

export interface EteActionAuditEntry {
  readonly id: string;
  readonly actionId: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly eventType: string;
  readonly fromStatus: string | null;
  readonly toStatus: string;
  readonly actorId: string;
  readonly reason: string | null;
  readonly detail: string | null;
  readonly occurredAt: string;
  readonly eventDigest: string;
}

export interface EteActionProposeInput {
  readonly consentId?: unknown;
  readonly actorId?: unknown;
  readonly proposerId?: unknown;
  readonly organId?: unknown;
  readonly resourceId?: unknown;
  readonly deviceId?: unknown;
  readonly capability?: unknown;
  readonly requestedScope?: unknown;
  readonly hazardClass?: unknown;
  readonly proposedMagnitude?: unknown;
  readonly minMagnitude?: unknown;
  readonly maxMagnitude?: unknown;
  readonly safeFailureBehavior?: unknown;
  readonly recoveryPath?: unknown;
  readonly requiresCurrentTelemetry?: unknown;
  readonly executionMode?: unknown;
  readonly preApprovedClaim?: unknown;
  readonly humanAuthorityVerified?: unknown;
  readonly bodyEvidenceObserved?: unknown;
  readonly spiritEvidenceObserved?: unknown;
  readonly soulEvidenceObserved?: unknown;
  readonly presenceImpact?: unknown;
  readonly mentalWellbeingImpact?: unknown;
  readonly culturalVitalityImpact?: unknown;
  readonly harmRisk?: unknown;
  readonly nowIso?: unknown;
}

export interface EteActionTransitionInput {
  readonly actorId?: unknown;
  readonly reason?: unknown;
  readonly note?: unknown;
  readonly recoveryNote?: unknown;
  readonly resourceId?: unknown;
  readonly simulateFailure?: unknown;
  readonly humanApproval?: unknown;
  readonly nowIso?: unknown;
}

export interface EteActionExecutorResult {
  readonly ok: boolean;
  readonly outcome?: string;
  readonly detail?: string;
  readonly simulateFault?: boolean;
}

export type EteActionExecutor = (request: {
  readonly action: EteActionRecord;
  readonly actorId: string;
  readonly nowIso: string;
}) => Promise<EteActionExecutorResult> | EteActionExecutorResult;

export interface EteMemoryPrivacyLifecycleReport {
  readonly passed: boolean;
  readonly checks: {
    readonly optInActive: boolean;
    readonly attributionEnabled: boolean;
    readonly youthSafeguards: boolean;
    readonly organScoped: boolean;
    readonly retentionBounded: boolean;
    readonly zeroInferenceOrAds: boolean;
    readonly exportAndDeletionReady: boolean;
  };
}

export interface EteGenerationalMemoryRecord {
  readonly id: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly organId: string;
  readonly kind: EteMemoryKind | string;
  readonly claimType: EteMemoryClaimType | string;
  readonly contributorId: string;
  readonly contributorRole: EteParticipantRole | string;
  readonly contextNote: string;
  readonly title: string;
  readonly contentText: string;
  readonly epistemicStatus: EteMemoryEpistemicStatus;
  readonly version: number;
  readonly supersedesVersion: number | null;
  readonly correctionReason: string | null;
  readonly lifecycleStatus: 'ACTIVE' | 'WITHDRAWN' | 'DELETED';
  readonly retentionExpiresAt: string;
  readonly privacyControlsPassed: boolean;
  readonly verifiedFact: false;
  readonly attributionRequired: true;
  readonly correctable: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly recordDigest: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly withdrawnAt: string | null;
  readonly deletedAt: string | null;
}

export interface EteMemoryRevisionEntry {
  readonly id: string;
  readonly memoryId: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly version: number;
  readonly action: 'CREATED' | 'CORRECTED' | 'WITHDRAWN' | 'DELETED';
  readonly actorId: string;
  readonly contributorId: string;
  readonly title: string;
  readonly contentText: string;
  readonly contextNote: string;
  readonly reason: string | null;
  readonly occurredAt: string;
  readonly revisionDigest: string;
}

export interface EteMemoryCreateInput {
  readonly consentId?: unknown;
  readonly actorId?: unknown;
  readonly contributorId?: unknown;
  readonly organId?: unknown;
  readonly kind?: unknown;
  readonly claimType?: unknown;
  readonly title?: unknown;
  readonly contentText?: unknown;
  readonly contextNote?: unknown;
  readonly requestedScope?: unknown;
  readonly ageSafeMinimalCollection?: unknown;
  readonly genealogyScraping?: unknown;
  readonly relationshipInference?: unknown;
  readonly emotionOrDiagnosisInference?: unknown;
  readonly childRankingOrManipulation?: unknown;
  readonly modelTrainingOptIn?: unknown;
  readonly adExposure?: unknown;
  readonly hiddenScoring?: unknown;
  readonly claimVerifiedFact?: unknown;
  readonly nowIso?: unknown;
}

export interface EteMemoryTransitionInput {
  readonly actorId?: unknown;
  readonly title?: unknown;
  readonly contentText?: unknown;
  readonly contextNote?: unknown;
  readonly reason?: unknown;
  readonly claimVerifiedFact?: unknown;
  readonly genealogyScraping?: unknown;
  readonly relationshipInference?: unknown;
  readonly emotionOrDiagnosisInference?: unknown;
  readonly nowIso?: unknown;
}

export interface EteCivicExchangeRecord {
  readonly id: string;
  readonly consentId: string;
  readonly participantId: string;
  readonly organId: string;
  readonly resourceCategory: EteBridgeResourceCategory | string;
  readonly need: string;
  readonly affectedScope: string;
  readonly purpose: string;
  readonly recipient: string;
  readonly retentionDays: number;
  readonly revocationPath: string;
  readonly minimizedPayload: string;
  readonly dataMinimized: boolean;
  readonly soulPreflightStatus: string;
  readonly sanctuaryStatus: string;
  readonly dispatchStatus: EteCivicBridgeDispatchStatus;
  readonly transport: 'NONE';
  readonly externalNetworkSent: false;
  readonly expectedOutcome: string | null;
  readonly observedOutcome: string | null;
  readonly observationSource: string | null;
  readonly observedAt: string | null;
  readonly disconnectedReason: string | null;
  readonly disconnectedAt: string | null;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly recordDigest: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EteCivicBridgeProposeInput {
  readonly consentId?: unknown;
  readonly actorId?: unknown;
  readonly organId?: unknown;
  readonly resourceCategory?: unknown;
  readonly need?: unknown;
  readonly affectedScope?: unknown;
  readonly purpose?: unknown;
  readonly recipient?: unknown;
  readonly retentionDays?: unknown;
  readonly revocationPath?: unknown;
  readonly minimizedPayload?: unknown;
  readonly dataMinimized?: unknown;
  readonly rawOriginOrMemoryIncluded?: unknown;
  readonly requestedScope?: unknown;
  readonly expectedOutcome?: unknown;
  readonly externalDispatchRequested?: unknown;
  readonly targetHost?: unknown;
  readonly humanAuthorityVerified?: unknown;
  readonly bodyEvidenceObserved?: unknown;
  readonly spiritEvidenceObserved?: unknown;
  readonly soulEvidenceObserved?: unknown;
  readonly presenceImpact?: unknown;
  readonly mentalWellbeingImpact?: unknown;
  readonly culturalVitalityImpact?: unknown;
  readonly harmRisk?: unknown;
  readonly nowIso?: unknown;
}

export interface EteCivicBridgeTransitionInput {
  readonly actorId?: unknown;
  readonly reason?: unknown;
  readonly observationSource?: unknown;
  readonly observedOutcome?: unknown;
  readonly nowIso?: unknown;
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
      CREATE TABLE IF NOT EXISTS "EteActionProposals" (
        id TEXT PRIMARY KEY,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        organ_id TEXT NOT NULL,
        resource_id TEXT,
        device_id TEXT NOT NULL,
        capability TEXT NOT NULL,
        requested_scope TEXT NOT NULL,
        granted_scope TEXT NOT NULL,
        hazard_class TEXT NOT NULL,
        proposed_magnitude REAL NOT NULL,
        min_magnitude REAL NOT NULL,
        max_magnitude REAL NOT NULL,
        safe_failure_behavior TEXT NOT NULL,
        recovery_path TEXT NOT NULL,
        execution_mode TEXT NOT NULL,
        lifecycle_status TEXT NOT NULL,
        safety_status TEXT NOT NULL,
        safety_reason TEXT NOT NULL,
        soul_preflight_status TEXT NOT NULL,
        proposed_by TEXT NOT NULL,
        proposed_at TEXT NOT NULL,
        approved_by TEXT,
        approved_at TEXT,
        approval_note TEXT,
        overridden_by TEXT,
        overridden_at TEXT,
        override_reason TEXT,
        run_by TEXT,
        run_at TEXT,
        run_outcome TEXT,
        run_detail TEXT,
        recovered_by TEXT,
        recovered_at TEXT,
        recovery_note TEXT,
        record_digest TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteActionProposals_consent_idx"
        ON "EteActionProposals" (consent_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS "EteActionAudit" (
        id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        reason TEXT,
        detail TEXT,
        occurred_at TEXT NOT NULL,
        event_digest TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteActionAudit_action_idx"
        ON "EteActionAudit" (action_id, occurred_at ASC);
      CREATE TABLE IF NOT EXISTS "EteGenerationalMemories" (
        id TEXT PRIMARY KEY,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        organ_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        claim_type TEXT NOT NULL,
        contributor_id TEXT NOT NULL,
        contributor_role TEXT NOT NULL,
        context_note TEXT NOT NULL,
        title TEXT NOT NULL,
        content_text TEXT NOT NULL,
        epistemic_status TEXT NOT NULL,
        version INTEGER NOT NULL,
        supersedes_version INTEGER,
        correction_reason TEXT,
        lifecycle_status TEXT NOT NULL,
        retention_expires_at TEXT NOT NULL,
        privacy_controls_passed INTEGER NOT NULL,
        record_digest TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        withdrawn_at TEXT,
        deleted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS "EteGenerationalMemories_consent_idx"
        ON "EteGenerationalMemories" (consent_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS "EteMemoryRevisions" (
        id TEXT PRIMARY KEY,
        memory_id TEXT NOT NULL,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        action TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        contributor_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content_text TEXT NOT NULL,
        context_note TEXT NOT NULL,
        reason TEXT,
        occurred_at TEXT NOT NULL,
        revision_digest TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteMemoryRevisions_memory_idx"
        ON "EteMemoryRevisions" (memory_id, version ASC);
      CREATE TABLE IF NOT EXISTS "EteCivicExchanges" (
        id TEXT PRIMARY KEY,
        consent_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        organ_id TEXT NOT NULL,
        resource_category TEXT NOT NULL,
        need TEXT NOT NULL,
        affected_scope TEXT NOT NULL,
        purpose TEXT NOT NULL,
        recipient TEXT NOT NULL,
        retention_days INTEGER NOT NULL,
        revocation_path TEXT NOT NULL,
        minimized_payload TEXT NOT NULL,
        data_minimized INTEGER NOT NULL,
        soul_preflight_status TEXT NOT NULL,
        sanctuary_status TEXT NOT NULL,
        dispatch_status TEXT NOT NULL,
        transport TEXT NOT NULL,
        expected_outcome TEXT,
        observed_outcome TEXT,
        observation_source TEXT,
        observed_at TEXT,
        disconnected_reason TEXT,
        disconnected_at TEXT,
        record_digest TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "EteCivicExchanges_consent_idx"
        ON "EteCivicExchanges" (consent_id, updated_at DESC);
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

  createAsyncOutboxAdapter(options: AsyncOutboxSqliteAdapterOptions): AsyncOutboxSqliteAdapter {
    return new AsyncOutboxSqliteAdapter(this.db, options);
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
      this.db
        .prepare(
          `UPDATE "EteCivicExchanges"
              SET dispatch_status = 'DISCONNECTED',
                  disconnected_reason = ?,
                  disconnected_at = ?,
                  updated_at = ?
            WHERE consent_id = ? AND dispatch_status != 'DISCONNECTED'`,
        )
        .run('CONSENT_REVOKED', revokedAt, revokedAt, raw.id);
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

    const asyncOutboxExists = this.db.prepare(
      "SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = ?",
    ).get('EteAsyncOutbox');
    if (asyncOutboxExists) {
      this.db.prepare(`
        UPDATE "EteAsyncOutbox"
        SET participant_id = '[ERASED]',
            purpose_scope = '[ERASED]',
            payload_ciphertext = '[ERASED]',
            state = CASE
              WHEN state IN ('QUEUED', 'CLAIMED') THEN 'NOT_EXECUTED'
              WHEN state = 'ATTEMPTING' THEN 'BLOCKED_UNKNOWN'
              ELSE state
            END,
            decision_status = CASE
              WHEN state IN ('QUEUED', 'CLAIMED') THEN 'NOT_EXECUTED'
              WHEN state = 'ATTEMPTING' THEN 'BLOCKED_UNKNOWN'
              ELSE decision_status
            END,
            decision_reason = 'CONSENT_ERASED',
            batch_id = NULL,
            fencing_token = NULL,
            lease_expires_at = NULL,
            updated_at = ?
        WHERE consent_id = ?
      `).run(deletedAt, raw.id);
    }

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
      this.db
        .prepare(
          `UPDATE "EteActionProposals"
              SET device_id = '[ERASED]',
                  capability = '[ERASED]',
                  requested_scope = '[ERASED]',
                  granted_scope = '[ERASED]',
                  safe_failure_behavior = '[ERASED]',
                  recovery_path = '[ERASED]',
                  approval_note = NULL,
                  override_reason = NULL,
                  run_detail = NULL,
                  recovery_note = NULL,
                  lifecycle_status = 'NOT_EXECUTED',
                  safety_status = 'NOT_EXECUTED'
            WHERE consent_id = ?`,
        )
        .run(raw.id);
      this.db
        .prepare('UPDATE "EteActionAudit" SET reason = NULL, detail = NULL WHERE consent_id = ?')
        .run(raw.id);
      this.db
        .prepare(
          `UPDATE "EteGenerationalMemories"
              SET contributor_id = '[ERASED]',
                  context_note = '[ERASED]',
                  title = '[ERASED]',
                  content_text = '[ERASED]',
                  correction_reason = NULL,
                  lifecycle_status = 'DELETED',
                  epistemic_status = 'DELETED_TOMBSTONE',
                  deleted_at = ?,
                  updated_at = ?
            WHERE consent_id = ?`,
        )
        .run(deletedAt, deletedAt, raw.id);
      this.db
        .prepare(
          `UPDATE "EteMemoryRevisions"
              SET actor_id = '[ERASED]',
                  contributor_id = '[ERASED]',
                  title = '[ERASED]',
                  content_text = '[ERASED]',
                  context_note = '[ERASED]',
                  reason = NULL
            WHERE consent_id = ?`,
        )
        .run(raw.id);
      this.db
        .prepare(
          `UPDATE "EteCivicExchanges"
              SET need = '[ERASED]',
                  affected_scope = '[ERASED]',
                  purpose = '[ERASED]',
                  recipient = '[ERASED]',
                  revocation_path = '[ERASED]',
                  minimized_payload = '[ERASED]',
                  expected_outcome = NULL,
                  observed_outcome = NULL,
                  observation_source = NULL,
                  dispatch_status = 'DISCONNECTED',
                  disconnected_reason = 'erased',
                  disconnected_at = ?,
                  updated_at = ?
            WHERE consent_id = ?`,
        )
        .run(deletedAt, deletedAt, raw.id);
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

  private authorizeActiveConsent(
    consentIdInput: unknown,
    actorIdInput: unknown,
    nowMs: number,
    purposeLabel: string,
  ): EteConsentResult<{ readonly consent: EteConsentRecord; readonly actorId: string }> {
    const consentId = cleanString(consentIdInput, 80);
    if (!consentId) {
      return {
        ok: false,
        statusCode: 400,
        error: 'CONSENT_ID_REQUIRED',
        detail: `consentId is required for ${purposeLabel}.`,
      };
    }
    const consent = this.getById(consentId, nowMs);
    if (!consent) {
      return { ok: false, statusCode: 404, error: 'CONSENT_NOT_FOUND', detail: 'Consent record not found.' };
    }
    const actorId = cleanString(actorIdInput, MAX_PARTICIPANT_ID_LENGTH);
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
        detail: `Consent status ${consent.status} denies ${purposeLabel}.`,
      };
    }
    return { ok: true, data: { consent, actorId } };
  }

  private resolveTelemetryForAction(
    consentId: string,
    organId: string,
    resourceIdInput: unknown,
    nowMs: number,
  ): {
    readonly ok: true;
    readonly resourceId: string | null;
    readonly freshnessStatus: EteResourceFreshnessStatus;
    readonly status: EteResourceVisibilityStatus;
  } | {
    readonly ok: false;
    readonly statusCode: number;
    readonly error: string;
    readonly detail: string;
  } {
    const resourceId = cleanString(resourceIdInput, 80);
    type ResourceRow = Parameters<EteConsentStore['mapResourceRow']>[0];
    let row: ResourceRow | undefined;
    if (resourceId) {
      row = this.db
        .prepare('SELECT * FROM "EteResourceObservations" WHERE id = ? AND consent_id = ?')
        .get(resourceId, consentId) as ResourceRow | undefined;
      if (!row) {
        return {
          ok: false,
          statusCode: 404,
          error: 'RESOURCE_OBSERVATION_NOT_FOUND',
          detail: 'Referenced resource observation was not found for this consent.',
        };
      }
    } else if (organId) {
      row = this.db
        .prepare(
          `SELECT * FROM "EteResourceObservations"
            WHERE consent_id = ? AND organ_id = ? AND status != 'NOT_EXECUTED'
            ORDER BY recorded_at DESC
            LIMIT 1`,
        )
        .get(consentId, organId) as ResourceRow | undefined;
    }
    if (!row) {
      return {
        ok: true,
        resourceId: null,
        freshnessStatus: 'UNKNOWN',
        status: 'UNKNOWN',
      };
    }
    const mapped = this.mapResourceRow(row, nowMs);
    return {
      ok: true,
      resourceId: mapped.id,
      freshnessStatus: mapped.freshnessStatus,
      status: mapped.status,
    };
  }

  private appendActionAudit(entry: Omit<EteActionAuditEntry, 'id' | 'eventDigest'>): EteActionAuditEntry {
    const id = `ete-act-audit-${randomUUID()}`;
    const eventDigest = sha256Hex(
      JSON.stringify({
        id,
        actionId: entry.actionId,
        consentId: entry.consentId,
        participantId: entry.participantId,
        eventType: entry.eventType,
        fromStatus: entry.fromStatus,
        toStatus: entry.toStatus,
        actorId: entry.actorId,
        reason: entry.reason,
        detail: entry.detail,
        occurredAt: entry.occurredAt,
      }),
    );
    this.db
      .prepare(
        `INSERT INTO "EteActionAudit" (
           id, action_id, consent_id, participant_id, event_type,
           from_status, to_status, actor_id, reason, detail, occurred_at, event_digest
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        entry.actionId,
        entry.consentId,
        entry.participantId,
        entry.eventType,
        entry.fromStatus,
        entry.toStatus,
        entry.actorId,
        entry.reason,
        entry.detail,
        entry.occurredAt,
        eventDigest,
      );
    return { id, ...entry, eventDigest };
  }

  private mapActionRow(row: {
    id: string;
    consent_id: string;
    participant_id: string;
    organ_id: string;
    resource_id: string | null;
    device_id: string;
    capability: string;
    requested_scope: string;
    granted_scope: string;
    hazard_class: string;
    proposed_magnitude: number;
    min_magnitude: number;
    max_magnitude: number;
    safe_failure_behavior: string;
    recovery_path: string;
    execution_mode: string;
    lifecycle_status: string;
    safety_status: string;
    safety_reason: string;
    soul_preflight_status: string;
    proposed_by: string;
    proposed_at: string;
    approved_by: string | null;
    approved_at: string | null;
    approval_note: string | null;
    overridden_by: string | null;
    overridden_at: string | null;
    override_reason: string | null;
    run_by: string | null;
    run_at: string | null;
    run_outcome: string | null;
    run_detail: string | null;
    recovered_by: string | null;
    recovered_at: string | null;
    recovery_note: string | null;
    record_digest: string;
    updated_at: string;
  }): EteActionRecord {
    return {
      id: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      organId: row.organ_id,
      resourceId: row.resource_id,
      deviceId: row.device_id,
      capability: row.capability,
      requestedScope: row.requested_scope,
      grantedScope: row.granted_scope,
      hazardClass: row.hazard_class as EteActionHazardClass,
      proposedMagnitude: row.proposed_magnitude,
      minMagnitude: row.min_magnitude,
      maxMagnitude: row.max_magnitude,
      safeFailureBehavior: row.safe_failure_behavior,
      recoveryPath: row.recovery_path,
      executionMode: row.execution_mode === 'physical' ? 'physical' : 'dry-run',
      lifecycleStatus: row.lifecycle_status as EteActionLifecycleStatus,
      safetyStatus: row.safety_status as EteResourceVisibilityStatus,
      safetyReason: row.safety_reason,
      soulPreflightStatus: row.soul_preflight_status,
      proposedBy: row.proposed_by,
      proposedAt: row.proposed_at,
      approvedBy: row.approved_by,
      approvedAt: row.approved_at,
      approvalNote: row.approval_note,
      overriddenBy: row.overridden_by,
      overriddenAt: row.overridden_at,
      overrideReason: row.override_reason,
      runBy: row.run_by,
      runAt: row.run_at,
      runOutcome: row.run_outcome,
      runDetail: row.run_detail,
      recoveredBy: row.recovered_by,
      recoveredAt: row.recovered_at,
      recoveryNote: row.recovery_note,
      humanApprovalRequired: true,
      physicalControl: 'NOT_EXECUTED',
      ledgerMutation: false,
      recordDigest: row.record_digest,
      updatedAt: row.updated_at,
    };
  }

  private getActionRow(actionId: string): Parameters<EteConsentStore['mapActionRow']>[0] | undefined {
    return this.db
      .prepare('SELECT * FROM "EteActionProposals" WHERE id = ?')
      .get(actionId) as Parameters<EteConsentStore['mapActionRow']>[0] | undefined;
  }

  private loadActionAudit(actionId: string): EteActionAuditEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM "EteActionAudit" WHERE action_id = ? ORDER BY occurred_at ASC')
      .all(actionId) as Array<{
      id: string;
      action_id: string;
      consent_id: string;
      participant_id: string;
      event_type: string;
      from_status: string | null;
      to_status: string;
      actor_id: string;
      reason: string | null;
      detail: string | null;
      occurred_at: string;
      event_digest: string;
    }>;
    return rows.map((entry) => ({
      id: entry.id,
      actionId: entry.action_id,
      consentId: entry.consent_id,
      participantId: entry.participant_id,
      eventType: entry.event_type,
      fromStatus: entry.from_status,
      toStatus: entry.to_status,
      actorId: entry.actor_id,
      reason: entry.reason,
      detail: entry.detail,
      occurredAt: entry.occurred_at,
      eventDigest: entry.event_digest,
    }));
  }

  proposeAction(
    input: EteActionProposeInput,
  ): EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[] }> {
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(input?.consentId, input?.actorId, nowMs, 'action proposal');
    if (!auth.ok) return auth;
    const { consent, actorId } = auth.data;

    const organId = cleanString(input?.organId, 32).toLowerCase();
    if (consent.organIds.length > 0 && !(consent.organIds as readonly string[]).includes(organId)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ORGAN_SCOPE_MISMATCH',
        detail: `Consent scope restricts organs to [${consent.organIds.join(', ')}]; "${organId || 'unknown'}" is outside scope.`,
      };
    }

    const deviceId = cleanString(input?.deviceId, 80);
    const capability = cleanString(input?.capability, 80);
    const requestedScope = cleanString(input?.requestedScope, MAX_SCOPE_LENGTH);
    const safeFailureBehavior = cleanString(input?.safeFailureBehavior, MAX_NOTE_LENGTH);
    const recoveryPath = cleanString(input?.recoveryPath, MAX_NOTE_LENGTH);
    const hazardRaw = cleanString(input?.hazardClass, 24).toLowerCase();
    const modeRaw = cleanString(input?.executionMode, 24).toLowerCase() || 'dry-run';

    const requiresCurrentTelemetry =
      hazardRaw === 'high' || hazardRaw === 'critical' || modeRaw === 'physical'
        ? true
        : input?.requiresCurrentTelemetry !== false;

    if (
      (hazardRaw === 'high' || hazardRaw === 'critical' || modeRaw === 'physical') &&
      input?.requiresCurrentTelemetry === false
    ) {
      return {
        ok: false,
        statusCode: 422,
        error: 'HIGH_IMPACT_REQUIRES_CURRENT_TELEMETRY',
        detail: 'High/critical hazard or physical execution proposals cannot bypass current telemetry verification.',
      };
    }

    const telemetry = this.resolveTelemetryForAction(consent.id, organId, input?.resourceId, nowMs);
    if (!telemetry.ok) return telemetry;

    const optionalUnit = (value: unknown): number | null =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
    const hasHarmonicInputs =
      input?.presenceImpact !== undefined ||
      input?.mentalWellbeingImpact !== undefined ||
      input?.culturalVitalityImpact !== undefined ||
      input?.harmRisk !== undefined ||
      input?.humanAuthorityVerified !== undefined ||
      input?.bodyEvidenceObserved !== undefined ||
      input?.spiritEvidenceObserved !== undefined ||
      input?.soulEvidenceObserved !== undefined;

    const presenceImpact = optionalUnit(input?.presenceImpact);
    const mentalWellbeingImpact = optionalUnit(input?.mentalWellbeingImpact);
    const culturalVitalityImpact = optionalUnit(input?.culturalVitalityImpact);
    const harmRisk = optionalUnit(input?.harmRisk);
    const providedImpactInvalid =
      (input?.presenceImpact !== undefined && presenceImpact === null) ||
      (input?.mentalWellbeingImpact !== undefined && mentalWellbeingImpact === null) ||
      (input?.culturalVitalityImpact !== undefined && culturalVitalityImpact === null) ||
      (input?.harmRisk !== undefined && harmRisk === null);
    if (
      providedImpactInvalid ||
      (presenceImpact !== null && presenceImpact < 0.6) ||
      (mentalWellbeingImpact !== null && mentalWellbeingImpact < 0.6) ||
      (culturalVitalityImpact !== null && culturalVitalityImpact < 0.6) ||
      (harmRisk !== null && harmRisk > 0.1)
    ) {
      return {
        ok: false,
        statusCode: 422,
        error: 'SOUL_HARMONIC_BLOCKED',
        detail: 'D13 SOUL threshold violated by supplied presence/wellbeing/cultural/harm metrics.',
      };
    }

    let soulPreflightStatus = 'UNKNOWN';
    if (hasHarmonicInputs) {
      const soulResult = soulHarmonicGate({
        actionId: `${deviceId || 'unknown'}:${capability || 'unknown'}`,
        humanAuthorityVerified:
          typeof input?.humanAuthorityVerified === 'boolean' ? input.humanAuthorityVerified : null,
        humanConsentVerified: true,
        bodyEvidenceObserved:
          typeof input?.bodyEvidenceObserved === 'boolean'
            ? input.bodyEvidenceObserved
            : telemetry.resourceId !== null && telemetry.status === 'OBSERVED' && telemetry.freshnessStatus === 'FRESH',
        spiritEvidenceObserved:
          typeof input?.spiritEvidenceObserved === 'boolean' ? input.spiritEvidenceObserved : null,
        soulEvidenceObserved:
          typeof input?.soulEvidenceObserved === 'boolean' ? input.soulEvidenceObserved : null,
        presenceImpact,
        mentalWellbeingImpact,
        culturalVitalityImpact,
        harmRisk,
      });
      if (soulResult.status === 'DIVERGENT') {
        return {
          ok: false,
          statusCode: 422,
          error: 'SOUL_HARMONIC_BLOCKED',
          detail: `D13 SOUL pre-flight rejected proposal (${soulResult.reasons.join(', ')}).`,
        };
      }
      if (soulResult.status === 'NOT_EXECUTED') {
        return {
          ok: false,
          statusCode: 403,
          error: 'SOUL_HARMONIC_NOT_EXECUTED',
          detail: `D13 SOUL pre-flight denied proposal (${soulResult.reasons.join(', ')}).`,
        };
      }
      soulPreflightStatus = soulResult.status;
    }

    const evaluation = evaluateEteActionSafety({
      organId,
      deviceId,
      capability,
      requestedScope,
      grantedScope: consent.scope,
      hazardClass: hazardRaw,
      proposedMagnitude: typeof input?.proposedMagnitude === 'number' ? input.proposedMagnitude : undefined,
      minMagnitude: typeof input?.minMagnitude === 'number' ? input.minMagnitude : undefined,
      maxMagnitude: typeof input?.maxMagnitude === 'number' ? input.maxMagnitude : undefined,
      safeFailureBehavior,
      recoveryPath,
      requiresCurrentTelemetry,
      telemetryFreshnessStatus: telemetry.freshnessStatus,
      telemetryStatus: telemetry.status,
      executionMode: modeRaw,
      preApprovedClaim: input?.preApprovedClaim === true,
      consent: {
        optIn: consent.optIn,
        participantId: consent.participantId,
        scope: consent.scope,
        revoked: false,
        deleted: false,
        expiresAt: consent.expiresAt,
        nowIso,
      },
      nowIso,
    });

    if (!evaluation.admitted) {
      const statusCode =
        evaluation.reason.startsWith('CONSENT_') || evaluation.reason === 'SELF_APPROVAL_PROHIBITED'
          ? 403
          : evaluation.status === 'DIVERGENT'
            ? 422
            : evaluation.status === 'UNKNOWN'
              ? 503
              : 400;
      return {
        ok: false,
        statusCode,
        error: evaluation.reason,
        detail: evaluation.detail,
      };
    }

    const id = `ete-act-${randomUUID()}`;
    const proposedBy = cleanString(input?.proposerId, MAX_PARTICIPANT_ID_LENGTH) || actorId;
    const recordDigest = sha256Hex(
      JSON.stringify({
        id,
        consentId: consent.id,
        organId: evaluation.organId,
        resourceId: telemetry.resourceId,
        deviceId: evaluation.deviceId,
        capability: evaluation.capability,
        requestedScope: evaluation.requestedScope,
        hazardClass: evaluation.hazardClass,
        proposedMagnitude: evaluation.proposedMagnitude,
        minMagnitude: evaluation.minMagnitude,
        maxMagnitude: evaluation.maxMagnitude,
        safeFailureBehavior: evaluation.safeFailureBehavior,
        recoveryPath: evaluation.recoveryPath,
        executionMode: evaluation.executionMode,
        proposedBy,
        proposedAt: nowIso,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "EteActionProposals" (
           id, consent_id, participant_id, organ_id, resource_id, device_id, capability,
           requested_scope, granted_scope, hazard_class, proposed_magnitude, min_magnitude, max_magnitude,
           safe_failure_behavior, recovery_path, execution_mode, lifecycle_status, safety_status,
           safety_reason, soul_preflight_status, proposed_by, proposed_at, record_digest, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        consent.id,
        consent.participantId,
        evaluation.organId,
        telemetry.resourceId,
        evaluation.deviceId,
        evaluation.capability,
        evaluation.requestedScope,
        consent.scope,
        evaluation.hazardClass,
        evaluation.proposedMagnitude ?? 0,
        evaluation.minMagnitude ?? 0,
        evaluation.maxMagnitude ?? 0,
        evaluation.safeFailureBehavior,
        evaluation.recoveryPath,
        evaluation.executionMode,
        'PROPOSED',
        evaluation.status,
        evaluation.reason,
        soulPreflightStatus,
        proposedBy,
        nowIso,
        recordDigest,
        nowIso,
      );

    this.appendActionAudit({
      actionId: id,
      consentId: consent.id,
      participantId: consent.participantId,
      eventType: 'PROPOSED',
      fromStatus: null,
      toStatus: 'PROPOSED',
      actorId: proposedBy,
      reason: evaluation.reason,
      detail: evaluation.detail,
      occurredAt: nowIso,
    });

    const row = this.getActionRow(id);
    if (!row) {
      return { ok: false, statusCode: 500, error: 'ACTION_READBACK_FAILED', detail: 'Action proposal could not be loaded.' };
    }
    return {
      ok: true,
      data: {
        record: this.mapActionRow(row),
        audit: this.loadActionAudit(id),
      },
    };
  }

  getAction(
    actionIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[] }> {
    const actionId = cleanString(actionIdInput, 80);
    if (!actionId) {
      return { ok: false, statusCode: 400, error: 'ACTION_ID_REQUIRED', detail: 'actionId is required.' };
    }
    const row = this.getActionRow(actionId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'ACTION_NOT_FOUND', detail: 'Action proposal not found.' };
    }
    const rawConsent = this.getRaw(row.consent_id);
    const actorId = cleanString(actorIdInput, MAX_PARTICIPANT_ID_LENGTH);
    if (!rawConsent || !actorId || (actorId !== rawConsent.participant_id && actorId !== rawConsent.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    const consent = mapRowToRecord(rawConsent, nowMs);
    if (consent.status === 'DELETED') {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_DELETED',
        detail: 'Action details were erased because participant consent was deleted.',
      };
    }
    return {
      ok: true,
      data: {
        record: this.mapActionRow(row),
        audit: this.loadActionAudit(actionId),
      },
    };
  }

  listActions(
    consentIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<EteActionRecord[]> {
    const auth = this.authorizeActiveConsent(consentIdInput, actorIdInput, nowMs, 'reading governed actions');
    if (!auth.ok) return auth;
    const rows = this.db
      .prepare('SELECT * FROM "EteActionProposals" WHERE consent_id = ? ORDER BY updated_at DESC LIMIT 100')
      .all(auth.data.consent.id) as Array<Parameters<EteConsentStore['mapActionRow']>[0]>;
    return {
      ok: true,
      data: rows.map((row) => this.mapActionRow(row)),
    };
  }

  approveAction(
    actionIdInput: string,
    input: EteActionTransitionInput,
  ): EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[] }> {
    const actionId = cleanString(actionIdInput, 80);
    if (!actionId) {
      return { ok: false, statusCode: 400, error: 'ACTION_ID_REQUIRED', detail: 'actionId is required.' };
    }
    const row = this.getActionRow(actionId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'ACTION_NOT_FOUND', detail: 'Action proposal not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(row.consent_id, input?.actorId, nowMs, 'approving household action');
    if (!auth.ok) return auth;
    const { actorId } = auth.data;

    if (input?.humanApproval === false) {
      return {
        ok: false,
        statusCode: 403,
        error: 'HUMAN_APPROVAL_REQUIRED',
        detail: 'Explicit human approval confirmation is required.',
      };
    }
    if (actorId === row.proposed_by) {
      return {
        ok: false,
        statusCode: 403,
        error: 'SELF_APPROVAL_PROHIBITED',
        detail: 'Action proposer cannot self-approve their own proposal; a separate human approver or distinct agent proposer is required.',
      };
    }
    if (row.lifecycle_status !== 'PROPOSED') {
      return {
        ok: false,
        statusCode: 409,
        error: `ACTION_STATE_${row.lifecycle_status}`,
        detail: `Only PROPOSED actions can be approved (current state: ${row.lifecycle_status}).`,
      };
    }
    if (row.resource_id) {
      const telemetry = this.resolveTelemetryForAction(row.consent_id, row.organ_id, row.resource_id, nowMs);
      if (!telemetry.ok) return telemetry;
      if (telemetry.status === 'DIVERGENT') {
        return { ok: false, statusCode: 422, error: 'TELEMETRY_DIVERGENT', detail: 'Referenced telemetry diverged before approval.' };
      }
      if (telemetry.status !== 'OBSERVED' || telemetry.freshnessStatus !== 'FRESH') {
        return { ok: false, statusCode: 503, error: 'CURRENT_TELEMETRY_REQUIRED', detail: 'Referenced telemetry is no longer FRESH.' };
      }
    }

    const note = cleanString(input?.note ?? input?.reason, MAX_NOTE_LENGTH) || null;
    this.db
      .prepare(
        `UPDATE "EteActionProposals"
            SET lifecycle_status = 'APPROVED',
                approved_by = ?,
                approved_at = ?,
                approval_note = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(actorId, nowIso, note, nowIso, row.id);

    this.appendActionAudit({
      actionId: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      eventType: 'APPROVED',
      fromStatus: row.lifecycle_status,
      toStatus: 'APPROVED',
      actorId,
      reason: 'EXPLICIT_HUMAN_APPROVAL_RECORDED',
      detail: note,
      occurredAt: nowIso,
    });

    const updated = this.getActionRow(row.id)!;
    return {
      ok: true,
      data: {
        record: this.mapActionRow(updated),
        audit: this.loadActionAudit(row.id),
      },
    };
  }

  overrideAction(
    actionIdInput: string,
    input: EteActionTransitionInput,
  ): EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[] }> {
    const actionId = cleanString(actionIdInput, 80);
    if (!actionId) {
      return { ok: false, statusCode: 400, error: 'ACTION_ID_REQUIRED', detail: 'actionId is required.' };
    }
    const row = this.getActionRow(actionId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'ACTION_NOT_FOUND', detail: 'Action proposal not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const rawConsent = this.getRaw(row.consent_id);
    const actorId = cleanString(input?.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!rawConsent || !actorId || (actorId !== rawConsent.participant_id && actorId !== rawConsent.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    if (rawConsent.status === 'DELETED') {
      return { ok: false, statusCode: 403, error: 'CONSENT_DELETED', detail: 'Deleted consent has no active action to override.' };
    }
    const reason = cleanString(input?.reason ?? input?.note, MAX_NOTE_LENGTH);
    if (!reason) {
      return {
        ok: false,
        statusCode: 400,
        error: 'OVERRIDE_REASON_REQUIRED',
        detail: 'Manual override requires an explicit audit reason.',
      };
    }

    const fromStatus = row.lifecycle_status;
    this.db
      .prepare(
        `UPDATE "EteActionProposals"
            SET lifecycle_status = 'OVERRIDDEN',
                overridden_by = ?,
                overridden_at = ?,
                override_reason = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(actorId, nowIso, reason, nowIso, row.id);

    this.appendActionAudit({
      actionId: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      eventType: 'OVERRIDDEN',
      fromStatus,
      toStatus: 'OVERRIDDEN',
      actorId,
      reason: 'MANUAL_HUMAN_OVERRIDE',
      detail: reason,
      occurredAt: nowIso,
    });

    const updated = this.getActionRow(row.id)!;
    return {
      ok: true,
      data: {
        record: this.mapActionRow(updated),
        audit: this.loadActionAudit(row.id),
      },
    };
  }

  async runAction(
    actionIdInput: string,
    input: EteActionTransitionInput,
    executor?: EteActionExecutor,
  ): Promise<EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[]; readonly safeFailureApplied: boolean }>> {
    const actionId = cleanString(actionIdInput, 80);
    if (!actionId) {
      return { ok: false, statusCode: 400, error: 'ACTION_ID_REQUIRED', detail: 'actionId is required.' };
    }
    const row = this.getActionRow(actionId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'ACTION_NOT_FOUND', detail: 'Action proposal not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(row.consent_id, input?.actorId, nowMs, 'running governed action');
    if (!auth.ok) return auth;
    const { actorId } = auth.data;

    if (row.lifecycle_status === 'PROPOSED') {
      return {
        ok: false,
        statusCode: 403,
        error: 'HUMAN_APPROVAL_REQUIRED',
        detail: 'Unapproved actions cannot run; explicit human approval must be recorded first.',
      };
    }
    if (row.lifecycle_status === 'OVERRIDDEN') {
      return {
        ok: false,
        statusCode: 409,
        error: 'ACTION_OVERRIDDEN',
        detail: 'Manually overridden actions stay halted until explicitly recovered or re-proposed.',
      };
    }
    if (row.lifecycle_status !== 'APPROVED') {
      return {
        ok: false,
        statusCode: 409,
        error: `ACTION_STATE_${row.lifecycle_status}`,
        detail: `Action in state ${row.lifecycle_status} cannot run without an APPROVED state.`,
      };
    }

    if (row.resource_id) {
      const telemetry = this.resolveTelemetryForAction(row.consent_id, row.organ_id, row.resource_id, nowMs);
      if (!telemetry.ok) return telemetry;
      if (telemetry.status === 'DIVERGENT') {
        return { ok: false, statusCode: 422, error: 'TELEMETRY_DIVERGENT', detail: 'Current telemetry is DIVERGENT; execution blocked.' };
      }
      if (telemetry.status !== 'OBSERVED' || telemetry.freshnessStatus !== 'FRESH') {
        return { ok: false, statusCode: 503, error: 'CURRENT_TELEMETRY_REQUIRED', detail: 'Telemetry went stale before bounded run.' };
      }
    }

    if (row.execution_mode === 'physical') {
      this.db
        .prepare(
          `UPDATE "EteActionProposals"
              SET lifecycle_status = 'NOT_EXECUTED',
                  run_by = ?,
                  run_at = ?,
                  run_outcome = 'PHYSICAL_DRIVER_NOT_ATTACHED',
                  run_detail = 'No verified physical actuator hardware driver is attached; physical control stays NOT_EXECUTED.',
                  updated_at = ?
            WHERE id = ?`,
        )
        .run(actorId, nowIso, nowIso, row.id);

      this.appendActionAudit({
        actionId: row.id,
        consentId: row.consent_id,
        participantId: row.participant_id,
        eventType: 'PHYSICAL_BLOCKED',
        fromStatus: 'APPROVED',
        toStatus: 'NOT_EXECUTED',
        actorId,
        reason: 'PHYSICAL_DRIVER_NOT_ATTACHED',
        detail: 'Fail-closed hardware boundary enforced: physical control remains NOT_EXECUTED.',
        occurredAt: nowIso,
      });

      return {
        ok: false,
        statusCode: 501,
        error: 'PHYSICAL_DRIVER_NOT_ATTACHED',
        detail: 'No verified physical actuator hardware driver is attached; physical control stays NOT_EXECUTED.',
      };
    }

    const actionSnapshot = this.mapActionRow(row);
    let safeFailed = input?.simulateFailure === true;
    let runOutcome = 'DRY_RUN_BOUNDED_OK';
    let runDetail = 'Bounded dry-run completed within hazard bounds; physical control remains NOT_EXECUTED.';

    if (safeFailed) {
      runOutcome = 'SAFE_FAILURE_TRIGGERED';
      runDetail = `Dry-run fault triggered safeFailureBehavior: ${row.safe_failure_behavior}`;
    } else if (executor) {
      try {
        const res = await executor({ action: actionSnapshot, actorId, nowIso });
        if (!res.ok || res.simulateFault === true) {
          safeFailed = true;
          runOutcome = res.outcome ?? 'SAFE_FAILURE_TRIGGERED';
          runDetail = `Safe failure enforced (${row.safe_failure_behavior}): ${res.detail ?? 'executor fault'}`;
        } else {
          runOutcome = res.outcome ?? 'DRY_RUN_BOUNDED_OK';
          runDetail = res.detail ?? runDetail;
        }
      } catch (err) {
        safeFailed = true;
        runOutcome = 'SAFE_FAILURE_TRIGGERED';
        runDetail = `Executor fault trapped into safeFailureBehavior (${row.safe_failure_behavior}): ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const nextStatus: EteActionLifecycleStatus = safeFailed ? 'SAFE_FAILED' : 'EXECUTED_DRY_RUN';
    this.db
      .prepare(
        `UPDATE "EteActionProposals"
            SET lifecycle_status = ?,
                run_by = ?,
                run_at = ?,
                run_outcome = ?,
                run_detail = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(nextStatus, actorId, nowIso, runOutcome, runDetail, nowIso, row.id);

    this.appendActionAudit({
      actionId: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      eventType: safeFailed ? 'SAFE_FAILED' : 'EXECUTED_DRY_RUN',
      fromStatus: 'APPROVED',
      toStatus: nextStatus,
      actorId,
      reason: runOutcome,
      detail: runDetail,
      occurredAt: nowIso,
    });

    const updated = this.getActionRow(row.id)!;
    return {
      ok: true,
      data: {
        record: this.mapActionRow(updated),
        audit: this.loadActionAudit(row.id),
        safeFailureApplied: safeFailed,
      },
    };
  }

  recoverAction(
    actionIdInput: string,
    input: EteActionTransitionInput,
  ): EteConsentResult<{ readonly record: EteActionRecord; readonly audit: readonly EteActionAuditEntry[] }> {
    const actionId = cleanString(actionIdInput, 80);
    if (!actionId) {
      return { ok: false, statusCode: 400, error: 'ACTION_ID_REQUIRED', detail: 'actionId is required.' };
    }
    const row = this.getActionRow(actionId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'ACTION_NOT_FOUND', detail: 'Action proposal not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(row.consent_id, input?.actorId, nowMs, 'recovering governed action');
    if (!auth.ok) return auth;
    const { actorId } = auth.data;

    if (row.lifecycle_status !== 'SAFE_FAILED' && row.lifecycle_status !== 'OVERRIDDEN') {
      return {
        ok: false,
        statusCode: 409,
        error: `ACTION_NOT_RECOVERABLE_FROM_${row.lifecycle_status}`,
        detail: `Recovery only applies from SAFE_FAILED or OVERRIDDEN states (current state: ${row.lifecycle_status}).`,
      };
    }

    const recoveryNote = cleanString(input?.recoveryNote ?? input?.reason ?? input?.note, MAX_NOTE_LENGTH);
    if (!recoveryNote) {
      return {
        ok: false,
        statusCode: 400,
        error: 'RECOVERY_VERIFICATION_REQUIRED',
        detail: `Explicit recoveryNote confirming execution of recoveryPath (${row.recovery_path}) is required.`,
      };
    }

    if (input?.resourceId !== undefined) {
      const telemetry = this.resolveTelemetryForAction(row.consent_id, row.organ_id, input.resourceId, nowMs);
      if (!telemetry.ok) return telemetry;
      if (telemetry.status === 'DIVERGENT') {
        return { ok: false, statusCode: 422, error: 'TELEMETRY_DIVERGENT', detail: 'Recovery blocked because verification telemetry is DIVERGENT.' };
      }
      if (telemetry.status !== 'OBSERVED' || telemetry.freshnessStatus !== 'FRESH') {
        return { ok: false, statusCode: 503, error: 'CURRENT_TELEMETRY_REQUIRED', detail: 'Recovery verification telemetry must be FRESH and OBSERVED.' };
      }
    }

    const fromStatus = row.lifecycle_status;
    this.db
      .prepare(
        `UPDATE "EteActionProposals"
            SET lifecycle_status = 'RECOVERED',
                recovered_by = ?,
                recovered_at = ?,
                recovery_note = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(actorId, nowIso, recoveryNote, nowIso, row.id);

    this.appendActionAudit({
      actionId: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      eventType: 'RECOVERED',
      fromStatus,
      toStatus: 'RECOVERED',
      actorId,
      reason: 'EXPLICIT_RECOVERY_VERIFIED',
      detail: `${row.recovery_path} :: ${recoveryNote}`,
      occurredAt: nowIso,
    });

    const updated = this.getActionRow(row.id)!;
    return {
      ok: true,
      data: {
        record: this.mapActionRow(updated),
        audit: this.loadActionAudit(row.id),
      },
    };
  }

  actionSummary(nowMs = Date.now()): EteActionGovernanceSummary {
    const rows = this.db
      .prepare(
        `SELECT a.lifecycle_status, c.status AS consent_status, c.expires_at AS consent_expires_at
           FROM "EteActionProposals" a
           JOIN "EteHouseholdConsents" c ON c.id = a.consent_id`,
      )
      .all() as Array<{
      lifecycle_status: string;
      consent_status: string;
      consent_expires_at: string;
    }>;

    let total = 0;
    let proposed = 0;
    let approved = 0;
    let overridden = 0;
    let safeFailed = 0;
    let executedDryRun = 0;
    let recovered = 0;
    let notExecuted = 0;

    for (const row of rows) {
      if (row.consent_status === 'DELETED') continue;
      total += 1;
      switch (row.lifecycle_status) {
        case 'PROPOSED':
          proposed += 1;
          break;
        case 'APPROVED':
          approved += 1;
          break;
        case 'OVERRIDDEN':
          overridden += 1;
          break;
        case 'SAFE_FAILED':
          safeFailed += 1;
          break;
        case 'EXECUTED_DRY_RUN':
          executedDryRun += 1;
          break;
        case 'RECOVERED':
          recovered += 1;
          break;
        default:
          notExecuted += 1;
          break;
      }
    }

    const status: EteConsentRegistryStatus =
      total === 0
        ? 'LOCAL_STORE_EMPTY'
        : proposed > 0 || approved > 0 || executedDryRun > 0 || safeFailed > 0 || recovered > 0
          ? 'LOCAL_STORE_ACTIVE'
          : 'LOCAL_STORE_INACTIVE';

    return {
      status,
      total,
      proposed,
      approved,
      overridden,
      safeFailed,
      executedDryRun,
      recovered,
      notExecuted,
    };
  }

  private mapMemoryRow(row: {
    id: string;
    consent_id: string;
    participant_id: string;
    organ_id: string;
    kind: string;
    claim_type: string;
    contributor_id: string;
    contributor_role: string;
    context_note: string;
    title: string;
    content_text: string;
    epistemic_status: string;
    version: number;
    supersedes_version: number | null;
    correction_reason: string | null;
    lifecycle_status: string;
    retention_expires_at: string;
    privacy_controls_passed: number;
    record_digest: string;
    created_at: string;
    updated_at: string;
    withdrawn_at: string | null;
    deleted_at: string | null;
  }): EteGenerationalMemoryRecord {
    return {
      id: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      organId: row.organ_id,
      kind: row.kind,
      claimType: row.claim_type,
      contributorId: row.contributor_id,
      contributorRole: row.contributor_role,
      contextNote: row.context_note,
      title: row.title,
      contentText: row.content_text,
      epistemicStatus: row.epistemic_status as EteMemoryEpistemicStatus,
      version: row.version,
      supersedesVersion: row.supersedes_version,
      correctionReason: row.correction_reason,
      lifecycleStatus: row.lifecycle_status as 'ACTIVE' | 'WITHDRAWN' | 'DELETED',
      retentionExpiresAt: row.retention_expires_at,
      privacyControlsPassed: row.privacy_controls_passed === 1,
      verifiedFact: false,
      attributionRequired: true,
      correctable: true,
      physicalControl: 'NOT_EXECUTED',
      ledgerMutation: false,
      recordDigest: row.record_digest,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      withdrawnAt: row.withdrawn_at,
      deletedAt: row.deleted_at,
    };
  }

  private getMemoryRow(memoryId: string): Parameters<EteConsentStore['mapMemoryRow']>[0] | undefined {
    return this.db
      .prepare('SELECT * FROM "EteGenerationalMemories" WHERE id = ?')
      .get(memoryId) as Parameters<EteConsentStore['mapMemoryRow']>[0] | undefined;
  }

  private loadMemoryRevisions(memoryId: string): EteMemoryRevisionEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM "EteMemoryRevisions" WHERE memory_id = ? ORDER BY version ASC, occurred_at ASC')
      .all(memoryId) as Array<{
      id: string;
      memory_id: string;
      consent_id: string;
      participant_id: string;
      version: number;
      action: 'CREATED' | 'CORRECTED' | 'WITHDRAWN' | 'DELETED';
      actor_id: string;
      contributor_id: string;
      title: string;
      content_text: string;
      context_note: string;
      reason: string | null;
      occurred_at: string;
      revision_digest: string;
    }>;
    return rows.map((entry) => ({
      id: entry.id,
      memoryId: entry.memory_id,
      consentId: entry.consent_id,
      participantId: entry.participant_id,
      version: entry.version,
      action: entry.action,
      actorId: entry.actor_id,
      contributorId: entry.contributor_id,
      title: entry.title,
      contentText: entry.content_text,
      contextNote: entry.context_note,
      reason: entry.reason,
      occurredAt: entry.occurred_at,
      revisionDigest: entry.revision_digest,
    }));
  }

  private appendMemoryRevision(entry: Omit<EteMemoryRevisionEntry, 'id' | 'revisionDigest'>): EteMemoryRevisionEntry {
    const id = `ete-mem-rev-${randomUUID()}`;
    const revisionDigest = sha256Hex(
      JSON.stringify({
        id,
        memoryId: entry.memoryId,
        consentId: entry.consentId,
        participantId: entry.participantId,
        version: entry.version,
        action: entry.action,
        actorId: entry.actorId,
        contributorId: entry.contributorId,
        title: entry.title,
        contentText: entry.contentText,
        contextNote: entry.contextNote,
        reason: entry.reason,
        occurredAt: entry.occurredAt,
      }),
    );
    this.db
      .prepare(
        `INSERT INTO "EteMemoryRevisions" (
           id, memory_id, consent_id, participant_id, version, action, actor_id, contributor_id,
           title, content_text, context_note, reason, occurred_at, revision_digest
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        entry.memoryId,
        entry.consentId,
        entry.participantId,
        entry.version,
        entry.action,
        entry.actorId,
        entry.contributorId,
        entry.title,
        entry.contentText,
        entry.contextNote,
        entry.reason,
        entry.occurredAt,
        revisionDigest,
      );
    return { id, ...entry, revisionDigest };
  }

  checkMemoryPrivacyLifecycle(
    consentIdInput: unknown,
    actorIdInput: unknown,
    organIdInput: string,
    nowMs: number,
  ): EteConsentResult<{
    readonly consent: EteConsentRecord;
    readonly actorId: string;
    readonly lifecycle: EteMemoryPrivacyLifecycleReport;
  }> {
    const auth = this.authorizeActiveConsent(consentIdInput, actorIdInput, nowMs, 'generational memory');
    if (!auth.ok) return auth;
    const { consent, actorId } = auth.data;

    const organScoped =
      consent.organIds.length === 0 || (consent.organIds as readonly string[]).includes(organIdInput);
    const youthSafeguards = consent.role !== 'youth' || consent.ageSafeMinimalCollection === true;
    const attributionEnabled = consent.contributorAttributed === true;
    const expMs = Date.parse(consent.expiresAt);
    const retentionBounded = consent.retentionDays > 0 && Number.isFinite(expMs) && expMs > nowMs;

    const lifecycle: EteMemoryPrivacyLifecycleReport = {
      passed: organScoped && youthSafeguards && attributionEnabled && retentionBounded,
      checks: {
        optInActive: consent.status === 'ACTIVE' && consent.optIn === true,
        attributionEnabled,
        youthSafeguards,
        organScoped,
        retentionBounded,
        zeroInferenceOrAds: true,
        exportAndDeletionReady: true,
      },
    };

    if (!attributionEnabled) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONTRIBUTOR_ATTRIBUTION_REQUIRED',
        detail: 'Consent record disabled contributor attribution; generational memories require attribution.',
      };
    }
    if (!youthSafeguards) {
      return {
        ok: false,
        statusCode: 403,
        error: 'YOUTH_SAFEGUARD_REQUIRED',
        detail: 'Youth consent lacks required age-safe minimal collection safeguard.',
      };
    }
    if (!organScoped) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ORGAN_SCOPE_MISMATCH',
        detail: `Consent scope restricts organs to [${consent.organIds.join(', ')}]; "${organIdInput || 'unknown'}" is outside scope.`,
      };
    }
    if (!retentionBounded) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_EXPIRED',
        detail: 'Consent retention period is expired or unbounded.',
      };
    }
    return {
      ok: true,
      data: { consent, actorId, lifecycle },
    };
  }

  recordMemory(
    input: EteMemoryCreateInput,
  ): EteConsentResult<{
    readonly record: EteGenerationalMemoryRecord;
    readonly revisions: readonly EteMemoryRevisionEntry[];
    readonly privacyLifecycle: EteMemoryPrivacyLifecycleReport;
  }> {
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const organId = cleanString(input?.organId, 32).toLowerCase() || 'resonance';
    const privacyCheck = this.checkMemoryPrivacyLifecycle(input?.consentId, input?.actorId, organId, nowMs);
    if (!privacyCheck.ok) return privacyCheck;
    const { consent, actorId, lifecycle } = privacyCheck.data;

    const contributorId = cleanString(input?.contributorId, MAX_PARTICIPANT_ID_LENGTH) || actorId;
    if (contributorId !== consent.participantId && contributorId !== consent.guardianId) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'Contributor must match the consenting participant or recorded guardian to preserve self-consent boundaries.',
      };
    }

    const kind = cleanString(input?.kind, 48).toLowerCase();
    const claimType = cleanString(input?.claimType, 48).toUpperCase() || 'CONTRIBUTOR_STORY';
    const title = cleanString(input?.title, MAX_SCOPE_LENGTH);
    const contentText = cleanString(input?.contentText, 2000);
    const contextNote = cleanString(input?.contextNote, MAX_NOTE_LENGTH);
    const requestedScope = cleanString(input?.requestedScope, MAX_SCOPE_LENGTH);

    const evaluation = evaluateEteGenerationalMemory({
      organId,
      kind,
      claimType,
      contributorId,
      contributorRole: consent.role,
      title,
      contentText,
      contextNote,
      requestedScope: requestedScope || undefined,
      grantedScope: consent.scope,
      privacyLifecyclePassed: lifecycle.passed,
      ageSafeMinimalCollection:
        typeof input?.ageSafeMinimalCollection === 'boolean'
          ? input.ageSafeMinimalCollection
          : consent.ageSafeMinimalCollection,
      genealogyScraping: input?.genealogyScraping === true,
      relationshipInference: input?.relationshipInference === true,
      emotionOrDiagnosisInference: input?.emotionOrDiagnosisInference === true,
      childRankingOrManipulation: input?.childRankingOrManipulation === true,
      modelTrainingOptIn: input?.modelTrainingOptIn === true,
      adExposure: input?.adExposure === true,
      hiddenScoring: input?.hiddenScoring === true,
      claimVerifiedFact: input?.claimVerifiedFact === true,
      consent: {
        optIn: consent.optIn,
        participantId: consent.participantId,
        contributorAttributed: consent.contributorAttributed,
        scope: consent.scope,
        revoked: false,
        deleted: false,
        expiresAt: consent.expiresAt,
        nowIso,
      },
      nowIso,
    });

    if (!evaluation.admitted) {
      const statusCode =
        evaluation.status === 'DIVERGENT'
          ? 422
          : evaluation.reason.startsWith('CONSENT_') ||
              evaluation.reason.endsWith('_PROHIBITED') ||
              evaluation.reason === 'PRIVACY_SAFEGUARD_PROHIBITED_USE' ||
              evaluation.reason === 'CHILD_SAFEGUARD_VIOLATION' ||
              evaluation.reason === 'YOUTH_SAFEGUARD_REQUIRED' ||
              evaluation.reason === 'CONTRIBUTOR_ATTRIBUTION_REQUIRED'
            ? 403
            : 400;
      return {
        ok: false,
        statusCode,
        error: evaluation.reason,
        detail: evaluation.detail,
      };
    }

    const id = `ete-mem-${randomUUID()}`;
    const recordDigest = sha256Hex(
      JSON.stringify({
        id,
        consentId: consent.id,
        organId: evaluation.organId,
        kind: evaluation.kind,
        claimType: evaluation.claimType,
        contributorId,
        title,
        contentText,
        contextNote,
        epistemicStatus: evaluation.epistemicStatus,
        version: 1,
        createdAt: nowIso,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "EteGenerationalMemories" (
           id, consent_id, participant_id, organ_id, kind, claim_type, contributor_id, contributor_role,
           context_note, title, content_text, epistemic_status, version, supersedes_version,
           correction_reason, lifecycle_status, retention_expires_at, privacy_controls_passed,
           record_digest, created_at, updated_at, withdrawn_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'ACTIVE', ?, 1, ?, ?, ?, NULL, NULL)`,
      )
      .run(
        id,
        consent.id,
        consent.participantId,
        evaluation.organId,
        evaluation.kind,
        evaluation.claimType,
        contributorId,
        consent.role,
        contextNote,
        title,
        contentText,
        evaluation.epistemicStatus,
        1,
        consent.expiresAt,
        recordDigest,
        nowIso,
        nowIso,
      );

    this.appendMemoryRevision({
      memoryId: id,
      consentId: consent.id,
      participantId: consent.participantId,
      version: 1,
      action: 'CREATED',
      actorId,
      contributorId,
      title,
      contentText,
      contextNote,
      reason: 'OPT_IN_ATTRIBUTED_CREATION',
      occurredAt: nowIso,
    });

    const row = this.getMemoryRow(id);
    if (!row) {
      return { ok: false, statusCode: 500, error: 'MEMORY_READBACK_FAILED', detail: 'Memory record could not be loaded.' };
    }
    return {
      ok: true,
      data: {
        record: this.mapMemoryRow(row),
        revisions: this.loadMemoryRevisions(id),
        privacyLifecycle: lifecycle,
      },
    };
  }

  listMemories(
    consentIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<EteGenerationalMemoryRecord[]> {
    const auth = this.authorizeActiveConsent(consentIdInput, actorIdInput, nowMs, 'reading generational memories');
    if (!auth.ok) return auth;
    const rows = this.db
      .prepare(
        `SELECT * FROM "EteGenerationalMemories"
          WHERE consent_id = ? AND lifecycle_status = 'ACTIVE'
          ORDER BY updated_at DESC
          LIMIT 100`,
      )
      .all(auth.data.consent.id) as Array<Parameters<EteConsentStore['mapMemoryRow']>[0]>;
    return {
      ok: true,
      data: rows.map((row) => this.mapMemoryRow(row)),
    };
  }

  exportMemory(
    memoryIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<{
    readonly exportedAt: string;
    readonly version: 'ete-memory-export.v1';
    readonly verifiedFact: false;
    readonly record: EteGenerationalMemoryRecord;
    readonly revisions: readonly EteMemoryRevisionEntry[];
  }> {
    const memoryId = cleanString(memoryIdInput, 80);
    if (!memoryId) {
      return { ok: false, statusCode: 400, error: 'MEMORY_ID_REQUIRED', detail: 'memoryId is required.' };
    }
    const row = this.getMemoryRow(memoryId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'MEMORY_NOT_FOUND', detail: 'Generational memory not found.' };
    }
    const auth = this.authorizeActiveConsent(row.consent_id, actorIdInput, nowMs, 'exporting generational memory');
    if (!auth.ok) return auth;
    if (row.lifecycle_status === 'DELETED') {
      return {
        ok: false,
        statusCode: 403,
        error: 'MEMORY_DELETED',
        detail: 'Memory metadata was erased under participant tombstone deletion.',
      };
    }
    return {
      ok: true,
      data: {
        exportedAt: new Date(nowMs).toISOString(),
        version: 'ete-memory-export.v1',
        verifiedFact: false,
        record: this.mapMemoryRow(row),
        revisions: this.loadMemoryRevisions(row.id),
      },
    };
  }

  correctMemory(
    memoryIdInput: string,
    input: EteMemoryTransitionInput,
  ): EteConsentResult<{
    readonly record: EteGenerationalMemoryRecord;
    readonly revisions: readonly EteMemoryRevisionEntry[];
  }> {
    const memoryId = cleanString(memoryIdInput, 80);
    if (!memoryId) {
      return { ok: false, statusCode: 400, error: 'MEMORY_ID_REQUIRED', detail: 'memoryId is required.' };
    }
    const row = this.getMemoryRow(memoryId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'MEMORY_NOT_FOUND', detail: 'Generational memory not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const privacyCheck = this.checkMemoryPrivacyLifecycle(row.consent_id, input?.actorId, row.organ_id, nowMs);
    if (!privacyCheck.ok) return privacyCheck;
    const { consent, actorId } = privacyCheck.data;

    if (row.lifecycle_status === 'DELETED') {
      return { ok: false, statusCode: 403, error: 'MEMORY_DELETED', detail: 'Deleted memories cannot be corrected.' };
    }
    if (row.lifecycle_status === 'WITHDRAWN') {
      return { ok: false, statusCode: 409, error: 'MEMORY_WITHDRAWN', detail: 'Withdrawn memories cannot be corrected in place.' };
    }

    const reason = cleanString(input?.reason, MAX_NOTE_LENGTH);
    const nextTitle = cleanString(input?.title, MAX_SCOPE_LENGTH) || row.title;
    const nextContent = cleanString(input?.contentText, 2000) || row.content_text;
    const nextContext = cleanString(input?.contextNote, MAX_NOTE_LENGTH) || row.context_note;

    const evaluation = evaluateEteGenerationalMemory({
      organId: row.organ_id,
      kind: row.kind,
      claimType: row.claim_type,
      contributorId: row.contributor_id,
      contributorRole: row.contributor_role,
      title: nextTitle,
      contentText: nextContent,
      contextNote: nextContext,
      isCorrection: true,
      correctionReason: reason,
      privacyLifecyclePassed: true,
      ageSafeMinimalCollection: consent.ageSafeMinimalCollection,
      genealogyScraping: input?.genealogyScraping === true,
      relationshipInference: input?.relationshipInference === true,
      emotionOrDiagnosisInference: input?.emotionOrDiagnosisInference === true,
      claimVerifiedFact: input?.claimVerifiedFact === true,
      consent: {
        optIn: consent.optIn,
        participantId: consent.participantId,
        contributorAttributed: consent.contributorAttributed,
        scope: consent.scope,
        revoked: false,
        deleted: false,
        expiresAt: consent.expiresAt,
        nowIso,
      },
      nowIso,
    });

    if (!evaluation.admitted) {
      return {
        ok: false,
        statusCode: evaluation.status === 'DIVERGENT' ? 422 : 400,
        error: evaluation.reason,
        detail: evaluation.detail,
      };
    }

    const nextVersion = row.version + 1;
    const nextDigest = sha256Hex(
      JSON.stringify({
        id: row.id,
        consentId: row.consent_id,
        organId: row.organ_id,
        kind: row.kind,
        claimType: row.claim_type,
        contributorId: row.contributor_id,
        title: nextTitle,
        contentText: nextContent,
        contextNote: nextContext,
        epistemicStatus: 'CORRECTED_ATTRIBUTED',
        version: nextVersion,
        updatedAt: nowIso,
      }),
    );

    this.db
      .prepare(
        `UPDATE "EteGenerationalMemories"
            SET title = ?,
                content_text = ?,
                context_note = ?,
                epistemic_status = 'CORRECTED_ATTRIBUTED',
                version = ?,
                supersedes_version = ?,
                correction_reason = ?,
                record_digest = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(nextTitle, nextContent, nextContext, nextVersion, row.version, reason, nextDigest, nowIso, row.id);

    this.appendMemoryRevision({
      memoryId: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      version: nextVersion,
      action: 'CORRECTED',
      actorId,
      contributorId: row.contributor_id,
      title: nextTitle,
      contentText: nextContent,
      contextNote: nextContext,
      reason,
      occurredAt: nowIso,
    });

    return {
      ok: true,
      data: {
        record: this.mapMemoryRow(this.getMemoryRow(row.id)!),
        revisions: this.loadMemoryRevisions(row.id),
      },
    };
  }

  withdrawMemory(
    memoryIdInput: string,
    input: EteMemoryTransitionInput,
  ): EteConsentResult<{
    readonly record: EteGenerationalMemoryRecord;
    readonly revisions: readonly EteMemoryRevisionEntry[];
  }> {
    const memoryId = cleanString(memoryIdInput, 80);
    if (!memoryId) {
      return { ok: false, statusCode: 400, error: 'MEMORY_ID_REQUIRED', detail: 'memoryId is required.' };
    }
    const row = this.getMemoryRow(memoryId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'MEMORY_NOT_FOUND', detail: 'Generational memory not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const rawConsent = this.getRaw(row.consent_id);
    const actorId = cleanString(input?.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!rawConsent || !actorId || (actorId !== rawConsent.participant_id && actorId !== rawConsent.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    if (row.lifecycle_status === 'DELETED' || rawConsent.status === 'DELETED') {
      return { ok: false, statusCode: 403, error: 'MEMORY_DELETED', detail: 'Deleted memory cannot be withdrawn.' };
    }

    const reason = cleanString(input?.reason, MAX_NOTE_LENGTH) || 'contributor-withdrawn';
    if (row.lifecycle_status !== 'WITHDRAWN') {
      const nextVersion = row.version + 1;
      this.db
        .prepare(
          `UPDATE "EteGenerationalMemories"
              SET lifecycle_status = 'WITHDRAWN',
                  epistemic_status = 'WITHDRAWN',
                  version = ?,
                  supersedes_version = ?,
                  withdrawn_at = ?,
                  updated_at = ?
            WHERE id = ?`,
        )
        .run(nextVersion, row.version, nowIso, nowIso, row.id);

      this.appendMemoryRevision({
        memoryId: row.id,
        consentId: row.consent_id,
        participantId: row.participant_id,
        version: nextVersion,
        action: 'WITHDRAWN',
        actorId,
        contributorId: row.contributor_id,
        title: row.title,
        contentText: row.content_text,
        contextNote: row.context_note,
        reason,
        occurredAt: nowIso,
      });
    }

    return {
      ok: true,
      data: {
        record: this.mapMemoryRow(this.getMemoryRow(row.id)!),
        revisions: this.loadMemoryRevisions(row.id),
      },
    };
  }

  deleteMemory(
    memoryIdInput: string,
    input: EteMemoryTransitionInput,
  ): EteConsentResult<{
    readonly record: EteGenerationalMemoryRecord;
    readonly revisions: readonly EteMemoryRevisionEntry[];
  }> {
    const memoryId = cleanString(memoryIdInput, 80);
    if (!memoryId) {
      return { ok: false, statusCode: 400, error: 'MEMORY_ID_REQUIRED', detail: 'memoryId is required.' };
    }
    const row = this.getMemoryRow(memoryId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'MEMORY_NOT_FOUND', detail: 'Generational memory not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const rawConsent = this.getRaw(row.consent_id);
    const actorId = cleanString(input?.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!rawConsent || !actorId || (actorId !== rawConsent.participant_id && actorId !== rawConsent.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }

    if (row.lifecycle_status !== 'DELETED') {
      const nextVersion = row.version + 1;
      const tombstoneDigest = sha256Hex(
        JSON.stringify({
          id: row.id,
          priorDigest: row.record_digest,
          deletedAt: nowIso,
          deletionModel: ETE_DELETION_MODEL,
        }),
      );
      this.db
        .prepare(
          `UPDATE "EteGenerationalMemories"
              SET contributor_id = '[ERASED]',
                  context_note = '[ERASED]',
                  title = '[ERASED]',
                  content_text = '[ERASED]',
                  correction_reason = NULL,
                  lifecycle_status = 'DELETED',
                  epistemic_status = 'DELETED_TOMBSTONE',
                  version = ?,
                  supersedes_version = ?,
                  record_digest = ?,
                  deleted_at = ?,
                  updated_at = ?
            WHERE id = ?`,
        )
        .run(nextVersion, row.version, tombstoneDigest, nowIso, nowIso, row.id);
      this.db
        .prepare(
          `UPDATE "EteMemoryRevisions"
              SET contributor_id = '[ERASED]',
                  title = '[ERASED]',
                  content_text = '[ERASED]',
                  context_note = '[ERASED]',
                  reason = NULL
            WHERE memory_id = ?`,
        )
        .run(row.id);

      this.appendMemoryRevision({
        memoryId: row.id,
        consentId: row.consent_id,
        participantId: row.participant_id,
        version: nextVersion,
        action: 'DELETED',
        actorId,
        contributorId: '[ERASED]',
        title: '[ERASED]',
        contentText: '[ERASED]',
        contextNote: '[ERASED]',
        reason: 'erased-by-request',
        occurredAt: nowIso,
      });
    }

    return {
      ok: true,
      data: {
        record: this.mapMemoryRow(this.getMemoryRow(row.id)!),
        revisions: this.loadMemoryRevisions(row.id),
      },
    };
  }

  memorySummary(nowMs = Date.now()): EteGenerationalMemorySummary {
    const rows = this.db
      .prepare(
        `SELECT m.lifecycle_status, m.epistemic_status, c.status AS consent_status, c.expires_at AS consent_expires_at
           FROM "EteGenerationalMemories" m
           JOIN "EteHouseholdConsents" c ON c.id = m.consent_id`,
      )
      .all() as Array<{
      lifecycle_status: string;
      epistemic_status: string;
      consent_status: string;
      consent_expires_at: string;
    }>;

    let total = 0;
    let active = 0;
    let corrected = 0;
    let withdrawn = 0;
    let deleted = 0;
    let contributorAttributed = 0;

    for (const row of rows) {
      if (row.consent_status === 'DELETED' || row.consent_status === 'REVOKED') continue;
      const expMs = Date.parse(row.consent_expires_at);
      if (!Number.isFinite(expMs) || expMs <= nowMs) continue;
      total += 1;
      if (row.lifecycle_status === 'DELETED') {
        deleted += 1;
      } else if (row.lifecycle_status === 'WITHDRAWN') {
        withdrawn += 1;
      } else {
        active += 1;
        contributorAttributed += 1;
        if (row.epistemic_status === 'CORRECTED_ATTRIBUTED') {
          corrected += 1;
        }
      }
    }

    const status: EteConsentRegistryStatus =
      total === 0
        ? 'LOCAL_STORE_EMPTY'
        : active > 0
          ? 'LOCAL_STORE_ACTIVE'
          : 'LOCAL_STORE_INACTIVE';

    return {
      status,
      total,
      active,
      corrected,
      withdrawn,
      deleted,
      contributorAttributed,
      verifiedFactsClaimed: 0,
    };
  }

  private mapBridgeRow(row: {
    id: string;
    consent_id: string;
    participant_id: string;
    organ_id: string;
    resource_category: string;
    need: string;
    affected_scope: string;
    purpose: string;
    recipient: string;
    retention_days: number;
    revocation_path: string;
    minimized_payload: string;
    data_minimized: number;
    soul_preflight_status: string;
    sanctuary_status: string;
    dispatch_status: string;
    transport: string;
    expected_outcome: string | null;
    observed_outcome: string | null;
    observation_source: string | null;
    observed_at: string | null;
    disconnected_reason: string | null;
    disconnected_at: string | null;
    record_digest: string;
    created_at: string;
    updated_at: string;
  }): EteCivicExchangeRecord {
    return {
      id: row.id,
      consentId: row.consent_id,
      participantId: row.participant_id,
      organId: row.organ_id,
      resourceCategory: row.resource_category,
      need: row.need,
      affectedScope: row.affected_scope,
      purpose: row.purpose,
      recipient: row.recipient,
      retentionDays: row.retention_days,
      revocationPath: row.revocation_path,
      minimizedPayload: row.minimized_payload,
      dataMinimized: row.data_minimized === 1,
      soulPreflightStatus: row.soul_preflight_status,
      sanctuaryStatus: row.sanctuary_status,
      dispatchStatus: row.dispatch_status as EteCivicBridgeDispatchStatus,
      transport: 'NONE',
      externalNetworkSent: false,
      expectedOutcome: row.expected_outcome,
      observedOutcome: row.observed_outcome,
      observationSource: row.observation_source,
      observedAt: row.observed_at,
      disconnectedReason: row.disconnected_reason,
      disconnectedAt: row.disconnected_at,
      physicalControl: 'NOT_EXECUTED',
      ledgerMutation: false,
      recordDigest: row.record_digest,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private getBridgeRow(exchangeId: string): Parameters<EteConsentStore['mapBridgeRow']>[0] | undefined {
    return this.db
      .prepare('SELECT * FROM "EteCivicExchanges" WHERE id = ?')
      .get(exchangeId) as Parameters<EteConsentStore['mapBridgeRow']>[0] | undefined;
  }

  proposeBridgeExchange(input: EteCivicBridgeProposeInput): EteConsentResult<EteCivicExchangeRecord> {
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(input?.consentId, input?.actorId, nowMs, 'civic bridge exchange');
    if (!auth.ok) return auth;
    const { consent, actorId } = auth.data;

    const organId = cleanString(input?.organId, 32).toLowerCase() || 'flow';
    if (consent.organIds.length > 0 && !(consent.organIds as readonly string[]).includes(organId)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ORGAN_SCOPE_MISMATCH',
        detail: `Consent scope restricts organs to [${consent.organIds.join(', ')}]; "${organId}" is outside scope.`,
      };
    }

    const resourceCategory = cleanString(input?.resourceCategory, 48).toLowerCase();
    const need = cleanString(input?.need, MAX_NOTE_LENGTH);
    const affectedScope = cleanString(input?.affectedScope, MAX_NOTE_LENGTH);
    const purpose = cleanString(input?.purpose, MAX_NOTE_LENGTH);
    const recipient = cleanString(input?.recipient, MAX_SCOPE_LENGTH);
    const revocationPath = cleanString(input?.revocationPath, MAX_NOTE_LENGTH);
    const minimizedPayload = cleanString(input?.minimizedPayload, 1000);
    const requestedScope = cleanString(input?.requestedScope, MAX_SCOPE_LENGTH);
    const expectedOutcome = cleanString(input?.expectedOutcome, MAX_NOTE_LENGTH) || null;
    const targetHost = cleanString(input?.targetHost, 120) || recipient;

    const optionalUnit = (value: unknown): number | null =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
    const presenceImpact = optionalUnit(input?.presenceImpact);
    const mentalWellbeingImpact = optionalUnit(input?.mentalWellbeingImpact);
    const culturalVitalityImpact = optionalUnit(input?.culturalVitalityImpact);
    const harmRisk = optionalUnit(input?.harmRisk);
    const hasHarmonicInputs =
      input?.presenceImpact !== undefined ||
      input?.mentalWellbeingImpact !== undefined ||
      input?.culturalVitalityImpact !== undefined ||
      input?.harmRisk !== undefined ||
      input?.humanAuthorityVerified !== undefined ||
      input?.bodyEvidenceObserved !== undefined ||
      input?.spiritEvidenceObserved !== undefined ||
      input?.soulEvidenceObserved !== undefined;

    if (
      (input?.presenceImpact !== undefined && presenceImpact === null) ||
      (input?.mentalWellbeingImpact !== undefined && mentalWellbeingImpact === null) ||
      (input?.culturalVitalityImpact !== undefined && culturalVitalityImpact === null) ||
      (input?.harmRisk !== undefined && harmRisk === null) ||
      (presenceImpact !== null && presenceImpact < 0.6) ||
      (mentalWellbeingImpact !== null && mentalWellbeingImpact < 0.6) ||
      (culturalVitalityImpact !== null && culturalVitalityImpact < 0.6) ||
      (harmRisk !== null && harmRisk > 0.1)
    ) {
      return {
        ok: false,
        statusCode: 422,
        error: 'SOUL_HARMONIC_BLOCKED',
        detail: 'D13 SOUL threshold violated by supplied bridge impact metrics.',
      };
    }

    let soulPreflightStatus = 'UNKNOWN';
    if (hasHarmonicInputs) {
      const soulResult = soulHarmonicGate({
        actionId: `civic-bridge:${recipient || 'unknown'}`,
        humanAuthorityVerified:
          typeof input?.humanAuthorityVerified === 'boolean' ? input.humanAuthorityVerified : null,
        humanConsentVerified: true,
        bodyEvidenceObserved:
          typeof input?.bodyEvidenceObserved === 'boolean' ? input.bodyEvidenceObserved : null,
        spiritEvidenceObserved:
          typeof input?.spiritEvidenceObserved === 'boolean' ? input.spiritEvidenceObserved : null,
        soulEvidenceObserved:
          typeof input?.soulEvidenceObserved === 'boolean' ? input.soulEvidenceObserved : null,
        presenceImpact,
        mentalWellbeingImpact,
        culturalVitalityImpact,
        harmRisk,
      });
      if (soulResult.status === 'DIVERGENT') {
        return {
          ok: false,
          statusCode: 422,
          error: 'SOUL_HARMONIC_BLOCKED',
          detail: `D13 SOUL pre-flight rejected civic bridge (${soulResult.reasons.join(', ')}).`,
        };
      }
      if (soulResult.status === 'NOT_EXECUTED') {
        return {
          ok: false,
          statusCode: 403,
          error: 'SOUL_HARMONIC_NOT_EXECUTED',
          detail: `D13 SOUL pre-flight denied civic bridge (${soulResult.reasons.join(', ')}).`,
        };
      }
      soulPreflightStatus = soulResult.status;
    }

    const sanctuaryPolicy = this.getSanctuaryStatus();
    const externalDispatchRequested = input?.externalDispatchRequested === true;
    const egressCheck = externalDispatchRequested
      ? this.checkOutboundEgress({
          route: 'composio-gateway',
          host: targetHost,
          nowMs,
        })
      : null;

    const evaluation = evaluateEteCivicBridge({
      organId,
      resourceCategory,
      need,
      affectedScope,
      purpose,
      recipient,
      retentionDays: typeof input?.retentionDays === 'number' ? input.retentionDays : consent.retentionDays,
      revocationPath,
      dataMinimized: input?.dataMinimized === true,
      rawOriginOrMemoryIncluded: input?.rawOriginOrMemoryIncluded === true,
      minimizedPayload,
      requestedScope: requestedScope || undefined,
      grantedScope: consent.scope,
      sanctuaryNoEgress: sanctuaryPolicy.enforcement === 'NO_EGRESS_ENFORCED',
      sanctuaryExceptionApplied: egressCheck?.allowed === true && egressCheck.emergencyExceptionUsed,
      externalDispatchRequested,
      consent: {
        optIn: consent.optIn,
        participantId: consent.participantId,
        contributorAttributed: consent.contributorAttributed,
        scope: consent.scope,
        revoked: false,
        deleted: false,
        expiresAt: consent.expiresAt,
        nowIso,
      },
      nowIso,
    });

    if (evaluation.dispatchStatus === 'BLOCKED_SANCTUARY') {
      const id = `ete-bridge-${randomUUID()}`;
      const recordDigest = sha256Hex(
        JSON.stringify({
          id,
          consentId: consent.id,
          organId,
          resourceCategory,
          recipient,
          dispatchStatus: 'BLOCKED_SANCTUARY',
          createdAt: nowIso,
        }),
      );
      this.db
        .prepare(
          `INSERT INTO "EteCivicExchanges" (
             id, consent_id, participant_id, organ_id, resource_category, need, affected_scope,
             purpose, recipient, retention_days, revocation_path, minimized_payload, data_minimized,
             soul_preflight_status, sanctuary_status, dispatch_status, transport, expected_outcome,
             observed_outcome, observation_source, observed_at, disconnected_reason, disconnected_at,
             record_digest, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'BLOCKED_SANCTUARY', 'NONE', ?, NULL, NULL, NULL, NULL, NULL, ?, ?, ?)`,
        )
        .run(
          id,
          consent.id,
          consent.participantId,
          evaluation.organId,
          evaluation.resourceCategory,
          need,
          affectedScope,
          purpose,
          recipient,
          evaluation.retentionDays,
          revocationPath,
          minimizedPayload,
          soulPreflightStatus,
          sanctuaryPolicy.enforcement,
          expectedOutcome,
          recordDigest,
          nowIso,
          nowIso,
        );
      return {
        ok: false,
        statusCode: 403,
        error: 'SANCTUARY_NO_EGRESS_BLOCK',
        detail: evaluation.detail,
      };
    }

    if (!evaluation.admitted) {
      return {
        ok: false,
        statusCode:
          evaluation.status === 'DIVERGENT'
            ? 422
            : evaluation.reason.startsWith('CONSENT_')
              ? 403
              : 400,
        error: evaluation.reason,
        detail: evaluation.detail,
      };
    }

    const id = `ete-bridge-${randomUUID()}`;
    const recordDigest = sha256Hex(
      JSON.stringify({
        id,
        consentId: consent.id,
        organId: evaluation.organId,
        resourceCategory: evaluation.resourceCategory,
        need,
        affectedScope,
        purpose,
        recipient,
        retentionDays: evaluation.retentionDays,
        minimizedPayload,
        createdAt: nowIso,
      }),
    );

    this.db
      .prepare(
        `INSERT INTO "EteCivicExchanges" (
           id, consent_id, participant_id, organ_id, resource_category, need, affected_scope,
           purpose, recipient, retention_days, revocation_path, minimized_payload, data_minimized,
           soul_preflight_status, sanctuary_status, dispatch_status, transport, expected_outcome,
           observed_outcome, observation_source, observed_at, disconnected_reason, disconnected_at,
           record_digest, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'QUEUED_LOCAL_OUTBOX', 'NONE', ?, NULL, NULL, NULL, NULL, NULL, ?, ?, ?)`,
      )
      .run(
        id,
        consent.id,
        consent.participantId,
        evaluation.organId,
        evaluation.resourceCategory,
        need,
        affectedScope,
        purpose,
        recipient,
        evaluation.retentionDays,
        revocationPath,
        minimizedPayload,
        soulPreflightStatus,
        sanctuaryPolicy.enforcement,
        expectedOutcome,
        recordDigest,
        nowIso,
        nowIso,
      );

    return { ok: true, data: this.mapBridgeRow(this.getBridgeRow(id)!) };
  }

  listBridgeExchanges(
    consentIdInput: string,
    actorIdInput: string,
    nowMs = Date.now(),
  ): EteConsentResult<EteCivicExchangeRecord[]> {
    const auth = this.authorizeActiveConsent(consentIdInput, actorIdInput, nowMs, 'reading civic bridge exchanges');
    if (!auth.ok) return auth;
    const rows = this.db
      .prepare('SELECT * FROM "EteCivicExchanges" WHERE consent_id = ? ORDER BY updated_at DESC LIMIT 100')
      .all(auth.data.consent.id) as Array<Parameters<EteConsentStore['mapBridgeRow']>[0]>;
    return { ok: true, data: rows.map((row) => this.mapBridgeRow(row)) };
  }

  observeBridgeResult(
    exchangeIdInput: string,
    input: EteCivicBridgeTransitionInput,
  ): EteConsentResult<EteCivicExchangeRecord> {
    const exchangeId = cleanString(exchangeIdInput, 80);
    if (!exchangeId) {
      return { ok: false, statusCode: 400, error: 'BRIDGE_EXCHANGE_ID_REQUIRED', detail: 'exchangeId is required.' };
    }
    const row = this.getBridgeRow(exchangeId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'BRIDGE_EXCHANGE_NOT_FOUND', detail: 'Civic bridge exchange not found.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const auth = this.authorizeActiveConsent(row.consent_id, input?.actorId, nowMs, 'observing civic bridge result');
    if (!auth.ok) return auth;

    if (row.dispatch_status === 'DISCONNECTED') {
      return { ok: false, statusCode: 409, error: 'BRIDGE_DISCONNECTED', detail: 'Disconnected exchange cannot be observed.' };
    }
    if (row.dispatch_status === 'BLOCKED_SANCTUARY') {
      return {
        ok: false,
        statusCode: 403,
        error: 'SANCTUARY_NO_EGRESS_BLOCK',
        detail: 'Sanctuary-blocked exchange was never dispatched and has no external result to observe.',
      };
    }

    const observationSource = cleanString(input?.observationSource, MAX_SCOPE_LENGTH);
    const observedOutcome = cleanString(input?.observedOutcome, MAX_NOTE_LENGTH);
    if (!observationSource || !observedOutcome) {
      return {
        ok: false,
        statusCode: 400,
        error: 'BRIDGE_OBSERVATION_REQUIRED',
        detail: 'observationSource and observedOutcome are required to reconcile a civic bridge exchange.',
      };
    }

    const nextStatus: EteCivicBridgeDispatchStatus =
      row.expected_outcome && row.expected_outcome !== observedOutcome ? 'DIVERGENT' : 'OBSERVED_RECONCILED';

    this.db
      .prepare(
        `UPDATE "EteCivicExchanges"
            SET dispatch_status = ?,
                observed_outcome = ?,
                observation_source = ?,
                observed_at = ?,
                updated_at = ?
          WHERE id = ?`,
      )
      .run(nextStatus, observedOutcome, observationSource, nowIso, nowIso, row.id);

    return { ok: true, data: this.mapBridgeRow(this.getBridgeRow(row.id)!) };
  }

  disconnectBridgeExchange(
    exchangeIdInput: string,
    input: EteCivicBridgeTransitionInput,
  ): EteConsentResult<EteCivicExchangeRecord> {
    const exchangeId = cleanString(exchangeIdInput, 80);
    if (!exchangeId) {
      return { ok: false, statusCode: 400, error: 'BRIDGE_EXCHANGE_ID_REQUIRED', detail: 'exchangeId is required.' };
    }
    const row = this.getBridgeRow(exchangeId);
    if (!row) {
      return { ok: false, statusCode: 404, error: 'BRIDGE_EXCHANGE_NOT_FOUND', detail: 'Civic bridge exchange not found.' };
    }
    const rawConsent = this.getRaw(row.consent_id);
    const actorId = cleanString(input?.actorId, MAX_PARTICIPANT_ID_LENGTH);
    if (!rawConsent || !actorId || (actorId !== rawConsent.participant_id && actorId !== rawConsent.guardian_id)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'CONSENT_ACTOR_UNAUTHORIZED',
        detail: 'actorId does not match the consenting participant or recorded guardian.',
      };
    }
    if (rawConsent.status === 'DELETED') {
      return { ok: false, statusCode: 403, error: 'CONSENT_DELETED', detail: 'Deleted consent has no active bridge.' };
    }
    const nowMs = normalizeNowMs(input?.nowIso);
    const nowIso = new Date(nowMs).toISOString();
    const reason = cleanString(input?.reason, MAX_NOTE_LENGTH) || 'manual-disconnect';

    if (row.dispatch_status !== 'DISCONNECTED') {
      this.db
        .prepare(
          `UPDATE "EteCivicExchanges"
              SET dispatch_status = 'DISCONNECTED',
                  disconnected_reason = ?,
                  disconnected_at = ?,
                  updated_at = ?
            WHERE id = ?`,
        )
        .run(reason, nowIso, nowIso, row.id);
    }
    return { ok: true, data: this.mapBridgeRow(this.getBridgeRow(row.id)!) };
  }

  bridgeSummary(nowMs = Date.now()): EteCivicBridgeSummary {
    const rows = this.db
      .prepare(
        `SELECT b.dispatch_status, c.status AS consent_status, c.expires_at AS consent_expires_at
           FROM "EteCivicExchanges" b
           JOIN "EteHouseholdConsents" c ON c.id = b.consent_id`,
      )
      .all() as Array<{
      dispatch_status: string;
      consent_status: string;
      consent_expires_at: string;
    }>;

    let total = 0;
    let queuedLocal = 0;
    let blockedSanctuary = 0;
    let observed = 0;
    let divergent = 0;
    let disconnected = 0;

    for (const row of rows) {
      if (row.consent_status === 'DELETED') continue;
      total += 1;
      const expMs = Date.parse(row.consent_expires_at);
      const consentExpired = row.consent_status === 'REVOKED' || !Number.isFinite(expMs) || expMs <= nowMs;
      if (row.dispatch_status === 'DISCONNECTED' || consentExpired) {
        disconnected += 1;
      } else if (row.dispatch_status === 'BLOCKED_SANCTUARY') {
        blockedSanctuary += 1;
      } else if (row.dispatch_status === 'DIVERGENT') {
        divergent += 1;
      } else if (row.dispatch_status === 'OBSERVED_RECONCILED') {
        observed += 1;
      } else {
        queuedLocal += 1;
      }
    }

    const status: EteConsentRegistryStatus =
      total === 0
        ? 'LOCAL_STORE_EMPTY'
        : queuedLocal > 0 || observed > 0
          ? 'LOCAL_STORE_ACTIVE'
          : 'LOCAL_STORE_INACTIVE';

    return {
      status,
      total,
      queuedLocal,
      blockedSanctuary,
      observed,
      divergent,
      disconnected,
      externalSendsExecuted: 0,
    };
  }
}
