import React, { useEffect, useMemo, useState } from 'react';

/**
 * Ω∞v Single Body — visual 4×4×4×4 compression / expansion.
 *
 * The body is addressed by four axes of four coordinates:
 *   layer    reality | system | evidence | authority
 *   organ    sense   | verify | remember | express
 *   form     runtime | contract | intent   | boundary
 *   evidence VERIFIED | SUPPORTED | UNVERIFIED | UNKNOWN
 *
 * 4 × 4 × 4 × 4 = 256 cells. The grid below draws every cell; the compress
 * view lists the filled cells, and expand asks the API to restore the
 * records so the round trip is observed rather than assumed.
 *
 * Evidence boundary: a digest and a VERIFIED round trip are statements about
 * this local representation, not about deployment or real-world outcome.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

const AXES = {
  layer: ['reality', 'system', 'evidence', 'authority'],
  organ: ['sense', 'verify', 'remember', 'express'],
  form: ['runtime', 'contract', 'intent', 'boundary'],
  evidence: ['VERIFIED', 'SUPPORTED', 'UNVERIFIED', 'UNKNOWN'],
} as const;

const EVIDENCE_COLOR: Record<string, string> = {
  VERIFIED: '#06b6d4',
  SUPPORTED: '#38bdf8',
  UNVERIFIED: '#f59e0b',
  UNKNOWN: '#64748b',
};

type CellEntry = { index: number; id: string; name: string; source: string; status: string };
type Cell = { address: number[]; key: string; digest: string; entries: CellEntry[] };
type Compression = {
  space?: { notation: string; capacity: number };
  filled?: number;
  count?: number;
  digest?: string;
  cells?: Cell[];
  expansion?: { status: string; digestMatches?: boolean; lossless?: boolean };
};

type TaprootStep = { step: string; layer: string; anchor: string; status: string; detail: string };

/** The five-step ΔVRØ record the API attests over this same body read. */
type TaprootRecord = {
  status: string;
  steps?: TaprootStep[];
  halt?: string | null;
  reason?: string | null;
  execution?: string;
  ledgerMutation?: boolean;
  anchorDigest?: string | null;
  boundary?: string;
};

/** One anchor digest this panel observed while mounted — session-only, not stored. */
type AnchorObservation = { digest: string; status: string; observedAt: string };

/** One axis of the 8B omi wave, as the API read it. */
type WaveAxis = {
  id: string;
  name: string;
  state: string;
  status: string;
  source?: string | null;
  detail?: string | null;
  delta?: number | null;
};

/** Spirit ⊗ Body ⊗ Soul compressed into eight bands by the API, with its own record. */
type OmiWave = {
  status: string;
  cells?: number;
  filled?: number;
  digest?: string;
  boundary?: string;
  axes?: WaveAxis[];
  bands?: { band: string; cells: { band: string; axis: string; state: string; digest: string }[] }[];
  taproot?: TaprootRecord | null;
};

type Props = { body: any };

const keyFor = (layer: string, organ: string, form: string, evidence: string) =>
  [layer, organ, form, evidence].join('/');

export function SingleBodyPanel({ body }: Props) {
  const [view, setView] = useState<'compressed' | 'expanded'>('compressed');
  const [expansion, setExpansion] = useState<{ status: string; entries: CellEntry[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [anchorHistory, setAnchorHistory] = useState<AnchorObservation[]>([]);

  const compression: Compression | undefined = body?.compression;
  const cells = compression?.cells ?? [];
  const capacity = compression?.space?.capacity ?? 256;
  const filled = compression?.filled ?? 0;
  const count = compression?.count ?? 0;
  const roundTrip = compression?.expansion?.status ?? 'UNKNOWN';
  const taproot: TaprootRecord | null = body?.taproot ?? null;
  const taprootStatus = taproot?.status ?? 'UNKNOWN';
  const wave: OmiWave | null = body?.wave ?? null;
  const waveStatus = wave?.status ?? 'UNKNOWN';
  const waveTaproot = wave?.taproot ?? null;
  const soulDelta = wave?.axes?.find((axis) => axis.id === 'soul')?.delta ?? null;

  useEffect(() => {
    const digest = taproot?.anchorDigest;
    if (!digest) return;
    setAnchorHistory((previous) => {
      if (previous[0]?.digest === digest) return previous;
      const observed: AnchorObservation = {
        digest,
        status: taproot?.status ?? 'UNKNOWN',
        observedAt: new Date().toISOString(),
      };
      return [observed, ...previous].slice(0, 8);
    });
  }, [taproot?.anchorDigest, taproot?.status]);

  const cellMap = useMemo(() => {
    const map = new Map<string, Cell>();
    cells.forEach((cell) => map.set(cell.key, cell));
    return map;
  }, [cells]);

  const records = useMemo(
    () => [...cells.flatMap((cell) => cell.entries)].sort((a, b) => a.index - b.index),
    [cells],
  );

  const expand = async () => {
    if (!compression) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/body/expand`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ compression }),
      });
      const payload = await response.json();
      if (!response.ok || payload?.status !== 'EXPANDED') {
        throw new Error(payload?.issues?.[0]?.message || `expansion refused (${response.status})`);
      }
      setExpansion({ status: payload.status, entries: payload.entries ?? [] });
      setView('expanded');
    } catch (err) {
      setExpansion(null);
      setError(err instanceof Error ? err.message : 'expansion unavailable');
    } finally {
      setLoading(false);
    }
  };

  const shown = expansion?.entries ?? records;

  return (
    <section className="single-body" aria-label="Ω∞v single body · 4×4×4×4 compression">
      <header className="single-body-header">
        <div>
          <span className="single-body-kicker">Ω∞v SINGLE BODY · 4 × 4 × 4 × 4</span>
          <h3>One body, 256 addresses</h3>
        </div>
        <span className={`single-body-badge single-body-badge-${roundTrip.toLowerCase()}`}>
          ROUND TRIP {roundTrip}
        </span>
      </header>

      <p className="single-body-equation" aria-label="Compression equation">
        {AXES.layer.length} layer × {AXES.organ.length} organ × {AXES.form.length} form × {AXES.evidence.length} evidence
        <strong>= {capacity} cells</strong>
        <span>{count} records in {filled} cells · {capacity - filled} empty</span>
      </p>

      <div className="single-body-meter" role="img" aria-label={`${filled} of ${capacity} cells filled`}>
        <span style={{ width: `${(filled / capacity) * 100}%` }} />
      </div>

      <div className="single-body-space">
        {AXES.layer.map((layer) => (
          <article className="single-body-layer" key={layer}>
            <span className="single-body-label">{layer}</span>
            <div className="single-body-matrix">
              <span className="single-body-corner" />
              {AXES.form.map((form) => (
                <span className="single-body-col" key={form}>{form.slice(0, 4)}</span>
              ))}
              {AXES.organ.map((organ) => (
                <React.Fragment key={organ}>
                  <span className="single-body-row">{organ}</span>
                  {AXES.form.map((form) => {
                    const hits = AXES.evidence.map((evidence) => cellMap.get(keyFor(layer, organ, form, evidence)));
                    const names = hits.flatMap((cell) => cell?.entries ?? []);
                    return (
                      <div
                        className={`single-body-cell${names.length ? ' is-filled' : ''}`}
                        key={`${organ}/${form}`}
                        title={names.length
                          ? names.map((entry) => `${entry.name} · ${entry.status}`).join('\n')
                          : `${keyFor(layer, organ, form, '*')} — empty`}
                      >
                        {AXES.evidence.map((evidence, index) => (
                          <i key={evidence} style={{ background: hits[index] ? EVIDENCE_COLOR[evidence] : undefined }} />
                        ))}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="single-body-legend">
        {AXES.evidence.map((evidence) => (
          <span key={evidence}><i style={{ background: EVIDENCE_COLOR[evidence] }} />{evidence}</span>
        ))}
        <small>Coordinates are a declared projection of each runtime layer, not inferred truth.</small>
      </div>

      <div className="single-body-controls">
        <button type="button" aria-pressed={view === 'compressed'} onClick={() => setView('compressed')}>COMPRESS</button>
        <button type="button" aria-pressed={view === 'expanded'} onClick={expand} disabled={loading || !compression}>
          {loading ? 'EXPANDING…' : 'EXPAND'}
        </button>
        <span className="single-body-digest">
          digest {compression?.digest ? `${compression.digest.slice(0, 16)}…` : 'UNKNOWN'}
          {expansion ? ' · restored by API' : ' · body read'}
        </span>
      </div>

      {error && <p className="single-body-error" role="status">Expansion refused · {error}</p>}

      <section className="single-body-taproot" aria-label="ΔVRØ taproot record over this body compression">
        <div className="single-body-taproot-head">
          <span className="single-body-label">ΔVRØ TAPROOT · OBSERVE → REMEMBER</span>
          <span className={`single-body-badge single-body-badge-${taprootStatus.toLowerCase()}`}>
            TAPROOT {taprootStatus}
          </span>
        </div>
        {taproot ? (
          <>
            <ol className="single-body-taproot-steps">
              {(taproot.steps ?? []).map((step) => (
                <li key={step.step} data-status={step.status.toLowerCase()} title={step.detail}>
                  <b>{step.step}</b>
                  <span>{step.status}</span>
                  <small>{step.layer} · {step.anchor}</small>
                </li>
              ))}
            </ol>
            <p className="single-body-taproot-note">
              {taproot.halt ? `halt ${taproot.halt}${taproot.reason ? ` · ${taproot.reason}` : ''}` : 'no halt'} · execution{' '}
              {taproot.execution ?? 'NOT_EXECUTED'} · ledgerMutation {String(taproot.ledgerMutation ?? false)} · anchor{' '}
              {taproot.anchorDigest ? `${taproot.anchorDigest.slice(0, 12)}…` : 'none'}
            </p>
            <small className="single-body-taproot-boundary">{taproot.boundary}</small>
            <div className="single-body-taproot-history" aria-label="Anchor digest history observed in this session">
              <span className="single-body-label">ANCHOR DIGEST HISTORY</span>
              {anchorHistory.length ? (
                <ol>
                  {anchorHistory.map((entry, index) => (
                    <li key={`${entry.digest}-${entry.observedAt}`} data-current={index === 0 ? 'true' : 'false'}>
                      <b>{entry.digest.slice(0, 12)}…{entry.digest.slice(-6)}</b>
                      <span>{entry.status}</span>
                      <small>{index === 0 ? 'current' : 'earlier'} · {entry.observedAt.slice(11, 19)}Z</small>
                    </li>
                  ))}
                </ol>
              ) : (
                <small className="single-body-taproot-note">No anchor digest observed yet.</small>
              )}
              <small className="single-body-taproot-history-note">
                Observed while this panel is open · newest first · not stored and not proof.
              </small>
            </div>
          </>
        ) : (
          <p className="single-body-taproot-note">
            No taproot record in this read — the body compression is unattested (UNKNOWN).
          </p>
        )}
      </section>

      <section className="single-body-wave" aria-label="8B omi wave · spirit ⊗ body ⊗ soul">
        <div className="single-body-taproot-head">
          <span className="single-body-label">8B OMI WAVE · SPIRIT ⊗ BODY ⊗ SOUL</span>
          <span className={`single-body-badge single-body-badge-${waveStatus.toLowerCase()}`}>
            WAVE {waveStatus}
          </span>
        </div>
        {wave ? (
          <>
            <div className="single-body-wave-bands" role="img" aria-label={`${wave.filled ?? 0} of ${wave.cells ?? 24} wave cells legible`}>
              {(wave.bands ?? []).map((band) => (
                <div className="single-body-wave-band" key={band.band} title={band.band}>
                  <span>{band.band.slice(0, 3)}</span>
                  {band.cells.map((cell) => (
                    <i key={cell.axis} data-state={cell.state.toLowerCase()} title={`${cell.axis} · ${cell.state} · ${cell.digest.slice(0, 8)}`} />
                  ))}
                </div>
              ))}
            </div>
            <p className="single-body-taproot-note">
              {wave.filled ?? 0}/{wave.cells ?? 24} cells legible · digest {wave.digest ? `${wave.digest.slice(0, 12)}…` : 'UNKNOWN'}
            </p>
            <ul className="single-body-wave-axes">
              {(wave.axes ?? []).map((axis) => (
                <li key={axis.id} data-state={axis.state.toLowerCase()}>
                  <b>{axis.name}</b>
                  <span>{axis.state}</span>
                  <small>{axis.detail ?? axis.source ?? 'no read'}</small>
                </li>
              ))}
            </ul>
            <p className="single-body-taproot-note">
              ∂Soul/∂t{' '}
              {soulDelta === null
                ? 'not observed — this read carries no time series'
                : soulDelta < 0
                  ? `${soulDelta} · decreasing`
                  : `${soulDelta} · non-decreasing`}
            </p>
            {waveTaproot ? (
              <p className="single-body-taproot-note">
                wave record {waveTaproot.status}
                {waveTaproot.halt ? ` · halt ${waveTaproot.halt}` : ' · no halt'} · execution{' '}
                {waveTaproot.execution ?? 'NOT_EXECUTED'} · anchor{' '}
                {waveTaproot.anchorDigest ? `${waveTaproot.anchorDigest.slice(0, 12)}…` : 'none'}
              </p>
            ) : (
              <p className="single-body-taproot-note">
                No taproot record in this wave — the wave is unattested (UNKNOWN).
              </p>
            )}
            <small className="single-body-taproot-boundary">{wave.boundary}</small>
          </>
        ) : (
          <p className="single-body-taproot-note">
            No wave in this read — the spirit ⊗ body ⊗ soul compression is unattested (UNKNOWN).
          </p>
        )}
      </section>

      {view === 'compressed' ? (
        <div className="single-body-cells">
          {cells.map((cell) => (
            <div className="single-body-chip" key={cell.key}>
              <b>{cell.key}</b>
              <span>{cell.entries.map((entry) => entry.status).join(' · ')}</span>
              <small>{cell.digest.slice(0, 8)}</small>
            </div>
          ))}
          {!cells.length && <small className="single-body-empty">No compressed body observed — the API has not answered yet.</small>}
        </div>
      ) : (
        <ol className="single-body-records">
          {shown.map((entry, index) => (
            <li key={`${entry.id}-${index}`}>
              <b>{entry.name}</b>
              <span>{entry.status}</span>
              <small>{entry.source}</small>
            </li>
          ))}
          {!shown.length && <li className="single-body-empty">Nothing expanded yet — select EXPAND.</li>}
        </ol>
      )}
    </section>
  );
}
