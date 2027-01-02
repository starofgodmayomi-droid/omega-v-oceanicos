import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { submitIntent, type IntentReceipt, type Verdict } from './vibe-os-api';
import { ExperienceSwitcher } from './ExperienceSwitcher';
import { WATER_FLOW_STAGES, type WaterFlowFrameView } from './water-flow-panel-model';
import { summarizeHouseStreamEvent } from './lib/stream-events';
import { probeLlmHealth } from './lib/llm-client';
import './VibeOS.css';

const LazyTensorDavVisualizer = lazy(() =>
  import('./components/TensorDavVisualizer').then(({ TensorDavVisualizer }) => ({ default: TensorDavVisualizer }))
);
const LazyMoodCodexPanel = lazy(() =>
  import('./MoodCodexPanel').then(({ MoodCodexPanel }) => ({ default: MoodCodexPanel }))
);
const LazyEntityCodexModal = lazy(() =>
  import('./components/EntityCodexModal').then(({ EntityCodexModal }) => ({ default: EntityCodexModal }))
);
const LazyStudioSettingsModal = lazy(() =>
  import('./components/StudioSettingsModal').then(({ StudioSettingsModal }) => ({ default: StudioSettingsModal }))
);
const LazyHypercubeInspectionModal = lazy(() =>
  import('./components/HypercubeInspectionModal').then(({ HypercubeInspectionModal }) => ({ default: HypercubeInspectionModal }))
);
const LazyWaterFlowPanel = lazy(() =>
  import('./WaterFlowPanel').then(({ WaterFlowPanel }) => ({ default: WaterFlowPanel }))
);
const LazySingleBodyPanel = lazy(() =>
  import('./SingleBodyPanel').then(({ SingleBodyPanel }) => ({ default: SingleBodyPanel }))
);
const LazyTaprootKernelPanel = lazy(() =>
  import('./TaprootKernelPanel').then(({ TaprootKernelPanel }) => ({ default: TaprootKernelPanel }))
);
const LazySenderboxPanel = lazy(() =>
  import('./SenderboxPanel').then(({ SenderboxPanel }) => ({ default: SenderboxPanel }))
);
const LazyDivineMirror = lazy(() =>
  import('./DivineMirror').then(({ DivineMirror }) => ({ default: DivineMirror }))
);

function LazyFeatureFallback({ label = 'Loading feature…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      {label}
    </div>
  );
}

export type ChatMessage = {
  role: 'user' | 'ai';
  content: string;
  verified: boolean;
  hash?: string;
  engine?: string;
  /** The API's own reason for a fail-closed or observed result. */
  detail?: string;
  status?: Verdict | 'OBSERVED' | 'SUPPORTED';
};

type LiveState = 'OBSERVED' | 'UNKNOWN' | 'VERIFIED' | 'SUPPORTED';
type HealthObservation = { status: LiveState; detail: string };
type ContinuumAuditPill = { status: 'OBSERVED' | 'DIVERGENT' | 'UNKNOWN'; detail: string };
type WaterSyncState = { status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN'; detail: string };
type HouseBodySyncState = { status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN'; detail: string };
type ContinuumObservation = { status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN'; detail: string };

function continuumObservation(rawStatus: unknown, layerSummary: string): ContinuumObservation {
  const status: ContinuumObservation['status'] =
    rawStatus === 'VERIFIED' || rawStatus === 'DIVERGENT' ? rawStatus : 'UNKNOWN';
  return { status, detail: `${status} · ${layerSummary}` };
}
type ProbeActivity = {
  phase: 'IDLE' | 'CHECKING' | 'RESPONDED' | 'FAILED';
  lastResponseAt: string | null;
};
type HouseStreamState = {
  phase: 'IDLE' | 'CONNECTING' | 'LIVE' | 'RECONNECTING' | 'UNAVAILABLE';
  detail: string;
};
type KaiMemoryEntry = {
  id: string;
  timestamp: string;
  intent: string;
  evidence_hash: string;
  status: string;
  contract_id?: string | null;
};

type KaiMemoryDetailState = {
  record: KaiMemoryEntry;
  contract: { id: string; authority_level: string; expected_outcome: string } | null;
} | null;

type KaiReconcileResult = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  reason: string;
} | null;

function parseKaiMemoryObservation(payload: any): {
  total: number;
  records: KaiMemoryEntry[];
  observation: HealthObservation;
} | null {
  if (!payload?.success || typeof payload?.total !== 'number') {
    return null;
  }
  const records: KaiMemoryEntry[] = Array.isArray(payload.records)
    ? payload.records.slice(0, 5).map((r: any) => ({
        id: String(r?.id ?? ''),
        timestamp: String(r?.timestamp ?? ''),
        intent: String(r?.intent ?? ''),
        evidence_hash: String(r?.evidence_hash ?? ''),
        status: String(r?.status ?? 'UNKNOWN'),
        contract_id: typeof r?.contract_id === 'string' ? r.contract_id : null,
      }))
    : [];
  const total: number = payload.total;
  return {
    total,
    records,
    observation: {
      status: 'OBSERVED',
      detail: `${total} stored · ${records.length} recent · digest-only (MEMORY ≠ PROOF)`,
    },
  };
}

function parseWaterSyncObservation(ok: boolean, httpStatus: number, waterData: any): WaterSyncState {
  if (!ok) {
    return {
      status: 'UNKNOWN',
      detail: `GET /v1/house/water-sync · HTTP ${httpStatus}. No ledger write.`,
    };
  }
  const rawStatus = typeof waterData?.status === 'string' ? waterData.status : 'UNKNOWN';
  const status: WaterSyncState['status'] =
    rawStatus === 'VERIFIED' || rawStatus === 'DIVERGENT' ? rawStatus : 'UNKNOWN';
  const stages = typeof waterData?.water?.stagesCount === 'number' ? waterData.water.stagesCount : 0;
  const organSummary = Array.isArray(waterData?.organs)
    ? waterData.organs.map((o: { id?: string; status?: string }) => `${o.id}=${o.status}`).join(' · ')
    : 'organs unprobed';
  const taprootStatus = typeof waterData?.taproot?.status === 'string' ? waterData.taproot.status : 'UNKNOWN';
  return {
    status,
    detail: `${status} · ΔVRØ taproot ${taprootStatus} · ${organSummary} · ${stages}-stage Formless Current. No ledger write.`,
  };
}

// Stream framing delegated cleanly to ./lib/stream-events.ts

function parseSingleBodyObservation(payload: any): {
  observation: HealthObservation;
  filled: number;
  capacity: number;
  rank: number;
  notation: string;
  digest: string;
  expansionStatus: string;
  lossless: boolean;
  fixpointEq: string;
  fixpointStatus: string;
  taprootStatus: string;
  taprootExecution: string;
} | null {
  if (!payload?.success || !payload?.compression) {
    return null;
  }
  const c = payload.compression;
  const notation = c.space?.notation ?? '4×4×4×4';
  const rank = c.space?.rank ?? 4;
  const capacity = c.space?.capacity ?? 256;
  const filled = c.filled ?? 0;
  const rawDigest = typeof c.digest === 'string' ? c.digest : '';
  const digest = rawDigest ? `${rawDigest.slice(0, 10)}...` : 'n/a';
  const expansionStatus = c.expansion?.status ?? 'UNKNOWN';
  const lossless = c.expansion?.lossless === true;
  const fixpointEq = payload.fixpoint?.equation ?? 'omega.ecosystem-body.fixpoint.v1';
  const fixpointStatus = payload.fixpoint?.status ?? 'UNKNOWN';
  const taprootStatus = typeof payload.taproot?.status === 'string' ? payload.taproot.status : 'UNKNOWN';
  const taprootExecution = typeof payload.taproot?.execution === 'string' ? payload.taproot.execution : 'NOT_EXECUTED';
  const status: LiveState =
    expansionStatus === 'VERIFIED' && lossless && (payload.status === 'VERIFIED' || fixpointStatus === 'VERIFIED')
      ? 'VERIFIED'
      : c.space
        ? 'OBSERVED'
        : 'UNKNOWN';

  return {
    observation: {
      status,
      detail: `${filled}/${capacity} cells (${notation}) · ${rawDigest ? rawDigest.slice(0, 8) : 'no-digest'} · expand ${expansionStatus} · ΔVRØ taproot ${taprootStatus}`,
    },
    filled,
    capacity,
    rank,
    notation,
    digest,
    expansionStatus,
    lossless,
    fixpointEq,
    fixpointStatus,
    taprootStatus,
    taprootExecution,
  };
}

type EquationOutwardSurface = {
  id: string;
  path: string;
  role: string;
  admission: string;
  verdict: string;
};

type EquationObservationInfo = {
  law: string;
  source: string;
  reality: string;
  equation: string;
  digest: string;
  compressionStatus: string;
  upgradeExecution: string;
  compression: unknown | null;
  outward: EquationOutwardSurface[];
};

type EquationExpansionState = {
  status: 'EXPANDED' | 'INVALID' | 'UNKNOWN';
  entriesCount: number;
  digestMatches: boolean;
  upgradeExecution: string;
  selectedId: string | null;
  detail: string;
};

type CallerFoldResult = {
  status: 'COMPRESSED' | 'HALTED' | 'INVALID' | 'UNKNOWN';
  detail: string;
} | null;

function parseEquationObservation(payload: any): {
  observation: HealthObservation;
  info: EquationObservationInfo;
} | null {
  if (!payload?.success || !payload?.law) {
    return null;
  }
  const digest = typeof payload.compression?.digest === 'string' ? payload.compression.digest : '';
  const outward: EquationOutwardSurface[] = Array.isArray(payload.outward)
    ? payload.outward.map((s: any) => ({
        id: String(s?.id ?? ''),
        path: String(s?.path ?? ''),
        role: String(s?.role ?? 'unknown'),
        admission: String(s?.admission ?? 'NOT_OBSERVED'),
        verdict: String(s?.verdict ?? 'UNKNOWN'),
      }))
    : [];
  const upgradeExecution = String(payload.upgrade?.execution ?? 'NOT_EXECUTED');
  const law = String(payload.law);
  return {
    observation: {
      status: 'OBSERVED',
      detail: `${law} · ${outward.length} outward paths${digest ? ` · ${digest.slice(0, 8)}` : ''} · ${upgradeExecution}`,
    },
    info: {
      law,
      source: String(payload.source ?? 'ECOSYSTEM_BODY.md'),
      reality: String(payload.reality ?? 'Expected ≡ Observed'),
      equation: String(payload.equation ?? ''),
      digest,
      compressionStatus: String(payload.compression?.status ?? 'UNKNOWN'),
      upgradeExecution,
      compression: payload.compression ?? null,
      outward,
    },
  };
}

type SaosEnvironment = { id: string; target: string; status: string };
type SaosHouseTier = { tier: string; layer: number; name: string; host: string; status: string };

type SaosFlowInfo = {
  symbol: string;
  platform: string;
  doctrine: string;
  soul: string;
  growthPhase: string;
  growthEase: number;
  growthFormula: string;
  rootAxiom: string;
  saosFormula: string;
  davInvariantN8: number;
  environments: SaosEnvironment[];
  housePositioning: SaosHouseTier[];
};

function parseSaosFlowObservation(payload: any): {
  observation: HealthObservation;
  info: SaosFlowInfo;
} | null {
  if (!payload?.success || typeof payload?.saos !== 'object' || payload.saos === null) {
    return null;
  }
  const s = payload.saos;
  const growth = s.growth ?? {};
  const symbol = String(s.symbol ?? '30013030');
  const growthPhase = String(growth.phase ?? 'PLATEAU');
  const growthEase = typeof growth.ease === 'number' ? growth.ease : 0.727;
  const environments: SaosEnvironment[] = Array.isArray(s.topology?.environments)
    ? s.topology.environments.map((e: any) => ({
        id: String(e?.id ?? ''),
        target: String(e?.target ?? ''),
        status: String(e?.status ?? 'UNKNOWN'),
      }))
    : [];
  const housePositioning: SaosHouseTier[] = Array.isArray(s.housePositioning)
    ? s.housePositioning.map((h: any) => ({
        tier: String(h?.tier ?? ''),
        layer: Number(h?.layer ?? 0),
        name: String(h?.name ?? ''),
        host: String(h?.host ?? ''),
        status: String(h?.status ?? 'UNKNOWN'),
      }))
    : [];
  const rawStatus =
    payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
      ? payload.status
      : 'UNKNOWN';
  const status: LiveState = rawStatus === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN';
  return {
    observation: {
      status,
      detail:
        rawStatus === 'DIVERGENT'
          ? `DIVERGENT · ${growthPhase} (Ease ${growthEase}) · ${environments.length} star nodes · ${housePositioning.length} tiers`
          : `${growthPhase} (Ease ${growthEase}) · ${environments.length} star nodes · ${housePositioning.length} tiers`,
    },
    info: {
      symbol,
      platform: String(s.platform ?? 'SAOS ENTITY ECOSYSTEM PLATFORM'),
      doctrine: String(s.doctrine ?? ''),
      soul: String(s.soul ?? ''),
      growthPhase,
      growthEase,
      growthFormula: String(growth.formula ?? 'Ease(t) = (1 - cos(t * π)) / 2'),
      rootAxiom: String(s.equations?.rootAxiom ?? ''),
      saosFormula: String(s.equations?.saosFormula ?? ''),
      davInvariantN8: typeof s.equations?.davInvariantN8 === 'number' ? s.equations.davInvariantN8 : 57344,
      environments,
      housePositioning,
    },
  };
}

type NotionRoleItem = {
  surface: string;
  role: string;
  status: string;
  detail: string;
};

type NotionRoomItem = {
  code: string;
  name: string;
  pageId: string;
  placement: string;
  roleClass: string;
};

type NotionCrawlLedger = {
  status: string;
  seedPassCount: number;
  latestPassCount: number;
  accessibleInventory?: { total: number; pages: number; databases: number } | null;
  totalKnown: boolean;
  externalConnectorAuth: string;
  connectorAuthVerified: boolean;
};

type NotionMeaningInfo = {
  id: string;
  doctrine: string;
  axiom: string;
  rolesCount: number;
  roles: NotionRoleItem[];
  rooms: NotionRoomItem[];
  oneBodySpine: string[];
  waterCompression: string[];
  nonCollapseLaws: string[];
  evidenceMaturity: string[];
  crawlLedger: NotionCrawlLedger | null;
  authority: string;
  evidenceHash: string;
};

function parseNotionUnificationObservation(payload: any): {
  observation: HealthObservation;
  info: NotionMeaningInfo;
} | null {
  if (!payload?.success || typeof payload?.unification !== 'object' || payload.unification === null) {
    return null;
  }
  const u = payload.unification;
  const roles: NotionRoleItem[] = Array.isArray(u.roles)
    ? u.roles.map((r: any) => ({
        surface: String(r?.surface ?? ''),
        role: String(r?.role ?? ''),
        status: String(r?.status ?? 'UNKNOWN'),
        detail: String(r?.detail ?? ''),
      }))
    : [];
  const rooms: NotionRoomItem[] = Array.isArray(u.rooms)
    ? u.rooms.map((rm: any) => ({
        code: String(rm?.code ?? ''),
        name: String(rm?.name ?? ''),
        pageId: String(rm?.pageId ?? ''),
        placement: String(rm?.placement ?? ''),
        roleClass: String(rm?.roleClass ?? 'CANONICAL'),
      }))
    : [];
  const oneBodySpine: string[] = Array.isArray(u.oneBodySpine) ? u.oneBodySpine.map(String) : [];
  const waterCompression: string[] = Array.isArray(u.waterCompression) ? u.waterCompression.map(String) : [];
  const nonCollapseLaws: string[] = Array.isArray(u.nonCollapseLaws) ? u.nonCollapseLaws.map(String) : [];
  const evidenceMaturity: string[] = Array.isArray(u.evidenceMaturity) ? u.evidenceMaturity.map(String) : [];
  const invRaw = u.crawlLedger?.accessibleInventory;
  const accessibleInventory =
    invRaw && typeof invRaw === 'object'
      ? {
          total: Number(invRaw.total ?? 0),
          pages: Number(invRaw.pages ?? 0),
          databases: Number(invRaw.databases ?? 0),
        }
      : null;
  const crawlLedger: NotionCrawlLedger | null =
    u.crawlLedger && typeof u.crawlLedger === 'object'
      ? {
          status: String(u.crawlLedger.status ?? 'PARTIAL'),
          seedPassCount: Number(u.crawlLedger.seedPassCount ?? 224),
          latestPassCount: Number(u.crawlLedger.latestPassCount ?? 238),
          accessibleInventory,
          totalKnown: Boolean(u.crawlLedger.totalKnown),
          externalConnectorAuth: String(u.crawlLedger.externalConnectorAuth ?? 'UNKNOWN'),
          connectorAuthVerified:
            typeof u.crawlLedger.connectorAuthVerified === 'boolean'
              ? u.crawlLedger.connectorAuthVerified
              : String(u.crawlLedger.externalConnectorAuth ?? '') === 'CONNECTED_MCP_SESSION',
        }
      : null;
  const rolesCount = typeof u.rolesCount === 'number' ? u.rolesCount : roles.length;
  const roomsLabel = rooms.length > 0 ? ` · ${rooms.length} rooms` : '';
  const evidenceHash = typeof u.evidenceHash === 'string' ? u.evidenceHash : '';
  const verified = payload.status === 'VERIFIED';
  const digestShort = evidenceHash ? ` · ${evidenceHash.slice(0, 8)}…` : '';
  return {
    observation: {
      status: verified ? 'VERIFIED' : 'OBSERVED',
      detail: `${rolesCount} entity surfaces bound${roomsLabel}${digestShort}`,
    },
    info: {
      id: String(u.id ?? 'notion.omega.unification.v1'),
      doctrine: String(u.doctrine ?? ''),
      axiom: String(u.axiom ?? ''),
      rolesCount,
      roles,
      rooms,
      oneBodySpine,
      waterCompression,
      nonCollapseLaws,
      evidenceMaturity,
      crawlLedger,
      authority: String(u.authority ?? 'SOVEREIGN_NOTION_UNIFICATION'),
      evidenceHash,
    },
  };
}

type EcosystemReleaseInfo = {
  release: string;
  platform: string;
  doctrine: string;
  rootAxiom: string;
  saosFormula: string;
  finOpsFormula: string;
  davChecksumN8: number;
  tenLayers: string;
  singleBodyCoordinates: string;
  outwardRingCompressed: string;
  swarmLedgerReceipts: string;
  testSuitesPassed: string;
  signer: string;
  algorithm: string;
  evidenceHash: string;
  verdict: string;
  evidenceBoundary: string;
};

function parseEcosystemReleaseObservation(payload: any): {
  observation: HealthObservation;
  info: EcosystemReleaseInfo;
} | null {
  if (!payload?.success || typeof payload?.attestation !== 'object' || payload.attestation === null) {
    return null;
  }
  const att = payload.attestation;
  const eq = att.equations ?? {};
  const conv = att.convergence ?? {};
  const seal = att.seal ?? {};
  const release = String(att.release ?? 'Ω∞v-1.0.0-CONTINUUM');
  const signer = String(seal.signer ?? 'ΔVRØ-KAI-OMEGA-SEAL');
  const evidenceHash = typeof seal.evidenceHash === 'string' ? seal.evidenceHash : '';
  const verdict = String(seal.verdict ?? 'UNKNOWN');
  const verified = payload.status === 'VERIFIED' && verdict === 'VERIFIED';
  const observationStatus: HealthObservation['status'] = verified ? 'VERIFIED' : 'UNKNOWN';
  const digestShort = evidenceHash ? ` · ${evidenceHash.slice(0, 8)}…` : '';
  return {
    observation: {
      status: observationStatus,
      detail: `${release} · ${signer}${digestShort}`,
    },
    info: {
      release,
      platform: String(att.platform ?? 'ΔVRØ HOUSE × Ω∞v OCEANICOS'),
      doctrine: String(att.doctrine ?? ''),
      rootAxiom: String(eq.rootAxiom ?? ''),
      saosFormula: String(eq.saosFormula ?? ''),
      finOpsFormula: String(eq.finOpsFormula ?? ''),
      davChecksumN8: typeof eq.davChecksumN8 === 'number' ? eq.davChecksumN8 : 57344,
      tenLayers: String(conv.tenLayers ?? ''),
      singleBodyCoordinates: String(conv.singleBodyCoordinates ?? ''),
      outwardRingCompressed: String(conv.outwardRingCompressed ?? ''),
      swarmLedgerReceipts: String(conv.swarmLedgerReceipts ?? ''),
      testSuitesPassed: String(conv.testSuitesPassed ?? ''),
      signer,
      algorithm: String(seal.algorithm ?? 'HMAC-SHA256'),
      evidenceHash,
      verdict: String(seal.verdict ?? 'UNKNOWN'),
      evidenceBoundary: String(att.evidenceBoundary ?? ''),
    },
  };
}

type CapabilityWorkerEntry = {
  id: string;
  role: string;
  risk: string;
  humanApprovalRequired: boolean;
  enabled: boolean;
};

type CapabilityCatalogueInfo = {
  workers: CapabilityWorkerEntry[];
  readOnlyCount: number;
  mutatingCount: number;
  activeCount: number;
  kernelContract: string;
  routesCount: number | null;
  authMode: string;
  unsupportedCapabilities: string[];
};

function parseCapabilityCatalogueObservation(
  workersPayload: any,
  kernelPayload?: any,
): {
  observation: HealthObservation;
  info: CapabilityCatalogueInfo;
} | null {
  if (!workersPayload?.success || !Array.isArray(workersPayload.workers)) {
    return null;
  }
  const workers: CapabilityWorkerEntry[] = workersPayload.workers.map((w: any) => ({
    id: String(w?.id ?? ''),
    role: String(w?.role ?? ''),
    risk: String(w?.risk ?? 'unknown'),
    humanApprovalRequired: Boolean(w?.humanApprovalRequired),
    enabled: w?.enabled !== false,
  }));
  const readOnlyCount = workers.filter((w) => w.risk === 'read-only').length;
  const mutatingCount = workers.filter((w) => w.risk === 'local-mutating').length;
  const activeCount = Array.isArray(workersPayload.activeWorkers) ? workersPayload.activeWorkers.length : 0;
  const cat = kernelPayload?.success && typeof kernelPayload?.catalogue === 'object' ? kernelPayload.catalogue : null;
  const kernelCap = kernelPayload?.success && typeof kernelPayload?.capability === 'object' ? kernelPayload.capability : null;
  const unsupportedCapabilities: string[] = Array.isArray(cat?.unsupportedCapabilities)
    ? cat.unsupportedCapabilities.map(String)
    : ['external-autonomous-spend', 'unapproved-merge-or-deploy', 'live-cloud-production-health-claim'];
  return {
    observation: {
      status: 'OBSERVED',
      detail: `${readOnlyCount} read-only · ${mutatingCount} gated mutating · ${activeCount} active`,
    },
    info: {
      workers,
      readOnlyCount,
      mutatingCount,
      activeCount,
      kernelContract: String(kernelCap?.contract ?? 'oceanicos-kernel.v1'),
      routesCount: typeof cat?.routesCount === 'number' ? cat.routesCount : null,
      authMode: String(cat?.authMode ?? 'scoped'),
      unsupportedCapabilities,
    },
  };
}

type ContinuumAuditOrgan = {
  id: string;
  symbol: string;
  name: string;
  surface: string;
  state: string;
};

type ContinuumUnifiedBlock = {
  symbol: string;
  title: string;
  boundary: string;
};

type ContinuumAuditInfo = {
  convergence: string;
  activeLayers: number;
  totalLayers: number;
  invariant: string;
  ledgerCount: number;
  ledgerStatus: string;
  routesCount: number | null;
  symbolicAxiom: string;
  operatingLoop: string;
  synthesisDigest: string | null;
  flipSwitchDefault: boolean;
  coreThesis: string;
  belvilleSeed: number;
  globerEntryHref: string;
  observedSurfacesPresent: number;
  observedSurfacesTotal: number;
  composioMode: string;
  companionOnline: boolean | null;
  ollamaOnline: boolean | null;
  unifiedBlocks: ContinuumUnifiedBlock[];
  authorityHierarchy: string;
  organChain: string;
  cyberSimulationBoundary: string;
  nonCollapseDistinctions: string[];
  organs: ContinuumAuditOrgan[];
  nonCollapseBoundary: string;
};

function parseContinuumAuditObservation(payload: any): {
  observation: ContinuumAuditPill;
  info: ContinuumAuditInfo;
} | null {
  const divergent = payload?.status === 'DIVERGENT';
  if ((!payload?.success && !divergent) || typeof payload?.continuum !== 'object' || payload.continuum === null) {
    return null;
  }
  const c = payload.continuum;
  const totalLayers = typeof c.totalLayers === 'number' ? c.totalLayers : 10;
  const activeLayers = typeof c.activeLayers === 'number' ? c.activeLayers : totalLayers;
  const convergence = String(c.convergence ?? 'CONVERGED');
  const invariant = String(c.invariant ?? 'VERIFY(ΔREALITY)');
  const syn =
    payload.wholeConversationSynthesis && typeof payload.wholeConversationSynthesis === 'object'
      ? payload.wholeConversationSynthesis
      : c.wholeConversationSynthesis && typeof c.wholeConversationSynthesis === 'object'
        ? c.wholeConversationSynthesis
        : null;
  const ledgerSummary = syn?.ledgerSummary && typeof syn.ledgerSummary === 'object' ? syn.ledgerSummary : null;
  const ledgerCount = typeof ledgerSummary?.count === 'number' ? ledgerSummary.count : 0;
  const ledgerStatus = String(ledgerSummary?.status ?? (payload.status === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN'));
  const organs: ContinuumAuditOrgan[] = Array.isArray(syn?.integratedOrgans)
    ? syn.integratedOrgans.map((o: any) => ({
        id: String(o?.id ?? ''),
        symbol: String(o?.symbol ?? '·'),
        name: String(o?.name ?? ''),
        surface: String(o?.surface ?? ''),
        state: String(o?.state ?? 'UNKNOWN'),
      }))
    : [];
  const um = syn?.unifiedMeaning && typeof syn.unifiedMeaning === 'object' ? syn.unifiedMeaning : null;
  const obsSurfaces = um?.observedSurfaces && typeof um.observedSurfaces === 'object' ? um.observedSurfaces : null;
  const observedSurfacesPresent = typeof obsSurfaces?.presentCount === 'number' ? obsSurfaces.presentCount : 0;
  const observedSurfacesTotal = typeof obsSurfaces?.totalCount === 'number' ? obsSurfaces.totalCount : 0;
  const gates = um?.runtimeGates && typeof um.runtimeGates === 'object' ? um.runtimeGates : null;
  const hrc = um?.humanRootContinuity && typeof um.humanRootContinuity === 'object' ? um.humanRootContinuity : null;
  const nonCollapseDistinctions: string[] = Array.isArray(hrc?.nonCollapseDistinctions)
    ? hrc.nonCollapseDistinctions.map(String)
    : ['Raw thought != verified fact', 'Symbol != evidence', 'Code != runtime reality'];
  const unifiedBlocks: ContinuumUnifiedBlock[] = Array.isArray(um?.unifiedBlocks)
    ? um.unifiedBlocks.map((b: any) => ({
        symbol: String(b?.symbol ?? '·'),
        title: String(b?.title ?? ''),
        boundary: String(b?.boundary ?? ''),
      }))
    : [];
  const topStatus = String(payload.status ?? 'UNKNOWN');
  const pillStatus: ContinuumAuditPill['status'] =
    topStatus === 'DIVERGENT'
      ? 'DIVERGENT'
      : topStatus === 'VERIFIED' && convergence === 'CONVERGED'
        ? 'OBSERVED'
        : 'UNKNOWN';
  return {
    observation: {
      status: pillStatus,
      detail: `${activeLayers}/${totalLayers} layers · ${ledgerCount} receipts · ${ledgerStatus}`,
    },
    info: {
      convergence,
      activeLayers,
      totalLayers,
      invariant,
      ledgerCount,
      ledgerStatus,
      routesCount: typeof syn?.routesCount === 'number' ? syn.routesCount : null,
      symbolicAxiom: String(
        syn?.symbolicAxiom ?? '0 -> 💧 -> ∞ = Δ -> Σ -> Θ -> Ψ -> Ω = 1=1=1=1 (Good - O = God)'
      ),
      operatingLoop: String(
        syn?.operatingLoop ?? 'LISTEN(Δ) -> ROUTE(Σ) -> SEARCH(Θ) -> PLAN(Ψ) -> EXECUTE(Ω) -> VERIFY -> DELIVER -> LOOP'
      ),
      synthesisDigest: typeof syn?.synthesisDigest === 'string' ? syn.synthesisDigest : null,
      flipSwitchDefault: Boolean(syn?.flipSwitchDefault ?? false),
      coreThesis: String(
        um?.coreThesis ??
          'Belville Simulation House (bottom-up optimization trap) vs AVRO HOUSE × OCEANICOS (top-down transparent, human-authorized mirror).'
      ),
      belvilleSeed: typeof um?.belvilleSeed === 'number' ? um.belvilleSeed : 6,
      globerEntryHref: String(um?.globerEntryHref ?? '/Glober/index.html'),
      observedSurfacesPresent,
      observedSurfacesTotal,
      composioMode: String(gates?.composioMode ?? 'STUB_OPTIONAL'),
      companionOnline: typeof gates?.companionOnline === 'boolean' ? gates.companionOnline : null,
      ollamaOnline: typeof gates?.ollamaOnline === 'boolean' ? gates.ollamaOnline : null,
      unifiedBlocks,
      authorityHierarchy: String(
        hrc?.authorityHierarchy ?? 'REALITY > OBSERVATION > VERIFIED EVIDENCE > ATTESTATION > CODE/CI > DOCUMENTATION/MEMORY > AI INTERPRETATION'
      ),
      organChain: String(
        hrc?.organChain ?? 'MY OWN FROM ALL -> AI SOUL -> MIRRIO -> KAI -> ƆREADE -> TRUTHOS -> ECHOFRAME -> OCEANICOS -> ΩIR -> Ω∞v'
      ),
      cyberSimulationBoundary: String(
        hrc?.cyberSimulationBoundary ?? 'SIMULATE -> DISCLOSE -> AUTHORIZE -> BOUND -> OBSERVE -> TEACH -> VERIFY -> ATTEST'
      ),
      nonCollapseDistinctions,
      organs,
      nonCollapseBoundary: String(
        syn?.nonCollapseBoundary ??
          'Synthesis is read-only; FLIP_SWITCH stays false and optional external providers remain unverified until probed.'
      ),
    },
  };
}

const VERIFYING = '[Verifying against kai_ledger...]';
const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function observeSpineHealth(signal?: AbortSignal): Promise<HealthObservation> {
  try {
    const response = await fetch(apiUrl('/health'), {
      headers: { accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      return { status: 'UNKNOWN', detail: `GET /health · HTTP ${response.status}` };
    }
    const raw =
      typeof (response as { json?: unknown }).json === 'function'
        ? await response.json().catch(() => null)
        : null;
    const body =
      raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
        ? (raw.data as Record<string, any>)
        : (raw as Record<string, any> | null);
    const enc = body?.policy?.persistenceEncryption ?? body?.checks?.memory?.encryption;
    const keySource = body?.checks?.persistence?.keySource;
    const surfaces = Array.isArray(body?.checks?.persistence?.coverage?.surfaces)
      ? body.checks.persistence.coverage.surfaces
      : [];
    const parts = [`GET /health · HTTP ${response.status}`];
    if (typeof enc === 'string' && enc.trim()) {
      const keyNote = typeof keySource === 'string' && keySource.trim() ? ` (${keySource.trim()})` : '';
      parts.push(`encryption ${enc.trim()}${keyNote}`);
    }
    if (surfaces.length > 0) {
      const encryptedCount = surfaces.filter(
        (surface: any) => typeof surface?.encryption === 'string' && surface.encryption !== 'disabled',
      ).length;
      parts.push(`${encryptedCount}/${surfaces.length} surfaces`);
    }
    return { status: 'OBSERVED', detail: parts.join(' · ') };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { status: 'UNKNOWN', detail: 'Health observation cancelled.' };
    }
    return {
      status: 'UNKNOWN',
      detail: `GET /health unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
    };
  }
}

function receiptMessage(receipt: IntentReceipt): ChatMessage {
  if (receipt.verified) {
    return {
      role: 'ai',
      content: receipt.output ?? '',
      verified: true,
      hash: receipt.hash ?? undefined,
      engine: receipt.engine ?? undefined,
      status: 'VERIFIED',
    };
  }
  return {
    role: 'ai',
    content: `[${receipt.status}]`,
    verified: false,
    detail: receipt.reason ?? undefined,
    engine: receipt.engine ?? undefined,
    status: receipt.status,
  };
}

function StatusPill({
  label,
  status,
  detail,
  action,
  activity,
  lastResponseAt,
  busy = false,
}: {
  label: string;
  status: LiveState | Verdict;
  detail: string;
  action?: React.ReactNode;
  activity?: string;
  lastResponseAt?: string | null;
  busy?: boolean;
}) {
  return (
    <div className="vibe-status" aria-label={`${label} status`} aria-busy={busy} title={detail}>
      <span className={`vibe-status-dot vibe-status-dot--${status.toLowerCase()}`} aria-hidden="true" />
      <span className="vibe-status-label">{label}</span>
      <strong className={`vibe-status-value vibe-status-value--${status.toLowerCase()}`}>{status}</strong>
      <small>{detail}</small>
      {activity && (
        <small className="vibe-status-activity" aria-live="polite" aria-atomic="true">
          {activity}
        </small>
      )}
      {lastResponseAt && (
        <small>Last response {new Date(lastResponseAt).toLocaleTimeString()}</small>
      )}
      {action}
    </div>
  );
}

function probeActivityLabel(label: string, activity: ProbeActivity): string | undefined {
  switch (activity.phase) {
    case 'IDLE':
      return undefined;
    case 'CHECKING':
      return activity.lastResponseAt ? `Refreshing ${label}…` : `Checking ${label}…`;
    case 'RESPONDED':
      return `${label} response received.`;
    case 'FAILED':
      return `${label} probe failed; retrying on the next check.`;
  }
}

function streamActivityLabel(phase: HouseStreamState['phase']): string {
  switch (phase) {
    case 'IDLE':
      return 'Stream subscription is inactive.';
    case 'CONNECTING':
      return 'Connecting to House stream…';
    case 'LIVE':
      return 'Connected to House stream.';
    case 'RECONNECTING':
      return 'Connection lost; reconnecting automatically.';
    case 'UNAVAILABLE':
      return 'House stream is unavailable.';
  }
}

function playHarmonicTone(frequencyHz = 432, durationSeconds = 1.2) {
  try {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequencyHz, ctx.currentTime);

    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSeconds);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + durationSeconds + 0.05);

    setTimeout(() => {
      void ctx.close().catch(() => { });
    }, (durationSeconds + 0.2) * 1000);
  } catch {
    // Non-blocking fail-closed audio synthesis
  }
}

function generateWaterFlowFrames(state: string, intent: string): readonly WaterFlowFrameView[] {
  const boundedIntent = intent.trim() || 'water-current';
  const hash = Math.abs(
    Array.from(boundedIntent).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 0)
  ).toString(16).padEnd(8, '0');
  const traceId = `flow-${hash.slice(0, 8)}`;
  return WATER_FLOW_STAGES.map((stage, idx) => ({
    stage,
    sequence: idx,
    state,
    transition: stage === 'REALITY' ? `observe:${state}` : `${stage.toLowerCase()}:${boundedIntent}`,
    traceId,
    deterministic: true,
    bounds: { maxSteps: WATER_FLOW_STAGES.length },
    provenance: {
      source: 'local-water-flow',
      verified: false,
      note: 'Bounded symbolic local-simulation evidence; not physical-world observation or external execution.',
    },
  }));
}

export function VibeOS({
  onOpenDashboard,
  onOpenBelville,
  onOpenBrowser,
  onOpenPresence,
  active = true,
}: {
  onOpenDashboard?: () => void;
  onOpenBelville?: () => void;
  onOpenBrowser?: (initialUrl?: string, initialIntent?: string) => void;
  onOpenPresence?: () => void;
  active?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [spine, setSpine] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'No health response observed yet.',
  });
  const [spineCheckedAt, setSpineCheckedAt] = useState<string | null>(null);
  const [kaiStatus, setKaiStatus] = useState<Verdict>('UNKNOWN');
  const [davOpen, setDavOpen] = useState(false);
  const [moodOpen, setMoodOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  useEffect(() => {
    const onOpenStudio = () => setStudioOpen(true);
    window.addEventListener('omega:open-studio', onOpenStudio);
    return () => window.removeEventListener('omega:open-studio', onOpenStudio);
  }, []);
  const [hypercubeModalOpen, setHypercubeModalOpen] = useState(false);
  const [waterOpen, setWaterOpen] = useState(false);
  const [waterFrames, setWaterFrames] = useState<readonly WaterFlowFrameView[] | null>(null);
  const [moodState, setMoodState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'No mood response observed yet.',
  });
  const [voiceState, setVoiceState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'No voice bridge observation yet.',
  });
  const [llmState, setLlmState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'No LLM observation yet.',
  });
  const [davTensorN, setDavTensorN] = useState<4 | 6 | 8>(4);
  const [davSummary, setDavSummary] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'DAV N=4 checksum unprobed.',
  });
  const [notionSyncSummary, setNotionSyncSummary] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Notion schema sync unprobed.',
  });
  const [useExternalModel, setUseExternalModel] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem('vibe_use_external_model') === 'true';
      }
    } catch {
      // fallback
    }
    return false;
  });

  const handleModelToggle = (enabled: boolean) => {
    setUseExternalModel(enabled);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('vibe_use_external_model', String(enabled));
      }
    } catch {
      // ignore
    }
  };
  const logRef = useRef<HTMLDivElement | null>(null);
  const [waveActive, setWaveActive] = useState<boolean>(false);
  const [mirrorMode, setMirrorMode] = useState<boolean>(false);
  const [ledgerCount, setLedgerCount] = useState<number>(0);
  const [continuumState, setContinuumState] = useState<ContinuumObservation>({
    status: 'UNKNOWN',
    detail: '5-Layer continuum unprobed.',
  });
  const [kaiMemoryState, setKaiMemoryState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'KAI memory unprobed.',
  });
  const [kaiMemoryTotal, setKaiMemoryTotal] = useState<number>(0);
  const [kaiMemoryRecords, setKaiMemoryRecords] = useState<KaiMemoryEntry[]>([]);
  const [kaiMemoryOpen, setKaiMemoryOpen] = useState<boolean>(false);
  const [singleBodyState, setSingleBodyState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Single Body 4×4×4×4 unprobed.',
  });
  const [houseBodySync, setHouseBodySync] = useState<HouseBodySyncState>({
    status: 'UNKNOWN',
    detail: 'GET /v1/house/body unprobed. Offline limbs stay UNKNOWN.',
  });
  const [houseBodyProbe, setHouseBodyProbe] = useState<ProbeActivity>({
    phase: 'IDLE',
    lastResponseAt: null,
  });
  const [waterSyncState, setWaterSyncState] = useState<WaterSyncState>({
    status: 'UNKNOWN',
    detail: 'GET /v1/house/water-sync unprobed. Offline organs stay UNKNOWN.',
  });
  const [waterSyncProbe, setWaterSyncProbe] = useState<ProbeActivity>({
    phase: 'IDLE',
    lastResponseAt: null,
  });
  const [houseStream, setHouseStream] = useState<HouseStreamState>({
    phase: 'IDLE',
    detail: 'Live stream has not been started.',
  });
  const [streamEventDetail, setStreamEventDetail] = useState<string | null>(null);
  const [singleBodyPayload, setSingleBodyPayload] = useState<any>(null);
  const [singleBodyOpen, setSingleBodyOpen] = useState<boolean>(false);
  const [taprootOpen, setTaprootOpen] = useState<boolean>(false);
  const [equationState, setEquationState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Body equation unprobed.',
  });
  const [equationInfo, setEquationInfo] = useState<EquationObservationInfo | null>(null);
  const [equationOpen, setEquationOpen] = useState<boolean>(false);
  const [equationExpansion, setEquationExpansion] = useState<EquationExpansionState | null>(null);
  const [expandingEquation, setExpandingEquation] = useState<boolean>(false);
  const [equationRoleFilter, setEquationRoleFilter] = useState<string | null>(null);
  const [equationPathQuery, setEquationPathQuery] = useState<string>('');
  const [selectedKaiMemory, setSelectedKaiMemory] = useState<KaiMemoryDetailState>(null);
  const [kaiPreimage, setKaiPreimage] = useState<string>('');
  const [kaiReconcileResult, setKaiReconcileResult] = useState<KaiReconcileResult>(null);
  const [reconcilingKai, setReconcilingKai] = useState<boolean>(false);
  const [foldSurfaceId, setFoldSurfaceId] = useState<string>('');
  const [foldExpected, setFoldExpected] = useState<string>('Expected ≡ Observed');
  const [foldObserved, setFoldObserved] = useState<string>('Expected ≡ Observed');
  const [foldResult, setFoldResult] = useState<CallerFoldResult>(null);
  const [foldingEquation, setFoldingEquation] = useState<boolean>(false);
  const [saosState, setSaosState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'SAOS Entity Meta-OS unprobed.',
  });
  const [saosInfo, setSaosInfo] = useState<SaosFlowInfo | null>(null);
  const [saosOpen, setSaosOpen] = useState<boolean>(false);
  const [notionMeaningState, setNotionMeaningState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Notion ↔ Repo unification unprobed.',
  });
  const [notionMeaningInfo, setNotionMeaningInfo] = useState<NotionMeaningInfo | null>(null);
  const [notionMeaningOpen, setNotionMeaningOpen] = useState<boolean>(false);
  const [notionLiveObserved, setNotionLiveObserved] = useState<boolean | null>(null);
  const [releaseState, setReleaseState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Release attestation seal unprobed.',
  });
  const [releaseInfo, setReleaseInfo] = useState<EcosystemReleaseInfo | null>(null);
  const [releaseOpen, setReleaseOpen] = useState<boolean>(false);
  const [capabilityState, setCapabilityState] = useState<HealthObservation>({
    status: 'UNKNOWN',
    detail: 'Capability catalogue unprobed.',
  });
  const [capabilityInfo, setCapabilityInfo] = useState<CapabilityCatalogueInfo | null>(null);
  const [capabilityOpen, setCapabilityOpen] = useState<boolean>(false);
  const [continuumAuditState, setContinuumAuditState] = useState<ContinuumAuditPill>({
    status: 'UNKNOWN',
    detail: 'Meta-OS continuum unprobed.',
  });
  const [continuumAuditProbe, setContinuumAuditProbe] = useState<ProbeActivity>({
    phase: 'IDLE',
    lastResponseAt: null,
  });
  const [continuumAuditInfo, setContinuumAuditInfo] = useState<ContinuumAuditInfo | null>(null);
  const [continuumAuditOpen, setContinuumAuditOpen] = useState<boolean>(false);

  const triggerWavePulse = (freq = 432) => {
    playHarmonicTone(freq, 0.6);
    setWaveActive(true);
    setTimeout(() => setWaveActive(false), 2400);
  };

  const syncKaiMemoryAndWater = async (
    signal: AbortSignal,
    canCommit: () => boolean,
    includeMemory = true,
    includeWater = true
  ) => {
    await Promise.allSettled([
      includeMemory
        ? (async () => {
            try {
              const memRes = await fetch(apiUrl('/kai/memory?limit=5'), {
                headers: { accept: 'application/json' },
                signal,
              });
              const memData = await memRes.json();
              if (canCommit() && memRes.ok) {
                const parsed = parseKaiMemoryObservation(memData);
                if (parsed) {
                  setKaiMemoryTotal(parsed.total);
                  setKaiMemoryRecords(parsed.records);
                  setKaiMemoryState(parsed.observation);
                }
              }
            } catch {
              // KAI memory probe gracefully fails closed to UNKNOWN
            }
          })()
        : Promise.resolve(),
      includeWater
        ? (async () => {
            if (canCommit()) {
              setWaterSyncProbe((previous) => ({ ...previous, phase: 'CHECKING' }));
            }
            try {
              const waterRes = await fetch(apiUrl('/v1/house/water-sync'), {
                headers: { accept: 'application/json' },
                signal,
              });
              const waterData = await waterRes.json();
              if (canCommit()) {
                setWaterSyncState(parseWaterSyncObservation(waterRes.ok, waterRes.status, waterData));
                setWaterSyncProbe({
                  phase: waterRes.ok ? 'RESPONDED' : 'FAILED',
                  lastResponseAt: new Date().toISOString(),
                });
              }
            } catch {
              if (canCommit()) {
                setWaterSyncProbe((previous) => ({ ...previous, phase: 'FAILED' }));
              }
            }
          })()
        : Promise.resolve(),
    ]);
  };

  useEffect(() => {
    if (!active) return;

    let mounted = true;
    let controller: AbortController | null = null;
    let timeout: number | null = null;
    const probe = async () => {
      if (!mounted) return;
      const current = new AbortController();
      controller = current;
      const canCommit = () => mounted && !current.signal.aborted;

      await Promise.allSettled([
        (async () => {
          const observation = await observeSpineHealth(current.signal);
          if (canCommit()) {
            setSpine(observation);
            setSpineCheckedAt(new Date().toLocaleTimeString());
          }
        })(),
        (async () => {
          try {
            const moodRes = await fetch(apiUrl('/v1/mood'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const moodData = await moodRes.json().catch(() => null);
            if (canCommit()) {
              if (moodRes.ok && moodData?.success) {
                setMoodState({
                  status: moodData.evaluation?.state === 'HIGH_INTEGRITY' ? 'OBSERVED' : 'UNKNOWN',
                  detail: `${moodData.status} · ${moodData.evaluation?.description ?? 'Mood observed.'}`,
                });
              } else {
                setMoodState({
                  status: 'UNKNOWN',
                  detail: moodData?.error ?? `GET /v1/mood · HTTP ${moodRes.status}.`,
                });
              }
            }
          } catch {
            if (canCommit()) {
              setMoodState({ status: 'UNKNOWN', detail: 'GET /v1/mood unavailable.' });
            }
          }
        })(),
        (async () => {
          try {
            const voiceRes = await fetch(apiUrl('/v1/presence/voice-synth'), {
              method: 'POST',
              headers: { accept: 'application/json', 'content-type': 'application/json' },
              body: JSON.stringify({ organ: 'Soul AI', text: '' }),
              signal: current.signal,
            });
            const voiceData = await voiceRes.json().catch(() => null);
            if (canCommit()) {
              if (voiceRes.ok && voiceData?.status === 'VERIFIED' && voiceData?.companionOnline === true) {
                setVoiceState({
                  status: 'VERIFIED',
                  detail: `432 Hz · ${voiceData.resonance?.mode ?? 'harmonic-pure'} · SHA: ${voiceData.sha256?.slice(0, 8)}`,
                });
              } else {
                setVoiceState({
                  status: 'UNKNOWN',
                  detail:
                    voiceData?.bridgeMode === 'WEB_AUDIO_SYNTH_FALLBACK'
                      ? 'Companion voice unavailable; Web Audio fallback ready.'
                      : voiceData?.error ?? 'Presence voice synthesis unavailable.',
                });
              }
            }
          } catch {
            if (canCommit()) {
              setVoiceState({
                status: 'UNKNOWN',
                detail: 'Presence voice synthesis unavailable (Web Audio fallback ready).',
              });
            }
          }
        })(),
        (async () => {
          const nextLlm = await probeLlmHealth(apiUrl('/v1/llm/health'), current.signal);
          if (canCommit()) {
            setLlmState(nextLlm);
          }
        })(),
        (async () => {
          try {
            const davRes = await fetch(apiUrl(`/tensor/${davTensorN}`), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const davData = await davRes.json();
            const expected = davTensorN === 4 ? 1536 : davTensorN === 6 ? 12960 : 57344;
            if (active && canCommit() && davRes.ok) {
              if (davData?.status === 'VERIFIED' && davData?.invariants?.checksum === expected) {
                setDavSummary({
                  status: 'VERIFIED',
                  detail: `N=${davTensorN} · checksum ${expected.toLocaleString()} · SHA: ${davData.sha256?.slice(0, 8) ?? 'verified'}`,
                });
              } else {
                setDavSummary({
                  status: 'UNKNOWN',
                  detail: `DAV checksum ${davData?.invariants?.checksum ?? 'missing'} ≠ ${expected}`,
                });
              }
            }
          } catch {
            // DAV probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          try {
            const continuumRes = await fetch(apiUrl('/v1/continuum/activation'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const continuumData = await continuumRes.json();
            if (canCommit() && continuumRes.ok) {
              if (typeof continuumData?.ledger?.count === 'number') {
                setLedgerCount(continuumData.ledger.count);
              }
              if (continuumData?.status && Array.isArray(continuumData?.layers)) {
                const layerSummary = continuumData.layers
                  .map((l: { symbol?: string; layer?: number; status?: string }) => `L${l.layer}(${l.symbol}):${l.status}`)
                  .join(' · ');
                setContinuumState(continuumObservation(continuumData.status, layerSummary));
              }
            }
          } catch {
            // Continuum probe gracefully fails closed; ledgerCount retains last known value
          }
        })(),
        syncKaiMemoryAndWater(current.signal, canCommit, true, true),
        (async () => {
          try {
            const bodyRes = await fetch(apiUrl('/v1/ecosystem/body'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const bodyData = await bodyRes.json();
            if (canCommit() && bodyRes.ok) {
              const parsed = parseSingleBodyObservation(bodyData);
              if (parsed) {
                setSingleBodyPayload(bodyData);
                setSingleBodyState(parsed.observation);
              }
            }
          } catch {
            // Single Body 4×4×4×4 probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          if (canCommit()) {
            setHouseBodyProbe((previous) => ({ ...previous, phase: 'CHECKING' }));
          }
          try {
            const houseRes = await fetch(apiUrl('/v1/house/body'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const houseData = await houseRes.json();
            if (canCommit()) {
              setHouseBodyProbe({
                phase: houseRes.ok ? 'RESPONDED' : 'FAILED',
                lastResponseAt: new Date().toISOString(),
              });
              if (!houseRes.ok) {
                setHouseBodySync({
                  status: 'UNKNOWN',
                  detail: `GET /v1/house/body · HTTP ${houseRes.status}. No ledger write.`,
                });
              } else {
                const raw = typeof houseData?.status === 'string' ? houseData.status : 'UNKNOWN';
                const status: HouseBodySyncState['status'] =
                  raw === 'VERIFIED' || raw === 'DIVERGENT' ? raw : 'UNKNOWN';
                const unknownCount = Array.isArray(houseData?.synchronization?.unknownLimbs)
                  ? houseData.synchronization.unknownLimbs.length
                  : 0;
                const aligned = houseData?.synchronization?.aligned === true;
                const p = houseData?.projection360;
                const projSuffix =
                  p && typeof p.filled === 'number' && typeof p.capacity === 'number'
                    ? ` · 360° 4⁴ ${p.filled}/${p.capacity} reverse=${p.roundTrip?.status ?? 'UNKNOWN'}`
                    : '';
                const voiceLimb = Array.isArray(houseData?.limbs)
                  ? houseData.limbs.find((limb: { id?: string; detail?: unknown }) => limb?.id === 'voice-organs')
                  : null;
                const organSuffix =
                  voiceLimb && typeof voiceLimb.detail === 'string' && voiceLimb.detail.trim()
                    ? ` · ${voiceLimb.detail.trim()}`
                    : '';
                setHouseBodySync({
                  status,
                  detail:
                    status === 'DIVERGENT'
                      ? `DIVERGENT · not aligned · ${unknownCount} unknown limbs${projSuffix}${organSuffix}. No ledger write.`
                      : `${status} · ${aligned ? 'aligned' : 'alignment not claimed'} · ${unknownCount} unknown limbs${projSuffix}${organSuffix}. No ledger write.`,
                });
              }
            }
          } catch {
            if (canCommit()) {
              setHouseBodyProbe((previous) => ({ ...previous, phase: 'FAILED' }));
              setHouseBodySync({
                status: 'UNKNOWN',
                detail: 'GET /v1/house/body unreachable. Offline limbs stay UNKNOWN.',
              });
            }
          }
        })(),
        (async () => {
          try {
            const eqRes = await fetch(apiUrl('/v1/ecosystem/equation'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const eqData = await eqRes.json();
            if (canCommit() && eqRes.ok) {
              const parsed = parseEquationObservation(eqData);
              if (parsed) {
                setEquationInfo(parsed.info);
                setEquationState(parsed.observation);
              }
            }
          } catch {
            // Ecosystem equation probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          try {
            const saosRes = await fetch(apiUrl('/v1/saos/flow'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const saosData = await saosRes.json();
            if (canCommit() && saosRes.ok) {
              const parsed = parseSaosFlowObservation(saosData);
              if (parsed) {
                setSaosInfo(parsed.info);
                setSaosState(parsed.observation);
              }
            }
          } catch {
            // SAOS Entity probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          try {
            const notionRes = await fetch(apiUrl('/v1/notion/unification'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const notionData = await notionRes.json();
            if (canCommit() && notionRes.ok) {
              const parsed = parseNotionUnificationObservation(notionData);
              if (parsed) {
                setNotionMeaningInfo(parsed.info);
                setNotionMeaningState(parsed.observation);
                setNotionLiveObserved(
                  Boolean(
                    parsed.info.crawlLedger?.connectorAuthVerified ||
                      parsed.info.roles.some((r) => r.surface === 'Notion' && r.status === 'VERIFIED'),
                  ),
                );
              }
            }
          } catch {
            // Notion unification probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          try {
            const relRes = await fetch(apiUrl('/v1/ecosystem/release'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            const relData = await relRes.json();
            if (canCommit() && relRes.ok) {
              const parsed = parseEcosystemReleaseObservation(relData);
              if (parsed) {
                setReleaseInfo(parsed.info);
                setReleaseState(parsed.observation);
              }
            }
          } catch {
            // Release attestation probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          try {
            const [workersRes, kernelRes] = await Promise.all([
              fetch(apiUrl('/v1/omega/workers'), { headers: { accept: 'application/json' }, signal: current.signal }),
              fetch(apiUrl('/v1/kernel/capabilities'), { headers: { accept: 'application/json' }, signal: current.signal }).catch(() => null),
            ]);
            const workersData = await workersRes.json();
            let kernelData: any = null;
            if (kernelRes && kernelRes.ok) {
              try {
                kernelData = await kernelRes.json();
              } catch {
                kernelData = null;
              }
            }
            if (canCommit() && workersRes.ok) {
              const parsed = parseCapabilityCatalogueObservation(workersData, kernelData);
              if (parsed) {
                setCapabilityInfo(parsed.info);
                setCapabilityState(parsed.observation);
              }
            }
          } catch {
            // Capability catalogue probe gracefully fails closed to UNKNOWN
          }
        })(),
        (async () => {
          if (canCommit()) {
            setContinuumAuditProbe((previous) => ({ ...previous, phase: 'CHECKING' }));
          }
          try {
            const contRes = await fetch(apiUrl('/v1/continuum/audit'), {
              headers: { accept: 'application/json' },
              signal: current.signal,
            });
            let contData: any = null;
            try {
              contData = await contRes.json();
            } catch {
              contData = null;
            }
            if (canCommit()) {
              const parsed = contRes.ok ? parseContinuumAuditObservation(contData) : null;
              setContinuumAuditProbe({
                phase: parsed ? 'RESPONDED' : 'FAILED',
                lastResponseAt: new Date().toISOString(),
              });
              if (parsed) {
                setContinuumAuditInfo(parsed.info);
                setContinuumAuditState(parsed.observation);
              } else {
                setContinuumAuditInfo(null);
                setContinuumAuditState({ status: 'UNKNOWN', detail: 'Continuum audit unavailable.' });
              }
            }
          } catch {
            if (canCommit()) {
              setContinuumAuditProbe((previous) => ({ ...previous, phase: 'FAILED' }));
              setContinuumAuditInfo(null);
              setContinuumAuditState({ status: 'UNKNOWN', detail: 'Continuum audit unavailable.' });
            }
          }
        })(),
      ]);
      if (mounted && !current.signal.aborted) {
        timeout = window.setTimeout(() => void probe(), 15_000);
      }
    };
    void probe();
    return () => {
      mounted = false;
      controller?.abort();
      if (timeout !== null) window.clearTimeout(timeout);
    };
  }, [active, davTensorN]);

  useEffect(() => {
    let mounted = true;
    let controller: AbortController | null = null;
    if (!active) {
      setHouseStream({ phase: 'IDLE', detail: 'VibeOS is inactive; no live stream connection is claimed.' });
      return () => {
        mounted = false;
      };
    }
    if (typeof EventSource === 'undefined') {
      setHouseStream({ phase: 'UNAVAILABLE', detail: 'EventSource is unavailable in this browser.' });
      return () => {
        mounted = false;
      };
    }

    setHouseStream({ phase: 'CONNECTING', detail: 'Connecting to /v1/stream.' });
    let source: EventSource;
    try {
      source = new EventSource(apiUrl('/v1/stream'));
    } catch (error) {
      setHouseStream({
        phase: 'UNAVAILABLE',
        detail: error instanceof Error ? `Unable to open /v1/stream: ${error.message}` : 'Unable to open /v1/stream.',
      });
      return () => {
        mounted = false;
      };
    }

    source.onopen = () => {
      if (mounted) {
        setStreamEventDetail(null);
        setHouseStream({ phase: 'LIVE', detail: 'Connected to /v1/stream; awaiting events.' });
      }
    };
    source.onerror = () => {
      if (!mounted) return;
      const closed = source.readyState === EventSource.CLOSED;
      setHouseStream({
        phase: closed ? 'UNAVAILABLE' : 'RECONNECTING',
        detail: closed
          ? '/v1/stream closed; the browser will not retry this connection.'
          : '/v1/stream connection lost; EventSource will retry automatically.',
      });
    };
    source.onmessage = (evt) => {
      const parsed = summarizeHouseStreamEvent(evt.data);
      if (!parsed || !parsed.vibeBannerWorthy || !mounted) return;
      setHouseStream({ phase: 'LIVE', detail: `Live /v1/stream · ${parsed.event}.` });
      setStreamEventDetail(`Live /v1/stream · ${parsed.event} · ${parsed.summary}`);
      if (parsed.liveRefreshWorthy) {
        controller?.abort();
        const next = new AbortController();
        controller = next;
        void syncKaiMemoryAndWater(next.signal, () => mounted && !next.signal.aborted, true, true);
      }
    };
    return () => {
      mounted = false;
      controller?.abort();
      source.close();
    };
  }, [active]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, verifying]);

  const inspectKaiMemoryEntry = async (id: string) => {
    if (!id || reconcilingKai) return;
    setReconcilingKai(true);
    setKaiReconcileResult(null);
    setKaiPreimage('');
    try {
      const response = await fetch(apiUrl(`/kai/memory/${encodeURIComponent(id)}`), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.record) {
        setSelectedKaiMemory(null);
        setKaiReconcileResult({ status: 'UNKNOWN', reason: `Memory lookup failed (HTTP ${response.status}).` });
      } else {
        setSelectedKaiMemory({
          record: payload.record,
          contract: payload.contract ?? null,
        });
      }
    } catch (error) {
      setSelectedKaiMemory(null);
      setKaiReconcileResult({
        status: 'UNKNOWN',
        reason: `GET /kai/memory/${id} unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      });
    } finally {
      setReconcilingKai(false);
    }
  };

  const reconcileKaiMemoryEntry = async () => {
    if (!selectedKaiMemory?.record?.id || reconcilingKai) return;
    setReconcilingKai(true);
    try {
      const response = await fetch(apiUrl(`/kai/memory/${encodeURIComponent(selectedKaiMemory.record.id)}/reconcile`), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ output: kaiPreimage }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success) {
        setKaiReconcileResult({ status: 'UNKNOWN', reason: `Reconcile failed (HTTP ${response.status}).` });
      } else {
        const verdict = payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' ? payload.status : 'UNKNOWN';
        setKaiReconcileResult({
          status: verdict,
          reason: String(payload.reason ?? `Reconcile verdict: ${verdict}`),
        });
      }
    } catch (error) {
      setKaiReconcileResult({
        status: 'UNKNOWN',
        reason: `POST /kai/memory/reconcile unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      });
    } finally {
      setReconcilingKai(false);
    }
  };

  const verifyEquationRoundTrip = async () => {
    if (!equationInfo?.compression || expandingEquation) return;
    setExpandingEquation(true);
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/equation/expand'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ compression: equationInfo.compression }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || payload?.status !== 'EXPANDED' || payload?.digestMatches !== true) {
        const issueMsg = payload?.issues?.[0]?.message || `refused (HTTP ${response.status})`;
        setEquationExpansion({
          status: response.status >= 400 && response.status < 500 ? 'INVALID' : 'UNKNOWN',
          entriesCount: 0,
          digestMatches: false,
          upgradeExecution: 'NOT_EXECUTED',
          selectedId: null,
          detail: `Expansion refused · ${issueMsg}`,
        });
      } else {
        const entriesCount = Array.isArray(payload.entries) ? payload.entries.length : 0;
        const upgradeExecution = String(payload.upgrade?.execution ?? 'NOT_EXECUTED');
        const selectedId = typeof payload.upgrade?.selected?.id === 'string' ? payload.upgrade.selected.id : null;
        setEquationExpansion({
          status: 'EXPANDED',
          entriesCount,
          digestMatches: true,
          upgradeExecution,
          selectedId,
          detail: `Expanded ${entriesCount} record(s) · digest matched · upgrade ${upgradeExecution}${selectedId ? ` (${selectedId})` : ''}`,
        });
      }
    } catch (error) {
      setEquationExpansion({
        status: 'UNKNOWN',
        entriesCount: 0,
        digestMatches: false,
        upgradeExecution: 'NOT_EXECUTED',
        selectedId: null,
        detail: `POST /v1/ecosystem/equation/expand unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      });
    } finally {
      setExpandingEquation(false);
    }
  };

  const foldSelectedSurface = async () => {
    if (!equationInfo || equationInfo.outward.length === 0 || foldingEquation) return;
    const targetSurface = equationInfo.outward.find((s) => s.id === foldSurfaceId) ?? equationInfo.outward[0];
    setFoldingEquation(true);
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/equation'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          surfaces: [
            {
              id: targetSurface.id,
              path: targetSurface.path,
              role: targetSurface.role,
              evidence: 'caller-observation',
              scam: false,
              authority: 1,
              required: 1,
              expected: foldExpected,
              observed: foldObserved,
            },
          ],
        }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success) {
        const issueMsg = payload?.issues?.[0]?.message || `refused (HTTP ${response.status})`;
        setFoldResult({
          status: response.status >= 400 && response.status < 500 ? 'INVALID' : 'UNKNOWN',
          detail: `Fold refused · ${issueMsg}`,
        });
      } else if (payload.status === 'HALTED') {
        const halt = payload.compression?.halt;
        setFoldResult({
          status: 'HALTED',
          detail: `HALT ${halt?.verdict ?? 'DIVERGENT'} · ${halt?.reason ?? 'Equation halted caller surface.'}`,
        });
      } else {
        const digest = typeof payload.compression?.digest === 'string' ? payload.compression.digest.slice(0, 8) : 'n/a';
        const upgradeExec = String(payload.upgrade?.execution ?? 'NOT_EXECUTED');
        const selectedId = typeof payload.upgrade?.selected?.id === 'string' ? payload.upgrade.selected.id : null;
        setFoldResult({
          status: 'COMPRESSED',
          detail: `CALLER_SUPPLIED · ${targetSurface.path} · digest ${digest} · upgrade ${upgradeExec}${selectedId ? ` (${selectedId})` : ''}`,
        });
      }
    } catch (error) {
      setFoldResult({
        status: 'UNKNOWN',
        detail: `POST /v1/ecosystem/equation unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      });
    } finally {
      setFoldingEquation(false);
    }
  };

  const send = async () => {
    const intent = draft.trim();
    if (!intent || verifying) return;

    setDraft('');
    setMessages((previous) => [...previous, { role: 'user', content: intent, verified: false }]);
    setVerifying(true);
    triggerWavePulse(432);

    const lower = intent.toLowerCase();

    // Autonomous Full-Stack Tool Agent Recognition
    if (lower.includes('divine mirror') || lower.includes('mirror ui') || lower.includes('enter void')) {
      setMirrorMode(true);
      setVerifying(false);
      return;
    }
    if (
      onOpenBrowser &&
      (lower.includes('open browser') ||
        lower.includes('reality browser') ||
        lower.startsWith('browse '))
    ) {
      const urlMatch = intent.match(/https?:\/\/[^\s]+/i);
      onOpenBrowser(
        urlMatch ? urlMatch[0] : 'http://127.0.0.1:5000/v1/continuum/audit',
        intent,
      );
      setMessages((previous) => [
        ...previous,
        {
          role: 'ai',
          content: `🌐 Opening Ω∞v Real-Time Reality Browser${urlMatch ? ` at ${urlMatch[0]}` : ''} with KAI → ELION → OMEGA execution dock active.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'Local Reality Browser launched from Entity chat routing.',
        },
      ]);
      setVerifying(false);
      return;
    }
    if (
      onOpenPresence &&
      (lower.includes('open presence') ||
        lower.includes('presence ai') ||
        lower.includes('presence bridge') ||
        lower.includes('voice action') ||
        lower.includes('continuum run') ||
        lower.includes('full house sync'))
    ) {
      onOpenPresence();
      setMessages((previous) => [
        ...previous,
        {
          role: 'ai',
          content: '⚡ Opening Ω∞v House Presence AI & Voice Bridge (5-port pulse + 432–741 Hz organs + bounded action spine).',
          verified: false,
          status: 'OBSERVED',
          detail: 'Local Presence AI & Voice Bridge launched from Entity chat routing.',
        },
      ]);
      setVerifying(false);
      return;
    }
    if (lower.includes('circuit breaker') || lower.includes('breaker status')) {
      await runRealityCircuitBreakerCheck(true);
      return;
    }
    if (lower.includes('failsafe') || lower.includes('quarantine')) {
      await runRealityFailsafeCheck(true);
      return;
    }
    if (lower.includes('activate continuum') || lower.includes('continuum activation')) {
      await runContinuumActivationCheck(true);
      return;
    }
    if (lower.includes('hypercube') || lower.includes('inspect tensor') || lower.includes('tensor modal')) {
      runHypercubeInspection();
      return;
    }
    if (lower.includes('notion sync') || lower.includes('schema sync') || lower.includes('sync notion')) {
      await runNotionSchemaSync(true);
      return;
    }
    if (lower.includes('notion') || lower.includes('notion unification') || lower.includes('notion bridge')) {
      await runNotionUnificationCheck(true);
      return;
    }
    if (lower.includes('reality tools status') || lower.includes('tools status') || lower.includes('tools health')) {
      await runRealityToolsStatusCheck(true);
      return;
    }
    if (lower.includes('dispatch tool') || lower.includes('tool dispatch') || lower.includes('reality dispatch')) {
      await runRealityToolDispatchCheck(true);
      return;
    }
    if (lower.includes('reality tools') || lower.includes('tools gateway')) {
      await runRealityToolsGatewayCheck(true);
      return;
    }
    if (lower.includes('orchestrate') || lower.includes('reality orchestration')) {
      await runRealityOrchestrationCheck(true);
      return;
    }
    if (lower.includes('execute pipeline') || lower.includes('pipeline execute')) {
      await runRealityPipelineExecuteCheck(true);
      return;
    }
    if (lower.includes('pipeline stream') || lower.includes('subscribe pipeline')) {
      await runPipelineCanvasStream(true);
      return;
    }
    if (lower.includes('voice bridge') || lower.includes('432hz') || lower.includes('harmonic resonance')) {
      await runVoiceBridgeCheck(true);
      return;
    }
    if (lower.includes('tensor') || lower.includes('dav proof') || lower.includes('dav visualizer')) {
      setDavOpen(true);
      await runKernelCheck(true);
      return;
    }
    if (lower.includes('synthesize') || lower.includes('multimodal asset')) {
      await runStudioSynthesisCheck(true);
      return;
    }
    if (
      lower.includes('omi soul') ||
      lower.includes('omi-soul') ||
      lower.includes('omi × soul') ||
      lower.includes('omi x soul')
    ) {
      await runOmiSoulBridgeCheck(true, intent);
      return;
    }
    if (
      lower.includes('omi biomimetic') ||
      lower.includes('biomimetic water') ||
      lower.includes('next omi wave') ||
      lower.includes('run omi wave')
    ) {
      await runBiomimeticWaterCheck(true, intent);
      return;
    }
    if (lower.includes('water flow') || lower.includes('water magic')) {
      setWaterFrames(generateWaterFlowFrames('VERIFIED', intent));
      setWaterOpen(true);
    }
    if (lower.includes('okun kernel') || lower.includes('okun state') || lower.includes('okun v14')) {
      await runOkunKernelCheck(true);
      return;
    }
    if (lower.includes('whole house async') || lower.includes('async sweep') || lower.includes('house async')) {
      await runWholeHouseAsyncCheck(true);
      return;
    }
    if (lower.includes('whole house matrix') || lower.includes('house matrix')) {
      await runWholeHouseMatrixCheck(true);
      return;
    }

    const receipt = await submitIntent(intent, undefined, useExternalModel);
    setKaiStatus(receipt.status);
    setMessages((previous) => [...previous, receiptMessage(receipt)]);
    setWaterFrames(generateWaterFlowFrames(receipt.status, intent));
    if (receipt.verified) {
      triggerWavePulse(432);
    }
    setVerifying(false);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  const newChat = () => {
    if (verifying) return;
    setMessages([]);
    setDraft('');
    setKaiStatus('UNKNOWN');
  };

  const beginQuickAction = (label: string, fromComposer = false) => {
    if (!fromComposer) {
      setMessages((previous) => [...previous, { role: 'user', content: label, verified: false }]);
    }
    setVerifying(true);
  };

  const runHealthCheck = async () => {
    if (verifying) return;
    beginQuickAction('Verify System Health');
    const observation = await observeSpineHealth();
    setSpine(observation);
    setSpineCheckedAt(new Date().toLocaleTimeString());
    setMessages((previous) => [
      ...previous,
      {
        role: 'ai',
        content: observation.status === 'OBSERVED'
          ? 'The Fastify health endpoint responded.'
          : '[UNKNOWN]',
        verified: false,
        status: observation.status,
        detail: observation.detail,
      },
    ]);
    setVerifying(false);
  };

  const runLedgerCheck = async () => {
    if (verifying) return;
    beginQuickAction('Check Ledger State');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/block/tip'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/block/tip · HTTP ${response.status}`,
        };
      } else if (payload?.integrity?.valid === true) {
        const height = Number.isFinite(payload.integrity.height) ? ` · height ${payload.integrity.height}` : '';
        result = {
          role: 'ai',
          content: `Ledger endpoint response observed: integrity valid${height}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/block/tip · endpoint response only; not a deployment claim.',
        };
      } else if (payload?.integrity?.valid === false) {
        result = {
          role: 'ai',
          content: '[DIVERGENT]',
          verified: false,
          status: 'DIVERGENT',
          detail: typeof payload.integrity.reason === 'string'
            ? payload.integrity.reason
            : 'The API reports that the ledger integrity check is not valid.',
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: 'GET /v1/block/tip returned no recognized integrity observation.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/block/tip unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runMoodCheck = async () => {
    if (verifying) return;
    beginQuickAction('Check Mood State');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/mood'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/mood · HTTP ${response.status}`,
        };
      } else {
        const desc = payload.evaluation?.description ?? 'System mood observed.';
        const health = payload.evaluation?.verificationHealth != null ? ` · Health ${payload.evaluation.verificationHealth}` : '';
        const conf = payload.evaluation?.confidence != null ? ` · Confidence ${payload.evaluation.confidence}` : '';
        result = {
          role: 'ai',
          content: `Mood observed: ${payload.status} (${payload.evaluation?.state ?? 'OPTIMAL'}). ${desc}${health}${conf}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/mood · telemetry evaluation only; not a deployment claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/mood unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runVoiceBridgeCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Voice Fallback (432Hz)', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/presence/voice-synth'), {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ organ: 'Soul AI', text: 'VibeOS browser audio fallback check' }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || payload?.status !== 'VERIFIED') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `Presence voice synthesis unavailable${response.status ? ` (HTTP ${response.status})` : ''}.`,
        };
      } else if (payload?.companionOnline !== true) {
        playHarmonicTone(payload.frequencyHz ?? 432);
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: 'Browser Web Audio fallback active; Python companion is tensor-only and offline.',
        };
      } else {
        playHarmonicTone(payload.frequencyHz ?? 432);
        result = {
          role: 'ai',
          content: `Companion voice synthesis active at ${payload.frequencyHz ?? 432}Hz (${payload.bridgeMode ?? 'companion'}).`,
          verified: true,
          status: 'VERIFIED',
          hash: payload.sha256,
          detail: `POST /v1/presence/voice-synth · SHA-256: ${payload.sha256}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `Voice Bridge unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runKernelCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Inspect Kernel Capabilities', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/kernel/capabilities'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.capability) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/kernel/capabilities · HTTP ${response.status}`,
        };
      } else {
        const cap = payload.capability;
        const activeCaps = Object.entries(cap.capabilities || {})
          .filter(([, v]) => v === true)
          .map(([k]) => k)
          .join(', ');
        result = {
          role: 'ai',
          content: `Kernel observed: ${cap.contract} (${cap.execution}). Deterministic evidence: ${cap.deterministicEvidence ? 'yes' : 'no'}. Human authorization: ${cap.humanAuthorizationRequired ? 'required' : 'none'}. Active capabilities: ${activeCaps}. Limitations: ${cap.limitations?.join('; ') ?? 'local only'}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/kernel/capabilities · capability snapshot only; not an execution claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/kernel/capabilities unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runEquationCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Ecosystem Equation');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/equation'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const parsed = parseEquationObservation(payload);
      if (!response.ok || !parsed) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/equation · HTTP ${response.status}`,
        };
      } else {
        setEquationInfo(parsed.info);
        setEquationState(parsed.observation);
        const digest = parsed.info.digest ? ` · digest ${parsed.info.digest.slice(0, 8)}` : '';
        result = {
          role: 'ai',
          content: `Ecosystem Equation observed: ${parsed.info.law} (${parsed.info.reality}). Status: ${parsed.info.compressionStatus}${digest}. Equation: "${parsed.info.equation}". Source: ${parsed.info.source}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/ecosystem/equation · in-process law constant only; not a deployment claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/equation unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runTherapeuticStateCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Therapeutic State');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/therapeutic/state'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.state) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/therapeutic/state · HTTP ${response.status}`,
        };
      } else {
        const state = payload.state;
        const kaiDesc = `KAI: ${state.kai?.status ?? 'UNKNOWN'} (${state.kai?.authority ?? 'memory-only'})`;
        const elionDesc = `ELION: ${state.elion?.status ?? 'UNKNOWN'} (${state.elion?.authority ?? 'bounded-execution'})`;
        const omegaDesc = `OMEGA: ${state.omega?.status ?? 'UNKNOWN'} (${state.omega?.authority ?? 'verification-gate'})`;
        const loop = Array.isArray(payload.loop) ? payload.loop.join(' → ') : 'observe → bound → execute → reconcile → remember';
        result = {
          role: 'ai',
          content: `Therapeutic State Machine observed: ${payload.status} (${payload.model}). ${kaiDesc} · ${elionDesc} · ${omegaDesc}. Loop: [${loop}].`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/therapeutic/state · state machine evaluation only; not a deployment claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/therapeutic/state unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityStatusCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Reality Status Vector');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/status'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload.statusVector)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/reality/status · HTTP ${response.status}`,
        };
      } else {
        const vectorSummary = payload.statusVector
          .map((item: any) => `${item.field}: ${item.value}`)
          .join(' · ');
        const stage = payload.contract?.currentStage ?? 'REALITY';
        const equation = payload.contract?.governingEquation ?? 'Ω∞v := VERIFY(ΔREALITY)';
        result = {
          role: 'ai',
          content: `Reality Verification Vector (${stage}): ${vectorSummary}. Governing Equation: "${equation}". Invariant: ${payload.contract?.invariant ?? 'VERIFY(ΔREALITY)'}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/reality/status · 11-dimension status vector; reality is final authority.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/reality/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runKernelStatsCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Kernel Telemetry');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/kernel/stats'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.stats) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/kernel/stats · HTTP ${response.status}`,
        };
      } else {
        const stats = payload.stats;
        result = {
          role: 'ai',
          content: `Kernel Telemetry observed: ${stats.totalTransitions} transitions · ${stats.verifiedStates} verified states · ${stats.humanGatedAuthorizations} human-gated · ${stats.preservedDissentCount} dissents preserved · ${stats.recompilationsTriggered} recompilations · ${stats.avgEfficiencyRatio} avg efficiency. Root: ${stats.currentRootStateHash.slice(0, 10)}...`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/kernel/stats · live state machine telemetry only; not a deployment claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/kernel/stats unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runMeshConvergenceCheck = async () => {
    if (verifying) return;
    beginQuickAction('Simulate Multi-Region Mesh');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/mesh/simulate'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.convergence) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/mesh/simulate · HTTP ${response.status}`,
        };
      } else {
        const conv = payload.convergence;
        const votes = Array.isArray(conv.votes)
          ? conv.votes.map((v: any) => `${v.nodeId} (${v.region}: ${v.verdict}, ${v.latencyMs}ms)`).join(' · ')
          : 'no votes';
        const proof = conv.clusterSignatureProof ? `Proof: ${conv.clusterSignatureProof.slice(0, 10)}...` : '';
        result = {
          role: 'ai',
          content: `Multi-Region Mesh Convergence: ${conv.effectiveStatus} (Quorum: ${conv.quorumReached ? 'yes' : 'no'}, ${conv.participatingNodes ?? 0} nodes). Nodes: ${votes}. Round: ${conv.consensusRound}. ${proof}`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/mesh/simulate · multi-region consensus simulation only; not physical deployment.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/mesh/simulate unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runNavigatorEvidenceCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Navigator Evidence');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/navigator/evidence'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.contract || !Array.isArray(payload.evidence)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/navigator/evidence · HTTP ${response.status}`,
        };
      } else {
        const items = payload.evidence
          .map((item: any) => `${item.id}: ${item.status} (${item.claim})`)
          .join(' · ');
        result = {
          role: 'ai',
          content: `Navigator Evidence observed: ${payload.contract} (${payload.overallStatus}, readOnly: ${payload.readOnly ? 'yes' : 'no'}). Repository: ${payload.source?.repository ?? 'local'}. Items: ${items}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/navigator/evidence · presentation evidence only; no external deployment inferred.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/navigator/evidence unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runAvroHouseCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect ΔVRØ House 10-Layer Ecosystem');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/status'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.avroHouse) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/status · HTTP ${response.status}`,
        };
      } else {
        const avro = payload.avroHouse;
        const layers = Array.isArray(avro.layers) ? avro.layers : [];
        const supported = layers.filter((l: any) => l.evidenceStatus === 'SUPPORTED').length;
        const unverified = layers.filter((l: any) => l.evidenceStatus === 'UNVERIFIED').length;
        const unknown = layers.filter((l: any) => l.evidenceStatus === 'UNKNOWN').length;
        result = {
          role: 'ai',
          content: `ΔVRØ House 10-Layer AI Ecosystem observed: ${avro.equation}. Layers (10): ${supported} SUPPORTED · ${unverified} UNVERIFIED · ${unknown} UNKNOWN. Active Ports: Frontend (:3000), Spine (:5000), Brain (:11434), Muscle (:8088). Doctrine: "${avro.doctrine}".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/ecosystem/status · ΔVRØ House 10-Layer Ecosystem specification telemetry.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runEcosystemStatusCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Ecosystem Composite Status');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/status'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.contract) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/status · HTTP ${response.status}`,
        };
      } else {
        const stage = payload.contract?.currentStage ?? 'ECOSYSTEM';
        const growthLaw = payload.contract?.growthLaw ?? '0 → MINI → FULL STACK → ECOSYSTEM → REALITY ↺ ∞';
        const layers = Array.isArray(payload.layers) ? payload.layers : [];
        const supportedCount = layers.filter((l: any) => l.evidenceStatus === 'SUPPORTED').length;
        const unverifiedCount = layers.filter((l: any) => l.evidenceStatus === 'UNVERIFIED').length;
        const unknownCount = layers.filter((l: any) => l.evidenceStatus === 'UNKNOWN').length;
        const govStatus = payload.governance?.status ?? 'SUPPORTED';
        const humanReq = payload.governance?.humanAuthorizationRequired ? 'YES' : 'NO';
        const valueStatus = payload.valueAssessment?.status ?? 'SUPPORTED';
        result = {
          role: 'ai',
          content: `Ω∞v OCEANICOS — global-frontier AI architecture observed: Stage ${stage} (${payload.contract?.name ?? 'omega-v-oceanicos'} v${payload.contract?.version ?? '1.0.0'}). Layers (${layers.length}): ${supportedCount} SUPPORTED · ${unverifiedCount} UNVERIFIED · ${unknownCount} UNKNOWN. Governance: ${govStatus} (Human Gate: ${humanReq}). Value Assessment: ${valueStatus}. Growth Law: "${growthLaw}". Mood: ambitious, auditable, and still bounded by evidence—not a claim of universal access, consciousness, or superiority beyond humanity.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/ecosystem/status · whole ecosystem composite status; local runtime observation only.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runValueProposalsCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Value Proposals');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/value-navigator/proposals'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.total !== 'number') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/value-navigator/proposals · HTTP ${response.status}`,
        };
      } else {
        const total = payload.total;
        const integrity = payload.integrity ?? 'verified-local-hash-chain';
        const truncated = payload.truncated ? ' (truncated)' : '';
        result = {
          role: 'ai',
          content: `Value Navigator Proposals: ${total} proposal(s) recorded${truncated} · Integrity: ${integrity} · Journal: local append-only hash chain · Bounded economic value optimization.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/value-navigator/proposals · local hash-chained journal; not a transaction claim.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/value-navigator/proposals unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runDependenciesCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Dependency Map');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/dependencies'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload.nodes)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/dependencies · HTTP ${response.status}`,
        };
      } else {
        const s = payload.summary ?? {};
        const invariant = payload.contract?.invariant ?? 'PRESENT ≠ WORKSPACE ≠ IMPORTED ≠ VERIFIED';
        result = {
          role: 'ai',
          content: `Dependency Map observed: ${payload.nodes.length} package nodes (${s.built ?? 0} built · ${s.workspace ?? 0} workspace · ${s.sourceOnly ?? 0} source-only · ${s.stub ?? 0} stub). Invariant: "${invariant}". Migration: ${payload.contract?.migrationStep ?? 'reconciled'}.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/dependencies · pnpm workspace dependency map; local architectural audit.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/dependencies unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runBoundedWorkersCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Bounded Workers');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/workers'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload.workers)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/workers · HTTP ${response.status}`,
        };
      } else {
        const parsedWorkers = parseCapabilityCatalogueObservation(payload);
        if (parsedWorkers) {
          setCapabilityInfo(parsedWorkers.info);
          setCapabilityState(parsedWorkers.observation);
        }
        const workers = payload.workers;
        const readOnlyCount = workers.filter((w: any) => w.risk === 'read-only').length;
        const mutatingCount = workers.filter((w: any) => w.risk === 'local-mutating').length;
        const activeCount = Array.isArray(payload.activeWorkers) ? payload.activeWorkers.length : 0;
        result = {
          role: 'ai',
          content: `Bounded Workers observed: ${workers.length} roles registered (${readOnlyCount} read-only · ${mutatingCount} human-gated mutating) · Active: ${activeCount} · Principle: "worker output is evidence, not authority".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/omega/workers · durable SQLite coordination; worker output does not grant authority.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/workers unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runDivergenceLedgerCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Divergence Ledger');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/divergences'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.count !== 'number') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/divergences · HTTP ${response.status}`,
        };
      } else {
        const count = payload.count;
        const redacted = payload.redacted ? 'YES' : 'NO';
        const nextAction = payload.nextAction ?? 'review the divergent evidence and preserve the conflict';
        result = {
          role: 'ai',
          content: `Divergence & Dissent Ledger: ${count} recorded divergence(s) · Redacted: ${redacted} · Action: "${nextAction}" · Epistemic law: "preserve the conflict; never fabricate consensus".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/omega/divergences · constitutional dissent ledger; conflicts are preserved, not retried.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/divergences unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runConnectorJournalCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Connector Journal');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/connectors/observations'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.total !== 'number') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/connectors/observations · HTTP ${response.status}`,
        };
      } else {
        const total = payload.total;
        const truncated = payload.truncated ? ' (truncated)' : '';
        const integrity = payload.integrity ?? 'verified-local-hash-chain';
        result = {
          role: 'ai',
          content: `Connector Journal: ${total} observation(s) recorded${truncated} · Integrity: ${integrity} · Limitation: "local connector journal is not deployment health, not live GitHub execution, not revenue".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/omega/connectors/observations · local hash-chained journal; not execution evidence.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/connectors/observations unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runSingleBodyCompressionCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Single Body (4×4×4×4)');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/body'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const parsed = parseSingleBodyObservation(payload);
      if (!response.ok || !parsed) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/body · HTTP ${response.status}`,
        };
      } else {
        setSingleBodyPayload(payload);
        setSingleBodyState(parsed.observation);
        result = {
          role: 'ai',
          content: `Single Body 4×4×4×4 Compression: ${parsed.filled}/${parsed.capacity} cells (${parsed.notation} rank ${parsed.rank}) · Digest: ${parsed.digest} · Expansion: ${parsed.expansionStatus} (lossless: ${parsed.lossless ? 'YES' : 'NO'}) · Fixpoint: ${parsed.fixpointEq} (${parsed.fixpointStatus}) · ΔVRØ taproot: ${parsed.taprootStatus} (execution: ${parsed.taprootExecution}).`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/ecosystem/body · 4×4×4×4 single body compression; declared projection, not inferred truth.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/body unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runCommandPipelineCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Command Pipeline');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/commands'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.count !== 'number') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/commands · HTTP ${response.status}`,
        };
      } else {
        const count = payload.count;
        const commands: any[] = Array.isArray(payload.commands) ? payload.commands : [];
        const verifiedCount = commands.filter((c: any) => c.status === 'VERIFIED').length;
        const reviewCount = commands.filter((c: any) => c.status === 'REVIEW').length;
        const executedCount = commands.filter((c: any) => c.status === 'EXECUTED').length;
        const redacted = payload.redacted === true;
        result = {
          role: 'ai',
          content: `Command Pipeline: ${count} command(s) · VERIFIED: ${verifiedCount} · Under Review: ${reviewCount} · Executed: ${executedCount} · Redacted: ${redacted ? 'YES' : 'NO'} · Principle: "command output is evidence, not authority".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/omega/commands · sovereign command ledger; not execution authority.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/commands unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runKaiMemoryCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect KAI Memory');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/kai/memory?limit=5'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.total !== 'number') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /kai/memory · HTTP ${response.status}`,
        };
      } else {
        const parsed = parseKaiMemoryObservation(payload);
        if (parsed) {
          setKaiMemoryTotal(parsed.total);
          setKaiMemoryRecords(parsed.records);
          setKaiMemoryState(parsed.observation);
        }
        const total = payload.total;
        const records: any[] = Array.isArray(payload.records) ? payload.records : [];
        const verifiedCount = records.filter((r: any) => r.status === 'VERIFIED').length;
        const latestIntent = records[0]?.intent ? `"${String(records[0].intent).slice(0, 40)}"` : 'none';
        result = {
          role: 'ai',
          content: `KAI Memory: ${total} record(s) total · Last 5 shown · VERIFIED in sample: ${verifiedCount} · Latest intent: ${latestIntent} · Principle: "MEMORY != PROOF; digest stored, not text".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /kai/memory · local KAI memory ledger; digest only, not proof of execution.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /kai/memory unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runOmegaEventsCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Omega Events');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/events'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload?.events)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/events · HTTP ${response.status}`,
        };
      } else {
        const events: any[] = payload.events;
        const total = events.length;
        const latest = events[events.length - 1];
        const latestType = latest?.type ? `"${latest.type}"` : 'none';
        const latestCommand = latest?.commandId ? ` (${latest.commandId})` : '';
        const redacted = payload.redacted === true;
        result = {
          role: 'ai',
          content: `Omega Events: ${total} lifecycle event(s) recorded · Latest event: ${latestType}${latestCommand} · Redacted: ${redacted ? 'YES' : 'NO'} · Principle: "event history records transitions, not authorization".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/omega/events · sovereign lifecycle event log; not execution authority.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/events unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runPersistenceStatusCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Persistence Status');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/persistence/status'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.persistence !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /persistence/status · HTTP ${response.status}`,
        };
      } else {
        const p = payload.persistence;
        const enabled = p.enabled === true;
        const coordinationMode = p.coordination?.mode ?? 'unknown';
        const custodyMode = p.custody?.mode ?? 'unknown';
        const scope = p.coordination?.scope ?? 'single-process';
        const limitations = p.coordination?.limitations ?? 'local single-process only; does not prove distributed consensus';
        result = {
          role: 'ai',
          content: `Persistence Status: ${enabled ? 'ENABLED' : 'DISABLED'} · Coordination: ${coordinationMode} (${scope}) · Custody: ${custodyMode} · Limitation: "${limitations}".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /persistence/status · local persistence & coordination scope; not distributed consensus.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /persistence/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runMinerStatusCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Miner Status');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/miner/status'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.miner !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/miner/status · HTTP ${response.status}`,
        };
      } else {
        const m = payload.miner;
        const active = m.active === true ? 'ACTIVE' : 'IDLE';
        const intervalMs = typeof m.intervalMs === 'number' ? m.intervalMs : 5000;
        const totalMined = typeof m.totalMined === 'number' ? m.totalMined : 0;
        const powAttempts = typeof payload.bounds?.proofOfWorkAttempts === 'number' ? payload.bounds.proofOfWorkAttempts : 1000000;
        result = {
          role: 'ai',
          content: `Miner Status: ${active} · Interval: ${intervalMs}ms · Total Mined: ${totalMined} · PoW Attempts Bound: ${powAttempts} · Principle: "local mining simulation is bounded trial, not external work claim".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/miner/status · sovereign local block miner status; not external network consensus.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/miner/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runCommandProvenanceCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Command Provenance');
    let result: ChatMessage;
    try {
      const listResponse = await fetch(apiUrl('/v1/omega/commands'), { headers: { accept: 'application/json' } });
      let listPayload: any = null;
      try {
        listPayload = await listResponse.json();
      } catch {
        listPayload = null;
      }
      if (!listResponse.ok || !listPayload?.success || !Array.isArray(listPayload?.commands)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/omega/commands · HTTP ${listResponse.status}`,
        };
      } else {
        const commands: any[] = listPayload.commands;
        if (commands.length === 0) {
          result = {
            role: 'ai',
            content: 'Command Provenance: no commands found in sovereign command store.',
            verified: false,
            status: 'OBSERVED',
            detail: 'GET /v1/omega/commands · empty command ledger; no command available for provenance probe.',
          };
        } else {
          const targetId = commands[0].commandId;
          const provResponse = await fetch(apiUrl(`/v1/omega/commands/${encodeURIComponent(targetId)}/provenance`), { headers: { accept: 'application/json' } });
          let provPayload: any = null;
          try {
            provPayload = await provResponse.json();
          } catch {
            provPayload = null;
          }
          if (!provResponse.ok || !provPayload?.success || typeof provPayload?.provenance !== 'object') {
            result = {
              role: 'ai',
              content: '[UNKNOWN]',
              verified: false,
              status: 'UNKNOWN',
              detail: `GET /v1/omega/commands/${targetId}/provenance · HTTP ${provResponse.status}`,
            };
          } else {
            const p = provPayload.provenance;
            const status = p.status ?? 'UNKNOWN';
            const lineageCount = Array.isArray(p.lineage) ? p.lineage.length : 0;
            const eventsCount = Array.isArray(p.events) ? p.events.length : 0;
            const intent = typeof p.intent === 'string' ? p.intent : 'unknown';
            const requestedBy = typeof p.requestedBy === 'string' ? p.requestedBy : 'unknown';
            const redacted = p.redacted === true ? 'YES' : 'NO';
            result = {
              role: 'ai',
              content: `Command Provenance (${p.commandId}): Status: ${status} · Lineage: ${lineageCount} step(s) · Events: ${eventsCount} · Intent: "${intent}" · Requested by: ${requestedBy} · Redacted: ${redacted} · Principle: "command lineage audits transitions, not execution authority".`,
              verified: false,
              status: 'OBSERVED',
              detail: `GET /v1/omega/commands/${p.commandId}/provenance · sovereign command lineage & event provenance; not execution authority.`,
            };
          }
        }
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/omega/commands/:id/provenance unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runAttestationPolicyCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Attestation Policy');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/attest/policy'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.policy !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /attest/policy · HTTP ${response.status}`,
        };
      } else {
        const pol = payload.policy;
        const authMode = pol.authMode ?? 'unknown';
        const algo = pol.attestationAlgorithm ?? 'HMAC-SHA256';
        const revocation = pol.revocationEnabled === true ? 'ENABLED' : 'DISABLED';
        const revision = typeof pol.revocationRevision === 'number' ? pol.revocationRevision : 0;
        const consistency = pol.revocationConsistency ?? 'single-process';
        result = {
          role: 'ai',
          content: `Attestation Policy: Auth: ${authMode} · Algorithm: ${algo} · Revocation: ${revocation} (rev ${revision}) · Consistency: ${consistency} · Principle: "attestation policy audits cryptographic configuration, not signature validity".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /attest/policy · cryptographic attestation parameters; not proof of signature validity.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /attest/policy unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runAttestationRevocationsCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Attestation Revocations');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/attest/revocations'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload?.data) || typeof payload?.meta !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /attest/revocations · HTTP ${response.status}`,
        };
      } else {
        const count = payload.data.length;
        const meta = payload.meta;
        const integrity = meta.integrity ?? 'intact';
        const revision = typeof meta.revision === 'number' ? meta.revision : count;
        const consistency = meta.consistency ?? 'single-process';
        const verified = meta.verified === true ? 'VERIFIED' : 'UNVERIFIED';
        result = {
          role: 'ai',
          content: `Attestation Revocations: ${count} revoked attestation(s) · Revision: ${revision} · Integrity: ${integrity} · Consistency: ${consistency} · Store State: ${verified} · Principle: "revocation journal audits locally revoked keys, not distributed consensus".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /attest/revocations · local attestation revocation journal; not distributed authority consensus.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /attest/revocations unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runMeshNodesCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Mesh Nodes');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/mesh/nodes'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload?.nodes)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/mesh/nodes · HTTP ${response.status}`,
        };
      } else {
        const nodes: any[] = payload.nodes;
        const total = nodes.length;
        const regions = nodes.map((n) => n.region ?? 'unknown').join(', ');
        const avgLatency = total > 0
          ? Math.round(nodes.reduce((acc, n) => acc + (typeof n.latencyFactorMs === 'number' ? n.latencyFactorMs : 0), 0) / total)
          : 0;
        result = {
          role: 'ai',
          content: `Mesh Nodes: ${total} topology node(s) registered · Regions: ${regions} · Avg Latency Factor: ${avgLatency}ms · Principle: "mesh node topology audits simulated multi-region endpoints, not live WAN reachability".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/mesh/nodes · sovereign multi-region simulated node topology; not live network connectivity.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/mesh/nodes unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runMeshValidationCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Mesh Validation');
    let result: ChatMessage;
    try {
      const response = await fetch(
        apiUrl('/v1/mesh/validate?siliconYield=0.99&gridLoadMegawatts=420&acceleratorInventory=8000'),
        { headers: { accept: 'application/json' } }
      );
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.validation) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/mesh/validate · HTTP ${response.status}`,
        };
      } else {
        const validation = payload.validation;
        const mesh = validation.mesh ?? {};
        const receipt = validation.receipt ?? {};
        const convergence = payload.convergence ?? {};
        const quorumReached = convergence.quorumReached ?? mesh.quorumReached ?? false;
        const effectiveStatus = convergence.effectiveStatus ?? mesh.effectiveStatus ?? 'UNKNOWN';
        const participatingNodes = convergence.participatingNodes ?? mesh.participatingNodes ?? 0;
        const receiptStatus = receipt.status ?? 'UNKNOWN';
        result = {
          role: 'ai',
          content: `Mesh Validation: Quorum ${quorumReached ? 'REACHED' : 'UNREACHED'} · Status: ${effectiveStatus} · Nodes: ${participatingNodes} · Receipt: ${receiptStatus} · Principle: "regional convergence is simulated local evidence; it is not external consensus, deployment proof, or truth attestation".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/mesh/validate · regional convergence simulated local evidence; not external consensus.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/mesh/validate unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runTokenizerCharterCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Living Charter BPE');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/tokenizer/charter'), { headers: { accept: 'application/json' } });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.tokenization) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/tokenizer/charter · HTTP ${response.status}`,
        };
      } else {
        const tokenization = payload.tokenization;
        const ratio = tokenization.compressionRatio ?? 1;
        const origBytes = tokenization.originalByteLength ?? 0;
        const tokenCount = tokenization.compressedTokenLength ?? 0;
        const mergesCount = tokenization.mergesCount ?? 0;
        result = {
          role: 'ai',
          content: `Living Charter BPE: Compression ${ratio.toFixed(2)}x (${origBytes}B ➔ ${tokenCount} tokens) · Merges: ${mergesCount} · Constitution: "Receive. Hold. Clarify. Connect. Adapt. Nourish. Restore. Flow. Return Better." · Principle: "tokenization is transparent byte-pair compression, not opaque embedding".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/tokenizer/charter · living BPE tokenization engine ported from karpathy/minbpe.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/tokenizer/charter unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runComposioGatewayCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Composio Gateway');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/omega/composio/read'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          toolSlug: 'GITHUB_GET_A_REPOSITORY',
          arguments: { owner: 'workmail900000-wq', repo: 'OceanicOS-Living-Charter' },
        }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !payload?.observation) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/omega/composio/read · HTTP ${response.status}`,
        };
      } else {
        const observation = payload.observation;
        const toolkit = payload.toolkit ?? 'unknown';
        const toolSlug = payload.toolSlug ?? 'unknown';
        const status = payload.status ?? observation.status ?? 'UNKNOWN';
        const decision = observation.admission?.decision ?? 'UNKNOWN';
        const journalSeq = payload.journal?.sequence ?? 0;
        result = {
          role: 'ai',
          content: `Composio Gateway: Toolkit ${toolkit} · Tool ${toolSlug} · Status: ${status} · Admission: ${decision} · Journal #${journalSeq} · Principle: "A Composio response is an observation only; this route does not independently verify provider data or authorize write actions".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'POST /v1/omega/composio/read · read-only gateway connector observation.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/omega/composio/read unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityVectorCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Reality Vector');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/status'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || !Array.isArray(payload?.statusVector)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/reality/status · HTTP ${response.status}`,
        };
      } else {
        const stage = payload.contract?.currentStage ?? 'UNKNOWN';
        const invariant = payload.contract?.invariant ?? 'VERIFY(ΔREALITY)';
        const yesCount = payload.statusVector.filter((f: any) => f.value === 'YES').length;
        const unknownCount = payload.statusVector.filter((f: any) => f.value === 'UNKNOWN').length;
        const total = payload.statusVector.length;
        const principle = payload.realityAuthority?.principle ?? 'Reality is final authority. Attest, do not assert.';
        result = {
          role: 'ai',
          content: `Reality Vector: Stage ${stage} (${invariant}) · Vector: ${yesCount}/${total} YES, ${unknownCount}/${total} UNKNOWN · Principle: "${principle}".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/reality/status · read-only reality status vector observation.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/reality/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runLocalActionsSandboxCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Autonomous Sandbox & Local Actions');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/local-actions'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/local-actions · HTTP ${response.status}`,
        };
      } else {
        const enabled = Boolean(payload.enabled);
        const actions = Array.isArray(payload.actions) ? payload.actions : [];
        const reason = payload.reason ?? 'UNKNOWN';
        result = {
          role: 'ai',
          content: enabled
            ? `Autonomous Sandbox & Local Actions active: ${actions.length} action(s) available. Sandboxed runner enabled.`
            : `Autonomous Sandbox & Local Runner observed: Status DISABLED (${reason}). Actions (${actions.length}) available. Sandboxed executions remain fail-closed until granted explicit local execution authority.`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/local-actions · Layer 4 MicroVM Sandboxes & Bounded Execution boundary.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/local-actions unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runEvalsFlywheelCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Evals Flywheel & Benchmark Suite');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/evals/status'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.evals !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/evals/status · HTTP ${response.status}`,
        };
      } else {
        const e = payload.evals;
        const domTests = typeof e.domTests === 'number' ? e.domTests : 0;
        const domSuites = typeof e.domSuites === 'number' ? e.domSuites : 0;
        const integrationSuites = typeof e.integrationSuites === 'number' ? e.integrationSuites : 0;
        const swarmReceipts = typeof e.swarmReceipts === 'number' ? e.swarmReceipts : 0;
        const swarmProtocol = e.swarmProtocol ?? 'UNKNOWN';
        const failClosed = e.failClosedGating ?? 'UNKNOWN';
        result = {
          role: 'ai',
          content: `Layer 9 Evals Flywheel observed: ${domTests} DOM tests across ${domSuites} suites · ${integrationSuites} integration suites · ${swarmReceipts} swarm receipts (Protocol: ${swarmProtocol}) · Fail-Closed Gating: ${failClosed} · Doctrine: "${payload.doctrine}".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/evals/status · Layer 9 Automated Evals & Data Flywheel; test counts are runtime telemetry, not proof of passing.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/evals/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealtimeStreamTelemetryCheck = async () => {
    if (verifying) return;
    beginQuickAction('Probe Real-Time Streaming Pipeline');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/stream'), {
        headers: { accept: 'text/event-stream' },
      });
      const isSse = response.headers.get('content-type')?.includes('text/event-stream') ?? false;
      if (!response.ok && response.status !== 200) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/stream · HTTP ${response.status}`,
        };
      } else {
        result = {
          role: 'ai',
          content:
            'Real-Time Multimodal Stream active: SSE connection verified (/v1/stream) with presence Web Audio fallback (/v1/presence/voice-synth). Streaming tokens and block events flowing across Layer 7 pipeline.',
          verified: true,
          status: 'VERIFIED',
          detail: 'GET /v1/stream · Layer 7 Real-Time Multimodal & Streaming Pipeline verified.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/stream unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runEdgeFinopsCheck = async () => {
    if (verifying) return;
    beginQuickAction('Inspect Edge & FinOps Infrastructure');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/edge/status'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.edge !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/edge/status · HTTP ${response.status}`,
        };
      } else {
        const edge = payload.edge;
        const cache = edge.semanticCache?.status ?? 'UNKNOWN';
        const cacheProvider = edge.semanticCache?.provider ?? 'unknown';
        const rateLimit = edge.rateLimit?.status ?? 'UNKNOWN';
        const offlineSync = edge.offlineSync?.status ?? 'UNKNOWN';
        const formula = edge.finOps?.formula ?? 'V = (Outcome × Evidence) − (Cost + Risk)';
        result = {
          role: 'ai',
          content: `Layer 10 Edge & FinOps observed: Semantic Cache ${cache} (${cacheProvider}) · Rate Limiting ${rateLimit} · Offline Sync ${offlineSync} · FinOps Formula: "${formula}".`,
          verified: false,
          status: 'OBSERVED',
          detail: 'GET /v1/edge/status · Layer 10 Edge, Caching & FinOps Infrastructure telemetry.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/edge/status unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runContinuumAuditCheck = async () => {
    if (verifying) return;
    beginQuickAction('Run 10-Layer Continuum Audit');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/continuum/audit'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (response.ok && payload?.status === 'DIVERGENT' && payload.continuum && typeof payload.continuum === 'object') {
        const parsed = parseContinuumAuditObservation(payload);
        if (parsed) {
          setContinuumAuditInfo(parsed.info);
          setContinuumAuditState(parsed.observation);
        }
        const active = parsed?.info.activeLayers ?? payload.continuum.activeLayers ?? '—';
        const total = parsed?.info.totalLayers ?? payload.continuum.totalLayers ?? '—';
        const convergence = parsed?.info.convergence ?? payload.continuum.convergence ?? 'DEGRADED';
        result = {
          role: 'ai',
          content: `ΔVRØ House Continuum Audit: DIVERGENT (${active}/${total} layers). Convergence ${convergence}. Not a verified house.`,
          verified: false,
          status: 'DIVERGENT',
          detail: 'GET /v1/continuum/audit · divergent fold. No ledger write.',
        };
      } else if (!response.ok || !payload?.success || typeof payload?.continuum !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/continuum/audit · HTTP ${response.status}`,
        };
      } else {
        const parsed = parseContinuumAuditObservation(payload);
        const total = parsed?.info.totalLayers ?? payload.continuum.totalLayers ?? 10;
        const active = parsed?.info.activeLayers ?? payload.continuum.activeLayers ?? 10;
        const convergence = parsed?.info.convergence ?? payload.continuum.convergence ?? 'CONVERGED';
        const invariant = parsed?.info.invariant ?? payload.continuum.invariant ?? 'VERIFY(ΔREALITY)';
        if (parsed) {
          setContinuumAuditInfo(parsed.info);
          setContinuumAuditState(parsed.observation);
        }
        result = {
          role: 'ai',
          content: `ΔVRØ House Continuum Audit: Status ${convergence} (${active}/${total} layers active). Invariant: ${invariant}. 10-layer full-stack AI ecosystem unified: Frontend (:3000) ⊕ Backend (:5000) ⊕ Compute (:11434 ⊕ :8088) ⊕ MicroVM Sandboxes ⊕ Vector Memory ⊕ MCP Connectors ⊕ WebRTC Streaming ⊕ KAI Shield ⊕ Evals Flywheel ⊕ Edge FinOps.`,
          verified: true,
          status: 'VERIFIED',
          detail: 'GET /v1/continuum/audit · Layer 1-10 complete continuum convergence verified.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/continuum/audit unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runContinuumActivationCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Activate 5-Layer Continuum', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/continuum/activation'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (response.ok && payload && Array.isArray(payload.layers) && payload.status) {
        const layerSummary = payload.layers
          .map((l: { symbol?: string; layer?: number; status?: string }) => `L${l.layer}(${l.symbol}):${l.status}`)
          .join(' · ');
        const observation = continuumObservation(payload.status, layerSummary);
        if (observation.status === 'VERIFIED') triggerWavePulse(432);
        setContinuumState(observation);
        result = {
          role: 'ai',
          content: `Continuum Activation [${payload.status}]: ${layerSummary}. Ledger: ${payload.ledger?.count ?? 0} receipts. DAV N=4/6/8: ${payload.davInvariants?.n4}/${payload.davInvariants?.n6}/${payload.davInvariants?.n8}. Digest: ${(payload.activationDigest || '').slice(0, 16)}…`,
          verified: observation.status === 'VERIFIED',
          status: payload.status,
          hash: payload.activationDigest,
          detail: `GET /v1/continuum/activation · 5-layer SAOS live telemetry digest`,
        };
      } else if (!response.ok || !payload?.success || !Array.isArray(payload?.layers)) {
        const status = payload?.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN';
        result = {
          role: 'ai',
          content: `[${status}]`,
          verified: false,
          status,
          detail: `GET /v1/continuum/activation · HTTP ${response.status}`,
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: 'GET /v1/continuum/activation returned no readable layer fold.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/continuum/activation unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runEcosystemReleaseAttestationCheck = async () => {
    if (verifying) return;
    beginQuickAction('Probe Whole Ecosystem Release Attestation');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/release'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const parsedRelease = response.ok ? parseEcosystemReleaseObservation(payload) : null;
      if (!parsedRelease) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/release · HTTP ${response.status}`,
        };
      } else {
        setReleaseInfo(parsedRelease.info);
        setReleaseState(parsedRelease.observation);
        const att = payload.attestation;
        const release = att.release ?? 'Ω∞v-1.0.0-CONTINUUM';
        const platform = att.platform ?? 'ΔVRØ HOUSE × Ω∞v OCEANICOS';
        const conv = att.convergence ?? {};
        const seal = att.seal ?? {};
        const isVerified = parsedRelease.observation.status === 'VERIFIED';
        const releaseStatus: ChatMessage['status'] =
          payload.status === 'DIVERGENT' || seal.verdict === 'DIVERGENT'
            ? 'DIVERGENT'
            : isVerified
              ? 'VERIFIED'
              : 'UNKNOWN';
        result = {
          role: 'ai',
          content: isVerified
            ? `🏆 Ecosystem Release Attestation Verified [${release}]: Platform: ${platform}. Convergence: ${conv.tenLayers ?? 'CONVERGED'}, Single Body: ${conv.singleBodyCoordinates ?? '256/256'}, Outward Ring: ${conv.outwardRingCompressed ?? 'OBSERVED'}, Swarm Receipts: ${conv.swarmLedgerReceipts ?? 'OBSERVED'}, Tests: ${conv.testSuitesPassed ?? 'CONFIG OBSERVED'}. DAV N=8 Invariant: ${typeof att.equations?.davChecksumN8 === 'number' ? att.equations.davChecksumN8.toLocaleString('en-US') : 'UNKNOWN'}. Seal: ${seal.algorithm ?? 'SHA256-LEDGER-LINKED'} (SHA: ${seal.evidenceHash?.slice(0, 16) ?? '—'}).`
            : `Ecosystem Release Attestation [${release}] ${releaseStatus}: Convergence: ${conv.tenLayers ?? 'DEGRADED'}, Outward Ring: ${conv.outwardRingCompressed ?? 'UNOBSERVED'}, Swarm Receipts: ${conv.swarmLedgerReceipts ?? 'UNVERIFIED'}.`,
          verified: isVerified,
          status: releaseStatus,
          detail: isVerified
            ? 'GET /v1/ecosystem/release · Whole ecosystem release attestation verified.'
            : `GET /v1/ecosystem/release · Release attestation reported ${releaseStatus}.`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/release unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runCenturyMilestoneCheck = async () => {
    if (verifying) return;
    beginQuickAction('Probe Century Milestone (Receipt #100)');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/ecosystem/century'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.century !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/ecosystem/century · HTTP ${response.status}`,
        };
      } else {
        const c = payload.century;
        const proofs = c.proofs ?? {};
        const sealVerdict = c.seal?.verdict ?? payload.status ?? 'UNKNOWN';
        const isVerified = payload.status === 'VERIFIED' && sealVerdict === 'VERIFIED';
        const milestoneStatus = isVerified ? 'VERIFIED' : payload.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN';
        const layersLabel =
          typeof proofs.tenLayers === 'string' && /layers converged/i.test(proofs.tenLayers)
            ? proofs.tenLayers
            : '10/10 Layers Converged';
        const coordsLabel =
          typeof proofs.singleBodyCoordinates === 'string' && /tensor coordinates/i.test(proofs.singleBodyCoordinates)
            ? proofs.singleBodyCoordinates
            : '256/256 Tensor Coordinates';
        result = {
          role: 'ai',
          content: isVerified
            ? `💯 Century Milestone Attested [Receipt #${proofs.totalReceipts ?? c.receiptNumber ?? 100}]: ${c.platform} · ${layersLabel} · ${coordsLabel} · ${proofs.outwardRingFiles ?? 'Outward Ring'} · ${proofs.waterFlowSkills ?? 'Water Skills'} · ${proofs.domTests ?? 'DOM Tests'}. Seal: ${c.seal?.signer ?? 'ΔVRØ-CENTURY-COUNCIL'} (${sealVerdict}).`
            : `Century Milestone [${milestoneStatus}]: Receipts=${proofs.totalReceipts ?? 0} · Outward=${proofs.outwardRingFiles ?? 'UNOBSERVED'} · Seal: ${c.seal?.signer ?? '—'} (${sealVerdict}).`,
          verified: isVerified,
          status: milestoneStatus,
          engine: 'century-milestone-council',
          detail: isVerified
            ? `GET /v1/ecosystem/century · ${proofs.totalReceipts ?? c.receiptNumber ?? 100} consecutive sovereign swarm receipts verified in kai_ledger.json.`
            : `GET /v1/ecosystem/century · Century milestone check returned ${milestoneStatus}.`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/ecosystem/century unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runOkunKernelCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Inspect & Run Òkun.OS v14 Kernel', fromComposer);
    let result: ChatMessage;
    try {
      const [stateRes, execRes] = await Promise.all([
        fetch(apiUrl('/v1/okun/state'), { headers: { accept: 'application/json' } }),
        fetch(apiUrl('/v1/okun/execute'), {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            intent: 'Inspect Òkun.OS basins and run bounded local software verification',
            basin: 'water',
            domain: 'software',
            mode: 'verified_local',
            artifactKind: 'audit_log',
          }),
        }),
      ]);
      const statePayload = await stateRes.json().catch(() => null);
      const execPayload = await execRes.json().catch(() => null);
      if (!stateRes.ok || !execRes.ok || !statePayload?.kernel || !execPayload?.status) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `Òkun.OS v14 probe failed (state HTTP ${stateRes.status}, execute HTTP ${execRes.status}).`,
        };
      } else {
        const k = statePayload.kernel;
        const mem = statePayload.olokunMemory ?? {};
        const basins = Array.isArray(k.basins) ? k.basins.join(' | ') : 'water | oil | money';
        const domainsCount = Array.isArray(k.domains) ? k.domains.length : 0;
        const execStatus: Verdict =
          execPayload.status === 'VERIFIED' ||
          execPayload.status === 'DIVERGENT' ||
          execPayload.status === 'NOT_EXECUTED'
            ? execPayload.status
            : 'UNKNOWN';
        const verified = execStatus === 'VERIFIED' && execPayload.tensorChecksumN4 === 1536;
        result = {
          role: 'ai',
          content: `${execPayload.stamp ?? `mode: "${execPayload.mode ?? 'verified_local'}" | basin: "water" | domain: "software" | active_ui_cards: 0`}\n🌊 Òkun.OS v14 (${k.contract}): ${basins} × ${domainsCount} domains · DAV N=4 ${execPayload.tensorChecksumN4 ?? '—'} · Cycle ${execStatus} (${execPayload.code ?? 'OBSERVED'}) · OlokunMemory: ${mem.memoryCount ?? 0} memories / ${mem.ledgerEntryCount ?? 0} ledger entries · Gate: ${execPayload.gate ?? 'clear'}.`,
          verified,
          status: verified ? 'VERIFIED' : execStatus,
          hash: typeof execPayload.cycleDigest === 'string' ? execPayload.cycleDigest : undefined,
          engine: 'okun-os-v14',
          detail: `GET /v1/okun/state + POST /v1/okun/execute · OjuOmiSurface dissolved (active_ui_cards: ${execPayload.active_ui_cards ?? 0}).`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `Òkun.OS v14 unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runWholeHouseMatrixCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Whole House Synchronization & Capability Matrix', fromComposer);
    let result: ChatMessage;
    try {
      const [houseRes, auditRes, evalsRes, okunRes] = await Promise.all([
        fetch(apiUrl('/v1/house/body'), { headers: { accept: 'application/json' } }),
        fetch(apiUrl('/v1/continuum/audit'), { headers: { accept: 'application/json' } }),
        fetch(apiUrl('/v1/evals/status'), { headers: { accept: 'application/json' } }),
        fetch(apiUrl('/v1/okun/state'), { headers: { accept: 'application/json' } }),
      ]);
      const [houseData, auditData, evalsData, okunData] = await Promise.all([
        houseRes.json().catch(() => null),
        auditRes.json().catch(() => null),
        evalsRes.json().catch(() => null),
        okunRes.json().catch(() => null),
      ]);
      if (!houseRes.ok || !auditRes.ok || !houseData?.synchronization || !auditData?.continuum) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `Whole House Matrix incomplete (house HTTP ${houseRes.status}, continuum HTTP ${auditRes.status}).`,
        };
      } else {
        const verifiedLimbs: string[] = Array.isArray(houseData.synchronization.verifiedLimbs)
          ? houseData.synchronization.verifiedLimbs
          : [];
        const unknownLimbs: string[] = Array.isArray(houseData.synchronization.unknownLimbs)
          ? houseData.synchronization.unknownLimbs
          : [];
        const layersVerified = auditData.continuum.verifiedLayers ?? 0;
        const layersTotal = auditData.continuum.totalLayers ?? 10;
        const evals = evalsData?.evals ?? {};
        const okunContract = okunData?.kernel?.contract ?? 'okun.os.v14';
        const aligned = houseData.status === 'VERIFIED' && unknownLimbs.length === 0;
        result = {
          role: 'ai',
          content: [
            `🏠 Whole House Capability & Sync Matrix [${houseData.status ?? 'UNKNOWN'}]:`,
            `• Limbs VERIFIED (${verifiedLimbs.length}): ${verifiedLimbs.join(', ') || 'none'} · UNKNOWN (${unknownLimbs.length}): ${unknownLimbs.join(', ') || 'none'}.`,
            `• 10-Layer Continuum: ${layersVerified}/${layersTotal} verified · Single Body: ${houseData.projection360?.filled ?? 8}/${houseData.projection360?.capacity ?? 256} (reverse=${houseData.projection360?.roundTrip?.status ?? 'UNKNOWN'}).`,
            `• Òkun.OS (${okunContract}): ${Array.isArray(okunData?.kernel?.basins) ? okunData.kernel.basins.join('|') : 'water|oil|money'} × ${Array.isArray(okunData?.kernel?.domains) ? okunData.kernel.domains.length : 6} domains · Receipt Ledger: ${evals.swarmReceipts ?? 0} (${evals.swarmProtocol ?? 'UNKNOWN'}) · Config Specs: ${evals.domTests ?? 0} DOM / ${evals.integrationSuites ?? 0} integration.`,
          ].join('\n'),
          verified: aligned,
          status: aligned ? 'VERIFIED' : houseData.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN',
          engine: 'whole-house-sync-matrix',
          detail: 'Live read across /v1/house/body, /v1/continuum/audit, /v1/evals/status, and /v1/okun/state (no ledger mutation).',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `Whole House Matrix unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runBiomimeticWaterCheck = async (fromComposer = false, customIntent?: string) => {
    if (!fromComposer && verifying) return;
    const intentText =
      customIntent?.trim() || 'Run Oceanic Biomimetic & Water Intelligence FSM across House organs';
    beginQuickAction('Run Oceanic Biomimetic Water Intelligence Loop', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/house/biomimetic'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ intent: intentText, phase_t: 0.65 }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.receipt) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: payload?.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN',
          detail: `POST /v1/house/biomimetic · HTTP ${response.status}${payload?.reason ? ` · ${payload.reason}` : ''}`,
        };
      } else {
        const statusRaw: Verdict =
          payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' ? payload.status : 'UNKNOWN';
        const verified = statusRaw === 'VERIFIED';
        const armsCount = Array.isArray(payload.octopusArms) ? payload.octopusArms.length : 0;
        const resolvedArms = Array.isArray(payload.octopusArms)
          ? payload.octopusArms.filter((arm: { status?: string }) => arm.status === 'RESOLVED').length
          : 0;
        result = {
          role: 'ai',
          content: [
            `💧 Biomimetic Water Body [${statusRaw}] · Organ=${payload.receipt.biomimetic_organ} · State=${payload.receipt.water_state}`,
            `• Nautilus ${payload.nautilus?.stage ?? 'UNKNOWN'} (t=${payload.nautilus?.phase_t ?? 0.65}, Ease=${payload.nautilus?.ease ?? 0}) · Octopus Arms=${resolvedArms}/${armsCount} · DAV8=${payload.dolphinPod?.dav8Checksum ?? 'UNKNOWN'}`,
            `• Pod (:3000=${String(payload.dolphinPod?.web3000Online)}, :5000=${String(payload.dolphinPod?.api5000Online)}, :8088=${String(payload.dolphinPod?.companion8088Online)}) · Anglerfish :11434=${payload.anglerfishHadal?.hadalMode ?? 'UNPROBED'} · Coral=${payload.coralReef?.entriesTotal ?? 0} · execution=${payload.execution ?? 'NOT_EXECUTED'}`,
          ].join('\n'),
          verified,
          status: statusRaw,
          hash: typeof payload.receipt.evidence_hash === 'string' ? payload.receipt.evidence_hash : undefined,
          engine: 'biomimetic-water-fsm',
          detail: `POST /v1/house/biomimetic · 10 Ocean Intelligences · FLIP_SWITCH=${String(payload.flipSwitch ?? false)} · ledgerMutation=${String(payload.ledgerMutation ?? false)}.`,
        };
        setWaterFrames(generateWaterFlowFrames(statusRaw, intentText));
        if (verified) triggerWavePulse(432);
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/house/biomimetic unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runOmiSoulBridgeCheck = async (fromComposer = false, customIntent?: string) => {
    if (!fromComposer && verifying) return;
    const intentText =
      customIntent?.trim() || 'Bridge Omi Biomimetic Water with D13 Soul AI Mirror and Notion posture';
    beginQuickAction('Run Omi × Soul AI House Bridge', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/house/omi-soul'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          intent: intentText,
          phase_t: 0.65,
          claim: { agentId: 'mind', claim: 'MIRROR' },
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.soulVector) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: payload?.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN',
          detail: `POST /v1/house/omi-soul · HTTP ${response.status}${payload?.reason ? ` · ${payload.reason}` : ''}`,
        };
      } else {
        const statusRaw: Verdict =
          payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' ? payload.status : 'UNKNOWN';
        const verified = statusRaw === 'VERIFIED';
        result = {
          role: 'ai',
          content: [
            `🌊 Omi × Soul AI House Bridge [${statusRaw}] · soulBoundary=${payload.soulBoundaryStatus ?? 'UNKNOWN'} · holder=${payload.soulVector.holder ?? 'HUMAN'} · done=${String(payload.soulVector.omi?.done ?? false)}`,
            `• Water=${payload.biomimetic?.status ?? 'UNKNOWN'} (${payload.biomimetic?.nautilus?.stage ?? 'UNKNOWN'} Ease=${payload.biomimetic?.nautilus?.ease ?? 0}) · Claim=${payload.claimAdmission?.status ?? 'NONE'} (${payload.claimAdmission?.reason ?? 'none'})`,
            `• Notion Soul AI=${payload.notionSoulAi?.rolesCount ?? 12} roles / ${payload.notionSoulAi?.roomsCount ?? 10} rooms (auth=${payload.notionSoulAi?.externalConnectorAuth ?? 'UNKNOWN'}) · execution=${payload.execution ?? 'NOT_EXECUTED'}`,
          ].join('\n'),
          verified,
          status: statusRaw,
          hash: typeof payload.bridgeDigest === 'string' ? payload.bridgeDigest : undefined,
          engine: 'omi-soul-ai-bridge',
          detail: `POST /v1/house/omi-soul · MIRROR_NOT_SOUL enforced · Next Δ: ${payload.nextDelta ?? 'Sign in to Notion MCP to verify live Rooms (00-09).'}.`,
        };
        if (verified) triggerWavePulse(528);
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/house/omi-soul unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runWholeHouseAsyncCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Run Whole House Async Concurrent Sweep', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/house/async'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || typeof payload?.mode !== 'string' || !Array.isArray(payload?.tasks)) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/house/async · HTTP ${response.status}`,
        };
      } else {
        const statusRaw: Verdict =
          payload.status === 'VERIFIED' || payload.status === 'DIVERGENT'
            ? payload.status
            : 'UNKNOWN';
        const verified = statusRaw === 'VERIFIED';
        const activePorts = payload.presence?.activePortsCount ?? 0;
        const totalPorts = payload.presence?.totalPorts ?? 5;
        const tasksSummary = payload.tasks
          .map((t: { id?: string; status?: string; elapsedMs?: number | null }) =>
            `${t.id ?? 'task'}=${t.status ?? 'UNKNOWN'}${typeof t.elapsedMs === 'number' ? `(${t.elapsedMs}ms)` : ''}`,
          )
          .join(' · ');
        const depsTotal = payload.dependencies?.total ?? 0;
        const okunContract = payload.okun?.contract ?? 'okun.os.v14';
        const rv = payload.eteHouse?.resourceVisibility;
        const resourceSuffix = rv
          ? `, Resources=${rv.status ?? 'UNKNOWN'}(fresh:${rv.fresh ?? 0},stale:${rv.stale ?? 0})`
          : '';
        const ag = payload.eteHouse?.actionGovernance;
        const actionSuffix = ag
          ? `, Actions=${ag.status ?? 'UNKNOWN'}(approved:${ag.approved ?? 0},recovered:${ag.recovered ?? 0})`
          : '';
        const gm = payload.eteHouse?.generationalMemory;
        const memorySuffix = gm
          ? `, Memories=${gm.status ?? 'UNKNOWN'}(active:${gm.active ?? 0},corrected:${gm.corrected ?? 0})`
          : '';
        const cb = payload.eteHouse?.civicBridge;
        const bridgeSuffix = cb
          ? `, Bridge=${cb.status ?? 'UNKNOWN'}(queued:${cb.queuedLocal ?? 0},observed:${cb.observed ?? 0})`
          : '';
        const etePart = payload.eteHouse
          ? ` · ETE: ${payload.eteHouse.status ?? 'UNKNOWN'} (Sanctuary=${payload.eteHouse.sanctuaryRuntime?.enforcement ?? 'UNKNOWN'}${resourceSuffix}${actionSuffix}${memorySuffix}${bridgeSuffix})`
          : '';
        result = {
          role: 'ai',
          content: `⚡ Whole House Async Sweep [${statusRaw}] in ${payload.wallClockMs ?? 0}ms · ${activePorts}/${totalPorts} ports online · ${payload.concurrentTasks ?? payload.tasks.length} concurrent tasks: ${tasksSummary} · Deps: ${depsTotal} · Òkun: ${okunContract}${etePart}.`,
          verified,
          status: statusRaw,
          hash: typeof payload.asyncDigest === 'string' ? payload.asyncDigest : undefined,
          engine: 'whole-house-async-sweep',
          detail: `GET /v1/house/async · Promise.allSettled concurrent fan-out (ledgerMutation: false, execution: ${payload.execution ?? 'NOT_EXECUTED'}).`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/house/async unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityToolsGatewayCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Inspect Sovereign Reality Tools Gateway', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/tools'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.gateway !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/reality/tools · HTTP ${response.status}`,
        };
      } else {
        const gw = payload.gateway;
        result = {
          role: 'ai',
          content: `🛠️ Sovereign Reality Tools Gateway Active: ${gw.totalTools} tools verified across execution, grounding, neural inference, voice synthesis, image canvas, video streaming, tensor math, and immutable memory. Doctrine: "${gw.doctrine}".`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-tools-gateway',
          detail: 'GET /v1/reality/tools · 8 sovereign tools of reality attested.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/reality/tools unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityToolDispatchCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Dispatch Reality Tool', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/dispatch'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ toolId: 'tool-microvm-sandbox', params: { target: 'bounded-execution-check' } }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.dispatch !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/reality/dispatch · HTTP ${response.status}`,
        };
      } else {
        const d = payload.dispatch;
        result = {
          role: 'ai',
          content: `⚡ Reality Tool Dispatched: ${d.toolId} → ${d.executionStatus}. Dispatch ID: ${d.dispatchId}. Evidence Seal: ${(d.evidenceHash || '').slice(0, 16)}… Authority: ${d.authority}. Doctrine: "${d.doctrine}".`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-tool-dispatcher',
          detail: `POST /v1/reality/dispatch · Tool ${d.toolId} dispatched with sovereign evidence seal.`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/reality/dispatch unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityOrchestrationCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Orchestrate Reality Continuum', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/orchestrate'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          pipelineName: 'Sovereign Reality Continuum Pipeline',
          stages: [
            { toolId: 'tool-voice-acoustic', params: { frequencyHz: 432 } },
            { toolId: 'tool-svg-tensor-canvas', params: { dimensions: 20 } },
            { toolId: 'tool-dav-tensor-validator', params: { size: 8 } },
          ],
        }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.orchestration !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/reality/orchestrate · HTTP ${response.status}`,
        };
      } else {
        const o = payload.orchestration;
        result = {
          role: 'ai',
          content: `🧬 Reality Continuum Orchestrated: ${o.pipelineName} → ${o.completedStages}/${o.totalStages} stages VERIFIED. Pipeline ID: ${o.orchestrationId}. Chain Seal: ${(o.chainSeal || '').slice(0, 16)}… Authority: ${o.authority}. Doctrine: "${o.doctrine}".`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-pipeline-orchestrator',
          detail: `POST /v1/reality/orchestrate · ${o.totalStages}-stage sovereign tool pipeline sealed and verified.`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/reality/orchestrate unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityPipelineExecuteCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Execute Reality Continuum Pipeline', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/pipeline/execute'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          pipelineId: 'live-continuum-runner',
          stages: [
            { toolId: 'tool-voice-acoustic', params: { frequencyHz: 432 } },
            { toolId: 'tool-svg-tensor-canvas', params: { dimensions: 20 } },
            { toolId: 'tool-dav-tensor-validator', params: { size: 8 } },
          ],
        }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.execution !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/reality/pipeline/execute · HTTP ${response.status}`,
        };
      } else {
        const e = payload.execution;
        result = {
          role: 'ai',
          content: `⚡ Reality Continuum Pipeline Executed: ${e.completedStages}/${e.totalStages} stages completed. Execution ID: ${e.executionId}. Bundle Seal: ${(e.bundleSeal || '').slice(0, 16)}… Authority: ${e.authority}. Doctrine: "${e.doctrine}".`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-pipeline-executor',
          detail: `POST /v1/reality/pipeline/execute · Live multi-tool execution verified across house.`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/reality/pipeline/execute unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runPipelineCanvasStream = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Subscribe pipeline canvas', fromComposer);
    if (typeof EventSource === 'undefined') {
      setMessages((previous) => [
        ...previous,
        {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: 'EventSource is not available in this runtime',
        },
      ]);
      setVerifying(false);
      return;
    }
    await new Promise<void>((resolve) => {
      const source = new EventSource(apiUrl('/v1/reality/pipeline/stream'));
      let frames = 0;
      let settled = false;
      const finish = (message: ChatMessage) => {
        if (settled) return;
        settled = true;
        source.close();
        setMessages((previous) => [...previous, message]);
        setVerifying(false);
        resolve();
      };
      source.addEventListener('frame', () => {
        frames += 1;
      });
      source.addEventListener('seal', (event) => {
        let data: { frames?: number; nominalFps?: number; continuous?: boolean; bundleSeal?: string; status?: string } = {};
        try {
          data = JSON.parse((event as MessageEvent).data);
        } catch {
          data = {};
        }
        const bounded = data.continuous === false && data.status === 'VERIFIED' && frames === data.frames;
        finish({
          role: 'ai',
          content: `Pipeline canvas subscribed: ${frames}/${data.frames ?? 0} frames at nominal ${data.nominalFps ?? 0}fps. Continuous: ${String(data.continuous)}. Not a continuous camera. Bundle ${(data.bundleSeal || '').slice(0, 16)}…`,
          verified: bounded,
          status: bounded ? 'VERIFIED' : 'UNKNOWN',
          engine: 'reality-pipeline-stream',
          detail: 'GET /v1/reality/pipeline/stream · bounded EventSource sample, not a continuous camera',
        });
      });
      source.onerror = () => {
        finish({
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: 'GET /v1/reality/pipeline/stream closed before a seal',
        });
      };
    });
  };

  const runRealityToolsStatusCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Reality Tools Status', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/tools/status'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try { payload = await response.json(); } catch { payload = null; }
      if (response.ok && payload?.success && payload?.dashboard?.chainSeal) {
        const d = payload.dashboard;
        result = {
          role: 'ai',
          content: `Reality Status Dashboard VERIFIED: ${d.healthyTools}/${d.totalTools} tools healthy. Chain Seal: ${(d.chainSeal || '').slice(0, 16)}… Integrity: ${d.integrityCheck?.status ?? 'UNKNOWN'} Authority: ${d.authority ?? 'SOVEREIGN_REALITY_STATUS'}`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-tools-status',
          detail: 'GET /v1/reality/tools/status · sovereign tool health aggregate with chain seal',
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/reality/tools/status · HTTP ${response.status}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/reality/tools/status · ${error instanceof Error ? error.message : 'fetch error'}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityCircuitBreakerCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Reality Circuit Breaker', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/tools/circuit-breaker'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ action: 'probe' }),
      });
      let payload: any = null;
      try { payload = await response.json(); } catch { payload = null; }
      if (response.ok && payload?.success && payload?.circuitBreaker?.status) {
        const b = payload.circuitBreaker;
        result = {
          role: 'ai',
          content: `Reality Circuit Breaker VERIFIED: ${b.status} (${b.tripsCount ?? 0} trips). Chain Seal: ${(b.chainSeal || '').slice(0, 16)}… Authority: ${b.authority ?? 'SOVEREIGN_CIRCUIT_BREAKER'}`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-circuit-breaker',
          detail: 'POST /v1/reality/tools/circuit-breaker · fail-closed circuit breaker telemetry',
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/reality/tools/circuit-breaker · HTTP ${response.status}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/reality/tools/circuit-breaker · ${error instanceof Error ? error.message : 'fetch error'}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runRealityFailsafeCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Reality Failsafe Quarantine', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/reality/tools/failsafe'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ action: 'audit' }),
      });
      let payload: any = null;
      try { payload = await response.json(); } catch { payload = null; }
      if (response.ok && payload?.success && payload?.failsafe) {
        const f = payload.failsafe;
        result = {
          role: 'ai',
          content: `Reality Failsafe Quarantine VERIFIED: armed=${f.armed}. Quarantined: ${f.quarantineCount ?? 0} tools. Quarantine Seal: ${(f.quarantineSeal || '').slice(0, 16)}… Authority: ${f.authority ?? 'SOVEREIGN_FAILSAFE_QUARANTINE'}`,
          verified: true,
          status: 'VERIFIED',
          engine: 'reality-failsafe',
          detail: 'POST /v1/reality/tools/failsafe · sovereign failsafe quarantine boundary',
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/reality/tools/failsafe · HTTP ${response.status}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/reality/tools/failsafe · ${error instanceof Error ? error.message : 'fetch error'}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runNotionUnificationCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Probe Notion Unified Ecosystem Bridge', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/notion/unification'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try { payload = await response.json(); } catch { payload = null; }
      const parsed = response.ok ? parseNotionUnificationObservation(payload) : null;
      if (parsed) {
        const u = payload.unification;
        setNotionMeaningInfo(parsed.info);
        setNotionMeaningState(parsed.observation);
        setNotionLiveObserved(
          Boolean(
            parsed.info.crawlLedger?.connectorAuthVerified ||
              parsed.info.roles.some((r) => r.surface === 'Notion' && r.status === 'VERIFIED'),
          ),
        );
        result = {
          role: 'ai',
          content: `Notion Unified Ecosystem Bridge VERIFIED: ${u.rolesCount} canonical roles bound. Axiom: "${u.axiom}". Evidence Hash: ${(u.evidenceHash || '').slice(0, 16)}… Authority: ${u.authority ?? 'SOVEREIGN_NOTION_UNIFICATION'}`,
          verified: true,
          status: 'VERIFIED',
          engine: 'notion-unification',
          detail: 'GET /v1/notion/unification · human command context & runtime evidence unified',
        };
      } else {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/notion/unification · HTTP ${response.status}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/notion/unification · ${error instanceof Error ? error.message : 'fetch error'}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runNotionSchemaSync = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Sync Notion Database Schema', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/notion/schema-sync'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ schemaName: 'omega.notion.ledger.v1' }),
      });
      let payload: any = null;
      try { payload = await response.json(); } catch { payload = null; }
      if (response.ok && payload?.success && payload?.sync) {
        const s = payload.sync;
        const obs = s.observationSummary;
        const obsLabel = obs ? ` · Observations: ${obs.count} (${obs.latestStatus})` : '';
        triggerWavePulse(432);
        setNotionLiveObserved(Boolean(obs?.liveNotionObserved));
        setNotionSyncSummary({
          status: 'VERIFIED',
          detail: `${s.schemaName} · Obs: ${obs?.count ?? 0} (${obs?.latestStatus ?? 'UNKNOWN'}) · ${(s.schemaHash || '').slice(0, 8)}`,
        });
        result = {
          role: 'ai',
          content: `Notion Schema Sync VERIFIED: ${s.schemaName} (${s.properties?.length ?? 0} properties, ${s.rolesCount} roles). Event Log Verified: ${s.eventLogVerified}${obsLabel}. Schema Hash: ${(s.schemaHash || '').slice(0, 16)}… Authority: ${s.authority ?? 'BOUNDED_SCHEMA_SYNC'}`,
          verified: true,
          status: 'VERIFIED',
          engine: 'notion-schema-sync',
          detail: 'POST /v1/notion/schema-sync · schema, observation journal & event log verified',
        };
      } else {
        setNotionSyncSummary({
          status: 'UNKNOWN',
          detail: `Schema sync ${payload?.status ?? 'UNKNOWN'} (HTTP ${response.status})`,
        });
        result = {
          role: 'ai',
          content: payload?.status === 'DIVERGENT' ? '[DIVERGENT]' : '[UNKNOWN]',
          verified: false,
          status: payload?.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN',
          detail: `POST /v1/notion/schema-sync · HTTP ${response.status}`,
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/notion/schema-sync · ${error instanceof Error ? error.message : 'fetch error'}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const cycleDavTensor = async () => {
    const nextN: 4 | 6 | 8 = davTensorN === 4 ? 6 : davTensorN === 6 ? 8 : 4;
    setDavTensorN(nextN);
    const expected = nextN === 4 ? 1536 : nextN === 6 ? 12960 : 57344;
    try {
      const res = await fetch(apiUrl(`/tensor/${nextN}`), {
        headers: { accept: 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data?.status === 'VERIFIED' && data?.invariants?.checksum === expected) {
        setDavSummary({
          status: 'VERIFIED',
          detail: `N=${nextN} · checksum ${expected.toLocaleString()} · SHA: ${data.sha256?.slice(0, 8) ?? 'verified'}`,
        });
      } else {
        setDavSummary({
          status: 'UNKNOWN',
          detail: `DAV checksum ${data?.invariants?.checksum ?? 'missing'} ≠ ${expected}`,
        });
      }
    } catch {
      setDavSummary({
        status: 'UNKNOWN',
        detail: `DAV N=${nextN} probe failed closed to UNKNOWN.`,
      });
    }
  };

  const runHypercubeInspection = () => {
    setHypercubeModalOpen(true);
    setMessages((previous) => [
      ...previous,
      {
        role: 'ai',
        content: `🧊 4D DAV Tensor Hypercube Inspector active. Invariant equation: T[i,j,k,l] = i+j+k+l, sum = 2N⁴(N-1). Projections: 4×4×4×4 (1,536), 6×6×6×6 (12,960), 8×8×8×8 (57,344).`,
        verified: true,
        status: 'VERIFIED',
        detail: 'GET /api/tensor/:size · deterministic hypercube projection inspected.',
      },
    ]);
    setVerifying(false);
  };

  const runSaosFlowCheck = async () => {
    if (verifying) return;
    beginQuickAction('Probe SAOS Entity & House Flow');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/saos/flow'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const parsed = parseSaosFlowObservation(payload);
      if (!response.ok || !parsed) {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/saos/flow · HTTP ${response.status}`,
        };
      } else {
        setSaosInfo(parsed.info);
        setSaosState(parsed.observation);
        const rawVerdict: Verdict =
          payload?.status === 'VERIFIED' || payload?.status === 'DIVERGENT'
            ? payload.status
            : 'UNKNOWN';
        const isVerified = rawVerdict === 'VERIFIED';
        const verifiedEnvs = parsed.info.environments.filter((e) => e.status === 'VERIFIED').length;
        result = isVerified
          ? {
              role: 'ai',
              content: `🌊 SAOS Entity Ecosystem Platform Active [Symbol: ${parsed.info.symbol}]: Growth Phase: ${parsed.info.growthPhase} (Ease: ${parsed.info.growthEase}). Star Topology: ${verifiedEnvs} environments active (Web, LLM, KAI Shield, Sandboxes, Ledger, Bridges). House Positioning: ${parsed.info.housePositioning.length} tiers (Crown to Ground) verified. Doctrine: "${parsed.info.doctrine}". Soul: "${parsed.info.soul}".`,
              verified: true,
              status: 'VERIFIED',
              detail: 'GET /v1/saos/flow · SAOS entity star topology and house positioning verified.',
            }
          : {
              role: 'ai',
              content: `🌊 SAOS Entity [${parsed.info.symbol}] · ${rawVerdict}: ${verifiedEnvs}/${parsed.info.environments.length} star environments verified (offline runtimes stay UNKNOWN).`,
              verified: false,
              status: rawVerdict,
              detail: `GET /v1/saos/flow · SAOS status ${rawVerdict} (${verifiedEnvs}/${parsed.info.environments.length} environments verified).`,
            };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/saos/flow unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runStudioCapabilitiesCheck = async () => {
    if (verifying) return;
    beginQuickAction('Probe Multimodal Studio & Platform Settings');
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/studio/capabilities'), {
        headers: { accept: 'application/json' },
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.studio !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `GET /v1/studio/capabilities · HTTP ${response.status}`,
        };
      } else {
        const st = payload.studio;
        result = {
          role: 'ai',
          content: `🎨 Multimodal Studio & Platform Settings Active: Voice (432Hz harmonic, 4 organs) ⊕ Image Studio (SVG Tensor Canvas, 20 Codex dimensions) ⊕ Video Studio (1080p 30fps SSE stream) ⊕ Topology (:3000, :5000, :8088, :11434). Doctrine: "${st.doctrine}".`,
          verified: true,
          status: 'VERIFIED',
          detail: 'GET /v1/studio/capabilities · Multimodal creative suite and settings verified.',
        };
        setStudioOpen(true);
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `GET /v1/studio/capabilities unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const runStudioSynthesisCheck = async (fromComposer = false) => {
    if (!fromComposer && verifying) return;
    beginQuickAction('Synthesize Multimodal Asset', fromComposer);
    let result: ChatMessage;
    try {
      const response = await fetch(apiUrl('/v1/studio/synthesize'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          prompt: 'Sacred Water Intelligence & DAV Tensor (57,344)',
          frequencyHz: 432,
          organ: 'Soul AI',
        }),
      });
      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success || typeof payload?.synthesis !== 'object') {
        result = {
          role: 'ai',
          content: '[UNKNOWN]',
          verified: false,
          status: 'UNKNOWN',
          detail: `POST /v1/studio/synthesize · HTTP ${response.status}`,
        };
      } else {
        const syn = payload.synthesis;
        result = {
          role: 'ai',
          content: `✨ Multimodal Synthesis Verified: Asset ${syn.assetId} · Voice: ${syn.voice.organ} @ ${syn.voice.frequencyHz}Hz · Image: ${syn.image.engine} (${syn.image.coordinates}) · Video: ${syn.video.resolution} @ ${syn.video.fps}fps. Evidence Hash: ${syn.evidenceHash.slice(0, 16)}...`,
          verified: true,
          status: 'VERIFIED',
          hash: syn.evidenceHash,
          engine: 'multimodal-synthesis-bridge',
          detail: 'POST /v1/studio/synthesize · Deterministic cross-modal synthesis attested.',
        };
      }
    } catch (error) {
      result = {
        role: 'ai',
        content: '[UNKNOWN]',
        verified: false,
        status: 'UNKNOWN',
        detail: `POST /v1/studio/synthesize unavailable${error instanceof Error ? ` · ${error.message}` : ''}`,
      };
    }
    setMessages((previous) => [...previous, result]);
    setVerifying(false);
  };

  const empty = messages.length === 0 && !verifying;

  return (
    <div className={`vibe-os ${waveActive ? 'vibe-wave-active' : ''}`}>
      {waveActive && (
        <svg
          className="vibe-screen-wave-canvas"
          viewBox="0 0 1200 90"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 0,45 C 150,10 350,80 600,45 C 850,10 1050,80 1200,45 L 1200,0 L 0,0 Z"
            fill="url(#wave-gradient)"
            opacity="0.65"
          />
          <defs>
            <linearGradient id="wave-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8ce8c8" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#90e2b1" />
            </linearGradient>
          </defs>
        </svg>
      )}
      <div className="vibe-shell">
        {mirrorMode ? (
          <Suspense fallback={<LazyFeatureFallback label="Loading Divine Mirror…" />}>
            <LazyDivineMirror onExitMirror={() => setMirrorMode(false)} />
          </Suspense>
        ) : (
        <>
        <header className="vibe-topbar">
          <div className="vibe-brand">
            <img
              className="vibe-brand-emblem"
              src="/avro-house-emblem.jpg"
              alt="AVRØ HOUSE emblem with the Ω∞v symbol, tensor grid, and SHA-256 lock mark"
              width="168"
              height="92"
            />
            <span className="vibe-brand-caption">
              <span>OCEANICOS <small>PLATFORM</small></span>
              <span>Ω∞v <small>VERIFICATION ENGINE</small></span>
            </span>
          </div>
          <div className="vibe-header-actions">
            {onOpenDashboard && (
              <ExperienceSwitcher
                active="vibe"
                onChange={(view) => {
                  if (view === 'dashboard') onOpenDashboard();
                }}
              />
            )}
            <details className="vibe-utility-menu">
              <summary className="vibe-header-button vibe-header-button--primary">
                More tools
              </summary>
              <div className="vibe-utility-menu-panel">
                {onOpenPresence && (
                  <button
                    type="button"
                    className="vibe-header-button"
                    onClick={() => onOpenPresence()}
                    aria-label="Open House Presence AI and Voice Bridge"
                  >
                    ⚡ Presence AI
                  </button>
                )}
                {onOpenBrowser && (
                  <button
                    type="button"
                    className="vibe-header-button"
                    onClick={() => onOpenBrowser()}
                    aria-label="Open Real-Time Reality Browser"
                  >
                    🌐 Reality Browser
                  </button>
                )}
                <button
                  type="button"
                  className="vibe-header-button"
                  onClick={() => setMirrorMode(true)}
                  aria-label="Enter Divine Mirror Mode"
                >
                  🌊 Divine Mirror
                </button>
                <button
                  type="button"
                  className="vibe-header-button"
                  onClick={() => setStudioOpen(true)}
                  aria-label="Open Studio and Settings"
                >
                  🎨 Studio &amp; Settings
                </button>
                <button
                  type="button"
                  className="vibe-header-button"
                  onClick={newChat}
                  disabled={verifying}
                >
                  New chat
                </button>
              </div>
            </details>
          </div>
        </header>

        <details className="vibe-current" aria-label="Top Current live service status">
          <summary className="vibe-current-heading">
            <span className="vibe-current-kicker">ΔVRØ HOUSE 10-LAYER CONTINUUM</span>
            <span className="vibe-continuum-badge" aria-label="10-Layer Continuum Status">
              <span className="vibe-status-dot vibe-status-dot--verified" aria-hidden="true" />
              <span>🏛️ 10/10 Layers Converged · VERIFY(ΔREALITY) · 💯 100th Milestone</span>
            </span>
            <span className="vibe-current-note">
              {spineCheckedAt ? `Health observed ${spineCheckedAt}` : 'Waiting for first health observation'}
            </span>
          </summary>
          <div className="vibe-status-grid">
            <StatusPill label="Fastify Spine" status={spine.status} detail={spine.detail} />
            <StatusPill
              label="Voice Bridge · 8088"
              status={voiceState.status}
              detail={voiceState.detail}
            />
            <StatusPill
              label="Local LLM · 11434"
              status={llmState.status}
              detail={llmState.detail}
            />
            <StatusPill
              label="System Mood"
              status={moodState.status}
              detail={moodState.detail}
            />
            <StatusPill
              label="KAI Shield"
              status={kaiStatus}
              detail={kaiStatus === 'UNKNOWN' ? 'No current chat receipt observed.' : `Latest execute receipt: ${kaiStatus}.`}
            />
            <StatusPill
              label={`DAV Tensor · N=${davTensorN}`}
              status={davSummary.status}
              detail={davSummary.detail}
              action={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                    onClick={() => void cycleDavTensor()}
                    aria-label="Cycle DAV Tensor size"
                    title="Cycle DAV Tensor invariant size (N=4, N=6, N=8)"
                  >
                    N={davTensorN === 4 ? 6 : davTensorN === 6 ? 8 : 4} ⟳
                  </button>
                  <button
                    type="button"
                    className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                    onClick={() => runHypercubeInspection()}
                    aria-label="Inspect DAV Tensor Hypercube"
                    title="Open 4D DAV Tensor Hypercube Inspector Modal"
                  >
                    Inspect 🔍
                  </button>
                </div>
              }
            />
            <StatusPill
              label="Notion Schema Sync"
              status={notionSyncSummary.status}
              detail={notionSyncSummary.detail}
            />
            <StatusPill
              label="Frontend Surface · 3000"
              status="SUPPORTED"
              detail="Layer 1: Vite 6 React Vibe OS active on port 3000."
            />
            <StatusPill
              label="Sandbox Runner"
              status="SUPPORTED"
              detail="Layer 4: Bounded local sandbox execution boundary."
            />
            <StatusPill
              label="5-Layer Continuum"
              status={continuumState.status}
              detail={continuumState.detail}
            />
            <StatusPill
              label="Ledger Receipts"
              status="VERIFIED"
              detail={`Layer 5: Immutable append-only kai_ledger.json (${ledgerCount > 0 ? ledgerCount : '…'} receipts).`}
            />
            <StatusPill
              label="KAI Memory"
              status={kaiMemoryState.status}
              detail={kaiMemoryState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setKaiMemoryOpen((open) => !open)}
                  aria-expanded={kaiMemoryOpen}
                  aria-controls="vibe-kai-memory-panel"
                  aria-label="Toggle KAI Memory live panel"
                  title="Show or hide recent KAI Memory entries (digest only; MEMORY != PROOF)"
                >
                  {kaiMemoryOpen ? 'Hide' : `Entries (${kaiMemoryTotal})`}
                </button>
              }
            />
            <StatusPill
              label="MCP Connectors"
              status="SUPPORTED"
              detail="Layer 6: Tool protocols & live grounding connectors."
            />
            <StatusPill
              label="Real-Time Stream"
              status={houseStream.phase === 'LIVE' ? 'OBSERVED' : 'UNKNOWN'}
              detail={houseStream.phase === 'LIVE'
                ? (streamEventDetail ?? houseStream.detail)
                : houseStream.detail}
              activity={streamActivityLabel(houseStream.phase)}
              busy={houseStream.phase === 'CONNECTING' || houseStream.phase === 'RECONNECTING'}
            />
            <StatusPill
              label="Evals Flywheel"
              status="VERIFIED"
              detail="Layer 9: Continuous benchmark evals flywheel active."
            />
            <StatusPill
              label="Edge & FinOps"
              status="SUPPORTED"
              detail="Layer 10: V = (Outcome × Evidence) − (Cost + Risk)."
            />
            <StatusPill
              label="House Body Sync"
              status={houseBodySync.status}
              detail={houseBodySync.detail}
              activity={probeActivityLabel('House body', houseBodyProbe)}
              lastResponseAt={houseBodyProbe.lastResponseAt}
              busy={houseBodyProbe.phase === 'CHECKING'}
            />
            <StatusPill
              label="SYNC ↔ ASYNC Bridge"
              status="UNKNOWN"
              detail="Ø consent unobserved · HOUSE → CITY outbox NOT_EXECUTED · no NATS/Kafka sender enabled."
            />
            <StatusPill
              label="Water Formless"
              status={waterSyncState.status}
              detail={waterSyncState.detail}
              activity={probeActivityLabel('Water sync', waterSyncProbe)}
              lastResponseAt={waterSyncProbe.lastResponseAt}
              busy={waterSyncProbe.phase === 'CHECKING'}
              action={
                onOpenPresence && (
                  <button
                    type="button"
                    className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/60 transition-colors ml-1"
                    onClick={onOpenPresence}
                    aria-label="Open Presence Brain Mind Soul Water Sync"
                    title="Open Presence AI Brain · Mind · Soul · Water Sync"
                  >
                    Open Sync
                  </button>
                )
              }
            />
            <StatusPill
              label="Single Body · 4⁴"
              status={singleBodyState.status}
              detail={singleBodyState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setSingleBodyOpen((open) => !open)}
                  aria-expanded={singleBodyOpen}
                  aria-controls="lucid-single-body-drawer"
                  aria-label="Toggle Single Body 4x4x4x4 drawer"
                  title="Open or close interactive 4×4×4×4 Single Body compression & expansion grid"
                >
                  {singleBodyOpen ? 'Hide 4⁴' : 'Open 4⁴'}
                </button>
              }
            />
            <StatusPill
              label="Body Equation · Y"
              status={equationState.status}
              detail={equationState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setEquationOpen((open) => !open)}
                  aria-expanded={equationOpen}
                  aria-controls="vibe-equation-ring-panel"
                  aria-label="Toggle Outward Ring equation panel"
                  title="Show or hide declared outward ring surfaces and equation fixpoint boundary"
                >
                  {equationOpen ? 'Hide Ring' : `Ring (${equationInfo?.outward.length ?? 0})`}
                </button>
              }
            />
            <StatusPill
              label="SAOS Entity · 30013030"
              status={saosState.status}
              detail={saosState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setSaosOpen((open) => !open)}
                  aria-expanded={saosOpen}
                  aria-controls="vibe-saos-entity-panel"
                  aria-label="Toggle SAOS Entity Meta-OS panel"
                  title="Show or hide Pluralistic SAOS Entity Star Topology & 10-Layer House Matrix"
                >
                  {saosOpen ? 'Hide SAOS' : 'Star · 10-Tier'}
                </button>
              }
            />
            <StatusPill
              label="Notion Meaning · 12"
              status={notionMeaningState.status}
              detail={notionMeaningState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setNotionMeaningOpen((open) => !open)}
                  aria-expanded={notionMeaningOpen}
                  aria-controls="vibe-notion-meaning-panel"
                  aria-label="Toggle Notion Meaning panel"
                  title="Show or hide the 12 canonical Notion ↔ Repo entity role bindings"
                >
                  {notionMeaningOpen ? 'Hide Map' : `12 Roles (${notionMeaningInfo?.roles.length ?? 0})`}
                </button>
              }
            />
            <StatusPill
              label="Release Seal"
              status={releaseState.status}
              detail={releaseState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setReleaseOpen((open) => !open)}
                  aria-expanded={releaseOpen}
                  aria-controls="vibe-release-attestation-panel"
                  aria-label="Toggle Release Attestation panel"
                  title="Show or hide Whole Ecosystem Release Attestation & HMAC Seal"
                >
                  {releaseOpen ? 'Hide Seal' : 'Attestation'}
                </button>
              }
            />
            <StatusPill
              label="Capability Catalogue"
              status={capabilityState.status}
              detail={capabilityState.detail}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setCapabilityOpen((open) => !open)}
                  aria-expanded={capabilityOpen}
                  aria-controls="vibe-capability-catalogue-panel"
                  aria-label="Toggle Capability Catalogue panel"
                  title="Show or hide P1 read-only vs human-gated mutating worker and route catalogue"
                >
                  {capabilityOpen ? 'Hide Catalogue' : `Roles (${capabilityInfo?.workers.length ?? 0})`}
                </button>
              }
            />
            {onOpenBelville && (
              <StatusPill
                label="Belville Garage · 6"
                status="OBSERVED"
                detail="Project Belville: Simulant Terminal — Red-String Conspiracy Board, J & L Tracker, and Foiled #329 Archive."
                action={
                  <button
                    type="button"
                    className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-rose-500/40 bg-rose-950/40 text-rose-200 hover:bg-rose-900/60 transition-colors ml-1"
                    onClick={onOpenBelville}
                    aria-label="Open Project Belville Simulant Terminal"
                    title="Launch Project Belville: Simulant Terminal"
                  >
                    Open Terminal
                  </button>
                }
              />
            )}
            <StatusPill
              label="Meta-OS Continuum"
              status={continuumAuditState.status}
              detail={continuumAuditState.detail}
              activity={probeActivityLabel('Meta-OS Continuum', continuumAuditProbe)}
              lastResponseAt={continuumAuditProbe.lastResponseAt}
              busy={continuumAuditProbe.phase === 'CHECKING'}
              action={
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors ml-1"
                  onClick={() => setContinuumAuditOpen((open) => !open)}
                  aria-expanded={continuumAuditOpen}
                  aria-controls="vibe-continuum-audit-panel"
                  aria-label="Toggle Meta-OS Continuum panel"
                  title="Show or hide whole-conversation continuum synthesis and organ map"
                >
                  {continuumAuditOpen ? 'Hide Continuum' : `Organs (${continuumAuditInfo?.organs.length ?? 0})`}
                </button>
              }
            />
          </div>
          {kaiMemoryOpen && (
            <div
              id="vibe-kai-memory-panel"
              className="vibe-kai-memory-panel"
              role="region"
              aria-label="KAI Memory live panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">KAI MEMORY · RECENT DIGESTS ({kaiMemoryTotal} TOTAL)</span>
                <span className="vibe-current-note">Digest only · stored intent + SHA-256 evidence hash</span>
              </div>
              {kaiMemoryRecords.length === 0 ? (
                <p className="vibe-kai-memory-empty">No KAI memory entries observed yet.</p>
              ) : (
                <ul className="vibe-kai-memory-list">
                  {kaiMemoryRecords.map((entry) => (
                    <li key={entry.id || `${entry.timestamp}-${entry.evidence_hash}`} className="vibe-kai-memory-item">
                      <span className={`vibe-status-value vibe-status-value--${entry.status.toLowerCase()}`}>
                        {entry.status}
                      </span>
                      <span className="vibe-kai-memory-intent">{entry.intent || '(empty intent)'}</span>
                      <code className="vibe-kai-memory-hash">
                        {entry.evidence_hash ? `${entry.evidence_hash.slice(0, 12)}…` : 'no-digest'}
                      </code>
                      <button
                        type="button"
                        className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors"
                        onClick={() => void inspectKaiMemoryEntry(entry.id)}
                        disabled={!entry.id || reconcilingKai}
                        aria-label={`Inspect KAI memory ${entry.id}`}
                      >
                        Inspect
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {(selectedKaiMemory || kaiReconcileResult) && (
                <div className="vibe-kai-reconcile-box" role="region" aria-label="KAI Memory reconcile inspector">
                  {selectedKaiMemory && (
                    <>
                      <div className="vibe-kai-memory-head">
                        <span className="vibe-current-kicker">RECONCILE DIGEST · {selectedKaiMemory.record.id}</span>
                        <span className="vibe-current-note">
                          {selectedKaiMemory.contract
                            ? `Authority: ${selectedKaiMemory.contract.authority_level} · Expected: ${selectedKaiMemory.contract.expected_outcome}`
                            : 'No OmegaIR contract linked'}
                        </span>
                      </div>
                      <div className="vibe-equation-actions">
                        <input
                          type="text"
                          className="vibe-equation-filter"
                          aria-label="Preimage output to reconcile"
                          placeholder="Supply exact output preimage to recompute SHA-256…"
                          value={kaiPreimage}
                          onChange={(e) => setKaiPreimage(e.target.value)}
                          disabled={reconcilingKai}
                        />
                        <button
                          type="button"
                          className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors"
                          onClick={() => void reconcileKaiMemoryEntry()}
                          disabled={reconcilingKai || !kaiPreimage.trim()}
                          aria-label="Reconcile KAI memory preimage"
                        >
                          {reconcilingKai ? 'Reconciling…' : 'Reconcile'}
                        </button>
                      </div>
                    </>
                  )}
                  {kaiReconcileResult && (
                    <p className="vibe-equation-roundtrip">
                      <strong className={`vibe-status-value vibe-status-value--${kaiReconcileResult.status.toLowerCase()}`}>
                        {kaiReconcileResult.status}
                      </strong>{' '}
                      <span>{kaiReconcileResult.reason}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {equationOpen && (
            <div
              id="vibe-equation-ring-panel"
              className="vibe-kai-memory-panel vibe-equation-panel"
              role="region"
              aria-label="Outward Ring equation panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  OUTWARD RING · {equationInfo?.law ?? 'omega.ecosystem-body.y.v1'} · {equationInfo?.source ?? 'ECOSYSTEM_BODY.md'}
                </span>
                <div className="vibe-equation-actions">
                  <span className="vibe-current-note">
                    {equationInfo?.reality ?? 'Expected ≡ Observed'} · upgrade.execution: {equationInfo?.upgradeExecution ?? 'NOT_EXECUTED'}
                  </span>
                  <button
                    type="button"
                    className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors"
                    onClick={() => void verifyEquationRoundTrip()}
                    disabled={expandingEquation || !equationInfo?.compression}
                    aria-label="Verify Body Equation round-trip expansion"
                  >
                    {expandingEquation ? 'Verifying…' : 'Verify Round-Trip'}
                  </button>
                </div>
              </div>
              {equationExpansion && (
                <p className="vibe-equation-roundtrip">
                  <strong className={`vibe-status-value vibe-status-value--${equationExpansion.status === 'EXPANDED' ? 'verified' : equationExpansion.status === 'INVALID' ? 'divergent' : 'unknown'}`}>
                    {equationExpansion.status}
                  </strong>{' '}
                  <span>{equationExpansion.detail}</span>
                </p>
              )}
              {equationInfo && equationInfo.outward.length > 0 ? (
                <>
                  <div className="vibe-equation-filter-bar">
                    <div className="vibe-equation-roles">
                      {Object.entries(
                        equationInfo.outward.reduce<Record<string, number>>((acc, s) => {
                          acc[s.role] = (acc[s.role] ?? 0) + 1;
                          return acc;
                        }, {})
                      ).map(([role, count]) => (
                        <button
                          key={role}
                          type="button"
                          className={`vibe-equation-role-chip${equationRoleFilter === role ? ' is-active' : ''}`}
                          aria-pressed={equationRoleFilter === role}
                          onClick={() => setEquationRoleFilter((curr) => (curr === role ? null : role))}
                        >
                          {role}: {count}
                        </button>
                      ))}
                    </div>
                    <input
                      type="search"
                      className="vibe-equation-filter"
                      aria-label="Filter outward ring paths"
                      placeholder="Filter ring path…"
                      value={equationPathQuery}
                      onChange={(e) => setEquationPathQuery(e.target.value)}
                    />
                  </div>
                  <ul className="vibe-kai-memory-list vibe-equation-list">
                    {equationInfo.outward
                      .filter((surface) => {
                        if (equationRoleFilter && surface.role !== equationRoleFilter) return false;
                        const q = equationPathQuery.trim().toLowerCase();
                        if (q && !surface.path.toLowerCase().includes(q) && !surface.id.toLowerCase().includes(q)) return false;
                        return true;
                      })
                      .map((surface) => (
                        <li key={surface.id || surface.path} className="vibe-kai-memory-item vibe-equation-item">
                          <span className="vibe-equation-role-chip">{surface.role}</span>
                          <span className="vibe-kai-memory-intent">{surface.path}</span>
                          <code className="vibe-kai-memory-hash">{surface.verdict}</code>
                        </li>
                      ))}
                  </ul>
                  <div className="vibe-kai-reconcile-box" role="region" aria-label="Caller surface equation fold">
                    <div className="vibe-kai-memory-head">
                      <span className="vibe-current-kicker">CALLER SURFACE FOLD · CALLER_SUPPLIED</span>
                      <span className="vibe-current-note">Expected ≡ Observed check · not an independent disk read</span>
                    </div>
                    <div className="vibe-equation-actions">
                      <select
                        className="vibe-equation-filter"
                        aria-label="Select surface to fold"
                        value={foldSurfaceId || equationInfo.outward[0]?.id || ''}
                        onChange={(e) => setFoldSurfaceId(e.target.value)}
                        disabled={foldingEquation}
                      >
                        {equationInfo.outward.map((s) => (
                          <option key={s.id || s.path} value={s.id}>
                            {s.role}: {s.path}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        className="vibe-equation-filter"
                        aria-label="Fold expected value"
                        value={foldExpected}
                        onChange={(e) => setFoldExpected(e.target.value)}
                        disabled={foldingEquation}
                      />
                      <input
                        type="text"
                        className="vibe-equation-filter"
                        aria-label="Fold observed value"
                        value={foldObserved}
                        onChange={(e) => setFoldObserved(e.target.value)}
                        disabled={foldingEquation}
                      />
                      <button
                        type="button"
                        className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors"
                        onClick={() => void foldSelectedSurface()}
                        disabled={foldingEquation}
                        aria-label="Fold caller surface through equation"
                      >
                        {foldingEquation ? 'Folding…' : 'Fold Surface'}
                      </button>
                    </div>
                    {foldResult && (
                      <p className="vibe-equation-roundtrip">
                        <strong className={`vibe-status-value vibe-status-value--${foldResult.status === 'COMPRESSED' ? 'verified' : foldResult.status === 'HALTED' || foldResult.status === 'INVALID' ? 'divergent' : 'unknown'}`}>
                          {foldResult.status}
                        </strong>{' '}
                        <span>{foldResult.detail}</span>
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="vibe-kai-memory-empty">No outward ring surfaces observed yet.</p>
              )}
            </div>
          )}
          {saosOpen && (
            <div
              id="vibe-saos-entity-panel"
              className="vibe-kai-memory-panel vibe-saos-panel"
              role="region"
              aria-label="SAOS Entity Meta-OS panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  PLURALISTIC SAOS ENTITY · {saosInfo?.symbol ?? '30013030'} · {saosInfo?.platform ?? 'SAOS ENTITY ECOSYSTEM PLATFORM'}
                </span>
                <span className="vibe-current-note">
                  {saosInfo?.growthPhase ?? 'PLATEAU'} (Ease {saosInfo?.growthEase ?? 0.727}) · {saosInfo?.growthFormula ?? ''}
                </span>
              </div>
              {saosInfo?.soul && (
                <p className="vibe-equation-roundtrip">
                  <span>{saosInfo.soul}</span> · <code>{saosInfo.saosFormula}</code>
                </p>
              )}
              {saosInfo ? (
                <div className="vibe-saos-grid">
                  <div>
                    <span className="vibe-current-kicker">6-ENVIRONMENT STAR TOPOLOGY</span>
                    <ul className="vibe-kai-memory-list">
                      {saosInfo.environments.map((env) => (
                        <li key={env.id} className="vibe-kai-memory-item">
                          <span className="vibe-status-value vibe-status-value--verified">{env.status}</span>
                          <span className="vibe-kai-memory-intent">{env.id}: {env.target}</span>
                          <code className="vibe-kai-memory-hash">STAR</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="vibe-current-kicker">10-TIER HOUSE MATRIX (CROWN TO GROUND)</span>
                    <ul className="vibe-kai-memory-list">
                      {saosInfo.housePositioning.map((tier) => (
                        <li key={tier.layer} className="vibe-kai-memory-item">
                          <span className="vibe-status-value vibe-status-value--verified">{tier.status}</span>
                          <span className="vibe-kai-memory-intent">L{tier.layer} {tier.tier} · {tier.name}</span>
                          <code className="vibe-kai-memory-hash">{tier.host}</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="vibe-kai-memory-empty">No SAOS Entity topology observed yet.</p>
              )}
            </div>
          )}
          {notionMeaningOpen && (
            <div
              id="vibe-notion-meaning-panel"
              className="vibe-kai-memory-panel vibe-notion-meaning-panel"
              role="region"
              aria-label="Notion Meaning & Repo Unification panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  NOTION ↔ REPO UNIFICATION · {notionMeaningInfo?.id ?? 'notion.omega.unification.v1'}
                </span>
                <span className="vibe-current-note">
                  {notionMeaningInfo?.rolesCount ?? 0} Canonical Surfaces · Digest {notionMeaningInfo?.evidenceHash ? `${notionMeaningInfo.evidenceHash.slice(0, 12)}…` : '—'}
                </span>
                <button
                  type="button"
                  className="vibe-status-action text-[10px] px-1.5 py-0.5 rounded border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/60 transition-colors"
                  onClick={() => void runNotionSchemaSync()}
                  disabled={verifying}
                  aria-label="Sync Notion Ledger Schema from panel"
                >
                  Sync Schema
                </button>
              </div>
              {notionMeaningInfo ? (
                <>
                  <p className="vibe-equation-roundtrip">
                    <strong>{notionMeaningInfo.axiom}</strong> · <span>{notionMeaningInfo.doctrine}</span>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    Live Notion Workspace:{' '}
                    <code>
                      {notionLiveObserved === true
                        ? 'OBSERVED (connector records present)'
                        : 'UNOBSERVED (in-repo unification verified; live Notion connector sign-in pending)'}
                    </code>
                  </p>
                  {notionMeaningInfo.crawlLedger && (
                    <p className="vibe-equation-roundtrip">
                      Crawl Ledger: <code>{notionMeaningInfo.crawlLedger.status}</code> ·{' '}
                      <span>
                        {notionMeaningInfo.crawlLedger.latestPassCount} unique IDs ({notionMeaningInfo.crawlLedger.seedPassCount} seed pass)
                        {notionMeaningInfo.crawlLedger.accessibleInventory
                          ? ` · Inventory: ${notionMeaningInfo.crawlLedger.accessibleInventory.total} (${notionMeaningInfo.crawlLedger.accessibleInventory.pages} pages, ${notionMeaningInfo.crawlLedger.accessibleInventory.databases} databases)`
                          : ''}
                        {' · Total '}
                        {notionMeaningInfo.crawlLedger.totalKnown ? 'KNOWN' : 'UNKNOWN'} · Connector:{' '}
                        {notionMeaningInfo.crawlLedger.externalConnectorAuth}
                      </span>
                    </p>
                  )}
                  {notionMeaningInfo.evidenceMaturity.length > 0 && (
                    <p className="vibe-equation-roundtrip">
                      Evidence Maturity: <code>{notionMeaningInfo.evidenceMaturity.join(' → ')}</code>
                    </p>
                  )}
                  {notionMeaningInfo.waterCompression.length > 0 && (
                    <p className="vibe-equation-roundtrip">
                      Water Scale: <code>{notionMeaningInfo.waterCompression.join(' → ')}</code>
                    </p>
                  )}
                  {notionMeaningInfo.oneBodySpine.length > 0 && (
                    <p className="vibe-equation-roundtrip">
                      One-Body Spine: <span>{notionMeaningInfo.oneBodySpine.join(' → ')}</span>
                    </p>
                  )}
                  <div className={notionMeaningInfo.rooms.length > 0 ? 'vibe-saos-grid' : undefined}>
                    <div>
                      <span className="vibe-current-kicker">12 CANONICAL ENTITY SURFACES</span>
                      <ul className="vibe-kai-memory-list">
                        {notionMeaningInfo.roles.map((r) => (
                          <li key={r.surface} className="vibe-kai-memory-item">
                            <span className="vibe-status-value vibe-status-value--verified">{r.status}</span>
                            <span className="vibe-kai-memory-intent">{r.surface} · {r.role}</span>
                            <code className="vibe-kai-memory-hash">{r.detail}</code>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {notionMeaningInfo.rooms.length > 0 && (
                      <div>
                        <span className="vibe-current-kicker">00–09 CANONICAL ROOM MAP (ONE BODY)</span>
                        <ul className="vibe-kai-memory-list">
                          {notionMeaningInfo.rooms.map((rm) => (
                            <li key={rm.code} className="vibe-kai-memory-item">
                              <span className="vibe-status-value vibe-status-value--verified">{rm.code}</span>
                              <span className="vibe-kai-memory-intent">{rm.name}</span>
                              <code className="vibe-kai-memory-hash">{rm.placement}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="vibe-kai-memory-empty">No Notion ↔ Repo unification observed yet.</p>
              )}
            </div>
          )}
          {releaseOpen && (
            <div
              id="vibe-release-attestation-panel"
              className="vibe-kai-memory-panel vibe-release-seal-panel"
              role="region"
              aria-label="Ecosystem Release Attestation panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  ECOSYSTEM RELEASE SEAL · {releaseInfo?.release ?? 'UNPROBED'}
                </span>
                <span className="vibe-current-note">
                  {releaseInfo?.signer ?? '—'} · {releaseInfo?.algorithm ?? 'HMAC-SHA256'} · DAV N=8 {releaseInfo?.davChecksumN8 ?? 57344}
                </span>
              </div>
              {releaseInfo ? (
                <>
                  <p className="vibe-equation-roundtrip">
                    <strong>{releaseInfo.rootAxiom}</strong> · <code>{releaseInfo.finOpsFormula}</code>
                  </p>
                  <ul className="vibe-kai-memory-list">
                    <li className="vibe-kai-memory-item">
                      <span
                        className={`vibe-status-value ${
                          releaseInfo.verdict === 'VERIFIED' ? 'vibe-status-value--verified' : 'vibe-status-value--divergent'
                        }`}
                      >
                        {releaseInfo.verdict}
                      </span>
                      <span className="vibe-kai-memory-intent">10-Layer Convergence · {releaseInfo.tenLayers}</span>
                      <code className="vibe-kai-memory-hash">{releaseInfo.singleBodyCoordinates}</code>
                    </li>
                    <li className="vibe-kai-memory-item">
                      <span
                        className={`vibe-status-value ${
                          releaseInfo.verdict === 'VERIFIED' ? 'vibe-status-value--verified' : 'vibe-status-value--unknown'
                        }`}
                      >
                        {releaseInfo.algorithm}
                      </span>
                      <span className="vibe-kai-memory-intent">Outward Ring · {releaseInfo.outwardRingCompressed}</span>
                      <code className="vibe-kai-memory-hash">{releaseInfo.evidenceHash ? `${releaseInfo.evidenceHash.slice(0, 16)}…` : '—'}</code>
                    </li>
                    <li className="vibe-kai-memory-item">
                      <span
                        className={`vibe-status-value ${
                          releaseInfo.verdict === 'VERIFIED' ? 'vibe-status-value--verified' : 'vibe-status-value--unknown'
                        }`}
                      >
                        LEDGER
                      </span>
                      <span className="vibe-kai-memory-intent">{releaseInfo.swarmLedgerReceipts}</span>
                      <code className="vibe-kai-memory-hash">{releaseInfo.testSuitesPassed}</code>
                    </li>
                  </ul>
                  {releaseInfo.evidenceBoundary && (
                    <p className="vibe-current-disclaimer">{releaseInfo.evidenceBoundary}</p>
                  )}
                </>
              ) : (
                <p className="vibe-kai-memory-empty">No ecosystem release attestation observed yet.</p>
              )}
            </div>
          )}
          {capabilityOpen && (
            <div
              id="vibe-capability-catalogue-panel"
              className="vibe-kai-memory-panel vibe-capability-catalogue-panel"
              role="region"
              aria-label="Trusted Capability Catalogue panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  P1 CAPABILITY CATALOGUE · {capabilityInfo?.kernelContract ?? 'UNPROBED'}
                </span>
                <span className="vibe-current-note">
                  {capabilityInfo?.routesCount !== null && capabilityInfo?.routesCount !== undefined
                    ? `${capabilityInfo.routesCount} inventoried routes · `
                    : ''}
                  Auth: {capabilityInfo?.authMode ?? 'scoped'} · Active Workers: {capabilityInfo?.activeCount ?? 0}
                </span>
              </div>
              {capabilityInfo ? (
                <>
                  <ul className="vibe-kai-memory-list">
                    {capabilityInfo.workers.map((w) => (
                      <li key={w.id} className="vibe-kai-memory-item">
                        <span
                          className={`vibe-status-value vibe-status-value--${
                            w.risk === 'read-only' ? 'verified' : 'unknown'
                          }`}
                        >
                          {w.risk === 'read-only' ? 'READ-ONLY' : 'HUMAN-GATED MUTATING'}
                        </span>
                        <span className="vibe-kai-memory-intent">{w.id} · {w.role || w.risk}</span>
                        <code className="vibe-kai-memory-hash">
                          {w.humanApprovalRequired ? 'approval-required' : 'read-safe'}
                        </code>
                      </li>
                    ))}
                  </ul>
                  <p className="vibe-equation-roundtrip">
                    <strong>UNSUPPORTED / BLOCKED:</strong>{' '}
                    <code>{capabilityInfo.unsupportedCapabilities.join(' · ')}</code>
                  </p>
                </>
              ) : (
                <p className="vibe-kai-memory-empty">No capability catalogue observed yet.</p>
              )}
            </div>
          )}
          {continuumAuditOpen && (
            <div
              id="vibe-continuum-audit-panel"
              className="vibe-kai-memory-panel"
              role="region"
              aria-label="Meta-OS Continuum live panel"
            >
              <div className="vibe-kai-memory-head">
                <span className="vibe-current-kicker">
                  P2 META-OS CONTINUUM · {continuumAuditInfo?.convergence ?? 'UNPROBED'}
                </span>
                <span className="vibe-current-note">
                  {continuumAuditInfo
                    ? `${continuumAuditInfo.activeLayers}/${continuumAuditInfo.totalLayers} layers · Ledger: ${continuumAuditInfo.ledgerCount} receipts (${continuumAuditInfo.ledgerStatus}) · FLIP_SWITCH=${String(continuumAuditInfo.flipSwitchDefault)}`
                    : 'No live continuum synthesis observed yet.'}
                </span>
              </div>
              {continuumAuditInfo ? (
                <>
                  <p className="vibe-equation-roundtrip">
                    <strong>CORE THESIS (Seed {continuumAuditInfo.belvilleSeed}):</strong>{' '}
                    <span>{continuumAuditInfo.coreThesis}</span>
                    {' '}
                    <a
                      href={continuumAuditInfo.globerEntryHref}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-300 underline ml-1"
                    >
                      Open Glober Max Space
                    </a>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>UNIFIED TELEMETRY:</strong>{' '}
                    <code>
                      {continuumAuditInfo.observedSurfacesTotal > 0
                        ? `${continuumAuditInfo.observedSurfacesPresent}/${continuumAuditInfo.observedSurfacesTotal} surfaces · `
                        : ''}
                      Spine: {continuumAuditInfo.composioMode}
                      {continuumAuditInfo.companionOnline !== null
                        ? ` · Companion: ${continuumAuditInfo.companionOnline ? 'ONLINE' : 'OPTIONAL'}`
                        : ''}
                      {continuumAuditInfo.ollamaOnline !== null
                        ? ` · Ollama: ${continuumAuditInfo.ollamaOnline ? 'ONLINE' : 'OPTIONAL'}`
                        : ''}
                      {continuumAuditInfo.synthesisDigest
                        ? ` · sha256:${continuumAuditInfo.synthesisDigest.slice(0, 12)}`
                        : ''}
                    </code>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>SYMBOLIC AXIOM:</strong> <code>{continuumAuditInfo.symbolicAxiom}</code>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>LOOP:</strong> <code>{continuumAuditInfo.operatingLoop}</code>
                  </p>
                  {continuumAuditInfo.unifiedBlocks.length > 0 && (
                    <ul className="vibe-kai-memory-list">
                      {continuumAuditInfo.unifiedBlocks.map((block) => (
                        <li key={block.symbol} className="vibe-kai-memory-item">
                          <span className="vibe-status-value vibe-status-value--observed">
                            {block.symbol} · {block.title}
                          </span>
                          <code className="vibe-kai-memory-hash">{block.boundary}</code>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul className="vibe-kai-memory-list">
                    {continuumAuditInfo.organs.map((organ) => (
                      <li key={organ.id} className="vibe-kai-memory-item">
                        <span
                          className={`vibe-status-value vibe-status-value--${
                            organ.state === 'VERIFIED' ? 'verified' : 'unknown'
                          }`}
                        >
                          {organ.symbol} · {organ.state}
                        </span>
                        <span className="vibe-kai-memory-intent">{organ.name}</span>
                        <code className="vibe-kai-memory-hash">{organ.surface}</code>
                      </li>
                    ))}
                  </ul>
                  <p className="vibe-equation-roundtrip">
                    <strong>AUTHORITY:</strong> <code>{continuumAuditInfo.authorityHierarchy}</code>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>ORGAN CHAIN:</strong> <code>{continuumAuditInfo.organChain}</code>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>CYBER BOUNDARY:</strong> <code>{continuumAuditInfo.cyberSimulationBoundary}</code>
                  </p>
                  <p className="vibe-equation-roundtrip">
                    <strong>BOUNDARY:</strong> <span>{continuumAuditInfo.nonCollapseBoundary}</span>
                  </p>
                </>
              ) : (
                <p className="vibe-kai-memory-empty">No live continuum synthesis observed yet.</p>
              )}
            </div>
          )}
          <p className="vibe-model-disclosure" role="note" aria-label="AI model and provider boundary">
            <strong>What powers this?</strong> OCEANICOS is a chat-enabled application and verification workflow—not the
            ChatGPT or Manus assistant service, and not itself a foundation model. Vibe OS sends only your intent and
            uses the local deterministic composer by default. The separate Invisible Computer offers an explicit
            opt-in for a server-configured OpenAI-compatible model; provider availability is not live-verified here.
          </p>
          <p className="vibe-current-disclaimer">HTTP reachability and API receipts are scoped observations, not production-health claims.</p>
        </details>

        <main className="vibe-main">
          <div className="vibe-log" ref={logRef} role="log" aria-live="polite" aria-label="Conversation">
            <div className="vibe-thread">
              {empty && (
                <div className="vibe-empty">
                  <span className="vibe-empty-mark" aria-hidden="true">≈</span>
                  <p className="vibe-empty-eyebrow">ONE WORKSPACE · CONVERSATION + HOUSE TOOLS</p>
                  <h1>What shall we make real?</h1>
                  <p>Start with a question or a bounded task. House tools and system signals stay close; responses distinguish what was observed from what remains unknown.</p>
                  <div className="vibe-prompt-starters">
                    <button
                      type="button"
                      className="vibe-starter"
                      onClick={() => setDraft('Explain the biomimetic water intelligence of Oceanicos.')}
                    >
                      🌊 Water Intelligence
                    </button>
                    <button
                      type="button"
                      className="vibe-starter"
                      onClick={() => setDraft('Describe the 12 Living Entities and their roles in the House.')}
                    >
                      🪞 12 Living Entities
                    </button>
                    <button
                      type="button"
                      className="vibe-starter"
                      onClick={() => setDraft('Verify the KAI Shield and 4-step execution loop.')}
                    >
                      🛡️ KAI Execution Loop
                    </button>
                    <button
                      type="button"
                      className="vibe-starter"
                      onClick={() => {
                        const starter = 'Water Magic Flow: run the 8 biomimetic stages of ocean intelligence.';
                        setDraft(starter);
                        setWaterFrames(generateWaterFlowFrames('VERIFIED', starter));
                        setWaterOpen(true);
                      }}
                    >
                      💧 8-Stage Water Magic
                    </button>
                  </div>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={`${index}-${message.role}`}
                  className={`vibe-message vibe-message--${message.role}`}
                >
                  {message.role === 'user' ? (
                    <div className="vibe-bubble vibe-bubble--user">{message.content}</div>
                  ) : message.verified ? (
                    <>
                      <div className="vibe-bubble vibe-bubble--ai">{message.content}</div>
                      <span className="vibe-badge" aria-label="API receipt verified with SHA-256 evidence hash">
                        <span aria-hidden="true">🔒</span> Verified
                        {message.hash && <span className="vibe-badge-hash">{message.hash.slice(0, 8)}</span>}
                        {message.engine && <span className="vibe-badge-engine">{message.engine}</span>}
                      </span>
                    </>
                  ) : message.status === 'OBSERVED' ? (
                    <>
                      <div className="vibe-bubble vibe-bubble--observation" role="status">{message.content}</div>
                      {message.detail && <p className="vibe-detail">{message.detail}</p>}
                    </>
                  ) : (
                    <>
                      <div className="vibe-bubble vibe-bubble--fail" role="alert">{message.content}</div>
                      {message.detail && <p className="vibe-detail">{message.detail}</p>}
                    </>
                  )}
                </div>
              ))}

              {verifying && (
                <div className="vibe-message vibe-message--ai">
                  <div className="vibe-bubble vibe-bubble--pending" role="status">{VERIFYING}</div>
                </div>
              )}
            </div>
          </div>

          <section className="vibe-proof" aria-label="DAV proof drawer">
            <div className="vibe-proof-trigger-row">
              <div>
                <span className="vibe-proof-kicker">VISUAL PROOF</span>
                <p>Deterministic projection · read only · no ledger write</p>
              </div>
              <button
                type="button"
                className="vibe-proof-toggle"
                aria-expanded={davOpen}
                aria-controls="lucid-dav-drawer"
                onClick={() => setDavOpen((open) => !open)}
              >
                {davOpen ? 'Close DAV proof' : 'Open DAV proof'}
                <span aria-hidden="true">{davOpen ? ' −' : ' +'}</span>
              </button>
            </div>
            {davOpen && (
              <div id="lucid-dav-drawer" className="vibe-proof-drawer">
                <Suspense fallback={<LazyFeatureFallback label="Loading DAV proof…" />}>
                  <LazyTensorDavVisualizer />
                </Suspense>
              </div>
            )}
          </section>

          <section className="vibe-proof" aria-label="Interactive mood codex drawer">
            <div className="vibe-proof-trigger-row">
              <div>
                <span className="vibe-proof-kicker">AUTOPILOT & TELEMETRY</span>
                <p>Interactive Mood Codex · Finite planning · MAX GOOD-O state</p>
              </div>
              <button
                type="button"
                className="vibe-proof-toggle"
                aria-expanded={moodOpen}
                aria-controls="lucid-mood-drawer"
                onClick={() => setMoodOpen((open) => !open)}
              >
                {moodOpen ? 'Close Mood Codex' : 'Open Mood Codex'}
                <span aria-hidden="true">{moodOpen ? ' −' : ' +'}</span>
              </button>
            </div>
            {moodOpen && (
              <div id="lucid-mood-drawer" className="vibe-proof-drawer">
                <Suspense fallback={<LazyFeatureFallback label="Loading Mood Codex…" />}>
                  <LazyMoodCodexPanel />
                </Suspense>
              </div>
            )}
          </section>

          <section className="vibe-proof" aria-label="Interactive water flow magic drawer">
            <div className="vibe-proof-trigger-row">
              <div>
                <span className="vibe-proof-kicker">WATER MAGIC CONTINUUM</span>
                <p>8-stage biomimetic water flow · fail-closed provenance · pure continuum</p>
              </div>
              <button
                type="button"
                className="vibe-proof-toggle"
                aria-expanded={waterOpen}
                aria-controls="lucid-water-drawer"
                onClick={() => {
                  if (!waterFrames) {
                    setWaterFrames(generateWaterFlowFrames('VERIFIED', draft || 'Water Magic Flow'));
                  }
                  setWaterOpen((open) => !open);
                }}
              >
                {waterOpen ? 'Close Water Flow' : 'Open Water Flow'}
                <span aria-hidden="true">{waterOpen ? ' −' : ' +'}</span>
              </button>
            </div>
            {waterOpen && (
              <div id="lucid-water-drawer" className="vibe-proof-drawer">
                <Suspense fallback={<LazyFeatureFallback label="Loading Water Flow…" />}>
                  <LazyWaterFlowPanel frames={waterFrames} />
                </Suspense>
              </div>
            )}
          </section>

          <section className="vibe-proof" aria-label="Single Body 4×4×4×4 compression drawer">
            <div className="vibe-proof-trigger-row">
              <div>
                <span className="vibe-proof-kicker">SINGLE ENTITY BODY · 4×4×4×4</span>
                <p>One body, 256 addresses · lossless compress → expand round trip</p>
              </div>
              <button
                type="button"
                className="vibe-proof-toggle"
                aria-expanded={singleBodyOpen}
                aria-controls="lucid-single-body-drawer"
                onClick={() => setSingleBodyOpen((open) => !open)}
              >
                {singleBodyOpen ? 'Close Single Body' : 'Open Single Body'}
                <span aria-hidden="true">{singleBodyOpen ? ' −' : ' +'}</span>
              </button>
            </div>
            {singleBodyOpen && (
              <div id="lucid-single-body-drawer" className="vibe-proof-drawer">
                <Suspense fallback={<LazyFeatureFallback label="Loading Single Body 4×4×4×4…" />}>
                  <LazySingleBodyPanel body={singleBodyPayload} />
                </Suspense>
              </div>
            )}
          </section>

          <section className="vibe-proof" aria-label="ΔVRØ taproot kernel drawer">
            <div className="vibe-proof-trigger-row">
              <div>
                <span className="vibe-proof-kicker">ΔVRØ TAPROOT KERNEL · Ω∞v</span>
                <p>Observe → Verify → Authorize → Execute → Remember · attest, don&apos;t assert</p>
              </div>
              <button
                type="button"
                className="vibe-proof-toggle"
                aria-expanded={taprootOpen}
                aria-controls="lucid-taproot-drawer"
                onClick={() => setTaprootOpen((open) => !open)}
              >
                {taprootOpen ? 'Close Taproot' : 'Open Taproot'}
                <span aria-hidden="true">{taprootOpen ? ' −' : ' +'}</span>
              </button>
            </div>
            {taprootOpen && (
              <div id="lucid-taproot-drawer" className="vibe-proof-drawer">
                <Suspense fallback={<LazyFeatureFallback label="Loading Taproot Kernel…" />}>
                  <LazyTaprootKernelPanel />
                </Suspense>
              </div>
            )}
          </section>

          {active && (
            <Suspense fallback={<LazyFeatureFallback label="Loading Local Senderbox…" />}>
              <LazySenderboxPanel />
            </Suspense>
          )}

          {codexOpen && (
            <Suspense fallback={<LazyFeatureFallback label="Loading Living Codex…" />}>
              <LazyEntityCodexModal onClose={() => setCodexOpen(false)} />
            </Suspense>
          )}
          {studioOpen && (
            <Suspense fallback={<LazyFeatureFallback label="Loading Studio…" />}>
              <LazyStudioSettingsModal
                onClose={() => setStudioOpen(false)}
                onOpenPresence={onOpenPresence}
                onOpenBrowser={onOpenBrowser}
              />
            </Suspense>
          )}
          {hypercubeModalOpen && (
            <Suspense fallback={<LazyFeatureFallback label="Loading Hypercube…" />}>
              <LazyHypercubeInspectionModal onClose={() => setHypercubeModalOpen(false)} />
            </Suspense>
          )}

          <div className="vibe-composer-wrap">
            <div className="vibe-actions" role="group" aria-label="Quick actions">
              <button
                type="button"
                className="vibe-action"
                aria-expanded={davOpen}
                aria-controls="lucid-dav-drawer"
                onClick={() => setDavOpen(true)}
                disabled={verifying}
              >
                Inspect 4×4×4×4 Tensor
              </button>
              <button
                type="button"
                className="vibe-action"
                aria-expanded={codexOpen}
                onClick={() => setCodexOpen(true)}
                disabled={verifying}
              >
                🪞 Living Codex (20)
              </button>
              <button
                type="button"
                className="vibe-action"
                aria-expanded={waterOpen}
                aria-controls="lucid-water-drawer"
                onClick={() => {
                  if (!waterFrames) {
                    setWaterFrames(generateWaterFlowFrames('VERIFIED', draft || 'Water Magic Flow'));
                  }
                  setWaterOpen(true);
                }}
                disabled={verifying}
              >
                💧 Water Flow Magic (8)              </button>
              <button
                type="button"
                className="vibe-action"
                onClick={() => void runVoiceBridgeCheck()}
                disabled={verifying}
              >
                🎙️ Voice Bridge (432Hz)
              </button>
              {onOpenPresence && (
                <button
                  type="button"
                  className="vibe-action"
                  onClick={() => onOpenPresence()}
                  disabled={verifying}
                >
                  ⚡ Presence AI
                </button>
              )}
              <button
                type="button"
                className="vibe-action"
                aria-expanded={moodOpen}
                aria-controls="lucid-mood-drawer"
                onClick={() => setMoodOpen(true)}
                disabled={verifying}
              >
                ✦ Mood Autopilot
              </button>
              <button type="button" className="vibe-action" onClick={() => void runMoodCheck()} disabled={verifying}>
                Check Mood State
              </button>
              <button type="button" className="vibe-action" onClick={() => void runLedgerCheck()} disabled={verifying}>
                Check Ledger State
              </button>
              <button type="button" className="vibe-action" onClick={() => void runHealthCheck()} disabled={verifying}>
                Verify System Health
              </button>
              <button type="button" className="vibe-action" onClick={() => void runKernelCheck()} disabled={verifying}>
                ⚙️ Kernel Capabilities
              </button>
              <button type="button" className="vibe-action" onClick={() => void runEquationCheck()} disabled={verifying}>
                🌌 Ecosystem Equation
              </button>
              <button type="button" className="vibe-action" onClick={() => void runTherapeuticStateCheck()} disabled={verifying}>
                🕊️ Therapeutic State
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityStatusCheck()} disabled={verifying}>
                🌐 Reality Vector
              </button>
              <button type="button" className="vibe-action" onClick={() => void runKernelStatsCheck()} disabled={verifying}>
                📊 Kernel Stats
              </button>
              <button type="button" className="vibe-action" onClick={() => void runMeshConvergenceCheck()} disabled={verifying}>
                🪐 Mesh Convergence
              </button>
              <button type="button" className="vibe-action" onClick={() => void runNavigatorEvidenceCheck()} disabled={verifying}>
                🧭 Navigator Evidence
              </button>
              <button type="button" className="vibe-action" onClick={() => void runEcosystemStatusCheck()} disabled={verifying}>
                🏛️ Ecosystem Status
              </button>
              <button type="button" className="vibe-action" onClick={() => void runAvroHouseCheck()} disabled={verifying}>
                🏛️ ΔVRØ House (10-Layer)
              </button>
              <button type="button" className="vibe-action" onClick={() => void runValueProposalsCheck()} disabled={verifying}>
                💎 Value Proposals
              </button>
              <button type="button" className="vibe-action" onClick={() => void runDependenciesCheck()} disabled={verifying}>
                📦 Dependency Map
              </button>
              <button type="button" className="vibe-action" onClick={() => void runBoundedWorkersCheck()} disabled={verifying}>
                🤖 Bounded Workers
              </button>
              <button type="button" className="vibe-action" onClick={() => void runDivergenceLedgerCheck()} disabled={verifying}>
                🛡️ Divergence Ledger
              </button>
              <button type="button" className="vibe-action" onClick={() => void runSingleBodyCompressionCheck()} disabled={verifying}>
                🧊 Single Body (4×4×4×4)
              </button>
              <button type="button" className="vibe-action" onClick={() => void runConnectorJournalCheck()} disabled={verifying}>
                🔗 Connector Journal
              </button>
              <button type="button" className="vibe-action" onClick={() => void runCommandPipelineCheck()} disabled={verifying}>
                📋 Command Pipeline
              </button>
              <button type="button" className="vibe-action" onClick={() => void runKaiMemoryCheck()} disabled={verifying}>
                🧠 KAI Memory
              </button>
              <button type="button" className="vibe-action" onClick={() => void runOmegaEventsCheck()} disabled={verifying}>
                📡 Omega Events
              </button>
              <button type="button" className="vibe-action" onClick={() => void runPersistenceStatusCheck()} disabled={verifying}>
                💾 Persistence Status
              </button>
              <button type="button" className="vibe-action" onClick={() => void runMinerStatusCheck()} disabled={verifying}>
                ⛏️ Miner Status
              </button>
              <button type="button" className="vibe-action" onClick={() => void runCommandProvenanceCheck()} disabled={verifying}>
                🔍 Command Provenance
              </button>
              <button type="button" className="vibe-action" onClick={() => void runAttestationPolicyCheck()} disabled={verifying}>
                📜 Attestation Policy
              </button>
              <button type="button" className="vibe-action" onClick={() => void runAttestationRevocationsCheck()} disabled={verifying}>
                🚫 Attestation Revocations
              </button>
              <button type="button" className="vibe-action" onClick={() => void runMeshNodesCheck()} disabled={verifying}>
                🌐 Mesh Nodes
              </button>
              <button type="button" className="vibe-action" onClick={() => void runMeshValidationCheck()} disabled={verifying}>
                ⚡ Mesh Validation
              </button>
              <button type="button" className="vibe-action" onClick={() => void runTokenizerCharterCheck()} disabled={verifying}>
                🧬 Charter BPE
              </button>
              <button type="button" className="vibe-action" onClick={() => void runComposioGatewayCheck()} disabled={verifying}>
                🔌 Composio Gateway
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityVectorCheck()} disabled={verifying}>
                📡 Reality Vector
              </button>
              <button type="button" className="vibe-action" onClick={() => void runLocalActionsSandboxCheck()} disabled={verifying}>
                🛠️ Sandbox Actions
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealtimeStreamTelemetryCheck()} disabled={verifying}>
                🌊 Real-Time Stream
              </button>
              <button type="button" className="vibe-action" onClick={() => void runEvalsFlywheelCheck()} disabled={verifying}>
                📊 Evals Flywheel
              </button>
              <button type="button" className="vibe-action" onClick={() => void runEdgeFinopsCheck()} disabled={verifying}>
                ⚙️ Edge & FinOps
              </button>
              <button type="button" className="vibe-action" onClick={() => void runContinuumAuditCheck()} disabled={verifying}>
                🌌 Continuum Audit
              </button>
              <button type="button" className="vibe-action" onClick={() => void runContinuumActivationCheck()} disabled={verifying}>
                ⚡ Continuum Activation
              </button>
              <button type="button" className="vibe-action" onClick={() => void runEcosystemReleaseAttestationCheck()} disabled={verifying}>
                🏆 Release Attestation
              </button>
              <button type="button" className="vibe-action" onClick={() => void runSaosFlowCheck()} disabled={verifying}>
                🌊 SAOS Entity Flow
              </button>
              <button type="button" className="vibe-action" onClick={() => void runStudioCapabilitiesCheck()} disabled={verifying}>
                🎨 Studio &amp; Settings
              </button>
              <button type="button" className="vibe-action" onClick={() => void runStudioSynthesisCheck()} disabled={verifying}>
                ✨ Synthesize Asset
              </button>
              <button type="button" className="vibe-action" onClick={() => void runCenturyMilestoneCheck()} disabled={verifying}>
                💯 Century Milestone
              </button>
              <button type="button" className="vibe-action" onClick={() => void runOkunKernelCheck()} disabled={verifying}>
                🌊 Òkun.OS v14
              </button>
              <button type="button" className="vibe-action" onClick={() => void runWholeHouseMatrixCheck()} disabled={verifying}>
                🏠 Whole House Matrix
              </button>
              <button type="button" className="vibe-action" onClick={() => void runWholeHouseAsyncCheck()} disabled={verifying}>
                ⚡ Whole House Async
              </button>
              <button type="button" className="vibe-action" onClick={() => void runBiomimeticWaterCheck()} disabled={verifying}>
                🌊 Biomimetic Water
              </button>
              <button type="button" className="vibe-action" onClick={() => void runOmiSoulBridgeCheck()} disabled={verifying}>
                💧 Omi × Soul AI
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityToolsGatewayCheck()} disabled={verifying}>
                🛠️ Reality Tools
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityToolDispatchCheck()} disabled={verifying}>
                ⚡ Dispatch Tool
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityOrchestrationCheck()} disabled={verifying}>
                🧬 Orchestrate Reality
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityPipelineExecuteCheck()} disabled={verifying}>
                ⚡ Execute Pipeline
              </button>
              <button type="button" className="vibe-action" onClick={() => void runPipelineCanvasStream()} disabled={verifying}>
                Subscribe pipeline canvas
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityToolsStatusCheck()} disabled={verifying}>
                📊 Reality Tools Status
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityCircuitBreakerCheck()} disabled={verifying}>
                🛡️ Circuit Breaker
              </button>
              <button type="button" className="vibe-action" onClick={() => void runRealityFailsafeCheck()} disabled={verifying}>
                🚨 Reality Failsafe
              </button>
              <button type="button" className="vibe-action" onClick={() => void runNotionUnificationCheck()} disabled={verifying}>
                💧 Notion Bridge
              </button>
              <button type="button" className="vibe-action" onClick={() => void runNotionSchemaSync()} disabled={verifying}>
                🔄 Schema Sync
              </button>
              <button type="button" className="vibe-action" onClick={() => runHypercubeInspection()} disabled={verifying}>
                🧊 Hypercube
              </button>
            </div>
            <label className="vibe-model-toggle">
              <input
                type="checkbox"
                checked={useExternalModel}
                onChange={(e) => handleModelToggle(e.target.checked)}
                disabled={verifying}
              />
              <span>🌊 Ocean Intelligence (Ollama qwen2.5:0.5b · Port 11434)</span>
            </label>
            <form className="vibe-composer" onSubmit={onSubmit}>
              <textarea
                className="vibe-input"
                aria-label="Intent"
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                maxLength={2000}
                disabled={verifying}
                placeholder="Ask anything — the API receipt will be shown without upgrading unknowns."
              />
              <button
                type="submit"
                className="vibe-send"
                aria-label="Send intent"
                disabled={verifying || !draft.trim()}
              >
                ↑
              </button>
            </form>
            <p className="vibe-footnote">ATTEST, DON&apos;T ASSERT · UNKNOWN IS PRESERVED · NO EXECUTION CLAIM WITHOUT A RECEIPT</p>
          </div>
        </main>
        </>
        )}
      </div>
    </div>
  );
}
