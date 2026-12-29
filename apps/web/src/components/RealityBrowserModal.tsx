import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { summarizeHouseStreamEvent } from '../lib/stream-events';
import { extractProbeErrorMessage, isAbortError, readProbeJsonPayload } from '../probe-response';
import { useModalFocusTrap } from './useModalFocusTrap';
import './RealityBrowserModal.css';

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const apiUrl = (path: string): string => `${API_BASE_URL}${path}`;

export interface RealityBrowserPreset {
  id: string;
  label: string;
  url: string;
  scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
  mode: 'iframe-or-inspect' | 'reader';
  description: string;
}

interface BrowseLink {
  href: string;
  label: string;
}

interface BrowseResult {
  url: string;
  scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
  httpStatus: number;
  contentType: string;
  title: string;
  excerpt: string;
  links: BrowseLink[];
  bytes: number;
  contentHash: string;
  elapsedMs: number;
  truncated: boolean;
}

interface RealityIntentStep {
  actor: 'KAI' | 'ELION' | 'TOOL' | 'OMEGA';
  phase: string;
  status: string;
  detail: string;
  at: string;
}

interface RealityIntentResult {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';
  verified: boolean;
  engine?: string;
  provenance?: string;
  output: string;
  evidenceHash: string | null;
  contractId: string | null;
  steps: RealityIntentStep[];
}

const DEFAULT_PRESETS: readonly RealityBrowserPreset[] = [
  {
    id: 'vibe-os',
    label: 'VibeOS (:3000)',
    url: 'http://127.0.0.1:3000/',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Primary Ω∞v OCEANICOS VibeOS & Verification Console',
  },
  {
    id: 'belville-terminal',
    label: 'Belville Terminal (:3000)',
    url: 'http://127.0.0.1:3000/?terminal=belville',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Project Belville Simulant Terminal in Web OS',
  },
  {
    id: 'belville-next',
    label: 'Project Belville (:3001)',
    url: 'http://127.0.0.1:3001/',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Next.js 16.5.0 Project Belville Corkboard & Telemetry UI',
  },
  {
    id: 'continuum-audit',
    label: 'Continuum Audit (:5000)',
    url: 'http://127.0.0.1:5000/v1/continuum/audit',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'Fastify API 37/37 Drop Surface & 10-Organ Spine Telemetry',
  },
  {
    id: 'companion-tensor',
    label: 'Python Companion (:8088)',
    url: 'http://127.0.0.1:8088/tensor/4',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'NumPy Tensor DAV Checksum Engine on Port 8088',
  },
  {
    id: 'ollama-models',
    label: 'Ollama Models (:11434)',
    url: 'http://127.0.0.1:11434/api/tags',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'Local Ollama Neural Runtime Model Registry',
  },
  {
    id: 'github-repo',
    label: 'GitHub Repo API',
    url: 'https://api.github.com/repos/starofgodmayomi-droid/omega-v-oceanicos',
    scope: 'PUBLIC_WEB',
    mode: 'reader',
    description: 'Live GitHub repository metadata via verified HTTPS proxy',
  },
  {
    id: 'example-web',
    label: 'example.com',
    url: 'https://example.com/',
    scope: 'PUBLIC_WEB',
    mode: 'reader',
    description: 'Public HTTPS reference web document test',
  },
];

const REALITY_TOOL_OPTIONS = [
  { id: 'none', label: 'No Tool Dispatch (KAI→ELION→OMEGA)' },
  { id: 'tool-dav-tensor-validator', label: 'tool-dav-tensor-validator (N=8)' },
  { id: 'tool-svg-tensor-canvas', label: 'tool-svg-tensor-canvas' },
  { id: 'tool-voice-acoustic', label: 'tool-voice-acoustic (432Hz)' },
  { id: 'tool-kai-immutable-ledger', label: 'tool-kai-immutable-ledger' },
  { id: 'tool-microvm-sandbox', label: 'tool-microvm-sandbox' },
  { id: 'tool-mcp-connectors', label: 'tool-mcp-connectors' },
  { id: 'tool-ollama-neural', label: 'tool-ollama-neural (:11434)' },
  { id: 'tool-sse-video-stream', label: 'tool-sse-video-stream' },
];

export function RealityBrowserModal({
  initialUrl = 'http://127.0.0.1:5000/v1/continuum/audit',
  initialIntent = '',
  onClose,
}: {
  initialUrl?: string;
  initialIntent?: string;
  onClose?: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [presets, setPresets] = useState<readonly RealityBrowserPreset[]>(DEFAULT_PRESETS);
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [history, setHistory] = useState<string[]>([initialUrl]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [browsing, setBrowsing] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [pageData, setPageData] = useState<BrowseResult | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'iframe'>('reader');

  const [intentDraft, setIntentDraft] = useState(initialIntent);
  const [selectedTool, setSelectedTool] = useState('none');
  const [authorityLevel, setAuthorityLevel] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [useExternalModel, setUseExternalModel] = useState(false);
  const [executingIntent, setExecutingIntent] = useState(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [intentResult, setIntentResult] = useState<RealityIntentResult | null>(null);

  const [streamEvents, setStreamEvents] = useState<string[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);

  const mountedRef = useRef(true);
  const browseControllerRef = useRef<AbortController | null>(null);
  const intentControllerRef = useRef<AbortController | null>(null);

  useModalFocusTrap(dialogRef, onClose);

  const activeUrl = history[historyIndex] ?? urlInput;
  const historyIndexRef = useRef(historyIndex);
  historyIndexRef.current = historyIndex;

  const safeEmbedUrl = useMemo(() => {
    const matchedPreset = presets.find(
      (p) => p.mode === 'iframe-or-inspect' && p.url === activeUrl,
    );
    if (matchedPreset) return matchedPreset.url;
    if (pageData && pageData.scope === 'LOCAL_ECOSYSTEM') {
      try {
        const parsed = new URL(pageData.url);
        if (
          parsed.protocol === 'http:' &&
          parsed.hostname === '127.0.0.1' &&
          (parsed.port === '3000' || parsed.port === '3001')
        ) {
          const baseOrigin =
            parsed.port === '3000' ? 'http://127.0.0.1:3000' : 'http://127.0.0.1:3001';
          return `${baseOrigin}${parsed.pathname}${parsed.search}`;
        }
      } catch {
        return null;
      }
    }
    return null;
  }, [activeUrl, pageData, presets]);

  const navigate = useCallback(async (targetUrl: string, pushHistory = true) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) return;
    browseControllerRef.current?.abort();
    const controller = new AbortController();
    browseControllerRef.current = controller;
    setUrlInput(trimmed);
    setBrowsing(true);
    setBrowseError(null);

    if (pushHistory) {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndexRef.current + 1);
        if (sliced[sliced.length - 1] === trimmed) return sliced;
        const next = [...sliced, trimmed];
        setHistoryIndex(next.length - 1);
        return next;
      });
    }

    try {
      const response = await fetch(apiUrl('/v1/reality/browser/browse'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ url: trimmed }),
      });
      const { data: payload, parseError } = await readProbeJsonPayload<{
        success?: boolean;
        message?: string;
        error?: string;
        title?: string;
        excerpt?: string;
        links?: BrowseLink[];
        truncated?: boolean;
        entry?: {
          url: string;
          scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
          httpStatus: number;
          contentType: string;
          title?: string;
          bytes?: number;
          contentHash?: string;
          elapsedMs?: number;
        };
      }>(response);
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!response.ok || parseError || !payload?.success || !payload?.entry) {
        setPageData(null);
        setBrowseError(
          payload?.message ||
            extractProbeErrorMessage(payload) ||
            (parseError ? `Invalid response while browsing ${trimmed} (HTTP ${response.status})` : null) ||
            `HTTP ${response.status} while browsing ${trimmed}`,
        );
      } else {
        setPageData({
          url: payload.entry.url,
          scope: payload.entry.scope,
          httpStatus: payload.entry.httpStatus,
          contentType: payload.entry.contentType,
          title: payload.title ?? payload.entry.title ?? trimmed,
          excerpt: payload.excerpt ?? '',
          links: Array.isArray(payload.links) ? payload.links : [],
          bytes: payload.entry.bytes ?? 0,
          contentHash: payload.entry.contentHash ?? '',
          elapsedMs: payload.entry.elapsedMs ?? 0,
          truncated: Boolean(payload.truncated),
        });
      }
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || isAbortError(error)) return;
      setPageData(null);
      setBrowseError(error instanceof Error ? error.message : 'Browser request failed');
    } finally {
      if (mountedRef.current && browseControllerRef.current === controller) {
        browseControllerRef.current = null;
        setBrowsing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const presetsController = new AbortController();
    fetch(apiUrl('/v1/reality/browser/presets'), {
      headers: { accept: 'application/json' },
      signal: presetsController.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const { data } = await readProbeJsonPayload<{
          success?: boolean;
          presets?: RealityBrowserPreset[];
        }>(res);
        return data;
      })
      .then((data) => {
        if (mountedRef.current && !presetsController.signal.aborted && data?.success && Array.isArray(data.presets) && data.presets.length > 0) {
          setPresets(data.presets);
        }
      })
      .catch(() => {
        // retain built-in presets on transient probe failure
      });

    void navigate(initialUrl, false);
    return () => {
      mountedRef.current = false;
      presetsController.abort();
      browseControllerRef.current?.abort();
      browseControllerRef.current = null;
      intentControllerRef.current?.abort();
      intentControllerRef.current = null;
    };
  }, [initialUrl, navigate]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource(apiUrl('/v1/stream'));
    source.onopen = () => setStreamConnected(true);
    source.onerror = () => setStreamConnected(false);
    source.onmessage = (evt) => {
      const parsed = summarizeHouseStreamEvent(evt.data);
      const label = parsed ? `${parsed.event} · ${parsed.summary}` : typeof evt.data === 'string' ? evt.data.slice(0, 140) : String(evt.data);
      setStreamEvents((prev) => [label, ...prev].slice(0, 16));
    };
    return () => source.close();
  }, []);

  const onAddressSubmit = (event: FormEvent) => {
    event.preventDefault();
    void navigate(urlInput, true);
  };

  const goBack = () => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    setHistoryIndex(prevIdx);
    void navigate(history[prevIdx], false);
  };

  const goForward = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    void navigate(history[nextIdx], false);
  };

  const executeIntent = async (event: FormEvent) => {
    event.preventDefault();
    const intent = intentDraft.trim();
    if (!intent || executingIntent) return;
    intentControllerRef.current?.abort();
    const controller = new AbortController();
    intentControllerRef.current = controller;
    setExecutingIntent(true);
    setIntentError(null);

    try {
      const response = await fetch(apiUrl('/v1/reality/browser/intent'), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          intent,
          url: pageData?.url || activeUrl,
          pageTitle: pageData?.title || '',
          pageDigest: pageData?.contentHash || undefined,
          pageExcerpt: pageData?.excerpt?.slice(0, 1200) || '',
          authorityLevel,
          toolId: selectedTool,
          useExternalModel,
        }),
      });
      const { data: payload, parseError } = await readProbeJsonPayload<{
        success?: boolean;
        message?: string;
        error?: string;
        status?: RealityIntentResult['status'];
        verified?: boolean;
        engine?: string;
        provenance?: string;
        output?: string;
        evidenceHash?: string | null;
        contractId?: string | null;
        steps?: RealityIntentStep[];
      }>(response);
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!response.ok || parseError || !payload?.success) {
        setIntentError(
          payload?.message ||
            extractProbeErrorMessage(payload) ||
            (parseError ? `Invalid response (${response.status})` : null) ||
            `HTTP ${response.status}`,
        );
      } else {
        setIntentResult({
          status: payload.status ?? 'UNKNOWN',
          verified: Boolean(payload.verified),
          engine: payload.engine,
          provenance: payload.provenance,
          output: payload.output ?? '',
          evidenceHash: payload.evidenceHash ?? null,
          contractId: payload.contractId ?? null,
          steps: Array.isArray(payload.steps) ? payload.steps : [],
        });
      }
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || isAbortError(error)) return;
      setIntentError(error instanceof Error ? error.message : 'Intent execution failed');
    } finally {
      if (mountedRef.current && intentControllerRef.current === controller) {
        intentControllerRef.current = null;
        setExecutingIntent(false);
      }
    }
  };

  return (
    <div
      ref={dialogRef}
      className="reality-browser-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ω∞v Real-Time Reality Browser"
      tabIndex={-1}
    >
      <div className="reality-browser-chrome">
        <span className="reality-browser-brand">🌐 Ω∞v REALITY BROWSER</span>
        <button
          type="button"
          className="reality-browser-nav-btn"
          onClick={goBack}
          disabled={historyIndex <= 0 || browsing}
          aria-label="Browser Back"
        >
          ←
        </button>
        <button
          type="button"
          className="reality-browser-nav-btn"
          onClick={goForward}
          disabled={historyIndex >= history.length - 1 || browsing}
          aria-label="Browser Forward"
        >
          →
        </button>
        <button
          type="button"
          className="reality-browser-nav-btn"
          onClick={() => void navigate(activeUrl, false)}
          disabled={browsing}
          aria-label="Reload Page"
        >
          ↻
        </button>
        <form className="reality-browser-omnibox" onSubmit={onAddressSubmit}>
          <input
            type="text"
            className="reality-browser-url-input"
            aria-label="Reality Browser URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://... or http://127.0.0.1:3001/"
          />
          <button type="submit" className="reality-browser-go-btn" disabled={browsing}>
            {browsing ? 'Loading…' : 'Browse'}
          </button>
        </form>
        {onClose && (
          <button
            type="button"
            className="reality-browser-close-btn"
            onClick={onClose}
            aria-label="Close Reality Browser"
          >
            Exit Browser
          </button>
        )}
      </div>

      <div className="reality-browser-presets" aria-label="Ecosystem and Web Presets">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`reality-browser-preset-chip ${
              activeUrl === preset.url ? 'reality-browser-preset-chip--active' : ''
            }`}
            onClick={() => {
              if (preset.mode === 'iframe-or-inspect') {
                setViewMode('iframe');
              } else {
                setViewMode('reader');
              }
              void navigate(preset.url, true);
            }}
            title={preset.description}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="reality-browser-workspace">
        <section className="reality-browser-viewport" aria-label="Browser Viewport">
          <div className="reality-browser-viewport-bar">
            <span>
              Target: <code>{pageData?.url ?? activeUrl}</code>
              {pageData ? ` · HTTP ${pageData.httpStatus} · ${pageData.bytes}B` : ''}
            </span>
            <div className="reality-browser-mode-tabs">
              <button
                type="button"
                className={`reality-browser-mode-tab ${
                  viewMode === 'reader' ? 'reality-browser-mode-tab--active' : ''
                }`}
                onClick={() => setViewMode('reader')}
              >
                Verified Reader
              </button>
              <button
                type="button"
                className={`reality-browser-mode-tab ${
                  viewMode === 'iframe' ? 'reality-browser-mode-tab--active' : ''
                }`}
                onClick={() => setViewMode('iframe')}
                disabled={!safeEmbedUrl}
                title={
                  safeEmbedUrl
                    ? 'Render live local ecosystem UI inside frame'
                    : 'Iframe embedding only enabled for allowlisted local UI ports (:3000, :3001)'
                }
              >
                Live App Frame
              </button>
            </div>
          </div>

          {viewMode === 'iframe' && safeEmbedUrl ? (
            <iframe
              className="reality-browser-iframe"
              src={safeEmbedUrl}
              title="Live Ecosystem UI Frame"
              sandbox="allow-scripts allow-same-origin allow-forms"
            />
          ) : (
            <div className="reality-browser-reader">
              {browseError && <div className="reality-browser-error">{browseError}</div>}
              {!browseError && !pageData && browsing && <p>Fetching and verifying target…</p>}
              {pageData && (
                <>
                  <h2 className="reality-browser-doc-title">{pageData.title}</h2>
                  <div className="reality-browser-doc-meta">
                    <span>SCOPE: {pageData.scope}</span>
                    <span>TYPE: {pageData.contentType}</span>
                    <span>SHA-256: {pageData.contentHash.slice(0, 16)}…</span>
                    <span>{pageData.elapsedMs}ms</span>
                  </div>
                  <pre className="reality-browser-excerpt">{pageData.excerpt}</pre>
                  {pageData.links.length > 0 && (
                    <>
                      <div className="reality-browser-section-title">
                        Observed Links ({pageData.links.length})
                      </div>
                      <ul className="reality-browser-links-list">
                        {pageData.links.map((lnk, idx) => (
                          <li key={`${lnk.href}-${idx}`}>
                            <button
                              type="button"
                              className="reality-browser-link-btn"
                              onClick={() => void navigate(lnk.href, true)}
                            >
                              {lnk.label} — {lnk.href}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        <aside className="reality-browser-dock" aria-label="Entity Reality Execution Dock">
          <div className="reality-browser-section-title">
            Entity Reality Intent Execution
          </div>
          <form className="reality-browser-intent-form" onSubmit={executeIntent}>
            <textarea
              className="reality-browser-intent-textarea"
              aria-label="Reality Browser Intent"
              value={intentDraft}
              onChange={(e) => setIntentDraft(e.target.value)}
              placeholder="Run reality intent on current page or ecosystem (e.g. 'Audit this page state and verify digest')…"
              maxLength={2000}
            />
            <div className="reality-browser-controls-row">
              <select
                className="reality-browser-select"
                aria-label="Reality Tool Dispatch"
                value={selectedTool}
                onChange={(e) => setSelectedTool(e.target.value)}
              >
                {REALITY_TOOL_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                className="reality-browser-select"
                aria-label="Authority Level"
                value={authorityLevel}
                onChange={(e) =>
                  setAuthorityLevel(e.target.value === 'AUTONOMOUS' ? 'AUTONOMOUS' : 'READ_ONLY')
                }
              >
                <option value="READ_ONLY">READ_ONLY</option>
                <option value="AUTONOMOUS">AUTONOMOUS</option>
              </select>
            </div>
            <label className="vibe-model-toggle">
              <input
                type="checkbox"
                checked={useExternalModel}
                onChange={(e) => setUseExternalModel(e.target.checked)}
              />
              <span>🌊 Include Ollama / Model Synthesis (:11434)</span>
            </label>
            <button
              type="submit"
              className="reality-browser-exec-btn"
              disabled={executingIntent || !intentDraft.trim()}
            >
              {executingIntent ? 'Executing KAI→ELION→OMEGA…' : 'Execute Reality Intent'}
            </button>
          </form>

          {intentError && <div className="reality-browser-error">{intentError}</div>}

          {intentResult && (
            <div className="reality-browser-verdict-card" role="region" aria-label="Browser Execution Verdict">
              <div>
                <strong>Status: {intentResult.status}</strong>
                {intentResult.evidenceHash && (
                  <span> · SHA-256: <code>{intentResult.evidenceHash.slice(0, 16)}…</code></span>
                )}
              </div>
              {intentResult.steps.length > 0 && (
                <ul className="reality-browser-steps">
                  {intentResult.steps.map((s, idx) => (
                    <li key={`${s.actor}-${s.phase}-${idx}`}>
                      [{s.actor}/{s.phase}] {s.status} — {s.detail}
                    </li>
                  ))}
                </ul>
              )}
              <pre className="reality-browser-excerpt">{intentResult.output}</pre>
            </div>
          )}

          <div className="reality-browser-stream-box">
            <div className="reality-browser-section-title">
              Real-Time Ecosystem Stream ({streamConnected ? 'CONNECTED' : 'REST/IDLE'})
            </div>
            <ul className="reality-browser-stream-list">
              {streamEvents.length === 0 ? (
                <li>Listening to /v1/stream for TIP, BLOCK_MINTED, EXECUTE_CYCLE &amp; BROWSER frames…</li>
              ) : (
                streamEvents.map((ev, idx) => <li key={idx}>{ev}</li>)
              )}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
