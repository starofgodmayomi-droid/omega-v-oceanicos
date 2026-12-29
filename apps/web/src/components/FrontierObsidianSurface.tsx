import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  davChecksum,
  FRONTIER_MCP_CATALOG,
  useOceanicosSyncAsync,
  type FrontierEvidenceState,
  type FrontierLimbTelemetry,
  type FrontierViewMode,
} from '../lib/useOceanicosSyncAsync';
import {
  AttestationReceipt,
  DavHypercube4D,
  evidenceStateClass,
  GenUIRenderer,
  WorkerSwarmGraph,
} from './FrontierGenUIRenderer';
import './FrontierObsidianSurface.css';

export function resolveInitialFrontierView(): FrontierViewMode {
  if (typeof window === 'undefined') return 'STREAM';
  const params = new URLSearchParams(window.location.search);
  const rawView = (params.get('view') || '').toLowerCase();
  if (params.get('terminal') === 'belville' || rawView === 'belville') return 'BELVILLE';
  if (params.get('browser') === '1' || rawView === 'browser') return 'BROWSER';
  if (params.get('presence') === '1' || rawView === 'swarm') return 'SWARM_MAP';
  if (rawView === 'dav' || rawView === 'dav_4d') return 'DAV_4D';
  return 'STREAM';
}

export function SovereignVetoBar({
  limbs,
  view,
  onChangeView,
  davN,
  onCycleDavN,
  flipSwitch,
  onToggleFlipSwitch,
  streamConnected,
  onOpenClassic,
}: {
  limbs: FrontierLimbTelemetry[];
  view: FrontierViewMode;
  onChangeView: (view: FrontierViewMode) => void;
  davN: 4 | 6 | 8;
  onCycleDavN: () => void;
  flipSwitch: boolean;
  onToggleFlipSwitch: () => void;
  streamConnected: boolean;
  onOpenClassic: () => void;
}) {
  return (
    <header className="frontier-veto-bar" aria-label="Sovereign Veto Bar">
      <div className="frontier-brand frontier-mono">
        <span>AVRØ × OCEANICOS // Ω∞v</span>
        <span className={evidenceStateClass(streamConnected ? 'OBSERVED' : 'UNKNOWN')}>
          {streamConnected ? 'SSE LIVE' : 'REST SYNC'}
        </span>
      </div>

      <div className="frontier-heartbeats" aria-label="Live Port Heartbeats">
        {limbs.map((limb) => (
          <span key={limb.id} className="frontier-heartbeat frontier-mono">
            <span
              className={`frontier-dot ${
                limb.state === 'VERIFIED'
                  ? 'frontier-dot--live'
                  : limb.state === 'OBSERVED'
                    ? 'frontier-dot--cyan'
                    : ''
              }`}
              aria-hidden="true"
            />
            <span>
              {limb.layer}:{limb.name}:{limb.port} [{limb.latencyMs ? `${limb.latencyMs}ms` : limb.state}]
            </span>
          </span>
        ))}
      </div>

      <nav className="frontier-mode-tabs" aria-label="Frontier UI modes">
        {(['STREAM', 'SWARM_MAP', 'DAV_4D', 'BELVILLE', 'BROWSER'] as FrontierViewMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeView(mode)}
            className={`frontier-btn ${view === mode ? 'frontier-btn--active' : ''}`}
            aria-current={view === mode ? 'page' : undefined}
          >
            {mode}
          </button>
        ))}
      </nav>

      <div className="frontier-veto-controls">
        <button type="button" onClick={onCycleDavN} className="frontier-btn frontier-mono">
          DAV N={davN} ≡ {davChecksum(davN).toLocaleString()}
        </button>
        <button
          type="button"
          onClick={onToggleFlipSwitch}
          aria-pressed={flipSwitch}
          className={`frontier-btn frontier-mono ${flipSwitch ? 'frontier-btn--danger' : 'frontier-btn--emerald'}`}
        >
          {flipSwitch ? 'VETO LOCKED (503)' : 'SOVEREIGN ARMED'}
        </button>
        <button type="button" onClick={onOpenClassic} className="frontier-btn">
          Classic VibeOS
        </button>
      </div>
    </header>
  );
}

export function GloberOmnibox({
  query,
  onQueryChange,
  onSubmit,
  voiceActive,
  voiceReceipt,
  onToggleVoice,
  useExternalModel,
  onToggleExternalModel,
  inputRef,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  voiceActive: boolean;
  voiceReceipt: string;
  onToggleVoice: () => void;
  useExternalModel: boolean;
  onToggleExternalModel: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const matchingConnectors = useMemo(() => {
    const atIndex = query.lastIndexOf('@');
    if (atIndex === -1) return [];
    const fragment = query.slice(atIndex).toLowerCase();
    return FRONTIER_MCP_CATALOG.filter((item) => item.tag.toLowerCase().includes(fragment));
  }, [query]);

  return (
    <div className="frontier-omnibox-dock">
      <div className="frontier-omnibox-inner">
        {matchingConnectors.length > 0 && (
          <div className="frontier-autocomplete" role="listbox" aria-label="Matching connectors">
            {matchingConnectors.map((item) => (
              <button
                key={item.tag}
                type="button"
                className="frontier-btn frontier-mono"
                onClick={() => onQueryChange(`${item.tag} `)}
              >
                {item.tag} — {item.desc}
              </button>
            ))}
          </div>
        )}
        <form className="frontier-omnibox-form" onSubmit={onSubmit}>
          <span className="frontier-connector frontier-mono" aria-hidden="true">
            Δ&gt;
          </span>
          <input
            ref={inputRef}
            type="text"
            aria-label="Glober Omnibox intent"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Sync query, @mcp connector, /dav [4|6|8], /house, /belville, or /browser… (Cmd+K)"
            className="frontier-omnibox-input"
          />
          <button
            type="button"
            onClick={onToggleExternalModel}
            className={`frontier-btn frontier-mono ${useExternalModel ? 'frontier-btn--active' : ''}`}
            title="Opt-in local Ollama (:11434 qwen2.5:0.5b) via /api/execute"
          >
            {useExternalModel ? 'OLLAMA :11434 ON' : 'LOCAL SPEC'}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceReceipt}
            className={`frontier-btn frontier-mono ${voiceActive ? 'frontier-btn--active' : ''}`}
          >
            {voiceActive ? '432Hz ON' : '432Hz'}
          </button>
          <button type="submit" className="frontier-btn frontier-btn--emerald frontier-mono">
            EMIT
          </button>
        </form>
      </div>
    </div>
  );
}

export function FrontierObsidianSurface({
  initialView,
  onExitFrontier,
}: {
  initialView?: FrontierViewMode;
  onExitFrontier?: () => void;
}) {
  const state = useOceanicosSyncAsync({ initialView: initialView ?? resolveInitialFrontierView() });
  const [query, setQuery] = useState('');
  const [browserUrl, setBrowserUrl] = useState('http://127.0.0.1:5000/v1/continuum/audit');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape') {
        state.setSelectedReceipt(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const raw = query.trim();
    if (!raw) return;
    setQuery('');
    void state.emitIntent(raw);
  };

  const cycleDavN = () => {
    const next: 4 | 6 | 8 = state.davN === 4 ? 6 : state.davN === 6 ? 8 : 4;
    void state.selectDavOrder(next);
  };

  return (
    <div className="frontier-shell">
      <SovereignVetoBar
        limbs={state.limbs}
        view={state.view}
        onChangeView={state.setView}
        davN={state.davN}
        onCycleDavN={cycleDavN}
        flipSwitch={state.flipSwitch}
        onToggleFlipSwitch={() => state.setFlipSwitch(!state.flipSwitch)}
        streamConnected={state.streamConnected}
        onOpenClassic={() => {
          if (onExitFrontier) onExitFrontier();
          else window.location.assign('/');
        }}
      />

      <main className="frontier-main">
        {state.view === 'STREAM' && (
          <GenUIRenderer
            tiles={state.tiles}
            flipSwitch={state.flipSwitch}
            onDecision={(id, decision) => void state.resolveGateDecision(id, decision)}
            onInspect={state.setSelectedReceipt}
          />
        )}

        {state.view === 'SWARM_MAP' && (
          <WorkerSwarmGraph
            limbs={state.limbs}
            workers={state.workers}
            bodyStatus={state.bodyStatus}
            bodyDigest={state.bodyDigest}
          />
        )}

        {state.view === 'DAV_4D' && (
          <DavHypercube4D
            n={state.davN}
            serverDigest={state.davServerDigest}
            onSelectN={(nextN) => void state.selectDavOrder(nextN)}
          />
        )}

        {state.view === 'BELVILLE' && (
          <section className="frontier-panel" aria-label="Project Belville Surface Summary">
            <div className="frontier-panel-header">
              <div>
                <span className="frontier-kicker">PROJECT BELVILLE // :3001 &amp; /v1/belville/state</span>
                <h2>{state.belvilleSnapshot?.station ?? 'PROJECT_BELVILLE_SIMULANT_TERMINAL'}</h2>
              </div>
              <div className="frontier-btn-row">
                <button
                  type="button"
                  className="frontier-btn"
                  onClick={() => void state.refreshBelvilleState()}
                >
                  Refresh Belville State
                </button>
                <a className="frontier-btn frontier-btn--active" href="/?terminal=belville">
                  Open Full Corkboard
                </a>
              </div>
            </div>
            {state.belvilleError && (
              <p className="frontier-tile-body" role="alert">
                UNKNOWN · {state.belvilleError}
              </p>
            )}
            {state.belvilleSnapshot && (
              <div className="frontier-limb-grid">
                <div className="frontier-limb-card">
                  <span>Stability</span>
                  <strong className="frontier-mono">{state.belvilleSnapshot.stabilityScore}%</strong>
                </div>
                <div className="frontier-limb-card">
                  <span>Awakening</span>
                  <strong className="frontier-mono">{state.belvilleSnapshot.awakeningPct}%</strong>
                </div>
                <div className="frontier-limb-card">
                  <span>Clues Seeded</span>
                  <strong className="frontier-mono">{state.belvilleSnapshot.cluesCount}</strong>
                </div>
                <div className="frontier-limb-card">
                  <span>Frequency 6</span>
                  <strong className="frontier-mono">
                    {state.belvilleSnapshot.frequency6Decoded ? 'DECODED' : 'LOCKED'}
                  </strong>
                </div>
              </div>
            )}
          </section>
        )}

        {state.view === 'BROWSER' && (
          <section className="frontier-panel" aria-label="Reality Browser Inspector">
            <div className="frontier-panel-header">
              <div>
                <span className="frontier-kicker">REALITY BROWSER // SSRF-PINNED PROXY</span>
                <h2>Bounded Read-Only URL Observation</h2>
              </div>
              <a className="frontier-btn frontier-btn--active" href="/?browser=1">
                Open Full Reality Browser
              </a>
            </div>
            <form
              className="frontier-url-form"
              onSubmit={(e) => {
                e.preventDefault();
                void state.browseRealityUrl(browserUrl);
              }}
            >
              <input
                type="text"
                aria-label="Frontier Reality URL"
                value={browserUrl}
                onChange={(e) => setBrowserUrl(e.target.value)}
                className="frontier-url-input frontier-mono"
              />
              <button type="submit" disabled={state.browserBusy} className="frontier-btn frontier-btn--emerald">
                {state.browserBusy ? 'Inspecting…' : 'Inspect URL'}
              </button>
            </form>
            {state.browserError && (
              <p className="frontier-tile-body" role="alert">
                UNKNOWN · {state.browserError}
              </p>
            )}
            {state.browserSnapshot && (
              <div className="frontier-subpanel">
                <div className="frontier-tile-head">
                  <strong>{state.browserSnapshot.title}</strong>
                  <span className={evidenceStateClass('OBSERVED' as FrontierEvidenceState)}>
                    HTTP {state.browserSnapshot.httpStatus} · {state.browserSnapshot.scope}
                  </span>
                </div>
                <pre className="frontier-pre">{state.browserSnapshot.excerpt.slice(0, 900)}</pre>
              </div>
            )}
          </section>
        )}
      </main>

      <GloberOmnibox
        query={query}
        onQueryChange={setQuery}
        onSubmit={handleSubmit}
        voiceActive={state.voiceActive}
        voiceReceipt={state.voiceReceipt}
        onToggleVoice={() => void state.toggleVoice432()}
        useExternalModel={state.useExternalModel}
        onToggleExternalModel={() => state.setUseExternalModel(!state.useExternalModel)}
        inputRef={inputRef}
      />

      <AttestationReceipt
        receipt={state.selectedReceipt}
        onClose={() => state.setSelectedReceipt(null)}
      />
    </div>
  );
}
