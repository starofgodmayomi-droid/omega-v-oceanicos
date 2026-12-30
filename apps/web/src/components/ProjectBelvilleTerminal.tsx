import React, { useEffect, useRef, useState } from 'react';
import { summarizeHouseStreamEvent } from '../lib/stream-events';
import { BelvilleCorkboard, type CorkboardClue, type CorkboardEdge } from './BelvilleCorkboard';
import { FreeWillTracker, type AnomalyFeedItem, type SubjectTelemetryView } from './FreeWillTracker';
import { BelvilleInventoryModal, type BelvilleArtifactView } from './BelvilleInventoryModals';
import { BelvilleAudioEngine } from './belvilleAudio';
import './ProjectBelvilleTerminal.css';

interface BelvilleStatePayload {
  station: string;
  location: string;
  session: {
    id: string;
    stabilityScore: number;
    awakeningPct: number;
    frequency6Decoded: boolean;
    totalGlitches: number;
    cloneCount: number;
    updatedAt: string;
  };
  clues: CorkboardClue[];
  edges: CorkboardEdge[];
  artifacts: BelvilleArtifactView[];
  anomalies: AnomalyFeedItem[];
  subjects: SubjectTelemetryView[];
  frequency6Transmission: {
    locked: boolean;
    targetFrequencyHz: number;
    checksumLaw: string;
    decodedText: string | null;
  };
  evidenceDigest: string;
}

interface ContinuumSummary {
  status: string;
  surfacesPresent: number;
  surfacesTotal: number;
  organsCount: number;
  companionOnline: boolean;
  ollamaOnline: boolean;
}

interface WaterSyncSummary {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  organs: Array<{ id: string; status: string }>;
  stagesCount: number;
  waterSyncDigest: string | null;
  projection360?: {
    filled: number;
    capacity: number;
    roundTripStatus: string;
  } | null;
}

function parseWaterSyncSummary(payload: any): WaterSyncSummary | null {
  if (typeof payload?.water?.stagesCount !== 'number' || !Array.isArray(payload?.organs)) {
    return null;
  }
  const p = payload?.projection360;
  return {
    status: payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' ? payload.status : 'UNKNOWN',
    organs: payload.organs
      .filter((o: any) => typeof o?.id === 'string' && typeof o?.status === 'string')
      .map((o: any) => ({ id: o.id as string, status: o.status as string })),
    stagesCount: payload.water.stagesCount,
    waterSyncDigest: typeof payload.waterSyncDigest === 'string' ? payload.waterSyncDigest : null,
    projection360:
      p && typeof p.filled === 'number' && typeof p.capacity === 'number'
        ? {
            filled: p.filled,
            capacity: p.capacity,
            roundTripStatus: typeof p.roundTrip?.status === 'string' ? p.roundTrip.status : 'UNKNOWN',
          }
        : null,
  };
}

interface KaiAttestationReceipt {
  status: string;
  evidenceHash: string | null;
  detail: string;
}

interface ProjectBelvilleTerminalProps {
  onExit?: () => void;
}

const API_BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export function ProjectBelvilleTerminal({ onExit }: ProjectBelvilleTerminalProps) {
  const [state, setState] = useState<BelvilleStatePayload | null>(null);
  const [continuum, setContinuum] = useState<ContinuumSummary | null>(null);
  const [waterSync, setWaterSync] = useState<WaterSyncSummary | null>(null);
  const [syncingWater, setSyncingWater] = useState(false);
  const [kaiReceipt, setKaiReceipt] = useState<KaiAttestationReceipt | null>(null);
  const [attesting, setAttesting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'corkboard' | 'tracker' | 'inventory'>('corkboard');
  const [activeArtifactSlug, setActiveArtifactSlug] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<'CONNECTING' | 'LIVE' | 'DEGRADED'>('CONNECTING');
  const [audioOn, setAudioOn] = useState(false);
  const [reduceGlitch, setReduceGlitch] = useState(false);
  const [glitchBurst, setGlitchBurst] = useState(false);
  const [ghostCursor, setGhostCursor] = useState<{ x: number; y: number } | null>(null);
  const audioRef = useRef<BelvilleAudioEngine | null>(null);

  const triggerGlitchPulse = (freq = 760) => {
    audioRef.current?.playGlitchBurst(freq, 0.08);
    if (reduceGlitch) return;
    setGlitchBurst(true);
    window.setTimeout(() => setGlitchBurst(false), 480);
  };

  useEffect(() => {
    audioRef.current = new BelvilleAudioEngine();
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/v1/belville/state`);
        if (!res.ok) throw new Error(`Belville server returned HTTP ${res.status}`);
        const payload = (await res.json()) as BelvilleStatePayload;
        if (active) {
          setState(payload);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to reach Belville Local Server.');
          setLoading(false);
        }
      }

      try {
        const auditRes = await fetch(`${API_BASE}/v1/continuum/audit`);
        if (auditRes.ok) {
          const audit = await auditRes.json();
          const um = audit?.wholeConversationSynthesis?.unifiedMeaning;
          if (active && audit?.status && um) {
            setContinuum({
              status: String(audit.status),
              surfacesPresent: Number(um.observedSurfaces?.presentCount ?? 0),
              surfacesTotal: Number(um.observedSurfaces?.totalCount ?? 0),
              organsCount: Array.isArray(audit.wholeConversationSynthesis?.integratedOrgans)
                ? audit.wholeConversationSynthesis.integratedOrgans.length
                : 0,
              companionOnline: Boolean(um.runtimeGates?.companionOnline),
              ollamaOnline: Boolean(um.runtimeGates?.ollamaOnline),
            });
          }
        }
      } catch {
        // Optional continuum probe; Belville terminal operates standalone
      }

      await refreshBelvilleWaterSync();
    };
    const refreshBelvilleWaterSync = async () => {
      try {
        const waterRes = await fetch(`${API_BASE}/v1/house/water-sync`);
        if (!waterRes.ok) {
          if (active) setWaterSync(null);
          return;
        }
        const parsedSync = parseWaterSyncSummary(await waterRes.json());
        if (active && parsedSync) {
          setWaterSync(parsedSync);
        }
      } catch {
        // Offline / unmocked stays fail-closed
      }
    };
    void load();

    let source: EventSource | null = null;
    let houseSource: EventSource | null = null;
    if (typeof window !== 'undefined' && typeof window.EventSource === 'function') {
      source = new window.EventSource(`${API_BASE}/v1/belville/stream`);
      source.onopen = () => {
        if (active) setStreamStatus('LIVE');
      };
      source.onmessage = (evt) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed?.event === 'BELVILLE_STATE' && parsed.clues) {
            setState(parsed);
            setStreamStatus('LIVE');
          } else if (parsed?.event === 'BELVILLE_TELEMETRY' && parsed.state) {
            setState(parsed.state);
            setStreamStatus('LIVE');
            if (parsed.glitchPulse) {
              triggerGlitchPulse(660);
            }
          } else if (parsed?.event === 'BELVILLE_GLITCH') {
            triggerGlitchPulse(920);
          }
        } catch {
          // Ignore malformed keepalive chunks
        }
      };
      source.onerror = () => {
        if (active) setStreamStatus('DEGRADED');
      };
      houseSource = new window.EventSource(`${API_BASE}/v1/stream`);
      houseSource.onmessage = (evt) => {
        const frame = summarizeHouseStreamEvent(evt.data);
        if (active && frame?.liveRefreshWorthy) {
          void refreshBelvilleWaterSync();
        }
      };
    } else {
      setStreamStatus('DEGRADED');
    }

    return () => {
      active = false;
      source?.close();
      houseSource?.close();
    };
  }, []);

  const handleToggleAudio = () => {
    const next = audioRef.current?.toggle() ?? false;
    setAudioOn(next);
  };

  const handleMoveClue = async (id: string, posX: number, posY: number, pinned?: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/v1/belville/clues/${encodeURIComponent(id)}/position`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ posX, posY, pinned }),
      });
      if (res.ok) {
        setState(await res.json());
      }
    } catch {
      // Preserve UI cleanly on transient disconnect
    }
  };

  const handleDecryptClue = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/v1/belville/clues/${encodeURIComponent(id)}/decrypt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        setState(await res.json());
        triggerGlitchPulse(840);
      }
    } catch {
      // Safe no-op
    }
  };

  const handleCreateEdge = async (fromClueId: string, toClueId: string) => {
    try {
      const res = await fetch(`${API_BASE}/v1/belville/edges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromClueId, toClueId, label: 'SIM_LINK' }),
      });
      if (res.ok) {
        setState(await res.json());
        triggerGlitchPulse(580);
      }
    } catch {
      // Safe no-op
    }
  };

  const handleInspectArtifact = async (slug: string, action: 'inspect' | 'decrypt' = 'inspect') => {
    setActiveArtifactSlug(slug);
    try {
      const res = await fetch(`${API_BASE}/v1/belville/artifacts/${encodeURIComponent(slug)}/inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setState(await res.json());
        triggerGlitchPulse(1020);
      }
    } catch {
      // Safe no-op
    }
  };

  const handleDecodeSix = async (frequency: string) => {
    const res = await fetch(`${API_BASE}/v1/belville/decode-six`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frequency }),
    });
    const payload = await res.json();
    if (res.ok && payload.session) {
      setState(payload);
      if (payload.accepted) {
        audioRef.current?.playFreq6Chime();
        triggerGlitchPulse(1536);
      }
    }
    return { accepted: Boolean(payload.accepted), message: String(payload.message ?? 'Checked.') };
  };

  const handleOceanReset = async () => {
    const res = await fetch(`${API_BASE}/v1/belville/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      setState(await res.json());
      audioRef.current?.playGlitchBurst(220, 0.14);
    }
  };

  const handleWaterSync = async () => {
    setSyncingWater(true);
    try {
      const res = await fetch(`${API_BASE}/v1/presence/bridge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'Sync ΔVRØ HOUSE Brain, Mind, Soul, and Water Formless Intelligence',
          actionId: 'brain-mind-soul-water-sync',
          authorityLevel: 'READ_ONLY',
        }),
      });
      const payload = await res.json();
      const parsedSync = parseWaterSyncSummary(payload?.waterSync);
      if (parsedSync) {
        setWaterSync(parsedSync);
      }
      const rawHash = payload?.hash ?? payload?.evidence_hash;
      setKaiReceipt({
        status: String(payload?.status ?? (res.ok ? 'VERIFIED' : 'UNKNOWN')),
        evidenceHash: typeof rawHash === 'string' ? rawHash : null,
        detail: String(payload?.output ?? payload?.reason ?? 'Water Formless Sync completed.'),
      });
    } catch {
      setWaterSync(null);
    } finally {
      setSyncingWater(false);
    }
  };

  const handleAttestToKai = async () => {
    if (!state) return;
    setAttesting(true);
    try {
      const intent = `Record Belville observation: stability ${state.session.stabilityScore}% awakening ${state.session.awakeningPct}% freq6 ${state.frequency6Transmission.locked ? 'LOCKED' : 'DECODED'} digest ${state.evidenceDigest.slice(0, 12)}`;
      const res = await fetch(`${API_BASE}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent, authorityLevel: 'READ' }),
      });
      const payload = await res.json();
      const rawHash = payload?.evidence_hash ?? payload?.evidenceHash;
      setKaiReceipt({
        status: String(payload?.status ?? (res.ok ? 'OBSERVED' : 'UNKNOWN')),
        evidenceHash: typeof rawHash === 'string' ? rawHash : null,
        detail: String(payload?.response ?? payload?.output ?? payload?.reason ?? 'KAI loop completed.'),
      });
    } catch {
      setKaiReceipt({
        status: 'UNKNOWN',
        evidenceHash: null,
        detail: 'Unable to reach /api/execute KAI Spine.',
      });
    } finally {
      setAttesting(false);
    }
  };

  const stability = state?.session.stabilityScore ?? 88;
  const awakening = state?.session.awakeningPct ?? 14;
  const lowStabilityGlitch = !reduceGlitch && (glitchBurst || stability < 65);
  const activeArtifact = state?.artifacts.find((a) => a.slug === activeArtifactSlug) ?? null;

  return (
    <div
      className={`belville-shell ${lowStabilityGlitch ? 'belville-glitch-uv belville-glitch-chromatic' : ''}`}
      onMouseMove={(e) => {
        if (lowStabilityGlitch) {
          setGhostCursor({ x: e.clientX, y: e.clientY });
        } else if (ghostCursor) {
          setGhostCursor(null);
        }
      }}
    >
      <div className="belville-scanlines" aria-hidden="true" />
      {lowStabilityGlitch && ghostCursor && (
        <div
          className="belville-cursor-ghost"
          style={{ left: ghostCursor.x, top: ghostCursor.y }}
          aria-hidden="true"
        >
          CLONE_CURSOR_02 · 0x1536
        </div>
      )}

      <header className="belville-header">
        <div className="belville-header-left">
          <img
            src="/Belville/garage.jpg"
            alt="Belville South Leonard Garage Simulation Room"
            className="belville-garage-thumb"
          />
          <div>
            <h1 className="belville-title belville-glitchable">
              PROJECT BELVILLE: SIMULANT TERMINAL
            </h1>
            <p className="belville-subtitle">
              Recovered Local Server · Belville, South Leonard County, Leonida · SSE: {streamStatus}
            </p>
          </div>
        </div>

        <div className="belville-metrics-row">
          <div className="belville-meter">
            <div className="belville-meter-label">
              <span>SIM STABILITY</span>
              <span>{stability}%</span>
            </div>
            <div className="belville-meter-bar">
              <div
                className="belville-meter-fill"
                style={{
                  width: `${stability}%`,
                  background: stability < 55 ? '#ef4444' : '#2dd4bf',
                }}
              />
            </div>
          </div>

          <div className="belville-meter">
            <div className="belville-meter-label">
              <span>AWAKENING</span>
              <span>{awakening}%</span>
            </div>
            <div className="belville-meter-bar">
              <div
                className="belville-meter-fill"
                style={{ width: `${awakening}%`, background: '#f59e0b' }}
              />
            </div>
          </div>

          <button type="button" className="belville-btn" onClick={handleToggleAudio}>
            {audioOn ? 'Audio: ON (60Hz)' : 'Audio: MUTED'}
          </button>
          <button
            type="button"
            className="belville-btn"
            onClick={() => setReduceGlitch((prev) => !prev)}
          >
            {reduceGlitch ? 'Glitch: REDUCED' : 'Glitch: LIVE'}
          </button>
          <button type="button" className="belville-btn belville-btn-danger" onClick={() => void handleOceanReset()}>
            Ocean Boundary Reset
          </button>
          <a href="/" className="belville-btn" style={{ textDecoration: 'none' }}>
            Vibe OS
          </a>
          <a href="/Glober/index.html" className="belville-btn" style={{ textDecoration: 'none' }}>
            Glober Map
          </a>
          {onExit && (
            <button type="button" className="belville-btn" onClick={onExit}>
              Exit Belville
            </button>
          )}
        </div>
      </header>

      <nav className="belville-tabs" aria-label="Belville Terminal Sections">
        <button
          type="button"
          className={`belville-btn ${activeTab === 'corkboard' ? 'belville-btn-active' : ''}`}
          onClick={() => setActiveTab('corkboard')}
        >
          1. Conspiracy Corkboard ({state?.clues.length ?? 0})
        </button>
        <button
          type="button"
          className={`belville-btn ${activeTab === 'tracker' ? 'belville-btn-active' : ''}`}
          onClick={() => setActiveTab('tracker')}
        >
          2. Free-Will J &amp; L Tracker
        </button>
        <button
          type="button"
          className={`belville-btn ${activeTab === 'inventory' ? 'belville-btn-active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          3. Garage Evidence ({state?.artifacts.length ?? 0})
        </button>
      </nav>

      {loading && <div role="status">Booting recovered Belville garage kernel…</div>}
      {error && <div role="alert" style={{ color: '#fca5a5' }}>{error}</div>}

      {state && (
        <div className="belville-main-grid">
          <main>
            {activeTab === 'corkboard' && (
              <BelvilleCorkboard
                clues={state.clues}
                edges={state.edges}
                onMoveClue={(id, x, y, pinned) => void handleMoveClue(id, x, y, pinned)}
                onDecryptClue={(id) => void handleDecryptClue(id)}
                onCreateEdge={(fromId, toId) => void handleCreateEdge(fromId, toId)}
              />
            )}

            {activeTab === 'tracker' && (
              <FreeWillTracker
                subjects={state.subjects}
                anomalies={state.anomalies}
                cloneCount={state.session.cloneCount}
                frequency6Locked={state.frequency6Transmission.locked}
                decodedText={state.frequency6Transmission.decodedText}
                onDecodeSix={handleDecodeSix}
              />
            )}

            {activeTab === 'inventory' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {state.artifacts.map((art) => (
                  <div key={art.id} className="belville-panel">
                    <h3>{art.name}</h3>
                    <p style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.5 }}>{art.locationNote}</p>
                    <div style={{ fontSize: 10, color: art.inspected ? '#5eead4' : '#fca5a5', marginBottom: 10 }}>
                      STATUS: {art.inspected ? (art.decrypted ? 'INSPECTED + DECRYPTED' : 'INSPECTED') : 'UNEXAMINED'}
                    </div>
                    <button
                      type="button"
                      className="belville-btn"
                      onClick={() => void handleInspectArtifact(art.slug, 'inspect')}
                    >
                      Inspect Artifact
                    </button>
                  </div>
                ))}
              </div>
            )}
          </main>

          <aside className="belville-sidebar">
            <div className="belville-panel">
              <h3>GARAGE EVIDENCE QUICK-INSPECT</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {state.artifacts.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    className="belville-btn"
                    style={{ textAlign: 'left', display: 'flex', justifyContent: 'space-between' }}
                    onClick={() => void handleInspectArtifact(art.slug, 'inspect')}
                  >
                    <span>{art.name}</span>
                    <span>{art.inspected ? 'OK' : 'OPEN'}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="belville-panel">
              <h3>SUBJECT J &amp; L STATUS SNAPSHOT</h3>
              {state.subjects.map((sub) => (
                <div key={sub.subject} style={{ fontSize: 11, marginBottom: 8, color: '#e2e8f0' }}>
                  <strong style={{ color: '#fca5a5' }}>{sub.codename}:</strong> {sub.suspectedIdentity}
                  <div style={{ color: '#94a3b8', fontSize: 10 }}>
                    {sub.district} · Free Will {sub.freeWillIndex}%
                  </div>
                </div>
              ))}
              <div style={{ fontSize: 10, color: '#5eead4' }}>
                FREQ 6: {state.frequency6Transmission.locked ? 'ENCRYPTED' : 'DECODED (J+L)'}
              </div>
            </div>

            <div className="belville-panel">
              <h3>SIMULATION ENGINE GLITCH LOG</h3>
              <div style={{ fontSize: 11, color: '#cbd5e1', marginBottom: 6 }}>
                Glitches Triggered: {state.session.totalGlitches} · Digest:{' '}
                <code>{state.evidenceDigest.slice(0, 12)}</code>
              </div>
              {state.anomalies.slice(0, 4).map((ev) => (
                <div key={ev.id} style={{ fontSize: 10, color: '#94a3b8', marginBottom: 6 }}>
                  <span style={{ color: '#fca5a5' }}>[{ev.subject}]</span> {ev.payload}
                </div>
              ))}
            </div>

            <div className="belville-panel">
              <h3>ECOSYSTEM CONTINUUM &amp; KAI BRIDGE</h3>
              {continuum ? (
                <div style={{ fontSize: 10, color: '#cbd5e1', lineHeight: 1.5, marginBottom: 8 }}>
                  <div>
                    Continuum: <strong style={{ color: '#5eead4' }}>{continuum.status}</strong> ·{' '}
                    {continuum.surfacesPresent}/{continuum.surfacesTotal} surfaces · {continuum.organsCount} organs
                  </div>
                  <div style={{ color: '#94a3b8' }}>
                    Companion :8088: {continuum.companionOnline ? 'ONLINE' : 'STANDBY'} · Ollama :11434:{' '}
                    {continuum.ollamaOnline ? 'ONLINE' : 'STANDBY'}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 8 }}>
                  Continuum probe optional · standalone Belville mode active
                </div>
              )}
              <div style={{ fontSize: 10, color: '#cbd5e1', marginBottom: 8 }}>
                {waterSync ? (
                  <span>
                    💧 ΔVRØ Water Sync (<strong style={{ color: waterSync.status === 'VERIFIED' ? '#5eead4' : '#fde68a' }}>{waterSync.status}</strong>):{' '}
                    {waterSync.organs.map((o) => `${o.id}=${o.status}`).join(' · ')} · {waterSync.stagesCount}-stage flow
                    {waterSync.projection360
                      ? ` · 360° 4⁴ ${waterSync.projection360.filled}/${waterSync.projection360.capacity} (${waterSync.projection360.roundTripStatus})`
                      : ''}
                    {waterSync.waterSyncDigest ? ` · ${waterSync.waterSyncDigest.slice(0, 10)}…` : ''}
                  </span>
                ) : (
                  <span style={{ color: '#94a3b8' }}>💧 ΔVRØ Water Sync: UNKNOWN (probe offline or standalone)</span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className="belville-btn"
                  disabled={attesting}
                  onClick={() => void handleAttestToKai()}
                >
                  {attesting ? 'Attesting to KAI…' : 'Attest Discovery -> KAI Memory'}
                </button>
                <button
                  type="button"
                  className="belville-btn"
                  disabled={syncingWater}
                  onClick={() => void handleWaterSync()}
                >
                  {syncingWater ? 'Syncing Water Flow…' : '💧 Sync Brain · Mind · Soul · Water'}
                </button>
              </div>
              {kaiReceipt && (
                <div style={{ marginTop: 8, fontSize: 10, color: '#99f6e4' }}>
                  KAI Verdict: <strong>{kaiReceipt.status}</strong>
                  {kaiReceipt.evidenceHash ? ` · ${kaiReceipt.evidenceHash.slice(0, 12)}` : ''}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {activeArtifact && (
        <BelvilleInventoryModal
          artifact={activeArtifact}
          onClose={() => setActiveArtifactSlug(null)}
          onDecryptCard={() => handleInspectArtifact('desk-collectible-card', 'decrypt')}
        />
      )}
    </div>
  );
}
