/**
 * Typed browser client for the ETE Generational House HTTP surface (Slices 1-7 & D13 SOUL gate).
 * Preserves fail-closed error codes and status verdicts without claiming physical control or verified truth.
 */

export type EteOrganId = 'flow' | 'delta' | 'vitality' | 'resonance' | 'origin';

export type EteConsentRecord = {
  id: string;
  participantId: string;
  role: string;
  guardianId?: string | null;
  scope: string;
  organIds: string[];
  purposeNote?: string | null;
  optIn: boolean;
  contributorAttributed?: boolean;
  ageSafeMinimalCollection?: boolean;
  retentionDays?: number;
  status: string;
  createdAt?: string;
};

export type EteSanctuaryAuditItem = {
  id: string;
  eventType?: string;
  route?: string | null;
  host?: string | null;
  actorId?: string | null;
  reason?: string | null;
  occurredAt?: string;
};

export type EteSanctuaryState = {
  enabled: boolean;
  enforcement: string;
  blockedAttemptsCount?: number;
  enforcedRoutesCount?: number;
  updatedBy?: string | null;
  updatedReason?: string | null;
  emergencyException?: {
    configured?: boolean;
    visible?: boolean;
    narrow?: boolean;
    auditable?: boolean;
    reason?: string;
  } | null;
};

export type EteResourceObservationItem = {
  id: string;
  consentId: string;
  participantId?: string;
  organId: string;
  resourceKey: string;
  sourceId: string;
  valueText: string;
  unit?: string | null;
  uncertainty: string;
  freshnessStatus: string;
  status: string;
  readOnly: boolean;
  physicalControl: string;
  observedAt?: string;
};

export type SoulPreflightResponse = {
  success?: boolean;
  status: string;
  execution: string;
  ledgerMutation: boolean;
  reasons?: string[];
};

export type OmiPrismVectorView = {
  id: string;
  axis: string;
  symbol: string;
  label: string;
  basis: number[];
  isolated: boolean;
  status: string;
  directive: string;
  vectorDigest: string;
};

export type OmiPrismLawResponse = {
  success: boolean;
  version: string;
  status: string;
  axiom: string;
  flipSwitch: boolean;
  execution: string;
  ledgerMutation: boolean;
  sanctuary?: EteSanctuaryState | null;
  selfCheck?: {
    status: string;
    kernelBasisCheck?: {
      imageOfR: null;
      imageOfZero: null;
      kerSupersetVerified: boolean;
    };
    dav?: { n4: number | null; n6: number | null; n8: number | null; verified: boolean };
    cases?: Array<{ id: string; expected: string; observed: string; matches: boolean }>;
  };
};

export type OmiPrismEvaluateResponse = {
  success: boolean;
  version: string;
  status: string;
  reason: string;
  reasonCode: string;
  flipSwitch: boolean;
  execution: string;
  externalNetworkSent: boolean;
  ledgerMutation: boolean;
  sanctuaryEnforcement: string;
  g0Projection?: {
    axiom: string;
    kernelBasisCheck?: { kerSupersetVerified: boolean };
    kernelAnnihilated?: { rCount: number; zeroCount: number; totalCount: number; redactedLabels: string[] };
    leakedProtectedKeys?: string[];
    violationDetected?: boolean;
  };
  orthogonality?: {
    vectorCount: number;
    pairwiseOrthogonal: boolean;
    interVectorEdges: number;
    crossTalk: boolean;
  };
  vectors?: OmiPrismVectorView[];
  dav?: { n4: number | null; n6: number | null; n8: number | null; verified: boolean };
  canopy?: { status: string; transport: string; externalNetworkSent: boolean };
  vr0Digest?: string | null;
  taproot?: { status: string; anchorDigest?: string | null } | null;
};

export type VroVaultEntryView = {
  id: string;
  sequence: number;
  timestamp: string;
  intent: string;
  expected: string;
  expectedDigest: string;
  observed: string | null;
  observedDigest: string | null;
  source: string | null;
  target: string;
  status: string;
  outboxState: string;
  transport: string;
  vr0Digest: string;
  vectorCount: number;
  g0AnnihilatedCount: number;
  prevHash: string;
  entryHash: string;
  reconciledAt: string | null;
};

export type VroVaultOverviewResponse = {
  success: boolean;
  version: string;
  status: string;
  flipSwitch: boolean;
  execution: string;
  externalNetworkSent: boolean;
  ledgerMutation: boolean;
  summary?: {
    total: number;
    stagedOnly: number;
    verified: number;
    divergent: number;
    unknown: number;
    externalSendsExecuted: number;
    chain?: { valid: boolean; total: number; tipHash: string | null; reason: string };
  };
  entries?: VroVaultEntryView[];
};

export type VroStageResponse = {
  success: boolean;
  version: string;
  accepted: boolean;
  status: string;
  outboxState: string;
  reasonCode: string;
  reason: string;
  flipSwitch: boolean;
  execution: string;
  transport: string;
  externalNetworkSent: boolean;
  entry: VroVaultEntryView | null;
};

export type VroReconcileResponse = {
  success: boolean;
  version: string;
  status: string;
  symmetry11_11: string;
  reasonCode: string;
  reason: string;
  expectedDigest: string;
  observedDigest: string | null;
  independentSource: boolean;
  execution: string;
  ledgerMutation: boolean;
  entry: VroVaultEntryView | null;
};

export type OmiWaveTriadView = {
  formula: string;
  spirit: { axis: string; transparentReceipts: number; truthBoundary: string };
  body: { axis: string; totalConservedFlow: number; middlemanSkim: number; peerToPeerShareRatio: number };
  soul: { axis: string; soulStart: number; soulEnd: number; deltaSoulNonNegative: boolean; voluntaryOnly: boolean };
};

export type OmiWaveSimulationResponse = {
  success: boolean;
  version: string;
  status: string;
  verified: boolean;
  deterministic: boolean;
  execution: string;
  externalPayments: string;
  transport: string;
  nodeCount: number;
  roundCount: number;
  totalConservedFlow: number;
  middlemanSkim: number;
  allRoundsConserved: boolean;
  allDerivativesNonNegative: boolean;
  triad?: OmiWaveTriadView;
  simulationDigest: string;
  simulationBoundary: string;
};

export type FourBeatOmiWaveResponse = {
  success: boolean;
  version: string;
  contract: string;
  oneLineTruth: string;
  status: string;
  verified: boolean;
  execution: string;
  flipSwitch: boolean;
  transport: string;
  externalPayments: string;
  ledgerMutation: boolean;
  reasonCode: string;
  reason: string;
  sparkDigest: string | null;
  orthogonalityEdges: number;
  triad: OmiWaveTriadView | null;
  beats: Array<{
    beat: number;
    id: string;
    symbol: string;
    title: string;
    status: string;
    summary: string;
  }>;
  stagedEntry?: VroVaultEntryView | null;
  globalScaleBoundary: string;
};

export type BiomimeticWaterResponse = {
  success: boolean;
  version: string;
  checksum: string;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  reasonCode: string;
  reason: string;
  flipSwitch: boolean;
  execution: string;
  externalPayments: string;
  ledgerMutation: boolean;
  intent: string;
  nautilus: {
    formula: string;
    phase_t: number;
    ease: number;
    stage: string;
    interpretation: string;
  };
  octopusArms: Array<{
    arm: number;
    channel: string;
    role: string;
    status: string;
    digestPrefix: string;
  }>;
  dolphinPod: {
    echoMatchesSource: boolean | null;
    web3000Online: boolean | null;
    api5000Online: boolean | null;
    companion8088Online: boolean | null;
    dav8Checksum: number | null;
  };
  abundance888Hz: {
    active: boolean;
    frequencyHz: number;
    layers: string[];
    externalPayments: string;
  };
  anglerfishHadal?: {
    status: string;
    ollama11434Online: boolean | null;
    hadalMode: string;
    models: string[];
  };
  coralReef?: {
    status: string;
    entriesTotal: number | null;
    verifiedCount: number | null;
    chainValid: boolean | null;
    tipPrefix: string | null;
  };
  jellyfishRecovery?: {
    status: string;
    rollbackReady: boolean;
    checkpointId: string | null;
    checkpointSequence: number | null;
    checkpointHashPrefix: string | null;
  };
  whaleBackbone?: {
    status: string;
    frequencyHz: number;
    dav8Checksum: number | null;
    coralTipPrefix: string | null;
  };
  animalStatuses?: Array<{
    id: string;
    animal: string;
    principle: string;
    status: string;
    detail: string;
  }>;
  waterPhysics?: Array<{
    id: string;
    metric: string;
    law: string;
  }>;
  coralStagedEntry?: VroVaultEntryView | null;
  receipt: {
    entity: string;
    biomimetic_organ: string;
    status: string;
    water_state: string;
    phase_t: string;
    evidence_hash: string;
    action: string;
    next_delta: string;
  };
  evidenceBoundary: string;
};

export type OmiSoulBridgeResponse = {
  success: boolean;
  version: string;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  reasonCode: string;
  reason: string;
  flipSwitch: boolean;
  execution: string;
  ledgerMutation: boolean;
  soulBoundaryStatus: 'UNKNOWN';
  soulVector: {
    dimension: string;
    axis: string;
    holder: string;
    status: string;
    omi: { perfection: string; done: boolean };
    infinitePossibility: { holder: string; agentClaim: string; epistemic: string };
    agents: Array<{
      id: string;
      instruction: string;
      realization: string;
      execution: string;
    }>;
    execution: string;
    ledgerMutation: boolean;
    boundary: string;
  };
  claimAdmission: {
    status: string;
    reason: string;
    agentId: string | null;
    holder: string;
    done: boolean;
    execution: string;
  } | null;
  notionSoulAi: {
    rolesCount: number;
    roomsCount: number;
    externalConnectorAuth: string;
    connectorAuthVerified: boolean;
  };
  biomimetic: BiomimeticWaterResponse;
  bridgeDigest: string;
  nextDelta: string;
  boundary: string;
};

export type HouseTotalFlowResponse = {
  success: boolean;
  version: string;
  status: string;
  wallClockMs: number;
  flowId?: string;
  source?: string;
  intent: string;
  flipSwitch: boolean;
  execution: string;
  externalNetworkSent: boolean;
  ledgerMutation: boolean;
  asyncLanes?: {
    presence?: { status?: string; activePortsCount?: number; totalPorts?: number };
    localBrain?: { status?: string; model?: string; modelPresent?: boolean | null };
    companion?: { status?: string; verified?: boolean; companionOnline?: boolean };
    pc?: {
      status?: string;
      kind?: string;
      relativePath?: string;
      repoName?: string;
      totalEntries?: number | null;
      contentHash?: string | null;
      code?: string;
      message?: string;
    } | null;
    browse?: { status?: string; url?: string; title?: string; httpStatus?: number; code?: string } | null;
  };
  g0Prism?: OmiPrismEvaluateResponse;
  biomimetic?: BiomimeticWaterResponse | null;
  omiSoul?: OmiSoulBridgeResponse | null;
  brain?: {
    status: string;
    engine: string;
    provenance: string;
    output: string | null;
    evidenceHash: string | null;
    error?: string | null;
  };
  vaultEntry?: VroVaultEntryView | null;
  canopy?: { status: string; transport: string; externalNetworkSent: boolean };
};

export type HouseTotalFlowHistoryEntry = {
  id: string;
  source: string;
  intent: string;
  status: string;
  wallClockMs: number;
  portsActive: number;
  portsTotal: number;
  brainStatus: string;
  brainEngine: string;
  vaultEntryId: string | null;
  browseUrl: string | null;
  pcPath: string | null;
  evidenceHashPrefix: string | null;
  observedAt: string;
};

export type HouseFlowHistoryResponse = {
  success?: boolean;
  count?: number;
  flows?: HouseTotalFlowHistoryEntry[];
  execution?: string;
};

export type PcBrowseResponse = {
  success?: boolean;
  kind?: 'directory' | 'file';
  relativePath?: string;
  totalEntries?: number;
  omittedProtectedCount?: number;
  contentHash?: string;
  preview?: string | null;
  g0Filter?: string;
  execution?: string;
  machine?: {
    platform: string;
    arch: string;
    nodeVersion: string;
    repoName: string;
    dockerComposeLocalBrain: boolean;
    apiDistBuilt: boolean;
    companionScript: boolean;
    ollamaCli: string | null;
    dockerCli: string | null;
  };
  entries?: Array<{
    name: string;
    path: string;
    type: 'file' | 'directory';
    sizeBytes: number | null;
  }>;
};

export type FourPillarCompressResponse = {
  success?: boolean;
  version?: string;
  status?: string;
  intent?: string;
  execution?: string;
  ledgerMutation?: boolean;
  summaryDigest?: string;
  matrix?: {
    notation: string;
    capacity: number;
    records: number;
    filled: number;
    roundTripStatus: string;
    compressionDigest: string | null;
  };
  pillars?: {
    meaning?: {
      waveCount: number;
      outwardRingSize: number;
      outwardStatus: string;
      outwardDigest: string | null;
      waterSkillsCount: number;
      waterStatus: string;
    };
    omiSouls?: {
      axiom: string;
      g0Status: string;
      vectorCount: number;
      vaultEntriesCount: number | null;
    };
    notionSoulAi?: {
      holder: string;
      axis: string;
      externalConnectorAuth: string;
      connectorAuthVerified: boolean;
      rolesCount: number;
      roomsCount: number;
      agentMirrorsCount: number;
    };
    oceanicos?: {
      portsSummary: string;
      dockerDaemonStatus: string;
    };
  };
  compression?: Record<string, unknown> | null;
  upgrade?: {
    phase: string;
    execution: string;
    authority: string;
    nextExpansionDelta: string;
  };
};

export type FourPillarExpandResponse = {
  success?: boolean;
  status?: string;
  execution?: string;
  ledgerMutation?: boolean;
  digest?: string;
  digestMatches?: boolean;
  count?: number;
  grouped?: {
    pillars?: Array<{ id: string; name: string; status: string }>;
    conversationWaves?: Array<{ id: string; name: string; status: string }>;
    soulAgents?: Array<{ id: string; name: string; status: string }>;
  };
  nextExpansionDelta?: string;
};

export type EteActionItem = {
  id: string;
  consentId: string;
  organId: string;
  resourceId?: string | null;
  deviceId: string;
  capability: string;
  requestedScope: string;
  hazardClass: string;
  proposedMagnitude: number;
  minMagnitude: number;
  maxMagnitude: number;
  executionMode: string;
  lifecycleStatus: string;
  safetyStatus?: string;
  safetyReason?: string;
  soulPreflightStatus?: string;
  proposedBy: string;
  approvedBy?: string | null;
  runOutcome?: string | null;
  runDetail?: string | null;
  recoveryNote?: string | null;
  physicalControl: string;
};

export type EteMemoryItem = {
  id: string;
  consentId: string;
  organId: string;
  kind: string;
  claimType?: string;
  contributorId: string;
  title: string;
  contentText: string;
  contextNote: string;
  epistemicStatus: string;
  version: number;
  lifecycleStatus: string;
  verifiedFact: boolean;
  physicalControl: string;
};

export type EteCivicExchangeItem = {
  id: string;
  consentId: string;
  organId: string;
  resourceCategory: string;
  need: string;
  affectedScope: string;
  purpose: string;
  recipient: string;
  retentionDays: number;
  revocationPath: string;
  minimizedPayload: string;
  dataMinimized: boolean;
  soulPreflightStatus: string;
  sanctuaryStatus: string;
  dispatchStatus: string;
  transport: string;
  externalNetworkSent: boolean;
  expectedOutcome?: string | null;
  observedOutcome?: string | null;
  observationSource?: string | null;
  disconnectedReason?: string | null;
  physicalControl: string;
};

export type EteHouseOverviewPayload = {
  success?: boolean;
  status?: string;
  householdTelemetry?: string;
  sanctuaryRuntime?: EteSanctuaryState | null;
  resourceVisibility?: {
    status?: string;
    total?: number;
    fresh?: number;
    stale?: number;
    divergent?: number;
  } | null;
  actionGovernance?: {
    status?: string;
    total?: number;
    proposed?: number;
    approved?: number;
    recovered?: number;
  } | null;
  generationalMemory?: {
    status?: string;
    total?: number;
    active?: number;
    corrected?: number;
    verifiedFactsClaimed?: number;
  } | null;
  civicBridge?: {
    status?: string;
    total?: number;
    queuedLocal?: number;
    observed?: number;
    blockedSanctuary?: number;
    externalSendsExecuted?: number;
  } | null;
  physicalControl?: string;
  taproot?: {
    status?: string;
    execution?: string;
    halt?: string | null;
    anchorDigest?: string | null;
    boundary?: string;
  } | null;
};

export type EteApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; detail: string; data: Record<string, unknown> | null };

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export function eteApiPath(path: string): string {
  return `${API_BASE_URL}${path}`;
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Issues a JSON HTTP request to an ETE route and preserves non-2xx verdicts
 * (403 Sanctuary/self-consent, 422 DIVERGENT, 501 unattached driver, 503 UNKNOWN).
 */
export async function requestEteJson<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {},
): Promise<EteApiResult<T>> {
  if (typeof fetch !== 'function') {
    return {
      ok: false,
      status: 0,
      error: 'FETCH_UNAVAILABLE',
      detail: 'Browser fetch runtime is unavailable.',
      data: null,
    };
  }

  try {
    const method = options.method ?? 'GET';
    const response = await fetch(eteApiPath(path), {
      method,
      headers: {
        accept: 'application/json',
        ...(options.body ? { 'content-type': 'application/json' } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });

    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }

    const record = asObject(parsed);
    if (!response.ok) {
      const reasons = Array.isArray(record?.reasons)
        ? record.reasons.filter((r): r is string => typeof r === 'string').join(', ')
        : '';
      const error =
        (typeof record?.error === 'string' && record.error) ||
        (typeof record?.status === 'string' && record.status) ||
        `HTTP_${response.status}`;
      const detail =
        (typeof record?.detail === 'string' && record.detail) ||
        (typeof record?.reason === 'string' && record.reason) ||
        reasons ||
        `HTTP ${response.status}`;
      return { ok: false, status: response.status, error, detail, data: record };
    }

    return { ok: true, status: response.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: 'NETWORK_ERROR',
      detail: err instanceof Error ? err.message : 'Request failed.',
      data: null,
    };
  }
}

export function eteQuery(params: Record<string, string>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value.trim()) sp.set(key, value.trim());
  }
  const encoded = sp.toString();
  return encoded ? `?${encoded}` : '';
}
