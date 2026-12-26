/**
 * ETE Generational House — Slice 1 bounded contract helpers.
 *
 * Specializes the OceanicOS constitution for household and civic continuity
 * without claiming physical sensors, persistent household consent records,
 * live worker instances, active leases, or automated home control.
 *
 * Non-collapse invariants:
 * - DEFINITION != INSTANCE != LEASE != EXECUTION != VERIFIED_OUTCOME
 * - SANCTUARY blocks routine network egress unless explicitly configured, visible, narrow, and auditable
 * - CONSENT is opt-in, purpose-bound, participant-scoped, and revocable
 * - Missing observations stay UNKNOWN; conflicting observations stay DIVERGENT
 */
import { createHash } from 'node:crypto';
import type { OmegaWorkerId } from '@oceanicos/types';
import { listOmegaWorkers, type OmegaWorkerDescriptor } from './worker-registry.js';

export const ETE_HOUSE_VERSION = 'ete-house.v1' as const;
export const ETE_SPEC_PATH = 'docs/spec/ETE-GENERATIONAL-HOUSE.md' as const;
export const ETE_PARENT_CONSTITUTION_PATH = 'docs/architecture/OCEANICOS-CONSTITUTION.md' as const;

export type EteMacroDimensionId = 'BODY' | 'SPIRIT' | 'SOUL';
export type EteOrganId = 'flow' | 'delta' | 'vitality' | 'resonance' | 'origin';
export const ETE_ALLOWED_ROLES = Object.freeze(['adult', 'guardian', 'elder', 'steward', 'youth'] as const);
export type EteParticipantRole = (typeof ETE_ALLOWED_ROLES)[number];
export type EteConsentRegistryStatus =
  | 'UNKNOWN'
  | 'LOCAL_STORE_EMPTY'
  | 'LOCAL_STORE_ACTIVE'
  | 'LOCAL_STORE_INACTIVE';

export const ETE_SANCTUARY_ENFORCED_ROUTES = Object.freeze([
  'composio-gateway',
  'connector-github-live',
  'reality-browser-public-web',
  'external-llm-egress',
] as const);
export type EteSanctuaryRoute = (typeof ETE_SANCTUARY_ENFORCED_ROUTES)[number];
export type EteSanctuaryEnforcementStatus = 'UNKNOWN' | 'STANDBY_OPEN' | 'NO_EGRESS_ENFORCED';

export const ETE_RESOURCE_ORGANS = Object.freeze(['flow', 'vitality'] as const);
export type EteResourceOrganId = (typeof ETE_RESOURCE_ORGANS)[number];
export type EteResourceFreshnessStatus = 'FRESH' | 'STALE' | 'UNKNOWN';
export type EteResourceVisibilityStatus =
  | 'OBSERVED'
  | 'DIVERGENT'
  | 'STALE'
  | 'UNKNOWN'
  | 'NOT_EXECUTED';

export interface EteResourceVisibilitySummary {
  readonly status: EteConsentRegistryStatus;
  readonly total: number;
  readonly observed: number;
  readonly fresh: number;
  readonly stale: number;
  readonly divergent: number;
  readonly unknown: number;
}

export interface EteResourceVisibilityInput {
  readonly organId: EteResourceOrganId | string;
  readonly resourceKey: string;
  readonly sourceId?: string;
  readonly sourceKind?: string;
  readonly value?: string | number;
  readonly unit?: string;
  readonly uncertainty?: string;
  readonly observedAt?: string;
  readonly maxAgeSeconds?: number;
  readonly nowIso?: string;
  readonly priorValue?: string;
  readonly expectedValue?: string;
  readonly medicalDiagnosisClaim?: boolean;
  readonly consent?: EteConsentClaim;
}

export interface EteResourceVisibilityEvaluation {
  readonly version: typeof ETE_HOUSE_VERSION;
  readonly admitted: boolean;
  readonly status: EteResourceVisibilityStatus;
  readonly freshnessStatus: EteResourceFreshnessStatus;
  readonly ageSeconds: number | null;
  readonly maxAgeSeconds: number;
  readonly reason: string;
  readonly detail: string;
  readonly organId: string;
  readonly resourceKey: string;
  readonly sourceId: string;
  readonly sourceKind: string;
  readonly valueText: string | null;
  readonly unit: string | null;
  readonly uncertainty: string;
  readonly observedAt: string | null;
  readonly readOnly: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly resourceDigest: string;
}

export interface EteSanctuaryRuntimeSummary {
  readonly enabled: boolean;
  readonly enforcement: EteSanctuaryEnforcementStatus;
  readonly enforcedRoutesCount: number;
  readonly enforcedRoutes: readonly EteSanctuaryRoute[];
  readonly blockedAttemptsCount: number;
  readonly emergencyExceptionActive: boolean;
  readonly updatedAt: string | null;
  readonly updatedBy: string | null;
  readonly reason: string | null;
}

export interface EteConsentRegistrySummary {
  readonly status: EteConsentRegistryStatus;
  readonly total: number;
  readonly active: number;
  readonly revoked: number;
  readonly expired: number;
  readonly deleted: number;
  readonly deletionModel?: string;
}
export type EteCoordinateSymbol =
  | 'X'
  | 'Y'
  | 'Z'
  | 'T'
  | 'A'
  | 'P'
  | 'R'
  | 'I'
  | 'V'
  | '∆'
  | 'ID'
  | 'C'
  | 'H'
  | 'E';

export interface EteMacroDimension {
  readonly id: EteMacroDimensionId;
  readonly label: string;
  readonly scope: string;
  readonly decisionTest: string;
}

export interface EteHouseholdOrgan {
  readonly id: EteOrganId;
  readonly symbol: '💧' | '∆' | 'V' | 'R' | 'Ø';
  readonly name: string;
  readonly meaning: string;
  readonly designDirection: string;
  readonly coordinates: readonly EteCoordinateSymbol[];
}

export interface EteSemanticCoordinate {
  readonly symbol: EteCoordinateSymbol;
  readonly name: string;
  readonly meaning: string;
  readonly eteConnection: string;
}

export interface EteWorkerEcologyEntry {
  readonly id: OmegaWorkerId;
  readonly version: OmegaWorkerDescriptor['version'];
  readonly role: string;
  readonly risk: OmegaWorkerDescriptor['risk'];
  readonly humanApprovalRequired: boolean;
  readonly primaryCoordinates: readonly EteCoordinateSymbol[];
  readonly boundedResponsibility: string;
  readonly boundary: string;
  readonly capabilities: readonly string[];
  readonly limitations: readonly string[];
  readonly definitionPresent: true;
  readonly runtimeInstances: 'UNKNOWN';
  readonly activeLeases: 'UNKNOWN';
  readonly completedWork: 'UNKNOWN';
  readonly verifiedOutcome: 'UNKNOWN';
}

export interface EteEmergencyException {
  readonly configured?: boolean;
  readonly visible?: boolean;
  readonly narrow?: boolean;
  readonly auditable?: boolean;
  readonly reason?: string;
}

export interface EteConsentClaim {
  readonly optIn?: boolean;
  readonly participantId?: string;
  readonly contributorAttributed?: boolean;
  readonly scope?: string;
  readonly revoked?: boolean;
  readonly deleted?: boolean;
  readonly expiresAt?: string;
  readonly nowIso?: string;
}

export interface EteObservationClaim {
  readonly source?: string;
  readonly observedAt?: string;
  readonly value?: string;
}

export interface EteTransitionInput {
  readonly intent: string;
  readonly macroScope?: readonly EteMacroDimensionId[];
  readonly organIds?: readonly EteOrganId[];
  readonly sanctuaryMode?: boolean;
  readonly networkEgressRequested?: boolean;
  readonly emergencyException?: EteEmergencyException;
  readonly consent?: EteConsentClaim;
  readonly observation?: EteObservationClaim;
  readonly expectedOutcome?: string;
  readonly observedOutcome?: string;
}

export type EteEvaluationStatus = 'VERIFIED' | 'SUPPORTED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export type EteEvaluationReason =
  | 'INTENT_MISSING'
  | 'SANCTUARY_NO_EGRESS_BLOCK'
  | 'CONSENT_DELETED'
  | 'CONSENT_REVOKED'
  | 'CONSENT_EXPIRED'
  | 'CONSENT_REQUIRED'
  | 'CONSENT_SCOPE_MISMATCH'
  | 'CONSENT_ACTOR_MISMATCH'
  | 'OBSERVATION_DIVERGENT'
  | 'OBSERVATION_UNKNOWN'
  | 'ADMITTED_OBSERVATION_PRESENT'
  | 'OBSERVED_RECONCILED';

export interface EteTransitionEvaluation {
  readonly version: typeof ETE_HOUSE_VERSION;
  readonly admitted: boolean;
  readonly status: EteEvaluationStatus;
  readonly reason: EteEvaluationReason;
  readonly detail: string;
  readonly intent: string;
  readonly macroScope: readonly EteMacroDimensionId[];
  readonly organIds: readonly EteOrganId[];
  readonly coordinateFocus: readonly EteCoordinateSymbol[];
  readonly sanctuaryMode: boolean;
  readonly networkEgressRequested: boolean;
  readonly emergencyExceptionApplied: boolean;
  readonly consentValid: boolean;
  readonly contributorAttributed: boolean;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly evaluationDigest: string;
  readonly limitations: readonly string[];
}

export const ETE_MACRO_DIMENSIONS: readonly EteMacroDimension[] = Object.freeze([
  Object.freeze({
    id: 'BODY',
    label: 'Body',
    scope: 'Physical and ecological conditions: water, air, energy, food, housing, mobility, materials, infrastructure, nature.',
    decisionTest: 'Is the condition observed? Is the change safe, reversible, and authorized?',
  }),
  Object.freeze({
    id: 'SPIRIT',
    label: 'Spirit',
    scope: 'Digital, cognitive, informational, educational, and governance systems: tools, records, communication, learning, coordination.',
    decisionTest: 'What data/system is involved? Who may access or act? Can the result be verified?',
  }),
  Object.freeze({
    id: 'SOUL',
    label: 'Soul',
    scope: 'Human dignity, belonging, culture, relationships, meaning, wellbeing, care, and intergenerational connection.',
    decisionTest: 'Who is affected? Is participation voluntary? Are dignity and choice protected?',
  }),
]);

export const ETE_HOUSEHOLD_ORGANS: readonly EteHouseholdOrgan[] = Object.freeze([
  Object.freeze({
    id: 'flow',
    symbol: '💧',
    name: 'Flow',
    meaning: 'Water, air, energy, nutrition, sustenance, emotional climate, daily life.',
    designDirection: 'Make essential resources legible; never claim unobserved measurements.',
    coordinates: Object.freeze(['Y', 'C'] as const),
  }),
  Object.freeze({
    id: 'delta',
    symbol: '∆',
    name: 'Delta',
    meaning: 'Learning, adaptation, generational evolution, skills, wisdom transfer.',
    designDirection: 'Support voluntary learning, reflection, and intergenerational teaching.',
    coordinates: Object.freeze(['T', 'I', '∆'] as const),
  }),
  Object.freeze({
    id: 'vitality',
    symbol: 'V',
    name: 'Vitality',
    meaning: 'Environment, rest, sleep rhythms, movement, nourishment, care, daily momentum.',
    designDirection: 'Offer user-controlled routines and records; do not diagnose or infer health.',
    coordinates: Object.freeze(['H', 'V'] as const),
  }),
  Object.freeze({
    id: 'resonance',
    symbol: 'R',
    name: 'Resonance',
    meaning: 'Family stories, oral traditions, cultural memory, values, relationships.',
    designDirection: 'Store stories only with contributor consent, attribution, context, and correction/deletion paths.',
    coordinates: Object.freeze(['T', 'R', 'C'] as const),
  }),
  Object.freeze({
    id: 'origin',
    symbol: 'Ø',
    name: 'Origin',
    meaning: 'Privacy, stillness, sanctuary, personal boundaries, freedom from noise.',
    designDirection: 'Privacy by default; minimize collection; provide no-egress/offline mode only when implemented and tested.',
    coordinates: Object.freeze(['X', 'A', 'P', 'ID'] as const),
  }),
]);

export const ETE_14D_COORDINATES: readonly EteSemanticCoordinate[] = Object.freeze([
  Object.freeze({ symbol: 'X', name: 'Structure', meaning: 'What exists and where', eteConnection: 'Body / Origin: household, place, resources, and bounded system components' }),
  Object.freeze({ symbol: 'Y', name: 'Flow', meaning: 'What moves through the system', eteConnection: '💧 Flow: resources, communication, and daily transitions' }),
  Object.freeze({ symbol: 'Z', name: 'Verification', meaning: 'What evidence supports a claim', eteConnection: 'Ω∞v cross-cutting: observed facts, evidence scope, and uncertainty' }),
  Object.freeze({ symbol: 'T', name: 'Continuity', meaning: 'When state changed', eteConnection: 'R Resonance + ∆ Delta: lineage, history, learning, and versioned change' }),
  Object.freeze({ symbol: 'A', name: 'Authority', meaning: 'Who may do what', eteConnection: 'Ø Origin: consent, identity, permission, expiry, and revocation' }),
  Object.freeze({ symbol: 'P', name: 'Policy', meaning: 'What constraints govern action', eteConnection: 'Ø Origin + House governance: privacy, safety, and stop conditions' }),
  Object.freeze({ symbol: 'R', name: 'Relationships', meaning: 'How entities connect', eteConnection: 'R Resonance: family, community, culture, and provenance-bearing edges' }),
  Object.freeze({ symbol: 'I', name: 'Intelligence', meaning: 'What was reasoned or proposed', eteConnection: 'Spirit + ∆ Delta: hypotheses, plans, learning, and explicit uncertainty' }),
  Object.freeze({ symbol: 'V', name: 'Value', meaning: 'What outcome matters and was measured', eteConnection: 'Body + Soul: beneficiary, baseline, actual outcome, and cost' }),
  Object.freeze({ symbol: '∆', name: 'Adaptation', meaning: 'What controlled change comes next', eteConnection: '∆ Delta: finite, reversible evolution' }),
  Object.freeze({ symbol: 'ID', name: 'Identity', meaning: 'Which actor or resource this is', eteConnection: 'Ø Origin: verified identity and ownership boundaries' }),
  Object.freeze({ symbol: 'C', name: 'Communication', meaning: 'How meaning is transferred', eteConnection: '💧 Flow + R Resonance: messages, protocols, and shared understanding' }),
  Object.freeze({ symbol: 'H', name: 'Resilience', meaning: 'How failure and recovery work', eteConnection: 'V Vitality + Body: safe failure, manual override, recovery, and continuity' }),
  Object.freeze({ symbol: 'E', name: 'Emergence', meaning: 'What composition creates', eteConnection: 'Whole House: admit only after evaluation and evidence, never by metaphor alone' }),
]);

const WORKER_14D_RESPONSIBILITY: Record<
  OmegaWorkerId,
  { coordinates: readonly EteCoordinateSymbol[]; responsibility: string; boundary: string }
> = {
  observer: {
    coordinates: ['X', 'Y', 'Z', 'T'],
    responsibility: 'Normalize supplied observations and preserve their source/time',
    boundary: 'Supplied observations do not prove external reality',
  },
  researcher: {
    coordinates: ['X', 'Z', 'R'],
    responsibility: 'Collect cited repository/document evidence and lineage',
    boundary: 'Cannot authorize actions',
  },
  planner: {
    coordinates: ['I', '∆', 'V', 'P'],
    responsibility: 'Produce bounded declarative plans and identify expected outcomes',
    boundary: 'Plans contain no executable code',
  },
  tester: {
    coordinates: ['Z', 'H', '∆'],
    responsibility: 'Run allowlisted repository tests/builds and report results',
    boundary: 'Local-mutating; human approval required',
  },
  'security-reviewer': {
    coordinates: ['A', 'P', 'Z', 'H'],
    responsibility: 'Review proposed commands, diffs, and trust boundaries',
    boundary: 'Review is not authorization',
  },
  'governance-reviewer': {
    coordinates: ['A', 'P', 'R'],
    responsibility: 'Preserve dissent, policy concerns, and affected-party boundaries',
    boundary: 'Cannot approve its own proposal',
  },
  mirror: {
    coordinates: ['X', 'T', 'R', 'Z'],
    responsibility: 'Reflect repository state and change surfaces into bounded evidence',
    boundary: 'Does not mutate repository or claim runtime truth',
  },
  'repo-builder': {
    coordinates: ['Y', '∆', 'H'],
    responsibility: 'Prepare allowlisted repository changes',
    boundary: 'Human approval required; no arbitrary shell, credentials, deployment, or self-authorization',
  },
  'repo-verifier': {
    coordinates: ['Z', 'T', 'H'],
    responsibility: 'Verify repository evidence and reconcile proposed versus observed state',
    boundary: 'No authorization or merge authority',
  },
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function mapWorkersToEteEcology(): readonly EteWorkerEcologyEntry[] {
  return listOmegaWorkers().map((worker) => {
    const binding = WORKER_14D_RESPONSIBILITY[worker.id];
    return {
      id: worker.id,
      version: worker.version,
      role: worker.role,
      risk: worker.risk,
      humanApprovalRequired: worker.humanApprovalRequired,
      primaryCoordinates: [...binding.coordinates],
      boundedResponsibility: binding.responsibility,
      boundary: binding.boundary,
      capabilities: [...worker.capabilities],
      limitations: [...worker.limitations],
      definitionPresent: true,
      runtimeInstances: 'UNKNOWN',
      activeLeases: 'UNKNOWN',
      completedWork: 'UNKNOWN',
      verifiedOutcome: 'UNKNOWN',
    };
  });
}

function collectOrganCoordinates(organIds: readonly EteOrganId[]): EteCoordinateSymbol[] {
  const seen = new Set<EteCoordinateSymbol>();
  for (const organId of organIds) {
    const organ = ETE_HOUSEHOLD_ORGANS.find((entry) => entry.id === organId);
    if (!organ) continue;
    for (const symbol of organ.coordinates) seen.add(symbol);
  }
  seen.add('Z');
  seen.add('P');
  return [...seen];
}

const VALID_MACRO_SET = new Set<EteMacroDimensionId>(['BODY', 'SPIRIT', 'SOUL']);
const VALID_ORGAN_SET = new Set<EteOrganId>(['flow', 'delta', 'vitality', 'resonance', 'origin']);

const EVALUATION_LIMITATIONS = Object.freeze([
  'pure local contract evaluation: does not mutate state, launch workers, or contact household devices',
  'consent and observation fields reflect caller-supplied claims until persistence and telemetry slices are implemented',
  'does not claim autonomous physical control of water, energy, locks, appliances, or health devices',
]);

export function evaluateEteTransition(input: EteTransitionInput): EteTransitionEvaluation {
  const intent = typeof input?.intent === 'string' ? input.intent.trim() : '';
  const macroScope: EteMacroDimensionId[] =
    Array.isArray(input?.macroScope) && input.macroScope.length > 0
      ? [...new Set(input.macroScope.filter((m): m is EteMacroDimensionId => VALID_MACRO_SET.has(m)))]
      : ['BODY', 'SPIRIT', 'SOUL'];
  const organIds: EteOrganId[] =
    Array.isArray(input?.organIds) && input.organIds.length > 0
      ? [...new Set(input.organIds.filter((o): o is EteOrganId => VALID_ORGAN_SET.has(o)))]
      : ['origin'];
  const coordinateFocus = collectOrganCoordinates(organIds);

  const sanctuaryMode = input?.sanctuaryMode !== false;
  const networkEgressRequested = input?.networkEgressRequested === true;
  const ex = input?.emergencyException;
  const emergencyExceptionApplied = Boolean(
    ex?.configured === true &&
      ex?.visible === true &&
      ex?.narrow === true &&
      ex?.auditable === true &&
      typeof ex?.reason === 'string' &&
      ex.reason.trim().length > 0,
  );

  const consent = input?.consent;
  const contributorAttributed = consent?.contributorAttributed === true;
  const deleted = consent?.deleted === true;
  const revoked = consent?.revoked === true;
  const optIn = consent?.optIn === true;
  const participantPresent = typeof consent?.participantId === 'string' && consent.participantId.trim().length > 0;
  const scopePresent = typeof consent?.scope === 'string' && consent.scope.trim().length > 0;
  let expired = false;
  if (typeof consent?.expiresAt === 'string' && consent.expiresAt.trim().length > 0) {
    const expMs = Date.parse(consent.expiresAt);
    const nowMs =
      typeof consent?.nowIso === 'string' && consent.nowIso.trim().length > 0
        ? Date.parse(consent.nowIso)
        : Date.now();
    expired = !Number.isFinite(expMs) || !Number.isFinite(nowMs) || expMs <= nowMs;
  }
  const consentValid = !deleted && !revoked && !expired && optIn && participantPresent && scopePresent;

  const finalize = (
    admitted: boolean,
    status: EteEvaluationStatus,
    reason: EteEvaluationReason,
    detail: string,
  ): EteTransitionEvaluation => {
    const core = {
      version: ETE_HOUSE_VERSION,
      admitted,
      status,
      reason,
      intent,
      macroScope,
      organIds,
      coordinateFocus,
      sanctuaryMode,
      networkEgressRequested,
      emergencyExceptionApplied,
      consentValid,
      contributorAttributed,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
    return {
      ...core,
      detail,
      evaluationDigest: sha256Hex(JSON.stringify(core)),
      limitations: EVALUATION_LIMITATIONS,
    };
  };

  if (!intent) {
    return finalize(false, 'UNKNOWN', 'INTENT_MISSING', 'Non-empty human intent is required before evaluation.');
  }
  if (sanctuaryMode && networkEgressRequested && !emergencyExceptionApplied) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'SANCTUARY_NO_EGRESS_BLOCK',
      'Sanctuary mode blocks routine outbound network egress unless a configured, visible, narrow, and auditable emergency exception applies.',
    );
  }
  if (deleted) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'CONSENT_DELETED',
      'Participant consent record has been deleted/erased; transition halted without execution.',
    );
  }
  if (revoked) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'CONSENT_REVOKED',
      'Participant consent is revoked; transition halted without execution.',
    );
  }
  if (expired) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'CONSENT_EXPIRED',
      'Participant consent has expired or carries an invalid expiry timestamp.',
    );
  }
  if (!consentValid) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'CONSENT_REQUIRED',
      'Explicit opt-in consent with participantId and purpose-bound scope is required.',
    );
  }

  const expected = typeof input?.expectedOutcome === 'string' ? input.expectedOutcome.trim() : '';
  const observed = typeof input?.observedOutcome === 'string' ? input.observedOutcome.trim() : '';
  if (expected && observed && expected !== observed) {
    return finalize(
      false,
      'DIVERGENT',
      'OBSERVATION_DIVERGENT',
      `Observed outcome (${observed}) diverged from expected outcome (${expected}).`,
    );
  }

  const source = typeof input?.observation?.source === 'string' ? input.observation.source.trim() : '';
  const value = typeof input?.observation?.value === 'string' ? input.observation.value.trim() : '';
  if (!source || !value) {
    return finalize(
      false,
      'UNKNOWN',
      'OBSERVATION_UNKNOWN',
      'Missing named observation source or value; UNKNOWN preserved instead of assuming truth.',
    );
  }

  if (expected && observed && expected === observed) {
    return finalize(
      true,
      'VERIFIED',
      'OBSERVED_RECONCILED',
      `Supplied observation from ${source} reconciled expected outcome without executing physical control or mutating ledgers.`,
    );
  }

  return finalize(
    true,
    'SUPPORTED',
    'ADMITTED_OBSERVATION_PRESENT',
    `Consent, Sanctuary gate, and named observation (${source}) satisfied; physical execution remains NOT_EXECUTED.`,
  );
}

export interface EteHouseFoldInput {
  readonly houseStatus?: 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT';
  readonly aligned?: boolean;
  readonly verifiedLimbs?: readonly string[];
  readonly unknownLimbs?: readonly string[];
  readonly bodyDigest?: string | null;
  readonly consentRegistry?: EteConsentRegistrySummary | null;
  readonly sanctuaryRuntime?: EteSanctuaryRuntimeSummary | null;
  readonly resourceVisibility?: EteResourceVisibilitySummary | null;
}

export function evaluateEteResourceVisibility(
  input: EteResourceVisibilityInput,
): EteResourceVisibilityEvaluation {
  const organId = typeof input?.organId === 'string' ? input.organId.trim().toLowerCase() : '';
  const resourceKey = typeof input?.resourceKey === 'string' ? input.resourceKey.trim() : '';
  const sourceId = typeof input?.sourceId === 'string' ? input.sourceId.trim() : '';
  const sourceKind = typeof input?.sourceKind === 'string' ? input.sourceKind.trim() : 'authorized-local-source';
  const rawValue =
    typeof input?.value === 'number'
      ? Number.isFinite(input.value)
        ? String(input.value)
        : ''
      : typeof input?.value === 'string'
        ? input.value.trim()
        : '';
  const unit = typeof input?.unit === 'string' && input.unit.trim() ? input.unit.trim() : null;
  const uncertainty =
    typeof input?.uncertainty === 'string' && input.uncertainty.trim()
      ? input.uncertainty.trim()
      : 'UNSPECIFIED_UNCERTAINTY';
  const observedAtRaw = typeof input?.observedAt === 'string' ? input.observedAt.trim() : '';
  const parsedObservedMs = observedAtRaw ? Date.parse(observedAtRaw) : NaN;
  const observedAt = Number.isFinite(parsedObservedMs) ? new Date(parsedObservedMs).toISOString() : null;

  const parsedNowMs =
    typeof input?.nowIso === 'string' && input.nowIso.trim()
      ? Date.parse(input.nowIso)
      : Date.now();
  const nowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : Date.now();

  const rawMaxAge = input?.maxAgeSeconds;
  const maxAgeSeconds =
    typeof rawMaxAge === 'number' && Number.isFinite(rawMaxAge) && rawMaxAge >= 1
      ? Math.min(31_536_000, Math.floor(rawMaxAge))
      : 3600;

  const ageSeconds =
    observedAt !== null ? Math.max(0, Math.floor((nowMs - parsedObservedMs) / 1000)) : null;
  const isFutureSkewed = observedAt !== null && parsedObservedMs - nowMs > 300_000;
  const freshnessStatus: EteResourceFreshnessStatus =
    observedAt === null || isFutureSkewed
      ? 'UNKNOWN'
      : ageSeconds !== null && ageSeconds <= maxAgeSeconds
        ? 'FRESH'
        : 'STALE';

  const finalize = (
    admitted: boolean,
    status: EteResourceVisibilityStatus,
    reason: string,
    detail: string,
    overrideFreshness: EteResourceFreshnessStatus = freshnessStatus,
  ): EteResourceVisibilityEvaluation => {
    const core = {
      version: ETE_HOUSE_VERSION,
      admitted,
      status,
      freshnessStatus: overrideFreshness,
      ageSeconds,
      maxAgeSeconds,
      reason,
      organId,
      resourceKey,
      sourceId,
      sourceKind,
      valueText: rawValue || null,
      unit,
      uncertainty,
      observedAt,
      readOnly: true as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
    return {
      ...core,
      detail,
      resourceDigest: sha256Hex(JSON.stringify(core)),
    };
  };

  if (input?.medicalDiagnosisClaim === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'MEDICAL_DIAGNOSIS_PROHIBITED',
      'ETE resource visibility refuses medical diagnosis or inferred health judgments.',
      freshnessStatus,
    );
  }
  if (!(ETE_RESOURCE_ORGANS as readonly string[]).includes(organId)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'RESOURCE_ORGAN_INVALID',
      'Resource visibility is restricted to bounded flow or vitality organs.',
      freshnessStatus,
    );
  }
  if (!resourceKey) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'RESOURCE_KEY_REQUIRED',
      'Non-empty resourceKey is required for read-only resource visibility.',
      freshnessStatus,
    );
  }

  const consent = input?.consent;
  if (consent?.deleted) {
    return finalize(false, 'NOT_EXECUTED', 'CONSENT_DELETED', 'Deleted consent blocks resource visibility.', freshnessStatus);
  }
  if (consent?.revoked) {
    return finalize(false, 'NOT_EXECUTED', 'CONSENT_REVOKED', 'Revoked consent blocks resource visibility.', freshnessStatus);
  }
  if (consent?.expiresAt) {
    const expMs = Date.parse(consent.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return finalize(false, 'NOT_EXECUTED', 'CONSENT_EXPIRED', 'Expired consent blocks resource visibility.', freshnessStatus);
    }
  }
  if (consent?.optIn !== true || !consent.participantId?.trim() || !consent.scope?.trim()) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'CONSENT_REQUIRED',
      'Explicit opt-in participant consent with purpose-bound scope is required.',
      freshnessStatus,
    );
  }

  if (!sourceId || !rawValue || observedAt === null || isFutureSkewed) {
    return finalize(
      false,
      'UNKNOWN',
      'RESOURCE_OBSERVATION_UNKNOWN',
      'Missing named source, value, or valid timestamp; UNKNOWN preserved rather than inventing telemetry.',
      'UNKNOWN',
    );
  }

  const priorValue = typeof input?.priorValue === 'string' ? input.priorValue.trim() : '';
  const expectedValue = typeof input?.expectedValue === 'string' ? input.expectedValue.trim() : '';
  if ((priorValue && priorValue !== rawValue) || (expectedValue && expectedValue !== rawValue)) {
    return finalize(
      false,
      'DIVERGENT',
      'RESOURCE_OBSERVATION_DIVERGENT',
      `Conflicting value detected for ${resourceKey} from ${sourceId}; DIVERGENT preserved without smoothing.`,
      freshnessStatus,
    );
  }

  if (freshnessStatus === 'STALE') {
    return finalize(
      false,
      'STALE',
      'RESOURCE_OBSERVATION_STALE',
      `Observation from ${sourceId} aged ${ageSeconds}s exceeds maxAgeSeconds (${maxAgeSeconds}s); STALE preserved.`,
      'STALE',
    );
  }

  return finalize(
    true,
    'OBSERVED',
    'AUTHORIZED_SOURCE_FRESH',
    `Read-only observation for ${resourceKey} from named authorized source ${sourceId} is FRESH (${uncertainty}); physical control remains NOT_EXECUTED.`,
    'FRESH',
  );
}

export function summarizeEteHouseContract(input: EteHouseFoldInput = {}) {
  const houseStatus = input.houseStatus ?? 'UNKNOWN';
  const verifiedLimbs = [...(input.verifiedLimbs ?? [])];
  const unknownLimbs = [...(input.unknownLimbs ?? [])];
  const consentRegistryStatus: EteConsentRegistryStatus = input.consentRegistry?.status ?? 'UNKNOWN';
  const consentSummary = input.consentRegistry ?? null;
  const sanctuaryRuntime: EteSanctuaryRuntimeSummary = input.sanctuaryRuntime ?? {
    enabled: false,
    enforcement: 'UNKNOWN',
    enforcedRoutesCount: ETE_SANCTUARY_ENFORCED_ROUTES.length,
    enforcedRoutes: ETE_SANCTUARY_ENFORCED_ROUTES,
    blockedAttemptsCount: 0,
    emergencyExceptionActive: false,
    updatedAt: null,
    updatedBy: null,
    reason: null,
  };
  const resourceVisibility: EteResourceVisibilitySummary = input.resourceVisibility ?? {
    status: 'UNKNOWN',
    total: 0,
    observed: 0,
    fresh: 0,
    stale: 0,
    divergent: 0,
    unknown: 0,
  };
  const workerEcology = mapWorkersToEteEcology();

  const core = {
    version: ETE_HOUSE_VERSION,
    specPath: ETE_SPEC_PATH,
    parentConstitutionPath: ETE_PARENT_CONSTITUTION_PATH,
    status: houseStatus,
    sanctuaryModeDefault: true,
    sanctuaryRuntime,
    householdTelemetry:
      resourceVisibility.fresh > 0
        ? ('OBSERVED_AUTHORIZED_SLICE_4' as const)
        : ('UNKNOWN' as const),
    consentRegistryStatus,
    consentSummary,
    resourceVisibility,
    physicalControl: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    civicFamilyPrinciple: {
      extraAxisCreated: false as const,
      axesCount: ETE_14D_COORDINATES.length,
      connectingCoordinates: Object.freeze(['R', 'Y', 'V'] as const),
      rule: 'Civic connectivity is represented through R (Relationships), Y (Flow), and V (Value) without creating a 15th coordinate or overriding household Origin privacy.',
    },
    macroDimensions: ETE_MACRO_DIMENSIONS,
    householdOrgans: ETE_HOUSEHOLD_ORGANS,
    semanticCoordinates: ETE_14D_COORDINATES,
    workerEcology,
    houseBodySummary: {
      entityCount: 1 as const,
      status: houseStatus,
      aligned: input.aligned ?? false,
      verifiedLimbs,
      unknownLimbs,
      bodyDigest: input.bodyDigest ?? null,
    },
  };

  return {
    ...core,
    eteDigest: sha256Hex(JSON.stringify(core)),
    evidenceBoundary:
      sanctuaryRuntime.enforcement !== 'UNKNOWN' && consentSummary !== null
        ? 'ETE Generational House binds constitutional macro/micro/14D contracts, registered worker ecology, local SQLite consent lifecycle, runtime Sanctuary egress enforcement, and read-only authorized Slice 4 resource visibility to the current House fold. Unobserved household physical sensing, runtime worker instances, and active leases remain UNKNOWN and physical execution stays NOT_EXECUTED.'
        : 'ETE Generational House Slice 1 binds constitutional macro/micro/14D contracts and registered worker ecology to the current House fold. Household sensing, persistent consent records, runtime worker instances, and active leases remain UNKNOWN until implemented and independently observed.',
  };
}
