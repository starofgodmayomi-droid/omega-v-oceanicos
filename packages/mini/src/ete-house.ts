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
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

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

export const ETE_ACTION_ORGANS = Object.freeze(['flow', 'delta', 'vitality', 'resonance'] as const);
export type EteActionOrganId = (typeof ETE_ACTION_ORGANS)[number];

export const ETE_ACTION_HAZARD_CLASSES = Object.freeze(['low', 'moderate', 'high', 'critical'] as const);
export type EteActionHazardClass = (typeof ETE_ACTION_HAZARD_CLASSES)[number];

export type EteActionLifecycleStatus =
  | 'PROPOSED'
  | 'APPROVED'
  | 'OVERRIDDEN'
  | 'SAFE_FAILED'
  | 'EXECUTED_DRY_RUN'
  | 'RECOVERED'
  | 'NOT_EXECUTED';

export type EteActionExecutionMode = 'dry-run' | 'physical';

export interface EteActionGovernanceSummary {
  readonly status: EteConsentRegistryStatus;
  readonly total: number;
  readonly proposed: number;
  readonly approved: number;
  readonly overridden: number;
  readonly safeFailed: number;
  readonly executedDryRun: number;
  readonly recovered: number;
  readonly notExecuted: number;
}

export interface EteActionSafetyValidationInput {
  readonly organId: EteOrganId | string;
  readonly deviceId?: string;
  readonly capability?: string;
  readonly requestedScope?: string;
  readonly grantedScope?: string;
  readonly hazardClass?: EteActionHazardClass | string;
  readonly proposedMagnitude?: number;
  readonly minMagnitude?: number;
  readonly maxMagnitude?: number;
  readonly safeFailureBehavior?: string;
  readonly recoveryPath?: string;
  readonly requiresCurrentTelemetry?: boolean;
  readonly telemetryFreshnessStatus?: EteResourceFreshnessStatus | string;
  readonly telemetryStatus?: EteResourceVisibilityStatus | string;
  readonly executionMode?: EteActionExecutionMode | string;
  readonly preApprovedClaim?: boolean;
  readonly consent?: EteConsentClaim;
  readonly nowIso?: string;
}

export interface EteActionSafetyEvaluation {
  readonly version: typeof ETE_HOUSE_VERSION;
  readonly admitted: boolean;
  readonly status: EteResourceVisibilityStatus;
  readonly lifecycleStatus: 'PROPOSED' | 'NOT_EXECUTED';
  readonly reason: string;
  readonly detail: string;
  readonly organId: string;
  readonly deviceId: string;
  readonly capability: string;
  readonly requestedScope: string;
  readonly hazardClass: EteActionHazardClass;
  readonly proposedMagnitude: number | null;
  readonly minMagnitude: number | null;
  readonly maxMagnitude: number | null;
  readonly safeFailureBehavior: string;
  readonly recoveryPath: string;
  readonly executionMode: EteActionExecutionMode;
  readonly humanApprovalRequired: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly actionSafetyDigest: string;
}

export const ETE_MEMORY_ORGANS = Object.freeze(['resonance', 'delta'] as const);
export type EteMemoryOrganId = (typeof ETE_MEMORY_ORGANS)[number];

export const ETE_MEMORY_KINDS = Object.freeze([
  'oral-history',
  'proverb',
  'family-story',
  'voice-note',
  'cultural-practice',
  'dream-thread',
  'lesson',
] as const);
export type EteMemoryKind = (typeof ETE_MEMORY_KINDS)[number];

export const ETE_MEMORY_CLAIM_TYPES = Object.freeze([
  'CONTRIBUTOR_STORY',
  'CONTEXT_NOTE',
  'PROVERB_OR_TRADITION',
  'LEARNING_REFLECTION',
] as const);
export type EteMemoryClaimType = (typeof ETE_MEMORY_CLAIM_TYPES)[number];

export type EteMemoryEpistemicStatus =
  | 'CONTRIBUTOR_ATTRIBUTED_UNVERIFIED'
  | 'CORRECTED_ATTRIBUTED'
  | 'WITHDRAWN'
  | 'DELETED_TOMBSTONE';

export interface EteGenerationalMemorySummary {
  readonly status: EteConsentRegistryStatus;
  readonly total: number;
  readonly active: number;
  readonly corrected: number;
  readonly withdrawn: number;
  readonly deleted: number;
  readonly contributorAttributed: number;
  readonly verifiedFactsClaimed: 0;
}

export interface EteMemoryValidationInput {
  readonly organId: EteMemoryOrganId | string;
  readonly kind?: EteMemoryKind | string;
  readonly claimType?: EteMemoryClaimType | string;
  readonly contributorId?: string;
  readonly contributorRole?: EteParticipantRole | string;
  readonly title?: string;
  readonly contentText?: string;
  readonly contextNote?: string;
  readonly requestedScope?: string;
  readonly grantedScope?: string;
  readonly isCorrection?: boolean;
  readonly correctionReason?: string;
  readonly privacyLifecyclePassed?: boolean;
  readonly ageSafeMinimalCollection?: boolean;
  readonly genealogyScraping?: boolean;
  readonly relationshipInference?: boolean;
  readonly emotionOrDiagnosisInference?: boolean;
  readonly childRankingOrManipulation?: boolean;
  readonly modelTrainingOptIn?: boolean;
  readonly adExposure?: boolean;
  readonly hiddenScoring?: boolean;
  readonly claimVerifiedFact?: boolean;
  readonly consent?: EteConsentClaim;
  readonly nowIso?: string;
}

export interface EteMemoryValidationEvaluation {
  readonly version: typeof ETE_HOUSE_VERSION;
  readonly admitted: boolean;
  readonly status: 'SUPPORTED' | 'DIVERGENT' | 'NOT_EXECUTED';
  readonly epistemicStatus: EteMemoryEpistemicStatus | 'NOT_EXECUTED';
  readonly reason: string;
  readonly detail: string;
  readonly organId: string;
  readonly kind: string;
  readonly claimType: string;
  readonly contributorId: string;
  readonly verifiedFact: false;
  readonly attributionRequired: true;
  readonly correctable: true;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly memorySafetyDigest: string;
}

export const ETE_BRIDGE_RESOURCE_CATEGORIES = Object.freeze([
  'community',
  'city',
  'educational',
  'environmental',
  'public-infrastructure',
] as const);
export type EteBridgeResourceCategory = (typeof ETE_BRIDGE_RESOURCE_CATEGORIES)[number];

export type EteCivicBridgeDispatchStatus =
  | 'QUEUED_LOCAL_OUTBOX'
  | 'BLOCKED_SANCTUARY'
  | 'OBSERVED_RECONCILED'
  | 'DIVERGENT'
  | 'DISCONNECTED'
  | 'NOT_EXECUTED';

export interface EteCivicBridgeSummary {
  readonly status: EteConsentRegistryStatus;
  readonly total: number;
  readonly queuedLocal: number;
  readonly blockedSanctuary: number;
  readonly observed: number;
  readonly divergent: number;
  readonly disconnected: number;
  readonly externalSendsExecuted: 0;
}

export interface EteCivicBridgeInput {
  readonly organId: EteOrganId | string;
  readonly resourceCategory?: EteBridgeResourceCategory | string;
  readonly need?: string;
  readonly affectedScope?: string;
  readonly purpose?: string;
  readonly recipient?: string;
  readonly retentionDays?: number;
  readonly revocationPath?: string;
  readonly dataMinimized?: boolean;
  readonly rawOriginOrMemoryIncluded?: boolean;
  readonly minimizedPayload?: string;
  readonly requestedScope?: string;
  readonly grantedScope?: string;
  readonly sanctuaryNoEgress?: boolean;
  readonly sanctuaryExceptionApplied?: boolean;
  readonly externalDispatchRequested?: boolean;
  readonly consent?: EteConsentClaim;
  readonly nowIso?: string;
}

export interface EteCivicBridgeEvaluation {
  readonly version: typeof ETE_HOUSE_VERSION;
  readonly admitted: boolean;
  readonly status: 'SUPPORTED' | 'DIVERGENT' | 'NOT_EXECUTED';
  readonly dispatchStatus: EteCivicBridgeDispatchStatus;
  readonly reason: string;
  readonly detail: string;
  readonly organId: string;
  readonly resourceCategory: string;
  readonly recipient: string;
  readonly retentionDays: number;
  readonly transport: 'NONE';
  readonly externalNetworkSent: false;
  readonly physicalControl: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly bridgeDigest: string;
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
  readonly actionGovernance?: EteActionGovernanceSummary | null;
  readonly generationalMemory?: EteGenerationalMemorySummary | null;
  readonly civicBridge?: EteCivicBridgeSummary | null;
}

function checkEteConsentClaimFailure(
  consent: EteConsentClaim | undefined,
  nowMs: number,
  subjectLabel: string,
): { reason: string; detail: string } | null {
  if (consent?.deleted) {
    return { reason: 'CONSENT_DELETED', detail: `Deleted consent blocks ${subjectLabel}.` };
  }
  if (consent?.revoked) {
    return { reason: 'CONSENT_REVOKED', detail: `Revoked consent blocks ${subjectLabel}.` };
  }
  if (consent?.expiresAt) {
    const expMs = Date.parse(consent.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return { reason: 'CONSENT_EXPIRED', detail: `Expired consent blocks ${subjectLabel}.` };
    }
  }
  if (consent?.optIn !== true || !consent.participantId?.trim() || !consent.scope?.trim()) {
    return {
      reason: 'CONSENT_REQUIRED',
      detail: 'Explicit opt-in participant consent with purpose-bound scope is required.',
    };
  }
  return null;
}

function scopeCoversRequested(grantedScope: string, requestedScope: string): boolean {
  if (!grantedScope || !requestedScope || grantedScope.includes('*') || requestedScope.includes('*')) {
    return false;
  }
  const tokens = grantedScope
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.some((token) => token === requestedScope || requestedScope.startsWith(`${token}:`));
}

export function evaluateEteActionSafety(input: EteActionSafetyValidationInput): EteActionSafetyEvaluation {
  const organId = typeof input?.organId === 'string' ? input.organId.trim().toLowerCase() : '';
  const deviceId = typeof input?.deviceId === 'string' ? input.deviceId.trim() : '';
  const capability = typeof input?.capability === 'string' ? input.capability.trim() : '';
  const requestedScope = typeof input?.requestedScope === 'string' ? input.requestedScope.trim() : '';
  const safeFailureBehavior =
    typeof input?.safeFailureBehavior === 'string' ? input.safeFailureBehavior.trim() : '';
  const recoveryPath = typeof input?.recoveryPath === 'string' ? input.recoveryPath.trim() : '';
  const rawHazard = typeof input?.hazardClass === 'string' ? input.hazardClass.trim().toLowerCase() : '';
  const validHazard = (ETE_ACTION_HAZARD_CLASSES as readonly string[]).includes(rawHazard);
  const hazardClass: EteActionHazardClass = validHazard ? (rawHazard as EteActionHazardClass) : 'high';
  const rawMode = typeof input?.executionMode === 'string' ? input.executionMode.trim().toLowerCase() : 'dry-run';
  const validMode = rawMode === 'dry-run' || rawMode === 'physical';
  const executionMode: EteActionExecutionMode = validMode ? rawMode : 'dry-run';

  const proposedMagnitude =
    typeof input?.proposedMagnitude === 'number' && Number.isFinite(input.proposedMagnitude)
      ? input.proposedMagnitude
      : null;
  const minMagnitude =
    typeof input?.minMagnitude === 'number' && Number.isFinite(input.minMagnitude)
      ? input.minMagnitude
      : null;
  const maxMagnitude =
    typeof input?.maxMagnitude === 'number' && Number.isFinite(input.maxMagnitude)
      ? input.maxMagnitude
      : null;

  const parsedNowMs =
    typeof input?.nowIso === 'string' && input.nowIso.trim()
      ? Date.parse(input.nowIso)
      : Date.now();
  const nowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : Date.now();

  const finalize = (
    admitted: boolean,
    status: EteResourceVisibilityStatus,
    lifecycleStatus: 'PROPOSED' | 'NOT_EXECUTED',
    reason: string,
    detail: string,
  ): EteActionSafetyEvaluation => {
    const core = {
      version: ETE_HOUSE_VERSION,
      admitted,
      status,
      lifecycleStatus,
      reason,
      organId,
      deviceId,
      capability,
      requestedScope,
      hazardClass,
      proposedMagnitude,
      minMagnitude,
      maxMagnitude,
      safeFailureBehavior,
      recoveryPath,
      executionMode,
      humanApprovalRequired: true as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
    return {
      ...core,
      detail,
      actionSafetyDigest: sha256Hex(JSON.stringify(core)),
    };
  };

  if (input?.preApprovedClaim === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'SELF_APPROVAL_PROHIBITED',
      'Proposals cannot pre-claim or self-assert human approval.',
    );
  }
  if (!(ETE_ACTION_ORGANS as readonly string[]).includes(organId)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'ACTION_ORGAN_INVALID',
      'Action governance applies only to non-Origin household organs (flow, delta, vitality, resonance).',
    );
  }
  if (!deviceId || !capability) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'DEVICE_AND_CAPABILITY_REQUIRED',
      'Named deviceId and documented capability are required.',
    );
  }
  if (!requestedScope || requestedScope.includes('*')) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'LEAST_PRIVILEGE_SCOPE_REQUIRED',
      'Non-empty least-privilege requestedScope without wildcards is required.',
    );
  }
  if (!safeFailureBehavior || !recoveryPath) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'SAFE_FAILURE_AND_RECOVERY_REQUIRED',
      'Explicit safeFailureBehavior and recoveryPath must be declared before proposing an action.',
    );
  }
  if (!validHazard) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'INVALID_HAZARD_CLASS',
      'hazardClass must be low, moderate, high, or critical.',
    );
  }
  if (!validMode) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'INVALID_EXECUTION_MODE',
      'executionMode must be dry-run or physical.',
    );
  }
  if (proposedMagnitude === null || minMagnitude === null || maxMagnitude === null || minMagnitude > maxMagnitude) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'HAZARD_BOUNDS_REQUIRED',
      'Finite proposedMagnitude, minMagnitude, and maxMagnitude with minMagnitude <= maxMagnitude are required.',
    );
  }
  if (proposedMagnitude < minMagnitude || proposedMagnitude > maxMagnitude) {
    return finalize(
      false,
      'DIVERGENT',
      'NOT_EXECUTED',
      'HAZARD_LIMIT_EXCEEDED',
      `proposedMagnitude (${proposedMagnitude}) falls outside declared safe bounds [${minMagnitude}, ${maxMagnitude}].`,
    );
  }
  if (hazardClass === 'critical' && executionMode === 'physical') {
    return finalize(
      false,
      'DIVERGENT',
      'NOT_EXECUTED',
      'CRITICAL_HAZARD_PHYSICAL_PROHIBITED',
      'Critical hazard actions are prohibited from physical execution; fail closed without execution.',
    );
  }

  const consentFailure = checkEteConsentClaimFailure(input?.consent, nowMs, 'action governance');
  if (consentFailure) {
    return finalize(false, 'NOT_EXECUTED', 'NOT_EXECUTED', consentFailure.reason, consentFailure.detail);
  }
  const effectiveGrantedScope =
    typeof input?.grantedScope === 'string' && input.grantedScope.trim()
      ? input.grantedScope.trim()
      : input?.consent?.scope?.trim() ?? '';
  if (!scopeCoversRequested(effectiveGrantedScope, requestedScope)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'CONSENT_SCOPE_MISMATCH',
      `Granted consent scope (${effectiveGrantedScope || 'none'}) does not cover requested least-privilege scope (${requestedScope}).`,
    );
  }

  if (input?.requiresCurrentTelemetry !== false) {
    if (input?.telemetryStatus === 'DIVERGENT') {
      return finalize(
        false,
        'DIVERGENT',
        'NOT_EXECUTED',
        'TELEMETRY_DIVERGENT',
        'Referenced telemetry is DIVERGENT; action proposal halted.',
      );
    }
    if (input?.telemetryStatus !== 'OBSERVED' || input?.telemetryFreshnessStatus !== 'FRESH') {
      return finalize(
        false,
        'UNKNOWN',
        'NOT_EXECUTED',
        'CURRENT_TELEMETRY_REQUIRED',
        'Current FRESH/OBSERVED telemetry is required before proposing a bounded action.',
      );
    }
  }

  return finalize(
    true,
    'OBSERVED',
    'PROPOSED',
    'PROPOSAL_VALIDATED_AWAITING_HUMAN_APPROVAL',
    `Action proposal for ${deviceId}.${capability} validated within hazard limits [${minMagnitude}, ${maxMagnitude}]; explicit human approval required before bounded run.`,
  );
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

  const consentFailure = checkEteConsentClaimFailure(input?.consent, nowMs, 'resource visibility');
  if (consentFailure) {
    return finalize(false, 'NOT_EXECUTED', consentFailure.reason, consentFailure.detail, freshnessStatus);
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

export function evaluateEteGenerationalMemory(input: EteMemoryValidationInput): EteMemoryValidationEvaluation {
  const organId = typeof input?.organId === 'string' ? input.organId.trim().toLowerCase() : '';
  const kind = typeof input?.kind === 'string' ? input.kind.trim().toLowerCase() : '';
  const claimType = typeof input?.claimType === 'string' ? input.claimType.trim().toUpperCase() : 'CONTRIBUTOR_STORY';
  const contributorId = typeof input?.contributorId === 'string' ? input.contributorId.trim() : '';
  const contributorRole = typeof input?.contributorRole === 'string' ? input.contributorRole.trim().toLowerCase() : 'adult';
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const contentText = typeof input?.contentText === 'string' ? input.contentText.trim() : '';
  const contextNote = typeof input?.contextNote === 'string' ? input.contextNote.trim() : '';
  const requestedScope = typeof input?.requestedScope === 'string' ? input.requestedScope.trim() : '';
  const correctionReason = typeof input?.correctionReason === 'string' ? input.correctionReason.trim() : '';

  const parsedNowMs =
    typeof input?.nowIso === 'string' && input.nowIso.trim()
      ? Date.parse(input.nowIso)
      : Date.now();
  const nowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : Date.now();

  const finalize = (
    admitted: boolean,
    status: 'SUPPORTED' | 'DIVERGENT' | 'NOT_EXECUTED',
    epistemicStatus: EteMemoryEpistemicStatus | 'NOT_EXECUTED',
    reason: string,
    detail: string,
  ): EteMemoryValidationEvaluation => {
    const core = {
      version: ETE_HOUSE_VERSION,
      admitted,
      status,
      epistemicStatus,
      reason,
      organId,
      kind,
      claimType,
      contributorId,
      verifiedFact: false as const,
      attributionRequired: true as const,
      correctable: true as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
    return {
      ...core,
      detail,
      memorySafetyDigest: sha256Hex(JSON.stringify(core)),
    };
  };

  if (input?.claimVerifiedFact === true) {
    return finalize(
      false,
      'DIVERGENT',
      'NOT_EXECUTED',
      'MEMORY_NOT_VERIFIED_FACT',
      'Remembered stories or contributor statements cannot be asserted as verified objective truth.',
    );
  }
  if (input?.genealogyScraping === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'GENEALOGY_SCRAPING_PROHIBITED',
      'Automated genealogy scraping is prohibited under ETE generational privacy rules.',
    );
  }
  if (input?.relationshipInference === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'RELATIONSHIP_INFERENCE_PROHIBITED',
      'Inferring ancestry or family relationship quality as fact is prohibited.',
    );
  }
  if (input?.emotionOrDiagnosisInference === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'EMOTION_OR_DIAGNOSIS_PROHIBITED',
      'Inferring emotion, belief, vulnerability, or diagnosis from generational memory is prohibited.',
    );
  }
  if (input?.childRankingOrManipulation === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'CHILD_SAFEGUARD_VIOLATION',
      'Children’s records may never be used to rank or manipulate children.',
    );
  }
  if (input?.adExposure === true || input?.modelTrainingOptIn === true || input?.hiddenScoring === true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'PRIVACY_SAFEGUARD_PROHIBITED_USE',
      'Advertising, hidden scoring, and default model training on generational memories are prohibited.',
    );
  }
  if (input?.privacyLifecyclePassed !== true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'PRIVACY_LIFECYCLE_CONTROLS_REQUIRED',
      'Opt-in generational memory requires verified privacy lifecycle controls before admission.',
    );
  }
  if (!(ETE_MEMORY_ORGANS as readonly string[]).includes(organId)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'MEMORY_ORGAN_INVALID',
      'Generational memories belong strictly to Resonance (stories/roots) or Delta (learning/reflection).',
    );
  }
  if (!(ETE_MEMORY_KINDS as readonly string[]).includes(kind)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'MEMORY_KIND_INVALID',
      `Memory kind must be one of: ${ETE_MEMORY_KINDS.join(', ')}.`,
    );
  }
  if (!(ETE_MEMORY_CLAIM_TYPES as readonly string[]).includes(claimType)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'MEMORY_CLAIM_TYPE_INVALID',
      `Memory claimType must be one of: ${ETE_MEMORY_CLAIM_TYPES.join(', ')}.`,
    );
  }

  const consentFailure = checkEteConsentClaimFailure(input?.consent, nowMs, 'generational memory');
  if (consentFailure) {
    return finalize(false, 'NOT_EXECUTED', 'NOT_EXECUTED', consentFailure.reason, consentFailure.detail);
  }
  if (input?.consent?.contributorAttributed !== true || !contributorId) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'CONTRIBUTOR_ATTRIBUTION_REQUIRED',
      'Generational memories must carry explicit contributor attribution and opt-in attribution consent.',
    );
  }
  if (contributorRole === 'youth' && input?.ageSafeMinimalCollection !== true) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'YOUTH_SAFEGUARD_REQUIRED',
      'Youth/child generational memories require age-safe minimal collection guarantees.',
    );
  }
  if (requestedScope) {
    const grantedScope =
      typeof input?.grantedScope === 'string' && input.grantedScope.trim()
        ? input.grantedScope.trim()
        : input?.consent?.scope?.trim() ?? '';
    if (!scopeCoversRequested(grantedScope, requestedScope)) {
      return finalize(
        false,
        'NOT_EXECUTED',
        'NOT_EXECUTED',
        'CONSENT_SCOPE_MISMATCH',
        `Granted consent scope (${grantedScope || 'none'}) does not cover requested memory scope (${requestedScope}).`,
      );
    }
  }
  if (!title || !contentText || !contextNote) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'MEMORY_FIELDS_AND_CONTEXT_REQUIRED',
      'Attributed memories require non-empty title, contentText, and cultural/situational contextNote.',
    );
  }
  if (input?.isCorrection && !correctionReason) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'CORRECTION_REASON_REQUIRED',
      'Correcting a generational memory requires an explicit correctionReason.',
    );
  }

  return finalize(
    true,
    'SUPPORTED',
    input?.isCorrection ? 'CORRECTED_ATTRIBUTED' : 'CONTRIBUTOR_ATTRIBUTED_UNVERIFIED',
    input?.isCorrection ? 'MEMORY_CORRECTION_ATTRIBUTED' : 'MEMORY_RECORDED_AS_ATTRIBUTED_STORY',
    `Contributor-attributed ${kind} recorded with explicit context and correction/deletion paths without claiming verified objective truth.`,
  );
}

export function evaluateEteCivicBridge(input: EteCivicBridgeInput): EteCivicBridgeEvaluation {
  const organId = typeof input?.organId === 'string' ? input.organId.trim().toLowerCase() : '';
  const resourceCategory =
    typeof input?.resourceCategory === 'string' ? input.resourceCategory.trim().toLowerCase() : '';
  const need = typeof input?.need === 'string' ? input.need.trim() : '';
  const affectedScope = typeof input?.affectedScope === 'string' ? input.affectedScope.trim() : '';
  const purpose = typeof input?.purpose === 'string' ? input.purpose.trim() : '';
  const recipient = typeof input?.recipient === 'string' ? input.recipient.trim() : '';
  const revocationPath = typeof input?.revocationPath === 'string' ? input.revocationPath.trim() : '';
  const minimizedPayload = typeof input?.minimizedPayload === 'string' ? input.minimizedPayload.trim() : '';
  const requestedScope = typeof input?.requestedScope === 'string' ? input.requestedScope.trim() : '';
  const retentionDays =
    typeof input?.retentionDays === 'number' && Number.isFinite(input.retentionDays)
      ? Math.floor(input.retentionDays)
      : 0;

  const parsedNowMs =
    typeof input?.nowIso === 'string' && input.nowIso.trim()
      ? Date.parse(input.nowIso)
      : Date.now();
  const nowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : Date.now();

  const finalize = (
    admitted: boolean,
    status: 'SUPPORTED' | 'DIVERGENT' | 'NOT_EXECUTED',
    dispatchStatus: EteCivicBridgeDispatchStatus,
    reason: string,
    detail: string,
  ): EteCivicBridgeEvaluation => {
    const core = {
      version: ETE_HOUSE_VERSION,
      admitted,
      status,
      dispatchStatus,
      reason,
      organId,
      resourceCategory,
      recipient,
      retentionDays,
      transport: 'NONE' as const,
      externalNetworkSent: false as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
    return {
      ...core,
      detail,
      bridgeDigest: sha256Hex(JSON.stringify(core)),
    };
  };

  if (!(ETE_ACTION_ORGANS as readonly string[]).includes(organId)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'BRIDGE_ORGAN_INVALID',
      'Origin vault and non-ETE organs cannot be exported across the Macro-Micro civic bridge.',
    );
  }
  if (!(ETE_BRIDGE_RESOURCE_CATEGORIES as readonly string[]).includes(resourceCategory)) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'BRIDGE_CATEGORY_INVALID',
      `resourceCategory must be one of: ${ETE_BRIDGE_RESOURCE_CATEGORIES.join(', ')}.`,
    );
  }
  if (input?.rawOriginOrMemoryIncluded === true) {
    return finalize(
      false,
      'DIVERGENT',
      'NOT_EXECUTED',
      'ORIGIN_OR_MEMORY_PUBLISH_PROHIBITED',
      'Raw Origin secrets, voice, dreams, genealogy, or household memories cannot be published to civic networks.',
    );
  }
  if (input?.dataMinimized !== true || !minimizedPayload) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'DATA_MINIMIZATION_REQUIRED',
      'Civic bridge exchange requires explicit dataMinimized=true and a non-empty minimizedPayload.',
    );
  }
  if (!need || !affectedScope || !purpose || !recipient || !revocationPath) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'BRIDGE_DISCLOSURE_FIELDS_REQUIRED',
      'Macro-micro exchange must declare need, affectedScope, purpose, recipient, and revocationPath.',
    );
  }
  if (retentionDays < 1 || retentionDays > 3650) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'NOT_EXECUTED',
      'BRIDGE_RETENTION_REQUIRED',
      'Bounded finite retentionDays (1-3650) is required for any civic bridge exchange.',
    );
  }

  const consentFailure = checkEteConsentClaimFailure(input?.consent, nowMs, 'civic bridge exchange');
  if (consentFailure) {
    return finalize(false, 'NOT_EXECUTED', 'DISCONNECTED', consentFailure.reason, consentFailure.detail);
  }
  if (requestedScope) {
    const grantedScope =
      typeof input?.grantedScope === 'string' && input.grantedScope.trim()
        ? input.grantedScope.trim()
        : input?.consent?.scope?.trim() ?? '';
    if (!scopeCoversRequested(grantedScope, requestedScope)) {
      return finalize(
        false,
        'NOT_EXECUTED',
        'NOT_EXECUTED',
        'CONSENT_SCOPE_MISMATCH',
        `Granted consent scope (${grantedScope || 'none'}) does not cover requested bridge scope (${requestedScope}).`,
      );
    }
  }

  if (
    input?.sanctuaryNoEgress === true &&
    input?.externalDispatchRequested === true &&
    input?.sanctuaryExceptionApplied !== true
  ) {
    return finalize(
      false,
      'NOT_EXECUTED',
      'BLOCKED_SANCTUARY',
      'SANCTUARY_NO_EGRESS_BLOCK',
      `Sanctuary no-egress blocks external bridge dispatch to ${recipient}; no external request was sent.`,
    );
  }

  return finalize(
    true,
    'SUPPORTED',
    'QUEUED_LOCAL_OUTBOX',
    'BRIDGE_STAGED_LOCAL_OUTBOX',
    `Minimized civic exchange for ${recipient} staged locally (transport=NONE, externalNetworkSent=false); observe outcome or disconnect at ${revocationPath}.`,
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
  const actionGovernance: EteActionGovernanceSummary = input.actionGovernance ?? {
    status: 'UNKNOWN',
    total: 0,
    proposed: 0,
    approved: 0,
    overridden: 0,
    safeFailed: 0,
    executedDryRun: 0,
    recovered: 0,
    notExecuted: 0,
  };
  const generationalMemory: EteGenerationalMemorySummary = input.generationalMemory ?? {
    status: 'UNKNOWN',
    total: 0,
    active: 0,
    corrected: 0,
    withdrawn: 0,
    deleted: 0,
    contributorAttributed: 0,
    verifiedFactsClaimed: 0,
  };
  const civicBridge: EteCivicBridgeSummary = input.civicBridge ?? {
    status: 'UNKNOWN',
    total: 0,
    queuedLocal: 0,
    blockedSanctuary: 0,
    observed: 0,
    divergent: 0,
    disconnected: 0,
    externalSendsExecuted: 0,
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
    actionGovernance,
    generationalMemory,
    civicBridge,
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
        ? 'ETE Generational House binds constitutional macro/micro/14D contracts, registered worker ecology, local SQLite consent lifecycle, runtime Sanctuary egress enforcement, read-only authorized Slice 4 resource visibility, Slice 5 human-approved action governance, Slice 6 contributor-attributed correctable generational memory (never treated as verified objective fact), and the consent-gated Macro-Micro Civic Outbox Bridge (transport=NONE) to the current House fold. Unobserved household physical sensing, runtime worker instances, and active leases remain UNKNOWN and physical execution stays NOT_EXECUTED.'
        : 'ETE Generational House Slice 1 binds constitutional macro/micro/14D contracts and registered worker ecology to the current House fold. Household sensing, persistent consent records, runtime worker instances, and active leases remain UNKNOWN until implemented and independently observed.',
  };
}

const TAPROOT_HOUSE_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const TAPROOT_DIGEST_PATTERN = /^[0-9a-f]{64}$/;

export interface EteTaprootAttestationInput {
  readonly version?: string;
  readonly status?: string;
  readonly eteDigest?: string | null;
  readonly houseBodySummary?: {
    readonly status?: string;
    readonly verifiedLimbs?: readonly string[];
    readonly unknownLimbs?: readonly string[];
    readonly bodyDigest?: string | null;
  } | null;
  readonly consentRegistryStatus?: string;
  readonly sanctuaryRuntime?: { readonly enforcement?: string } | null;
  readonly resourceVisibility?: { readonly status?: string } | null;
  readonly actionGovernance?: { readonly status?: string } | null;
  readonly generationalMemory?: { readonly status?: string } | null;
  readonly civicBridge?: { readonly status?: string } | null;
}

function taprootText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function sortedStrings(value: readonly string[] | undefined): string[] {
  return [...(value ?? [])].filter((entry) => typeof entry === 'string').sort();
}

/**
 * Attest one ETE house fold through the ΔVRØ taproot kernel.
 *
 * The verdict is about the fold record, never about the household: `VERIFIED`
 * means the projection below recomputes to the digest carried with it and the
 * declared expectation was met. It does not claim the house is healthy, that a
 * limb is deployed, or that anything was executed — the kernel always returns
 * `execution: NOT_EXECUTED`. A fold without a known house status or a 64-hex
 * fold digest halts at VERIFY as UNKNOWN instead of being attested.
 */
export function attestEteHouseThroughTaproot(
  summary: EteTaprootAttestationInput | null | undefined,
): TaprootVerdict {
  const record = summary && typeof summary === 'object' ? summary : null;
  const body = record?.houseBodySummary ?? null;
  const houseStatus = taprootText(body?.status, 'UNRECORDED').toUpperCase();
  const eteDigest = taprootText(record?.eteDigest, '').toLowerCase();
  const complete = TAPROOT_HOUSE_STATUSES.has(houseStatus) && TAPROOT_DIGEST_PATTERN.test(eteDigest);

  const projection = complete
    ? {
        version: taprootText(record?.version, 'UNRECORDED'),
        status: houseStatus,
        verifiedLimbs: sortedStrings(body?.verifiedLimbs),
        unknownLimbs: sortedStrings(body?.unknownLimbs),
        bodyDigest: typeof body?.bodyDigest === 'string' ? body.bodyDigest : null,
        consentRegistryStatus: taprootText(record?.consentRegistryStatus, 'UNKNOWN'),
        sanctuaryEnforcement: taprootText(record?.sanctuaryRuntime?.enforcement, 'UNKNOWN'),
        resourceStatus: taprootText(record?.resourceVisibility?.status, 'UNKNOWN'),
        actionStatus: taprootText(record?.actionGovernance?.status, 'UNKNOWN'),
        memoryStatus: taprootText(record?.generationalMemory?.status, 'UNKNOWN'),
        bridgeStatus: taprootText(record?.civicBridge?.status, 'UNKNOWN'),
        eteDigest,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `fold ${eteDigest.slice(0, 12)}… reports ${projection.status} with consent ${projection.consentRegistryStatus} and Sanctuary ${projection.sanctuaryEnforcement}`
    : 'the fold carries no known house status or fold digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ETE Generational House fold reports its own state without inventing limbs',
    observation: record
      ? { source: 'ete-house-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: sha256Hex(observed) } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ETE Generational House contract' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
