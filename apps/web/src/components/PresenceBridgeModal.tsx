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
  const [loadingState, setLoadingState] = useState(true);
  const [selectedOrgan, setSelectedOrgan] = useState<VoiceOrganSpec['id']>('Soul AI');
  const [speakReplies, setSpeakReplies] = useState(false);
  const [useOllama, setUseOllama] = useState(false);
  const [authorityLevel, setAuthorityLevel] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [intentDraft, setIntentDraft] = useState('');
  const [targetUrl, setTargetUrl] = useState('http://127.0.0.1:5000/v1/continuum/audit');
  const [voiceNote, setVoiceNote] = useState<string>('Voice Bridge ready (432-741 Hz).');
  const [submitting, setSubmitting] = useState(false);
  const [runningContinuum, setRunningContinuum] = useState(false);
  const [autoPulse, setAutoPulse] = useState(false);
  const [cliOpen, setCliOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncBlockText, setSyncBlockText] = useState<string>('Fetching lossless /v1/house/sync snapshot…');
  const [streamStatus, setStreamStatus] = useState<'CONNECTED' | 'UNAVAILABLE'>('UNAVAILABLE');
  const [streamEvents, setStreamEvents] = useState<StreamEventEntry[]>([]);
  const [receipt, setReceipt] = useState<PresenceBridgeReceipt | null>(null);
  const [continuumReceipt, setContinuumReceipt] = useState<ContinuumRunReceipt | null>(null);
  const [kaiRecords, setKaiRecords] = useState<KaiMemoryRecord[]>([]);
  const [houseSync, setHouseSync] = useState<{
    status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
    aligned: boolean | null;
    unknownLimbs: number;
    projection360?: {
      filled: number;
      capacity: number;
      records: number;
      roundTripStatus: string;
      lossless: boolean;
      digestMatches: boolean;
      reverseExpandedCount: number;
      expandedEntries: HouseExpandedEntry[];
      digest: string | null;
    } | null;
  }>({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, projection360: null });
  const [waterSync, setWaterSync] = useState<{
    status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
    organs: Array<{ id: string; status: string }>;
    stagesCount: number;
  }>({ status: 'UNKNOWN', organs: [], stagesCount: 0 });

  useModalFocusTrap(dialogRef);
  const [llmHealth, setLlmHealth] = useState<{
    status: 'VERIFIED' | 'UNKNOWN';
    detail: string;
  }>({ status: 'UNKNOWN', detail: 'GET /v1/llm/health unprobed.' });

  const refreshLlmHealth = useCallback(async () => {
    setLlmHealth(await probeLlmHealth(apiPath('/v1/llm/health')));
  }, []);

  const refreshWaterSync = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/house/water-sync'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        setWaterSync({ status: 'UNKNOWN', organs: [], stagesCount: 0 });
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
      setWaterSync({ status: 'UNKNOWN', organs: [], stagesCount: 0 });
    }
  }, []);

  const refreshHouseBody = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/v1/house/body'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        setHouseSync({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, projection360: null });
        return;
      }
      const payload = (await response.json()) as {
        status?: string;
        synchronization?: { aligned?: boolean; unknownLimbs?: string[] };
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
        };
      };
      const status =
        payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' || payload.status === 'UNKNOWN'
          ? payload.status
          : 'UNKNOWN';
      const aligned = payload.synchronization?.aligned;
      const p = payload.projection360;
      setHouseSync({
        status,
        aligned: aligned === true || aligned === false ? aligned : null,
        unknownLimbs: Array.isArray(payload.synchronization?.unknownLimbs)
          ? payload.synchronization.unknownLimbs.length
          : 0,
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
              }
            : null,
      });
    } catch {
      setHouseSync({ status: 'UNKNOWN', aligned: null, unknownLimbs: 0, projection360: null });
    }
  }, []);

  const refreshKaiMemory = useCallback(async () => {
    try {
      const response = await fetch(apiPath('/kai/memory?limit=5'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { records?: KaiMemoryRecord[] };
      if (Array.isArray(payload?.records)) {
        setKaiRecords(payload.records.slice(0, 5));
      }
    } catch {
      // Optional continuity strip fails silently when offline
    }
  }, []);

  const refreshPresenceState = useCallback(async () => {
    setLoadingState(true);
    try {
      const response = await fetch(apiPath('/v1/presence/state'), {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) {
        setVoiceNote(`Presence probe returned HTTP ${response.status}`);
        return;
      }
      const payload = (await response.json()) as PresenceStatePayload;
      setState(payload);
    } catch (err) {
      setVoiceNote(
        `Presence state unreachable: ${err instanceof Error ? err.message : 'offline'}`,
      );
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    void refreshPresenceState();
    void refreshKaiMemory();
    void refreshHouseBody();
    void refreshWaterSync();
    void refreshLlmHealth();
  }, [refreshPresenceState, refreshKaiMemory, refreshHouseBody, refreshWaterSync, refreshLlmHealth]);

  useEffect(() => {
    if (!autoPulse) return;
    const timer = window.setInterval(() => {
      void refreshPresenceState();
      void refreshHouseBody();
      void refreshLlmHealth();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [autoPulse, refreshPresenceState, refreshHouseBody, refreshLlmHealth]);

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
        void refreshHouseBody();
        void refreshWaterSync();
        void refreshLlmHealth();
      }
    };
    return () => {
      source.close();
    };
  }, [refreshKaiMemory, refreshHouseBody, refreshWaterSync, refreshLlmHealth]);

  const emitVoiceBridgeTone = async (organId: VoiceOrganSpec['id'] = selectedOrgan) => {
    try {
      const res = await fetch(apiPath('/v1/presence/voice-synth'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ organ: organId, text: intentDraft || 'House Presence Sync' }),
      });
      const payload = (await res.json()) as {
        frequencyHz?: number;
        bridgeMode?: string;
        sha256?: string;
      };
      const freq = typeof payload.frequencyHz === 'number' ? payload.frequencyHz : 432;
      playSafeToneHz(freq);
      setVoiceNote(
        `🔊 ${organId} @ ${freq} Hz · ${payload.bridgeMode ?? 'SYNTH'} · SHA ${String(payload.sha256 ?? '').slice(0, 10)}…`,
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
              state?.status === 'VERIFIED' ? 'presence-badge--verified' : 'presence-badge--unknown'
            }`}
          >
            {state
              ? `${state.status} · ${state.activePortsCount}/${state.totalPorts} PORTS`
              : loadingState
                ? 'PROBING…'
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
            onClick={() => void refreshPresenceState()}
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
        <section className="presence-card" aria-label="Live 5-Port Pulse and Voice Bridge">
          <h2 className="presence-card-title">Live 5-Port House Presence</h2>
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
              onClick={() => {
                const nextOpen = !syncOpen;
                setSyncOpen(nextOpen);
                if (!nextOpen) return;
                void fetch(apiPath('/v1/house/sync'), { headers: { accept: 'application/json' } })
                  .then((r) => r.json())
                  .then((data: { syncBlock?: string; syncDigest?: string }) => {
                    if (typeof data?.syncBlock === 'string') {
                      setSyncBlockText(`${data.syncBlock}\nSYNC_DIGEST: ${data.syncDigest ?? ''}`);
                    }
                  })
                  .catch(() => {
                    setSyncBlockText('# OCEANICOS::SYNC [ENTITY]\nTARGET: API_UNREACHABLE\n1%_STRIKE: pnpm dev:house');
                  });
              }}
            >
              {syncOpen ? '🔄 Hide /sync' : '🔄 /sync'}
            </button>
          </div>

          {syncOpen && (
            <pre className="presence-cli-box" aria-label="Lossless Entity Teleportation Sync Block">
              {syncBlockText}
            </pre>
          )}

          {cliOpen && (
            <pre className="presence-cli-box" aria-label="10-Minute Antigravity CLI Quickstart">
{`pnpm dev:house                      # Start 5-port House (:3000 :3001 :5000 :8088 :11434)
node bin/oceanicos.mjs dav 8         # Verify 4D DAV hypercube (57,344) offline
node bin/oceanicos.mjs house --body  # Read the single ΔVRØ house body (no ledger write)
node bin/oceanicos.mjs house         # Run 5-phase Continuum verification via CLI
node bin/oceanicos.mjs house --ollama "Verify House sync"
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
