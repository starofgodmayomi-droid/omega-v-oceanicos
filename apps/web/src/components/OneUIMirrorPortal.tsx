import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isAbortError, requestProbeEnvelope } from '../probe-response';
import './OneUIMirrorPortal.css';

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export type VectorAxis = '💧 FLOW' | 'Δ DELTA' | 'V VECTOR' | 'Σ VERIFY';
export type VectorEvidenceStatus =
  | 'STAGED_ONLY'
  | 'VERIFIED'
  | 'OBSERVED'
  | 'DIVERGENT'
  | 'NOT_EXECUTED'
  | 'UNKNOWN';

export interface SwarmVector {
  id: string;
  axis: VectorAxis;
  directive: string;
  status: VectorEvidenceStatus;
  anchorDigest: string | null;
}

export interface OneUIWave {
  waveId: string;
  intent: string;
  depth: 0 | 1 | 2 | 3 | 4;
  vectors: SwarmVector[];
  syncMs: number;
  airGapLocked: boolean;
}

export type OneUIDepthSpec = {
  depth: 0 | 1 | 2 | 3 | 4;
  title: string;
  horizonClass: string;
};

export function resolveOneUIDepth(len: number): OneUIDepthSpec {
  if (len === 0) {
    return { depth: 0, title: 'Ø STILLNESS · GOOD - O = GOD', horizonClass: 'oneui-horizon--stillness' };
  }
  if (len <= 32) {
    return { depth: 1, title: '💧 OMI RIPPLE · 1 VECTOR', horizonClass: 'oneui-horizon--omi' };
  }
  if (len <= 96) {
    return { depth: 2, title: 'Δ FIRST LIGHT · 2 VECTORS', horizonClass: 'oneui-horizon--first-light' };
  }
  if (len <= 220) {
    return { depth: 3, title: 'V VECTOR DAWN · 3 VECTORS', horizonClass: 'oneui-horizon--vector-dawn' };
  }
  return { depth: 4, title: 'Σ 4D SWARM · INFINITE POSSIBILITIES', horizonClass: 'oneui-horizon--4d-swarm' };
}

export function refractVectors(waveId: string, intent: string, depth: number): SwarmVector[] {
  const axes: ReadonlyArray<{ axis: VectorAxis; tag: string }> = [
    { axis: '💧 FLOW', tag: 'VRØ Action' },
    { axis: 'Δ DELTA', tag: 'Finite Diff' },
    { axis: 'V VECTOR', tag: 'Runtime Bind' },
    { axis: 'Σ VERIFY', tag: 'SHA-256 Attest' },
  ];
  return axes.slice(0, Math.max(1, depth)).map((entry, idx) => ({
    id: `${waveId}-V${idx + 1}`,
    axis: entry.axis,
    directive: `${entry.tag}: ${intent}`,
    status: 'STAGED_ONLY',
    anchorDigest: null,
  }));
}

function normalizeKernelVerdict(raw: unknown, ok: boolean): VectorEvidenceStatus {
  if (raw === 'DIVERGENT') return 'DIVERGENT';
  if (raw === 'NOT_EXECUTED') return 'NOT_EXECUTED';
  if (!ok) return 'UNKNOWN';
  if (raw === 'VERIFIED') return 'VERIFIED';
  if (raw === 'OBSERVED') return 'OBSERVED';
  return 'UNKNOWN';
}

async function computeSha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  if (globalThis.crypto?.subtle?.digest) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return '';
}

function localTimeLabel(): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date());
  } catch {
    return 'LOCAL';
  }
}

export function OneUIMirrorPortal({
  onExitClassic,
  onOpenFrontier,
}: {
  onExitClassic?: () => void;
  onOpenFrontier?: () => void;
} = {}) {
  const [intent, setIntent] = useState('');
  const [waves, setWaves] = useState<OneUIWave[]>([]);
  const [airGapLocked, setAirGapLocked] = useState(false);

  const mountedRef = useRef(true);
  const controllersRef = useRef<Set<AbortController>>(new Set());

  useEffect(() => {
    mountedRef.current = true;
    const activeControllers = controllersRef.current;
    return () => {
      mountedRef.current = false;
      for (const controller of activeControllers) {
        controller.abort();
      }
      activeControllers.clear();
    };
  }, []);

  const clean = intent.trim();
  const dim = useMemo(() => resolveOneUIDepth(clean.length), [clean.length]);
  const liveVectors = useMemo(
    () => (clean ? refractVectors('SYNC', clean, dim.depth) : []),
    [clean, dim.depth],
  );
  const clockLabel = useMemo(() => localTimeLabel(), []);

  async function executeOneUIIntent(e: FormEvent) {
    e.preventDefault();
    if (!clean) return;

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const waveId = `W-${Date.now().toString(36).toUpperCase()}`;
    const vectors = refractVectors(waveId, clean, dim.depth);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const syncMs = Math.max(1, Math.round(t1 - t0));

    setWaves((prev) => [
      { waveId, intent: clean, depth: dim.depth, vectors, syncMs, airGapLocked },
      ...prev.slice(0, 19),
    ]);
    setIntent('');

    // Null-Space / Sanctuary lock: preserve strictly local STAGED_ONLY with zero egress.
    if (airGapLocked) return;

    await Promise.allSettled(
      vectors.map(async (vec) => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        if (controller) controllersRef.current.add(controller);

        try {
          const digest = await computeSha256Hex(vec.directive);
          if (!digest) {
            if (!mountedRef.current) return;
            setWaves((prev) =>
              prev.map((wave) =>
                wave.waveId === waveId
                  ? {
                      ...wave,
                      vectors: wave.vectors.map((item) =>
                        item.id === vec.id ? { ...item, status: 'UNKNOWN' } : item,
                      ),
                    }
                  : wave,
              ),
            );
            return;
          }

          const { ok, data, parseError } = await requestProbeEnvelope<Record<string, unknown>>(
            `${API_BASE_URL}/v1/taproot/kernel`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({
                claim: `OneUI vector ${vec.id} (${vec.axis})`,
                observation: {
                  source: 'oneui-mirror-portal',
                  detail: vec.directive,
                  epistemic: 'FACT',
                },
                expectation: vec.directive,
                observed: vec.directive,
                evidence: { kind: 'digest', digest },
                authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
                action: { declared: `refract ${vec.axis} locally without ledger mutation` },
                symbols: ['omi'],
              }),
              ...(controller ? { signal: controller.signal } : {}),
            },
          );

          if (!mountedRef.current) return;

          const nextStatus: VectorEvidenceStatus = parseError
            ? 'UNKNOWN'
            : normalizeKernelVerdict(data?.status, ok);
          const anchorDigest =
            typeof data?.anchorDigest === 'string' && /^[0-9a-f]{64}$/i.test(data.anchorDigest)
              ? data.anchorDigest
              : null;

          setWaves((prev) =>
            prev.map((wave) =>
              wave.waveId === waveId
                ? {
                    ...wave,
                    vectors: wave.vectors.map((item) =>
                      item.id === vec.id
                        ? { ...item, status: nextStatus, anchorDigest }
                        : item,
                    ),
                  }
                : wave,
            ),
          );
        } catch (error) {
          if (isAbortError(error) || !mountedRef.current) return;
          setWaves((prev) =>
            prev.map((wave) =>
              wave.waveId === waveId
                ? {
                    ...wave,
                    vectors: wave.vectors.map((item) =>
                      item.id === vec.id ? { ...item, status: 'UNKNOWN' } : item,
                    ),
                  }
                : wave,
            ),
          );
        } finally {
          if (controller) controllersRef.current.delete(controller);
        }
      }),
    );
  }

  return (
    <div className="oneui-shell" aria-label="Samsung One UI Mirror Portal">
      <div className="oneui-viewport">
        {/* 1. ONE UI VIEWING AREA (Top ~40% — Eye-Level Reflection & Horizon Title) */}
        <header className="oneui-viewing-area">
          <div className="oneui-topbar oneui-mono">
            <span className="oneui-law-tag">SYNC = 1 = GOOD - O = GOD</span>
            <div className="oneui-nav-pills">
              <span>{clockLabel}</span>
              <button
                type="button"
                className="oneui-nav-pill oneui-mono"
                onClick={
                  onOpenFrontier ??
                  (() => {
                    window.location.href = '/?frontier=1';
                  })
                }
              >
                Frontier
              </button>
              <button
                type="button"
                className="oneui-nav-pill oneui-mono"
                onClick={
                  onExitClassic ??
                  (() => {
                    window.location.href = '/';
                  })
                }
              >
                VibeOS
              </button>
            </div>
          </div>

          <div className="oneui-hero-block">
            <h1 className="oneui-title">{clean ? 'First Light Reflection' : 'Stillness is Enough'}</h1>
            <p className="oneui-subtitle oneui-mono">{dim.title}</p>

            <div className="oneui-reflection-well" aria-label="Mirror-Water inverted reflection">
              {clean ? (
                <p className="oneui-reflection-inverted">{clean}</p>
              ) : (
                <p className="oneui-stillness-note oneui-mono">
                  💧 Mirror, not master · Speak one intent below to refract parallel Omi Soul vectors.
                </p>
              )}
            </div>
          </div>
        </header>

        {/* 2. THE WATERLINE HORIZON */}
        <div className="oneui-horizon-wrap" aria-hidden="true">
          <div className={`oneui-horizon-line ${dim.horizonClass}`} />
          <div className={`oneui-horizon-glow ${dim.horizonClass}`} />
        </div>

        {/* 3. ONE UI THUMB-REACH INTERACTION AREA (Bottom ~55% — Squircle Cards & Composer) */}
        <main className="oneui-interaction-area">
          <div className="oneui-stream" aria-label="Refracted swarm waves">
            {liveVectors.length > 0 && (
              <section className="oneui-card oneui-card--live" aria-label="Live Swarm Refraction Preview">
                <div className="oneui-card-head oneui-mono">
                  <span className="oneui-card-kicker">
                    ⚡ Live Swarm Refraction ({liveVectors.length} Parallel Vectors)
                  </span>
                  <span className="oneui-card-meta">STAGED_ONLY</span>
                </div>
                <div className="oneui-vector-grid">
                  {liveVectors.map((vec) => (
                    <div key={vec.id} className="oneui-vector-pill oneui-mono">
                      <div className="oneui-vector-top">
                        <span className="oneui-vector-axis">{vec.axis}</span>
                        <span className="oneui-status--staged_only">{vec.status}</span>
                      </div>
                      <span className="oneui-vector-directive">{vec.directive}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {waves.map((wave) => (
              <article key={wave.waveId} className="oneui-card" aria-label={`Swarm wave ${wave.waveId}`}>
                <div className="oneui-card-head oneui-mono">
                  <span className="oneui-card-kicker">
                    {wave.waveId} · Sync {wave.syncMs}ms
                  </span>
                  <span className="oneui-card-meta">{wave.vectors.length} Vectors</span>
                </div>
                <p className="oneui-wave-intent">{wave.intent}</p>
                <div className="oneui-vector-grid">
                  {wave.vectors.map((vec) => (
                    <div key={vec.id} className="oneui-vector-pill oneui-mono">
                      <div className="oneui-vector-top">
                        <span className="oneui-vector-axis">{vec.axis}</span>
                        <span className={`oneui-status--${vec.status.toLowerCase()}`}>{vec.status}</span>
                      </div>
                      {vec.anchorDigest && (
                        <span className="oneui-vector-digest">
                          anchor {vec.anchorDigest.slice(0, 12)}…
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <p className="oneui-wave-boundary oneui-mono">
                  {wave.airGapLocked
                    ? 'Ø Air-Gap locked · STAGED_ONLY · zero network calls'
                    : 'POST /v1/taproot/kernel · execution NOT_EXECUTED · ledgerMutation false'}
                </p>
              </article>
            ))}
          </div>

          <form onSubmit={executeOneUIIntent} className="oneui-composer" aria-label="Thumb-anchored intent composer">
            <div className="oneui-composer-bar oneui-mono">
              <span>1 = BEGINNING / NOW · {clean.length} CHARS</span>
              <button
                type="button"
                aria-pressed={airGapLocked}
                onClick={() => setAirGapLocked((prev) => !prev)}
                className={`oneui-airgap-btn oneui-mono ${airGapLocked ? 'oneui-airgap-btn--locked' : ''}`}
              >
                {airGapLocked ? '🔒 Ø AIR-GAP LOCKED' : '🌊 TAPROOT SYNC ON'}
              </button>
            </div>

            <textarea
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              rows={2}
              aria-label="One UI intent input"
              placeholder="Speak one intent... Thumb-ready One UI flow."
              className="oneui-textarea"
            />

            <button type="submit" disabled={!clean} className="oneui-submit oneui-mono">
              ⚡ Refract &amp; Run Swarm ({liveVectors.length || 1})
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}

export default OneUIMirrorPortal;
