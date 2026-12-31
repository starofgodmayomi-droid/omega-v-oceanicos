import { useCallback, useEffect, useState } from 'react';
import './SpiritBodySoulPanel.css';

/**
 * 8B Omi Wave — Spirit ⊗ Body ⊗ Soul.
 *
 * GET /v1/ecosystem/wave folds the outward ring onto three declared axes and
 * returns one wave digest. EXPAND posts that wave back so the API re-checks each
 * axis and re-reads every path from disk.
 *
 * Evidence boundary: spirit is the written law read as bytes from disk — not a
 * claim of consciousness, spiritual fact, authority or consent. A verified wave
 * is a hash comparison of this checkout; `execution` stays NOT_EXECUTED.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type AxisSummary = {
  axis: 'spirit' | 'body' | 'soul';
  roles: string[];
  declared: number;
  remembered: number;
  status: string;
  digest: string;
};

type WaveRead = {
  status: string;
  ring: number;
  remembered: number;
  digest: string | null;
  axes: AxisSummary[];
  halt: unknown;
  wave?: unknown;
};

type WaveExpansion = {
  status: string;
  entries: number;
  digestMatches?: boolean;
  axes?: Record<string, string>;
  reconciliation?: { status: string; compared: number; issues?: Array<{ message?: string }> };
};

const AXIS_TITLES: Record<AxisSummary['axis'], { title: string; gloss: string }> = {
  spirit: { title: 'SPIRIT', gloss: 'the written law · contract' },
  body: { title: 'BODY', gloss: 'what runs · kernel · api · web · cli' },
  soul: { title: 'SOUL', gloss: 'what remembers · docs · skill · test' },
};

const short = (value?: string | null) => (value ? `${value.slice(0, 12)}…` : 'UNKNOWN');

export function SpiritBodySoulPanel() {
  const [read, setRead] = useState<WaveRead | null>(null);
  const [expansion, setExpansion] = useState<WaveExpansion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const observe = useCallback(async () => {
    setLoading(true);
    setError(null);
    setExpansion(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/wave`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.issues?.[0]?.message || `wave refused (${response.status})`);
      }
      setRead(payload);
    } catch (err) {
      setRead(null);
      setError(err instanceof Error ? err.message : 'wave read unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void observe();
  }, [observe]);

  const expand = async () => {
    const wave = read?.wave;
    if (!wave) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/wave/expand`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wave }),
      });
      const payload = await response.json();
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.issues?.[0]?.message || `expansion refused (${response.status})`);
      }
      setExpansion(payload);
    } catch (err) {
      setExpansion(null);
      setError(err instanceof Error ? err.message : 'expansion unavailable');
    } finally {
      setLoading(false);
    }
  };

  const status = read?.status ?? 'UNKNOWN';
  const reconciliation = expansion?.reconciliation?.status ?? 'UNKNOWN';
  const axes = read?.axes ?? [];

  return (
    <section className="sbsw" aria-label="8B Omi Wave · Spirit ⊗ Body ⊗ Soul">
      <header className="sbsw-header">
        <div>
          <span className="sbsw-kicker">8B OMI WAVE · SPIRIT ⊗ BODY ⊗ SOUL</span>
          <h3>One wave, three axes</h3>
        </div>
        <span className={`sbsw-badge sbsw-badge-${status.toLowerCase()}`}>WAVE {status}</span>
      </header>

      <p className="sbsw-equation" aria-label="Wave equation">
        {read?.ring ?? 0} declared outward paths
        <strong>{read?.remembered ?? 0} remembered</strong>
        <span>reconciliation {reconciliation}</span>
      </p>

      <div className="sbsw-controls">
        <button type="button" onClick={observe} disabled={loading}>
          {loading ? 'READING…' : 'READ FROM DISK'}
        </button>
        <button type="button" onClick={expand} disabled={loading || !read?.wave}>
          EXPAND
        </button>
        <s className="sbsw-digest">wave {short(read?.digest)}</s>
      </div>

      {error && <p className="sbsw-error" role="status">Wave read refused · {error}</p>}

      {expansion && (
        <p className="sbsw-restored" role="status">
          EXPANDED {expansion.entries} records · reconciled{' '}
          {expansion.reconciliation?.status ?? 'UNKNOWN'}
          {typeof expansion.reconciliation?.compared === 'number'
            ? ` · ${expansion.reconciliation.compared} paths re-read`
            : ''}
        </p>
      )}

      <ul className="sbsw-axes">
        {axes.map((axis) => {
          const meta = AXIS_TITLES[axis.axis] ?? { title: axis.axis.toUpperCase(), gloss: '' };
          return (
            <li key={axis.axis} className="sbsw-axis">
              <span className="sbsw-axis-title">{meta.title}</span>
              <small className="sbsw-axis-gloss">{meta.gloss}</small>
              <p className="sbsw-axis-count">
                {axis.remembered}/{axis.declared} remembered
              </p>
              <s className="sbsw-axis-digest">{short(axis.digest)}</s>
              <span className={`sbsw-axis-status sbsw-axis-status-${axis.status.toLowerCase()}`}>
                {axis.status}
              </span>
            </li>
          );
        })}
        {!axes.length && !error && (
          <li className="sbsw-empty">No wave observed — the API has not answered yet.</li>
        )}
      </ul>

      <small className="sbsw-boundary">
        Spirit is the written law read as bytes from disk — not a claim of consciousness,
        authority or consent. A verified wave is a hash comparison of this checkout.
      </small>
    </section>
  );
}
