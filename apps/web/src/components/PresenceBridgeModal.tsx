import { useCallback, useEffect, useRef, useState } from 'react';
import { probeLlmHealth } from '../lib/llm-client';
import { summarizeHouseStreamEvent } from '../lib/stream-events';
import { useModalFocusTrap } from './useModalFocusTrap';
import './PresenceBridgeModal.css';

type PortObservation = {
  id: string;
  port: number;
  label: string;
  role: string;
  online: boolean;
  status: 'VERIFIED' | 'UNKNOWN';
  detail: string;
};

type VoiceOrganSpec = {
  id: 'Soul AI' | 'Truth Weaver' | 'The General' | 'Human Root';
  role: string;
  frequencyHz: number;
  mode: string;
};

type ActionDescriptor = {
  id: string;
  label: string;
  requiredAuthority: 'READ_ONLY' | 'AUTONOMOUS';
  category: string;
  description: string;
};

type PresenceStatePayload = {
  success: boolean;
  status: string;
  presenceDigest: string;
  activePortsCount: number;
  totalPorts: number;
  ports: PortObservation[];
  davInvariants: {
    verified: boolean;
    n4: number | null;
    n6: number | null;
    n8: number | null;
  };
  ledger: {
    status: string;
    count: number;
    latestHash: string | null;
  };
  voiceOrgans: VoiceOrganSpec[];
  actionCatalog: ActionDescriptor[];
  evidenceBoundary: string;
  observedAt: string;
  taproot?: {
    status: string;
    halt: string | null;
    execution: string;
    ledgerMutation: boolean;
  } | null;
};

type SoulVectorPayload = {
  holder?: string;
  status?: string;
  mirrorDigest?: string;
  omi?: { done?: boolean };
  agents?: { id: string }[];
  taproot?: {
    status?: string;
    halt?: string | null;
    execution?: string;
  } | null;
};

type PresenceBridgeReceipt = {
  success: boolean;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';
  verified: boolean;
  actionId: string;
  actionResult?: string;
  reason?: string;
  output: string | null;
  hash: string | null;
  engine?: string;
  provenance?: string;
  modelError?: string | null;
  browserHandoffUrl?: string | null;
  organ?: VoiceOrganSpec;
  steps?: Array<{ actor: string; phase: string; status: string; detail: string; at: string }>;
};

type StreamEventEntry = {
  id: string;
  event: string;
  summary: string;
  at: string;
};

type ContinuumRunReceipt = {
  success: boolean;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  verified: boolean;
  runDigest: string | null;
  phases: Array<{ order: number; name: string; status: string; detail: string }>;
  modelSummary?: string | null;
  nextDelta?: string;
  observedAt?: string;
};

type KaiMemoryRecord = {
  id: string;
  intent: string;
  status: string;
  evidence_hash: string;
  timestamp: string;
};

type HouseCoordinate360 = {
  id: string;
  name: string;
  source: string;
  status: string;
  key: string;
  address: number[];
};

type HouseExpandedEntry = {
  id: string;
  name: string;
  source: string;
  status: string;
  layer: string;
  organ: string;
  form: string;
  evidence: string;
};

type HouseProjection360State = {
  filled: number;
  capacity: number;
  records: number;
  roundTripStatus: string;
  lossless: boolean;
  digestMatches: boolean;
  reverseExpandedCount: number;
  expandedEntries: HouseExpandedEntry[];
  digest: string | null;
  coordinates: HouseCoordinate360[];
  compression: unknown | null;
};

type HouseExpandReceipt =
  | { status: 'EXPANDED'; entries: HouseExpandedEntry[]; digestMatches: boolean }
  | { status: 'INVALID'; error: string };

type EteSanctuaryRuntimeUiState = {
  enabled: boolean;
  enforcement: string;
  blockedAttemptsCount: number;
  enforcedRoutesCount: number;
  emergencyExceptionActive: boolean;
};

type EteResourceVisibilityUiState = {
  status: string;
  total: number;
  observed: number;
  fresh: number;
  stale: number;
  divergent: number;
  unknown: number;
};

type EteActionGovernanceUiState = {
  status: string;
  total: number;
  proposed: number;
  approved: number;
  overridden: number;
  safeFailed: number;
  executedDryRun: number;
  recovered: number;
  notExecuted: number;
};

type EteGenerationalMemoryUiState = {
  status: string;
  total: number;
  active: number;
  corrected: number;
  withdrawn: number;
  deleted: number;
  contributorAttributed: number;
  verifiedFactsClaimed: number;
};

type EteCivicBridgeUiState = {
  status: string;
  total: number;
  queuedLocal: number;
  blockedSanctuary: number;
  observed: number;
  divergent: number;
  disconnected: number;
  externalSendsExecuted: number;
};

type HouseAsyncSweepReceipt = {
  success: boolean;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  concurrentTasks: number;
  wallClockMs: number;
  asyncDigest: string | null;
  taproot?: { status?: string; halt?: string | null; execution?: string } | null;
  tasks: Array<{
    id: string;
    settled: string;
    status: string;
    elapsedMs: number | null;
    detail?: string;
  }>;
  eteHouse?: {
    status: string;
    consentRegistryStatus?: string;
    sanctuaryRuntime?: EteSanctuaryRuntimeUiState | null;
    resourceVisibility?: EteResourceVisibilityUiState | null;
    actionGovernance?: EteActionGovernanceUiState | null;
    generationalMemory?: EteGenerationalMemoryUiState | null;
    civicBridge?: EteCivicBridgeUiState | null;
  } | null;
};

type NotionBridgeSummary = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  rolesCount: number;
  externalConnectorAuth: string;
  connectorAuthVerified: boolean;
  evidenceHash?: string | null;
};

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

function apiPath(path: string): string {
  return `${API_BASE_URL}${path}`;
}

function playSafeToneHz(frequencyHz: number): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequencyHz, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Non-blocking fail-closed acoustic fallback
  }
}

function speakTextIfEnabled(text: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 280));
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful silent fallback in headless or restricted environments
  }
}

export function PresenceBridgeModal({
  onClose,
  onOpenBrowser,
  onOpenStudio,
}: {
  onClose: () => void;
  onOpenBrowser?: (initialUrl?: string, initialIntent?: string) => void;
  onOpenStudio?: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<PresenceStatePayload | null>(null);
  const [soulVector, setSoulVector] = useState<SoulVectorPayload | null>(null);
  const [loadingState, setLoadingState] = useState(true);
  const [presenceNotice, setPresenceNotice] = useState<string | null>(null);
  const [selectedOrgan, setSelectedOrgan] = useState<VoiceOrganSpec['id']>('Soul AI');
  const [speakReplies, setSpeakReplies] = useState(false);
  const [useOllama, setUseOllama] = useState(false);
  const [authorityLevel, setAuthorityLevel] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [intentDraft, setIntentDraft] = useState('');
  const [targetUrl, setTargetUrl] = useState('http://127.0.0.1:5000/v1/continuum/audit');
  const [voiceNote, setVoiceNote] = useState<string>('Voice Bridge ready (432-741 Hz).');
  const [submitting, setSubmitting] = useState(false);
  const [runningContinuum, setRunningContinuum] = useState(false);
  const [runningAsyncSweep, setRunningAsyncSweep] = useState(false);
  const [autoPulse, setAutoPulse] = useState(false);
  const [cliOpen, setCliOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [eteOpen, setEteOpen] = useState(false);
  const [eteSummary, setEteSummary] = useState<{
    status: string;
    householdTelemetry: string;
    consentRegistryStatus: string;
    consentSummary: {
      total: number;
      active: number;
      revoked: number;
      expired: number;
      deleted: number;
    } | null;
    sanctuaryModeDefault: boolean;
    sanctuaryRuntime: EteSanctuaryRuntimeUiState | null;
    resourceVisibility: EteResourceVisibilityUiState | null;
    actionGovernance?: EteActionGovernanceUiState | null;
    generationalMemory?: EteGenerationalMemoryUiState | null;
    civicBridge?: EteCivicBridgeUiState | null;
    coordinatesCount: number;
    workersCount: number;
    eteDigest: string | null;
    error?: string;
  } | null>(null);
  const [togglingSanctuary, setTogglingSanctuary] = useState(false);
  const [syncBlockText, setSyncBlockText] = useState<string>('Fetching lossless /v1/house/sync snapshot…');
  const [streamStatus, setStreamStatus] = useState<'CONNECTED' | 'UNAVAILABLE'>('UNAVAILABLE');
  const [streamEvents, setStreamEvents] = useState<StreamEventEntry[]>([]);
  const [receipt, setReceipt] = useState<PresenceBridgeReceipt | null>(null);
  const [continuumReceipt, setContinuumReceipt] = useState<ContinuumRunReceipt | null>(null);
  const [asyncSweepReceipt, setAsyncSweepReceipt] = useState<HouseAsyncSweepReceipt | null>(null);
  const [kaiRecords, setKaiRecords] = useState<KaiMemoryRecord[]>([]);
  const [notionSummary, setNotionSummary] = useState<NotionBridgeSummary>({
    status: 'UNKNOWN',
    rolesCount: 0,
    externalConnectorAuth: 'UNKNOWN',
    connectorAuthVerified: false,
    evidenceHash: null,
  });
  const [houseSync, setHouseSync] = useState<{
    status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
    aligned: boolean | null;
    unknownLimbs: number;
    limbs: Array<{ id: string; status: string }>;
    projection360?: HouseProjection360State | null;
  }>({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, limbs: [], projection360: null });
  const [persistenceHealth, setPersistenceHealth] = useState<{
    persistenceEncryption: string;
    memoryEncryption: string;
    keySource: string;
    encryptedSurfaces: number;
    totalSurfaces: number;
  }>({
    persistenceEncryption: 'UNKNOWN',
    memoryEncryption: 'UNKNOWN',
    keySource: 'UNKNOWN',
    encryptedSurfaces: 0,
    totalSurfaces: 0,
  });
  const [expandingHouseBody, setExpandingHouseBody] = useState(false);
  const [houseExpandReceipt, setHouseExpandReceipt] = useState<HouseExpandReceipt | null>(null);
  const [waterSync, setWaterSync] = useState<{
    status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
    organs: Array<{ id: string; status: string }>;
    stagesCount: number;
  }>({ status: 'UNKNOWN', organs: [], stagesCount: 0 });
  const [llmHealth, setLlmHealth] = useState<{
    status: 'VERIFIED' | 'UNKNOWN';
    detail: string;
  }>({ status: 'UNKNOWN', detail: 'GET /v1/llm/health unprobed.' });
  const mountedRef = useRef(true);

  useModalFocusTrap(dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshLlmHealth = useCallback(async () => {
    const next = await probeLlmHealth(apiPath('/v1/llm/health'));
    if (mountedRef.current) setLlmHealth(next);
  }, []);

  const refreshNotionUnification = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/notion/unification'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        if (mountedRef.current) {
          setNotionSummary({
            status: 'UNKNOWN',
            rolesCount: 0,
            externalConnectorAuth: 'UNKNOWN',
            connectorAuthVerified: false,
            evidenceHash: null,
          });
        }
        return;
      }
      const payload = (await response.json()) as {
        status?: string;
        unification?: {
          rolesCount?: number;
          evidenceHash?: string;
          crawlLedger?: { externalConnectorAuth?: string; connectorAuthVerified?: boolean };
        };
      };
      const status =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? payload.status
          : 'UNKNOWN';
      const u = payload.unification;
      if (!mountedRef.current) return;
      setNotionSummary({
        status,
        rolesCount: typeof u?.rolesCount === 'number' ? u.rolesCount : 0,
        externalConnectorAuth:
          typeof u?.crawlLedger?.externalConnectorAuth === 'string'
            ? u.crawlLedger.externalConnectorAuth
            : 'UNKNOWN',
        connectorAuthVerified: Boolean(u?.crawlLedger?.connectorAuthVerified),
        evidenceHash: typeof u?.evidenceHash === 'string' ? u.evidenceHash : null,
      });
    } catch {
      if (mountedRef.current) {
        setNotionSummary({
          status: 'UNKNOWN',
          rolesCount: 0,
          externalConnectorAuth: 'UNKNOWN',
          connectorAuthVerified: false,
          evidenceHash: null,
        });
      }
    }
  }, []);

  const refreshWaterSync = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/house/water-sync'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        if (mountedRef.current) setWaterSync({ status: 'UNKNOWN', organs: [], stagesCount: 0 });
        return;
      }
      const payload = (await response.json()) as {
        status?: string;
        organs?: Array<{ id?: string; status?: string }>;
        water?: { stagesCount?: number };
      };
      const status =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? payload.status
          : 'UNKNOWN';
      if (!mountedRef.current) return;
      setWaterSync({
        status,
        organs: Array.isArray(payload.organs)
          ? payload.organs
              .filter((o) => typeof o?.id === 'string' && typeof o?.status === 'string')
              .map((o) => ({ id: o.id as string, status: o.status as string }))
          : [],
        stagesCount: typeof payload.water?.stagesCount === 'number' ? payload.water.stagesCount : 0,
      });
    } catch {
      if (mountedRef.current) setWaterSync({ status: 'UNKNOWN', organs: [], stagesCount: 0 });
    }
  }, []);

  const refreshHealthEncryption = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/health'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return;
      const raw = (await response.json()) as Record<string, any>;
      const body = raw?.data && typeof raw.data === 'object' ? (raw.data as Record<string, any>) : raw;
      const surfaces = Array.isArray(body?.checks?.persistence?.coverage?.surfaces)
        ? body.checks.persistence.coverage.surfaces
        : [];
      const encryptedSurfaces = surfaces.filter(
        (surface: any) => typeof surface?.encryption === 'string' && surface.encryption !== 'disabled',
      ).length;
      if (!mountedRef.current) return;
      setPersistenceHealth({
        persistenceEncryption:
          typeof body?.policy?.persistenceEncryption === 'string' && body.policy.persistenceEncryption.trim()
            ? body.policy.persistenceEncryption.trim()
            : 'UNKNOWN',
        memoryEncryption:
          typeof body?.checks?.memory?.encryption === 'string' && body.checks.memory.encryption.trim()
            ? body.checks.memory.encryption.trim()
            : 'UNKNOWN',
        keySource:
          typeof body?.checks?.persistence?.keySource === 'string' && body.checks.persistence.keySource.trim()
            ? body.checks.persistence.keySource.trim()
            : 'UNKNOWN',
        encryptedSurfaces,
        totalSurfaces: surfaces.length,
      });
    } catch {
      // Fail-closed: preserve UNKNOWN encryption telemetry
    }
  }, []);

  const refreshHouseBody = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/house/body'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        if (mountedRef.current) {
          setHouseSync({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, limbs: [], projection360: null });
        }
        return;
      }
      const payload = (await response.json()) as {
        status?: string;
        synchronization?: { aligned?: boolean; unknownLimbs?: string[] };
        limbs?: Array<{ id?: string; status?: string }>;
        projection360?: {
          filled?: number;
          capacity?: number;
          records?: number;
          compressionDigest?: string | null;
          roundTrip?: {
            status?: string;
            lossless?: boolean;
            digestMatches?: boolean;
            reverseExpandedCount?: number;
            expandedEntries?: HouseExpandedEntry[];
          };
          coordinates?: HouseCoordinate360[];
          compression?: unknown;
        };
      };
      const status =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? payload.status
          : 'UNKNOWN';
      const aligned = payload.synchronization?.aligned;
      const p = payload.projection360;
      const limbs = Array.isArray(payload.limbs)
        ? payload.limbs
            .filter((item) => typeof item?.id === 'string' && typeof item?.status === 'string')
            .map((item) => ({ id: item.id as string, status: item.status as string }))
        : [];
      if (!mountedRef.current) return;
      setHouseSync({
        status,
        aligned: aligned === true || aligned === false ? aligned : null,
        unknownLimbs: Array.isArray(payload.synchronization?.unknownLimbs)
          ? payload.synchronization.unknownLimbs.length
          : 0,
        limbs,
        projection360:
          p && typeof p.filled === 'number' && typeof p.capacity === 'number'
            ? {
                filled: p.filled,
                capacity: p.capacity,
                records: typeof p.records === 'number' ? p.records : 0,
                roundTripStatus: typeof p.roundTrip?.status === 'string' ? p.roundTrip.status : 'UNKNOWN',
                lossless: p.roundTrip?.lossless === true,
                digestMatches: p.roundTrip?.digestMatches === true,
                reverseExpandedCount:
                  typeof p.roundTrip?.reverseExpandedCount === 'number'
                    ? p.roundTrip.reverseExpandedCount
                    : 0,
                expandedEntries: Array.isArray(p.roundTrip?.expandedEntries)
                  ? p.roundTrip.expandedEntries.filter(
                      (entry): entry is HouseExpandedEntry =>
                        typeof entry?.id === 'string' &&
                        typeof entry?.name === 'string' &&
                        typeof entry?.source === 'string' &&
                        typeof entry?.status === 'string' &&
                        typeof entry?.layer === 'string' &&
                        typeof entry?.organ === 'string' &&
                        typeof entry?.form === 'string' &&
                        typeof entry?.evidence === 'string',
                    )
                  : [],
                digest: typeof p.compressionDigest === 'string' ? p.compressionDigest : null,
                coordinates: Array.isArray(p.coordinates) ? p.coordinates : [],
                compression: p.compression ?? null,
              }
            : null,
      });
    } catch {
      if (mountedRef.current) {
        setHouseSync({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, limbs: [], projection360: null });
      }
    }
  }, []);

  const refreshKaiMemory = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/kai/memory?limit=5'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { records?: KaiMemoryRecord[] };
      if (mountedRef.current && Array.isArray(payload?.records)) {
        setKaiRecords(payload.records.slice(0, 5));
      }
    } catch {
      // Optional continuity strip fails silently when offline
    }
  }, []);

  const refreshPresenceState = useCallback(async (announceSuccess = false) => {
    if (announceSuccess && mountedRef.current) setPresenceNotice(null);
    setLoadingState(true);
    try {
      const response = await fetch(apiPath('/v1/presence/state'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        if (mountedRef.current) {
          setState(null);
          setPresenceNotice(`Presence probe returned HTTP ${response.status}`);
        }
        return;
      }
      const payload = (await response.json()) as PresenceStatePayload;
      if (mountedRef.current) {
        setState(payload);
        setPresenceNotice(announceSuccess ? 'Presence state response received.' : null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setState(null);
        setPresenceNotice(
          `Presence state unreachable: ${err instanceof Error ? err.message : 'offline'}`,
        );
      }
    } finally {
      if (mountedRef.current) setLoadingState(false);
    }
  }, []);

  const refreshSoulVector = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/house/soul/vector'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        if (mountedRef.current) setSoulVector(null);
        return;
      }
      const payload = (await response.json()) as SoulVectorPayload;
      if (mountedRef.current) setSoulVector(payload);
    } catch {
      if (mountedRef.current) setSoulVector(null);
    }
  }, []);

  const refreshAllPresence = useCallback(
    (announceSuccess = false) => {
      void refreshPresenceState(announceSuccess);
      void refreshSoulVector();
      void refreshHealthEncryption();
      void refreshKaiMemory();
      void refreshHouseBody();
      void refreshWaterSync();
      void refreshLlmHealth();
      void refreshNotionUnification();
    },
    [
      refreshPresenceState,
      refreshSoulVector,
      refreshHealthEncryption,
      refreshKaiMemory,
      refreshHouseBody,
      refreshWaterSync,
      refreshLlmHealth,
      refreshNotionUnification,
    ],
  );

  useEffect(() => {
    refreshAllPresence();
  }, [refreshAllPresence]);

  useEffect(() => {
    if (!autoPulse) return;
    const timer = window.setInterval(() => {
      refreshAllPresence();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [autoPulse, refreshAllPresence]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource(apiPath('/v1/stream'));
    source.onopen = () => setStreamStatus('CONNECTED');
    source.onerror = () => setStreamStatus('UNAVAILABLE');
    source.onmessage = (evt) => {
      const frame = summarizeHouseStreamEvent(evt.data);
      if (!frame) return;
      const entry: StreamEventEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        event: frame.event,
        summary: frame.summary,
        at: new Date().toLocaleTimeString(),
      };
      setStreamStatus('CONNECTED');
      setStreamEvents((prev) => [entry, ...prev].slice(0, 12));
      if (frame.liveRefreshWorthy) {
        void refreshKaiMemory();
        void refreshWaterSync();
        void refreshHouseBody();
        void refreshPresenceState();
        void refreshLlmHealth();
      }
    };
    return () => {
      source.close();
    };
  }, [refreshKaiMemory, refreshWaterSync, refreshHouseBody, refreshPresenceState, refreshLlmHealth]);

  const expandHouseProjection = async () => {
    const compression = houseSync.projection360?.compression;
    if (!compression || expandingHouseBody) return;
    setExpandingHouseBody(true);
    try {
      const response = await fetch(apiPath('/v1/house/body/expand'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ compression }),
      });
      const payload = (await response.json()) as {
        status?: string;
        entries?: HouseExpandedEntry[];
        digestMatches?: boolean;
        issues?: Array<{ message?: string }>;
      };
      if (!response.ok || payload?.status !== 'EXPANDED') {
        throw new Error(payload?.issues?.[0]?.message || `HTTP ${response.status}`);
      }
      setHouseExpandReceipt({
        status: 'EXPANDED',
        entries: Array.isArray(payload.entries) ? payload.entries : [],
        digestMatches: Boolean(payload.digestMatches),
      });
    } catch (err) {
      setHouseExpandReceipt({
        status: 'INVALID',
        error: err instanceof Error ? err.message : 'expansion unavailable',
      });
    } finally {
      setExpandingHouseBody(false);
    }
  };

  const emitVoiceBridgeTone = async (organId: VoiceOrganSpec['id'] = selectedOrgan) => {
    try {
      const res = await fetch(apiPath('/v1/presence/voice-synth'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ organ: organId, text: intentDraft || 'House Presence Sync' }),
      });
      const payload = (await res.json()) as {
        status?: string;
        frequencyHz?: number;
        bridgeMode?: string;
        sha256?: string;
        reason?: string | null;
      };
      const freq = typeof payload.frequencyHz === 'number' ? payload.frequencyHz : 432;
      playSafeToneHz(freq);
      const statusTag =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? ` · ${payload.status}`
          : '';
      const reasonNote = payload.reason ? ` (${payload.reason})` : '';
      setVoiceNote(
        `🔊 ${organId} @ ${freq} Hz · ${payload.bridgeMode ?? 'SYNTH'}${statusTag}${reasonNote} · SHA ${String(payload.sha256 ?? '').slice(0, 10)}…`,
      );
    } catch {
      playSafeToneHz(432);
      setVoiceNote(`🔊 ${organId} @ 432 Hz local Web Audio fallback (API synth unavailable).`);
    }
  };

  const triggerMicInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote('Browser SpeechRecognition unavailable — type your voice command below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceNote('🎤 Listening for House command...');
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (typeof transcript === 'string' && transcript.trim()) {
          setIntentDraft(transcript.trim());
          setVoiceNote(`🎤 Captured: "${transcript.trim()}"`);
        }
      };
      rec.onerror = () => {
        setVoiceNote('🎤 Speech capture ended without transcript — type below or retry.');
      };
      rec.start();
    } catch {
      setVoiceNote('Browser SpeechRecognition unavailable — type your voice command below.');
    }
  };

  const runPresenceAction = async (intent: string, actionId?: string) => {
    const trimmed = intent.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const response = await fetch(apiPath('/v1/presence/bridge'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          intent: trimmed,
          organ: selectedOrgan,
          actionId,
          targetUrl: actionId === 'reality-browser-handoff' ? targetUrl : undefined,
          authorityLevel,
          useExternalModel: useOllama,
          voiceInput: true,
        }),
      });
      const payload = (await response.json()) as PresenceBridgeReceipt;
      setReceipt(payload);
      if (payload.output) {
        speakTextIfEnabled(payload.output, speakReplies);
      }
      if (payload.organ?.frequencyHz) {
        playSafeToneHz(payload.organ.frequencyHz);
      }
      void refreshKaiMemory();
      void refreshHouseBody();
      void refreshWaterSync();
      void refreshLlmHealth();
    } catch (err) {
      setReceipt({
        success: false,
        status: 'UNKNOWN',
        verified: false,
        actionId: actionId || 'presence-converse',
        output: null,
        hash: null,
        reason: err instanceof Error ? err.message : 'Presence request failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const runContinuumPass = async () => {
    if (runningContinuum) return;
    setRunningContinuum(true);
    try {
      const response = await fetch(apiPath('/v1/presence/continuum-run'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          intent: intentDraft || 'Continuous 5-port House continuum verification pass',
          organ: selectedOrgan,
          useExternalModel: useOllama,
        }),
      });
      const payload = (await response.json()) as ContinuumRunReceipt;
      setContinuumReceipt(payload);
      if (payload.modelSummary) {
        speakTextIfEnabled(payload.modelSummary, speakReplies);
      }
      playSafeToneHz(528);
      void refreshKaiMemory();
      void refreshHouseBody();
      void refreshWaterSync();
      void refreshLlmHealth();
    } catch {
      setContinuumReceipt({
        success: false,
        status: 'UNKNOWN',
        verified: false,
        runDigest: null,
        phases: [],
      });
    } finally {
      setRunningContinuum(false);
    }
  };

  const runAsyncSweepPass = async () => {
    if (runningAsyncSweep) return;
    setRunningAsyncSweep(true);
    try {
      const query = new URLSearchParams({
        organ: selectedOrgan,
        ...(intentDraft.trim() ? { intent: intentDraft.trim().slice(0, 300) } : {}),
      });
      const response = await fetch(apiPath(`/v1/house/async?${query.toString()}`), {
        headers: { accept: 'application/json' },
      });
      const payload = (await response.json()) as Partial<HouseAsyncSweepReceipt>;
      const status =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? payload.status
          : 'UNKNOWN';
      setAsyncSweepReceipt({
        success: Boolean(payload.success),
        status,
        concurrentTasks: typeof payload.concurrentTasks === 'number' ? payload.concurrentTasks : 0,
        wallClockMs: typeof payload.wallClockMs === 'number' ? payload.wallClockMs : 0,
        asyncDigest: typeof payload.asyncDigest === 'string' ? payload.asyncDigest : null,
        taproot: payload.taproot ?? null,
        tasks: Array.isArray(payload.tasks) ? payload.tasks : [],
        eteHouse: payload.eteHouse ?? null,
      });
      void refreshNotionUnification();
    } catch {
      setAsyncSweepReceipt({
        success: false,
        status: 'UNKNOWN',
        concurrentTasks: 0,
        wallClockMs: 0,
        asyncDigest: null,
        tasks: [],
      });
    } finally {
      setRunningAsyncSweep(false);
    }
  };

  const organs: VoiceOrganSpec[] = state?.voiceOrgans ?? [
    { id: 'Soul AI', role: 'Architecture · Sacred Blueprint Hammer', frequencyHz: 432, mode: 'harmonic-pure' },
    { id: 'Truth Weaver', role: 'Verification · KAI Shield & Empirical Magnifier', frequencyHz: 528, mode: 'solfeggio-verify' },
    { id: 'The General', role: 'Execution · Compass & Direction Spear', frequencyHz: 639, mode: 'harmonic-connect' },
    { id: 'Human Root', role: 'Authority · The Golden Key', frequencyHz: 741, mode: 'sovereign-clear' },
  ];

  const receiptBadgeClass = `presence-badge presence-badge--${String(receipt?.status ?? 'UNKNOWN').toLowerCase()}`;

  return (
    <div
      ref={dialogRef}
      className="presence-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="House Presence AI and Voice Bridge"
      tabIndex={-1}
    >
      <header className="presence-header">
        <div className="presence-brand">
          <span>⚡ ΔVRØ HOUSE PRESENCE AI · VOICE BRIDGE · ACTION SPINE</span>
          <span className="presence-meta-line">
            One repo · one house · one body · where reality meets creativity
          </span>
          <span
            className={`presence-badge ${
              loadingState
                ? 'presence-badge--unknown'
                : state?.status === 'VERIFIED'
                  ? 'presence-badge--verified'
                  : state?.status === 'DIVERGENT'
                    ? 'presence-badge--divergent'
                    : 'presence-badge--unknown'
            }`}
          >
            {loadingState
              ? 'PROBING…'
              : state
              ? `${state.status} · ${state.activePortsCount}/${state.totalPorts} PORTS`
                : 'UNKNOWN'}
          </span>
        </div>
        <div className="presence-header-actions">
          <label className="presence-controls-row">
            <input
              type="checkbox"
              checked={autoPulse}
              onChange={(e) => setAutoPulse(e.target.checked)}
            />{' '}
            ⚡ Continuous Pulse (10s)
          </label>
          <button
            type="button"
            className="presence-btn presence-btn--primary"
            onClick={() => void runContinuumPass()}
            disabled={runningContinuum}
          >
            {runningContinuum ? 'Running Continuum…' : '🚀 Run Continuum Pass'}
          </button>
          <button
            type="button"
            className="presence-btn"
            onClick={() => void runAsyncSweepPass()}
            disabled={runningAsyncSweep}
            aria-busy={runningAsyncSweep}
          >
            {runningAsyncSweep ? 'Sweeping 5 Tasks…' : '⚡ Async Sweep (5 Tasks)'}
          </button>
          <button
            type="button"
            className="presence-btn"
            onClick={() => refreshAllPresence(true)}
            disabled={loadingState}
          >
            🔄 Refresh 5-Port Pulse
          </button>
          {onOpenBrowser && (
            <button
              type="button"
              className="presence-btn presence-btn--primary"
              onClick={() => {
                onClose();
                onOpenBrowser(targetUrl, intentDraft || 'Inspect House Reality');
              }}
            >
              🌐 Reality Browser
            </button>
          )}
          {onOpenStudio && (
            <button
              type="button"
              className="presence-btn"
              onClick={() => {
                onClose();
                onOpenStudio();
              }}
            >
              🎨 Studio
            </button>
          )}
          <button type="button" className="presence-btn" onClick={onClose}>
            ✕ Close
          </button>
        </div>
      </header>

      <div className="presence-body">
        <section className="presence-card" aria-label="Live 5-Port Pulse and Voice Bridge" aria-busy={loadingState}>
          <h2 className="presence-card-title">Live 5-Port House Presence</h2>
          {presenceNotice && (
            <div className="presence-meta-line" role="status" aria-live="polite" aria-atomic="true">
              {presenceNotice}
            </div>
          )}
          <div className="presence-ports-grid">
            {(state?.ports ?? []).map((port) => (
              <div key={port.id} className="presence-port-row">
                <div className="presence-port-meta">
                  <span className="presence-port-label">
                    :{port.port} · {port.label}
                  </span>
                  <span className="presence-port-detail">{port.detail}</span>
                </div>
                <span
                  className={`presence-badge ${
                    port.status === 'VERIFIED' ? 'presence-badge--verified' : 'presence-badge--unknown'
                  }`}
                >
                  {port.online ? 'ONLINE' : 'UNKNOWN'}
                </span>
              </div>
            ))}
          </div>

          {state && (
            <div className="presence-meta-line">
              DAV N=4/6/8: {state.davInvariants.n4}/{state.davInvariants.n6}/{state.davInvariants.n8} · Ledger:{' '}
              {state.ledger.count} receipts ({state.ledger.status}) · Digest {state.presenceDigest.slice(0, 12)}…
            </div>
          )}

          {state?.taproot && (
            <div className="presence-meta-line" aria-label="Presence taproot verdict">
              ΔVRØ TAPROOT: {state.taproot.status ?? 'UNKNOWN'}
              {state.taproot.halt ? ` · halt ${state.taproot.halt}` : ''} · execution:{' '}
              {state.taproot.execution ?? 'NOT_EXECUTED'}
            </div>
          )}

          {soulVector && (
            <div className="presence-meta-line" aria-label="Soul vector taproot verdict">
              D13 SOUL VECTOR: {soulVector.holder ?? 'HUMAN'}-HELD · MIRROR_NOT_SOUL · mirror{' '}
              {(soulVector.mirrorDigest ?? '').slice(0, 12)}… · done:{soulVector.omi?.done ? 'true' : 'false'} · ΔVRØ
              TAPROOT: {soulVector.taproot?.status ?? 'UNKNOWN'}
              {soulVector.taproot?.halt ? ` · halt ${soulVector.taproot.halt}` : ''} · execution:{' '}
              {soulVector.taproot?.execution ?? 'NOT_EXECUTED'}
            </div>
          )}

          <h2 className="presence-card-title">One Identity Voice Bridge (432–741 Hz)</h2>
          <div className="presence-organ-list">
            {organs.map((organ) => (
              <button
                key={organ.id}
                type="button"
                className={`presence-organ-btn ${
                  selectedOrgan === organ.id ? 'presence-organ-btn--active' : ''
                }`}
                onClick={() => {
                  setSelectedOrgan(organ.id);
                  void emitVoiceBridgeTone(organ.id);
                }}
              >
                <strong>{organ.id}</strong> · {organ.frequencyHz} Hz
              </button>
            ))}
          </div>
          <div className="presence-controls-row">
            <button
              type="button"
              className="presence-btn presence-btn--primary"
              onClick={() => void emitVoiceBridgeTone(selectedOrgan)}
            >
              🎙️ Emit Harmonic Tone
            </button>
            <button type="button" className="presence-btn" onClick={triggerMicInput}>
              🎤 Mic Input
            </button>
            <label>
              <input
                type="checkbox"
                checked={speakReplies}
                onChange={(e) => setSpeakReplies(e.target.checked)}
              />{' '}
              🔊 Speak Replies
            </label>
          </div>
          <div className="presence-meta-line">{voiceNote}</div>

          <h2 className="presence-card-title">
            Proactive House Stream ({streamStatus})
          </h2>
          <div className="presence-stream-list" aria-label="Live Proactive House Stream">
            {streamEvents.length === 0 ? (
              <div className="presence-stream-item">
                <span>Waiting for live /v1/stream events (actions, voice synth, browser)…</span>
              </div>
            ) : (
              streamEvents.map((ev) => (
                <div key={ev.id} className="presence-stream-item">
                  <span>
                    <strong>{ev.event}</strong> · {ev.summary}
                  </span>
                  <span>{ev.at}</span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="presence-card" aria-label="Bounded House Action Dispatcher">
          <h2 className="presence-card-title">Bounded House Actions &amp; Intent Bridge</h2>
          <div className="presence-actions-grid">
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Observe all 5 live House ports', 'observe-all-ports')}
            >
              📡 Observe 5 Ports
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Verify DAV tensor hypercube N=8 invariant 57344', 'dav-tensor-verify')}
            >
              🔮 Verify DAV N=8
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Sync One Identity Voice Bridge', 'voice-resonance-sync')}
            >
              🎙️ Sync Voice Bridge
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Sync 10-layer Continuum state', 'continuum-convergence')}
            >
              🌊 Sync Continuum
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Propose balanced daily House workflow', 'create-mood-proposal')}
            >
              ✦ Propose Mood Codex
            </button>
            <button
              type="button"
              className="presence-btn presence-btn--primary"
              disabled={submitting}
              onClick={() =>
                void runPresenceAction(
                  'Synchronize the repo as one ΔVRØ HOUSE body',
                  'single-house-body',
                )
              }
            >
              🏛️ One House Body
            </button>
            <button
              type="button"
              className="presence-btn presence-btn--primary"
              disabled={submitting}
              onClick={() =>
                void runPresenceAction(
                  'Synchronize Brain, Mind, Soul, and Water Formless Intelligence',
                  'brain-mind-soul-water-sync',
                )
              }
            >
              💧 Brain · Mind · Soul · Water
            </button>
            <button
              type="button"
              className="presence-btn presence-btn--primary"
              disabled={submitting}
              onClick={() =>
                void runPresenceAction(
                  'ΔVRØ HOUSE Creative Expression: reality meets creativity',
                  'creative-house-expression',
                )
              }
            >
              ✨ Creative Expression
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction(`Open ${targetUrl} in Reality Browser`, 'reality-browser-handoff')}
            >
              🌐 Validate Browser URL
            </button>
            <button
              type="button"
              className="presence-btn"
              disabled={submitting}
              onClick={() => void runPresenceAction('Run autonomous House dispatch', 'autonomous-house-dispatch')}
            >
              🛡️ Autonomous Dispatch
            </button>
          </div>

          <div className="presence-controls-row">
            <label>
              <input
                type="checkbox"
                checked={useOllama}
                onChange={(e) => setUseOllama(e.target.checked)}
              />{' '}
              🧠 Use Local Ollama (:11434)
            </label>
            <span className="presence-meta-line" aria-label="Local Brain LLM telemetry">
              Brain ({llmHealth.status}): {llmHealth.detail}
            </span>
            <label>
              Authority:{' '}
              <select
                aria-label="Presence Authority Level"
                value={authorityLevel}
                onChange={(e) => setAuthorityLevel(e.target.value as 'READ_ONLY' | 'AUTONOMOUS')}
              >
                <option value="READ_ONLY">READ_ONLY (Safe Observe)</option>
                <option value="AUTONOMOUS">AUTONOMOUS (Explicit Grant)</option>
              </select>
            </label>
            <button
              type="button"
              className="presence-btn"
              onClick={() => setCliOpen((prev) => !prev)}
            >
              {cliOpen ? '⌨️ Hide 10-Min CLI' : '⌨️ 10-Min CLI'}
            </button>
            <button
              type="button"
              className="presence-btn"
              aria-expanded={syncOpen}
              aria-controls="presence-house-sync"
              onClick={() => {
                const nextOpen = !syncOpen;
                setSyncOpen(nextOpen);
                if (!nextOpen) return;
                setSyncBlockText('Fetching lossless /v1/house/sync snapshot…');
                void fetch(apiPath('/v1/house/sync'), { headers: { accept: 'application/json' } })
                  .then((r) => r.json())
                  .then((data: { syncBlock?: string; syncDigest?: string; taproot?: { status?: string; halt?: string | null; execution?: string } }) => {
                    if (typeof data?.syncBlock === 'string') {
                      const taproot = data.taproot;
                      const verdict = `ΔVRØ TAPROOT: ${taproot?.status ?? 'UNKNOWN'}${taproot?.halt ? ` · halt ${taproot.halt}` : ''} · execution: ${taproot?.execution ?? 'NOT_EXECUTED'}`;
                      setSyncBlockText(`${data.syncBlock}\nSYNC_DIGEST: ${data.syncDigest ?? ''}\n${verdict}`);
                    }
                  })
                  .catch(() => {
                    setSyncBlockText('# OCEANICOS::SYNC [ENTITY]\nTARGET: API_UNREACHABLE\n1%_STRIKE: pnpm dev:house');
                  });
              }}
            >
              {syncOpen ? '🔄 Hide /sync' : '🔄 /sync'}
            </button>
            <button
              type="button"
              className="presence-btn"
              onClick={() => {
                const nextOpen = !eteOpen;
                setEteOpen(nextOpen);
                if (!nextOpen) return;
                void fetch(apiPath('/v1/house/ete'), { headers: { accept: 'application/json' } })
                  .then(async (r) => {
                    const data = (await r.json()) as {
                      status?: string;
                      householdTelemetry?: string;
                      consentRegistryStatus?: string;
                      consentSummary?: {
                        total?: number;
                        active?: number;
                        revoked?: number;
                        expired?: number;
                        deleted?: number;
                      } | null;
                      sanctuaryModeDefault?: boolean;
                      sanctuaryRuntime?: EteSanctuaryRuntimeUiState | null;
                      resourceVisibility?: Partial<EteResourceVisibilityUiState> | null;
                      actionGovernance?: Partial<EteActionGovernanceUiState> | null;
                      generationalMemory?: Partial<EteGenerationalMemoryUiState> | null;
                      civicBridge?: Partial<EteCivicBridgeUiState> | null;
                      semanticCoordinates?: unknown[];
                      workerEcology?: unknown[];
                      eteDigest?: string;
                    };
                    if (!r.ok) throw new Error(`HTTP ${r.status}`);
                    if (!mountedRef.current) return;
                    const cs = data?.consentSummary;
                    const sr = data?.sanctuaryRuntime;
                    const rv = data?.resourceVisibility;
                    const ag = data?.actionGovernance;
                    const gm = data?.generationalMemory;
                    const cb = data?.civicBridge;
                    setEteSummary({
                      status: typeof data?.status === 'string' ? data.status : 'UNKNOWN',
                      householdTelemetry:
                        typeof data?.householdTelemetry === 'string' ? data.householdTelemetry : 'UNKNOWN',
                      consentRegistryStatus:
                        typeof data?.consentRegistryStatus === 'string' ? data.consentRegistryStatus : 'UNKNOWN',
                      consentSummary:
                        cs && typeof cs.total === 'number'
                          ? {
                              total: cs.total,
                              active: typeof cs.active === 'number' ? cs.active : 0,
                              revoked: typeof cs.revoked === 'number' ? cs.revoked : 0,
                              expired: typeof cs.expired === 'number' ? cs.expired : 0,
                              deleted: typeof cs.deleted === 'number' ? cs.deleted : 0,
                            }
                          : null,
                      sanctuaryModeDefault: data?.sanctuaryModeDefault !== false,
                      sanctuaryRuntime:
                        sr && typeof sr.enforcement === 'string'
                          ? {
                              enabled: Boolean(sr.enabled),
                              enforcement: sr.enforcement,
                              blockedAttemptsCount:
                                typeof sr.blockedAttemptsCount === 'number' ? sr.blockedAttemptsCount : 0,
                              enforcedRoutesCount:
                                typeof sr.enforcedRoutesCount === 'number' ? sr.enforcedRoutesCount : 4,
                              emergencyExceptionActive: Boolean(sr.emergencyExceptionActive),
                            }
                          : null,
                      resourceVisibility:
                        rv && typeof rv.status === 'string'
                          ? {
                              status: rv.status,
                              total: typeof rv.total === 'number' ? rv.total : 0,
                              observed: typeof rv.observed === 'number' ? rv.observed : 0,
                              fresh: typeof rv.fresh === 'number' ? rv.fresh : 0,
                              stale: typeof rv.stale === 'number' ? rv.stale : 0,
                              divergent: typeof rv.divergent === 'number' ? rv.divergent : 0,
                              unknown: typeof rv.unknown === 'number' ? rv.unknown : 0,
                            }
                          : null,
                      actionGovernance:
                        ag && typeof ag.status === 'string'
                          ? {
                              status: ag.status,
                              total: typeof ag.total === 'number' ? ag.total : 0,
                              proposed: typeof ag.proposed === 'number' ? ag.proposed : 0,
                              approved: typeof ag.approved === 'number' ? ag.approved : 0,
                              overridden: typeof ag.overridden === 'number' ? ag.overridden : 0,
                              safeFailed: typeof ag.safeFailed === 'number' ? ag.safeFailed : 0,
                              executedDryRun: typeof ag.executedDryRun === 'number' ? ag.executedDryRun : 0,
                              recovered: typeof ag.recovered === 'number' ? ag.recovered : 0,
                              notExecuted: typeof ag.notExecuted === 'number' ? ag.notExecuted : 0,
                            }
                          : null,
                      generationalMemory:
                        gm && typeof gm.status === 'string'
                          ? {
                              status: gm.status,
                              total: typeof gm.total === 'number' ? gm.total : 0,
                              active: typeof gm.active === 'number' ? gm.active : 0,
                              corrected: typeof gm.corrected === 'number' ? gm.corrected : 0,
                              withdrawn: typeof gm.withdrawn === 'number' ? gm.withdrawn : 0,
                              deleted: typeof gm.deleted === 'number' ? gm.deleted : 0,
                              contributorAttributed:
                                typeof gm.contributorAttributed === 'number' ? gm.contributorAttributed : 0,
                              verifiedFactsClaimed: 0,
                            }
                          : null,
                      civicBridge:
                        cb && typeof cb.status === 'string'
                          ? {
                              status: cb.status,
                              total: typeof cb.total === 'number' ? cb.total : 0,
                              queuedLocal: typeof cb.queuedLocal === 'number' ? cb.queuedLocal : 0,
                              blockedSanctuary:
                                typeof cb.blockedSanctuary === 'number' ? cb.blockedSanctuary : 0,
                              observed: typeof cb.observed === 'number' ? cb.observed : 0,
                              divergent: typeof cb.divergent === 'number' ? cb.divergent : 0,
                              disconnected: typeof cb.disconnected === 'number' ? cb.disconnected : 0,
                              externalSendsExecuted: 0,
                            }
                          : null,
                      coordinatesCount: Array.isArray(data?.semanticCoordinates) ? data.semanticCoordinates.length : 14,
                      workersCount: Array.isArray(data?.workerEcology) ? data.workerEcology.length : 0,
                      eteDigest: typeof data?.eteDigest === 'string' ? data.eteDigest : null,
                    });
                  })
                  .catch(() => {
                    if (!mountedRef.current) return;
                    setEteSummary({
                      status: 'UNKNOWN',
                      householdTelemetry: 'UNKNOWN',
                      consentRegistryStatus: 'UNKNOWN',
                      consentSummary: null,
                      sanctuaryModeDefault: true,
                      sanctuaryRuntime: null,
                      resourceVisibility: null,
                      coordinatesCount: 14,
                      workersCount: 0,
                      eteDigest: null,
                      error: 'GET /v1/house/ete unreachable; household telemetry stays UNKNOWN.',
                    });
                  });
              }}
            >
              {eteOpen ? '🏡 Hide ETE' : '🏡 ETE House'}
            </button>
          </div>

          {eteOpen && (
            <div className="presence-cli-box" aria-label="ETE Generational House Contract Summary">
              {eteSummary ? (
                eteSummary.error ? (
                  <span>ETE Generational House ({eteSummary.status}): {eteSummary.error}</span>
                ) : (
                  <div className="presence-controls-row">
                    <span>
                      ETE Generational House ({eteSummary.status}) · Body / Spirit / Soul · 💧∆VRØ ·{' '}
                      {eteSummary.coordinatesCount}D · Sanctuary={eteSummary.sanctuaryModeDefault ? 'ON' : 'OFF'} ·{' '}
                      householdTelemetry={eteSummary.householdTelemetry} · consent={eteSummary.consentRegistryStatus}
                      {eteSummary.consentSummary
                        ? ` (active ${eteSummary.consentSummary.active} · revoked ${eteSummary.consentSummary.revoked} · deleted ${eteSummary.consentSummary.deleted})`
                        : ''}{' '}
                      · {eteSummary.workersCount} workers (runtimeInstances=UNKNOWN, activeLeases=UNKNOWN)
                      {eteSummary.sanctuaryRuntime
                        ? ` · runtimeSanctuary=${eteSummary.sanctuaryRuntime.enforcement} (routes ${eteSummary.sanctuaryRuntime.enforcedRoutesCount} · blocked ${eteSummary.sanctuaryRuntime.blockedAttemptsCount})`
                        : ''}
                      {eteSummary.resourceVisibility
                        ? ` · resources=${eteSummary.resourceVisibility.status} (fresh ${eteSummary.resourceVisibility.fresh} · stale ${eteSummary.resourceVisibility.stale} · divergent ${eteSummary.resourceVisibility.divergent})`
                        : ''}
                      {eteSummary.actionGovernance
                        ? ` · actions=${eteSummary.actionGovernance.status} (proposed ${eteSummary.actionGovernance.proposed} · approved ${eteSummary.actionGovernance.approved} · overridden ${eteSummary.actionGovernance.overridden} · recovered ${eteSummary.actionGovernance.recovered})`
                        : ''}
                      {eteSummary.generationalMemory
                        ? ` · memories=${eteSummary.generationalMemory.status} (active ${eteSummary.generationalMemory.active} · corrected ${eteSummary.generationalMemory.corrected} · withdrawn ${eteSummary.generationalMemory.withdrawn})`
                        : ''}
                      {eteSummary.civicBridge
                        ? ` · civicBridge=${eteSummary.civicBridge.status} (queued ${eteSummary.civicBridge.queuedLocal} · observed ${eteSummary.civicBridge.observed} · disconnected ${eteSummary.civicBridge.disconnected})`
                        : ''}
                      {eteSummary.eteDigest ? ` · ${eteSummary.eteDigest.slice(0, 12)}…` : ''}
                    </span>
                    <button
                      type="button"
                      className="presence-btn"
                      disabled={togglingSanctuary}
                      onClick={() => {
                        if (togglingSanctuary) return;
                        const nextEnabled = !(eteSummary.sanctuaryRuntime?.enabled ?? false);
                        setTogglingSanctuary(true);
                        void fetch(apiPath('/v1/house/ete/sanctuary'), {
                          method: 'POST',
                          headers: { 'content-type': 'application/json', accept: 'application/json' },
                          body: JSON.stringify({
                            enabled: nextEnabled,
                            actorId: 'human-root',
                            reason: nextEnabled
                              ? 'Enabled Sanctuary no-egress from House UI'
                              : 'Switched Sanctuary to standby from House UI',
                          }),
                        })
                          .then(async (r) => {
                            const updated = (await r.json()) as { sanctuary?: EteSanctuaryRuntimeUiState };
                            if (!r.ok || !updated?.sanctuary) throw new Error(`HTTP ${r.status}`);
                            if (!mountedRef.current) return;
                            setEteSummary((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    sanctuaryRuntime: updated.sanctuary!,
                                  }
                                : prev,
                            );
                          })
                          .catch(() => {
                            // Keep last known policy if update endpoint unavailable
                          })
                          .finally(() => {
                            if (mountedRef.current) setTogglingSanctuary(false);
                          });
                      }}
                    >
                      {togglingSanctuary
                        ? 'Updating Sanctuary…'
                        : eteSummary.sanctuaryRuntime?.enabled
                          ? '🛡️ Set Sanctuary Standby'
                          : '🛡️ Enforce Sanctuary No-Egress'}
                    </button>
                  </div>
                )
              ) : (
                <span>Querying GET /v1/house/ete (household telemetry stays UNKNOWN)…</span>
              )}
            </div>
          )}

          {syncOpen && (
            <pre
              id="presence-house-sync"
              className="presence-cli-box"
              aria-label="Lossless Entity Teleportation Sync Block"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {syncBlockText}
            </pre>
          )}

          {cliOpen && (
            <pre className="presence-cli-box" aria-label="10-Minute Antigravity CLI Quickstart">
{`pnpm dev:house                                # Start 5-port House (:3000 :3001 :5000 :8088 :11434)
node bin/oceanicos.mjs dav 8                   # Verify 4D DAV hypercube (57,344) offline
node bin/oceanicos.mjs house --async           # Concurrent 5-task Whole House sweep
node bin/oceanicos.mjs house --okun            # Inspect/run Òkun.OS v14 kernel (water|oil|money)
node bin/oceanicos.mjs house --chat "Hi"       # Send message via KAI->ELION->OMEGA (--ollama optional)
node bin/oceanicos.mjs house --body --expand   # Read & reverse-expand 4×4×4×4 House body
node bin/oceanicos.mjs sync                    # Emit lossless # OCEANICOS::SYNC snapshot
node bin/oceanicos.mjs house --browse https://example.com/ "Summarize safely"`}
            </pre>
          )}

          <form
            className="presence-form"
            onSubmit={(e) => {
              e.preventDefault();
              void runPresenceAction(intentDraft || 'Report House Presence sync status');
            }}
          >
            <input
              type="url"
              className="presence-input"
              aria-label="Browser Handoff Target URL"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com/ or http://127.0.0.1:5000/v1/continuum/audit"
            />
            <textarea
              className="presence-textarea"
              aria-label="Presence AI Intent Prompt"
              value={intentDraft}
              onChange={(e) => setIntentDraft(e.target.value)}
              placeholder="Speak or type any House command, DAV check, mood flow, or URL action..."
            />
            <button type="submit" className="presence-btn presence-btn--primary" disabled={submitting}>
              {submitting ? 'Executing Bounded Loop…' : '⚡ Execute Presence Bridge'}
            </button>
          </form>

          {receipt && (
            <div className="presence-receipt" aria-label="Presence Execution Receipt">
              <div className="presence-controls-row">
                <span className={receiptBadgeClass}>{receipt.status}</span>
                <span>Action: {receipt.actionId}</span>
                {receipt.engine && <span>Engine: {receipt.engine}</span>}
                {receipt.provenance && <span>Provenance: {receipt.provenance}</span>}
              </div>
              {receipt.output && <pre className="presence-receipt-pre">{receipt.output}</pre>}
              {receipt.reason && !receipt.output && (
                <div className="presence-meta-line">Reason: {receipt.reason}</div>
              )}
              {receipt.modelError && (
                <div className="presence-meta-line">Model note: {receipt.modelError}</div>
              )}
              {receipt.hash && (
                <div className="presence-meta-line">SHA-256: {receipt.hash}</div>
              )}
              {receipt.browserHandoffUrl && onOpenBrowser && (
                <div>
                  <button
                    type="button"
                    className="presence-btn presence-btn--primary"
                    onClick={() => {
                      const handoff = receipt.browserHandoffUrl!;
                      onClose();
                      onOpenBrowser(handoff, intentDraft || 'Inspect validated handoff');
                    }}
                  >
                    🌐 Open Validated Target in Reality Browser
                  </button>
                </div>
              )}
            </div>
          )}

          {continuumReceipt && (
            <div className="presence-receipt" aria-label="Finite Continuum Pass Receipt">
              <div className="presence-controls-row">
                <span className={`presence-badge presence-badge--${String(continuumReceipt.status).toLowerCase()}`}>
                  {continuumReceipt.status}
                </span>
                <span>5-Phase Continuum Pass</span>
                {continuumReceipt.runDigest && (
                  <span>Digest {continuumReceipt.runDigest.slice(0, 12)}…</span>
                )}
              </div>
              <div className="presence-phases-grid">
                {continuumReceipt.phases.map((p) => (
                  <div key={p.order} className="presence-phase-row">
                    <span>
                      {p.order}. <strong>{p.name}</strong> — {p.detail}
                    </span>
                    <span className={`presence-badge presence-badge--${p.status.toLowerCase()}`}>
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {asyncSweepReceipt && (
            <div
              className="presence-receipt"
              aria-label="Whole-House Async Sweep Receipt"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="presence-controls-row">
                <span className={`presence-badge presence-badge--${String(asyncSweepReceipt.status).toLowerCase()}`}>
                  {asyncSweepReceipt.status}
                </span>
                <span>
                  Concurrent Async Sweep · {asyncSweepReceipt.concurrentTasks} tasks ({asyncSweepReceipt.wallClockMs}ms)
                </span>
                {asyncSweepReceipt.asyncDigest && (
                  <span>Digest {asyncSweepReceipt.asyncDigest.slice(0, 12)}…</span>
                )}
              </div>
              {asyncSweepReceipt.taproot && (
                <div className="presence-meta-line" aria-label="Async sweep taproot verdict">
                  ΔVRØ TAPROOT: {asyncSweepReceipt.taproot.status ?? 'UNKNOWN'}
                  {asyncSweepReceipt.taproot.halt ? ` · halt ${asyncSweepReceipt.taproot.halt}` : ''} · execution:{' '}
                  {asyncSweepReceipt.taproot.execution ?? 'NOT_EXECUTED'}
                </div>
              )}
              <div className="presence-phases-grid">
                {asyncSweepReceipt.tasks.map((task) => (
                  <div key={task.id} className="presence-phase-row">
                    <span>
                      <strong>{task.id}</strong> · {task.elapsedMs ?? '—'}ms ({task.settled})
                    </span>
                    <span className={`presence-badge presence-badge--${task.status.toLowerCase()}`}>
                      {task.status}
                    </span>
                  </div>
                ))}
              </div>
              {asyncSweepReceipt.eteHouse && (
                <div className="presence-meta-line">
                  ETE House ({asyncSweepReceipt.eteHouse.status}) · Sanctuary=
                  {asyncSweepReceipt.eteHouse.sanctuaryRuntime?.enforcement ?? 'UNKNOWN'} · blocked=
                  {asyncSweepReceipt.eteHouse.sanctuaryRuntime?.blockedAttemptsCount ?? 0} · consent=
                  {asyncSweepReceipt.eteHouse.consentRegistryStatus ?? 'UNKNOWN'}
                  {asyncSweepReceipt.eteHouse.resourceVisibility
                    ? ` · resources=${asyncSweepReceipt.eteHouse.resourceVisibility.status} (fresh ${asyncSweepReceipt.eteHouse.resourceVisibility.fresh} · stale ${asyncSweepReceipt.eteHouse.resourceVisibility.stale} · divergent ${asyncSweepReceipt.eteHouse.resourceVisibility.divergent})`
                    : ''}
                  {asyncSweepReceipt.eteHouse.actionGovernance
                    ? ` · actions=${asyncSweepReceipt.eteHouse.actionGovernance.status} (proposed ${asyncSweepReceipt.eteHouse.actionGovernance.proposed} · approved ${asyncSweepReceipt.eteHouse.actionGovernance.approved} · recovered ${asyncSweepReceipt.eteHouse.actionGovernance.recovered})`
                    : ''}
                  {asyncSweepReceipt.eteHouse.generationalMemory
                    ? ` · memories=${asyncSweepReceipt.eteHouse.generationalMemory.status} (active ${asyncSweepReceipt.eteHouse.generationalMemory.active} · corrected ${asyncSweepReceipt.eteHouse.generationalMemory.corrected})`
                    : ''}
                  {asyncSweepReceipt.eteHouse.civicBridge
                    ? ` · civicBridge=${asyncSweepReceipt.eteHouse.civicBridge.status} (queued ${asyncSweepReceipt.eteHouse.civicBridge.queuedLocal} · observed ${asyncSweepReceipt.eteHouse.civicBridge.observed})`
                    : ''}
                </div>
              )}
            </div>
          )}

          <h2 className="presence-card-title">
            Single house body · {houseSync.status}
          </h2>
          <div className="presence-stream-list" aria-label="Single house body synchronization">
            <div className="presence-stream-item">
              <span>
                Read-only fold of GET /v1/house/body. Offline limbs stay UNKNOWN. This strip does not write the ledger.
                {houseSync.aligned === null
                  ? ' Alignment UNKNOWN.'
                  : houseSync.aligned
                    ? ` Aligned. ${houseSync.unknownLimbs} unknown limbs.`
                    : ` Not aligned. ${houseSync.unknownLimbs} unknown limbs.`}
              </span>
            </div>
            <div className="presence-stream-item">
              <span>
                Notion ↔ Repo ({notionSummary.status}): {notionSummary.rolesCount} surfaces · Connector{' '}
                {notionSummary.externalConnectorAuth}
                {notionSummary.connectorAuthVerified ? ' (verified)' : ' (unverified external connector)'}
              </span>
            </div>
            <div className="presence-stream-item">
              <span>
                Persistence Encryption ({persistenceHealth.persistenceEncryption}): memory{' '}
                {persistenceHealth.memoryEncryption} · key={persistenceHealth.keySource}
                {persistenceHealth.totalSurfaces > 0
                  ? ` · ${persistenceHealth.encryptedSurfaces}/${persistenceHealth.totalSurfaces} surfaces`
                  : ''}
              </span>
            </div>
            {houseSync.limbs.length > 0 && (
              <div className="presence-stream-item">
                <span>
                  House Limbs ({houseSync.limbs.length}):{' '}
                  {houseSync.limbs.map((limb) => `${limb.id}=${limb.status}`).join(' · ')}
                </span>
              </div>
            )}
            <div className="presence-stream-item">
              <span>
                Brain · Mind · Soul · Water ({waterSync.status}):{' '}
                {waterSync.organs.length > 0
                  ? `${waterSync.organs.map((o) => `${o.id}=${o.status}`).join(' · ')} · Water ${waterSync.stagesCount}-stage current`
                  : 'GET /v1/house/water-sync UNKNOWN'}
              </span>
            </div>
            {houseSync.projection360 && (
              <div className="presence-singularity" aria-label="360 degree House singularity projection">
                <div className="presence-singularity-core" aria-hidden="true">
                  <span className="presence-singularity-orbit presence-singularity-orbit--outer" />
                  <span className="presence-singularity-orbit presence-singularity-orbit--inner" />
                  <strong>Ω∞</strong>
                </div>
                <div className="presence-singularity-proof">
                  <span className="presence-singularity-title">360° 4⁴ Singular Body</span>
                  <strong>
                    {houseSync.projection360.filled}/{houseSync.projection360.capacity} cells ·{' '}
                    {houseSync.projection360.records} limbs
                  </strong>
                  <span>
                    reverse {houseSync.projection360.roundTripStatus} ·{' '}
                    {houseSync.projection360.lossless ? 'lossless' : 'not lossless'} ·{' '}
                    {houseSync.projection360.digestMatches ? 'digest matched' : 'digest mismatch'}
                  </span>
                  <span>
                    restored {houseSync.projection360.reverseExpandedCount}/{houseSync.projection360.records}
                    {houseSync.projection360.digest ? ` · ${houseSync.projection360.digest.slice(0, 12)}…` : ''}
                  </span>
                  {Boolean(houseSync.projection360.compression) && (
                    <button
                      type="button"
                      className="presence-btn presence-singularity-actions"
                      disabled={expandingHouseBody}
                      onClick={() => void expandHouseProjection()}
                    >
                      {expandingHouseBody ? 'Expanding 4⁴…' : 'Reverse-Expand 4⁴'}
                    </button>
                  )}
                </div>
                {houseSync.projection360.expandedEntries.length > 0 && (
                  <details className="presence-singularity-expanded">
                    <summary>
                      Reverse-expanded records ({houseSync.projection360.expandedEntries.length})
                    </summary>
                    <ul>
                      {houseSync.projection360.expandedEntries.map((entry) => (
                        <li key={entry.id}>
                          <strong>{entry.name}</strong>
                          <span>{entry.status} · {entry.source}</span>
                          <small>
                            {entry.layer} / {entry.organ} / {entry.form} / {entry.evidence}
                          </small>
                        </li>
                      ))}
                    </ul>
                    <small>Local projection records only; not deployment or external-reality proof.</small>
                  </details>
                )}
                <div
                  className="presence-singularity-cells"
                  role="img"
                  aria-label={`${houseSync.projection360.filled} of ${houseSync.projection360.capacity} 4 by 4 by 4 by 4 cells filled`}
                >
                  {Array.from({ length: houseSync.projection360.capacity }, (_, index) => (
                    <i
                      key={index}
                      className={index < houseSync.projection360!.filled ? 'is-filled' : ''}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
            )}
            {houseExpandReceipt?.status === 'EXPANDED' && (
              <div className="presence-stream-item" role="status" aria-label="Expanded 4x4x4x4 House Limbs">
                <span>
                  EXPANDED · {houseExpandReceipt.entries.length} limbs · digestMatches=
                  {String(houseExpandReceipt.digestMatches)}:{' '}
                  {houseExpandReceipt.entries
                    .map((e) => `${e.id}(${e.layer}/${e.organ}/${e.form}/${e.evidence})`)
                    .join(' · ')}
                </span>
              </div>
            )}
            {houseExpandReceipt?.status === 'INVALID' && (
              <div className="presence-stream-item" role="status">
                <span>Expansion refused · {houseExpandReceipt.error}</span>
              </div>
            )}
          </div>

          <h2 className="presence-card-title">KAI Continuity Memory ({kaiRecords.length})</h2>
          <div className="presence-stream-list" aria-label="KAI Continuity Memory Ledger">
            {kaiRecords.length === 0 ? (
              <div className="presence-stream-item">
                <span>No remembered verification digests loaded yet (MEMORY != PROOF).</span>
              </div>
            ) : (
              kaiRecords.map((rec) => (
                <div key={rec.id} className="presence-stream-item">
                  <span>
                    <strong>{rec.status}</strong> · {rec.intent.slice(0, 64)}
                  </span>
                  <span>{String(rec.evidence_hash || '').slice(0, 10)}…</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
