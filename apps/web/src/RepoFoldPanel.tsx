import React, { useCallback, useEffect, useState } from 'react';

/**
 * Ω∞v Repo Fold — the declared outward ring, read from this checkout.
 *
 * Same observation as `pnpm compress:repo`: every ring path is read, folded,
 * expanded and reconciled, and a fully verified fold names one review
 * candidate. The candidate is never executed here; `execution` stays
 * NOT_EXECUTED and this panel only displays what the API observed.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type Outward = { path: string; role: string; hash: string };

type RepoFold = {
  success: boolean;
  root: string;
  ring: number;
  status: string;
  digest: string | null;
  remembered: number;
  reconciliation: string | null;
  halt: { verdict?: string; path?: string } | null;
  upgrade: {
    execution: string;
    selected: { id: string; kind: string; evidenceHash: string } | null;
    reason: string;
  };
  outward: Outward[];
  evidenceBoundary: string;
  evaluatedAt: string;
};

export function RepoFoldPanel() {
  const [fold, setFold] = useState<RepoFold | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const foldRepo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/equation/repo`);
      const text = await response.text();
      const payload = text ? JSON.parse(text) : null;
      if (!response.ok) throw new Error(payload?.error || `HTTP ${response.status}`);
      setFold(payload);
    } catch (err) {
      setFold(null);
      setError(err instanceof Error ? err.message : 'repo fold unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void foldRepo(); }, [foldRepo]);

  const candidate = fold?.upgrade?.selected ?? null;
  const reconciliation = fold?.reconciliation ?? 'UNKNOWN';

  return (
    <section className="single-body" aria-label="Ω∞v repo fold · declared outward ring">
      <header className="single-body-header">
        <div>
          <span className="single-body-kicker">Ω∞v REPO FOLD · OUTWARD RING</span>
          <h3>{fold ? `${fold.ring} surfaces · one candidate` : 'Declared outward ring'}</h3>
        </div>
        <span className={`single-body-badge single-body-badge-${reconciliation.toLowerCase()}`}>
          RECONCILIATION {reconciliation}
        </span>
      </header>

      {error && <p className="single-body-empty">fold unavailable · {error}</p>}

      {!error && !fold && <p className="single-body-empty">{loading ? 'reading the ring…' : 'no fold yet'}</p>}

      {fold && (
        <>
          <p className="single-body-equation">
            <strong>{candidate ? candidate.id : 'NO CANDIDATE'}</strong>
            <span>
              {fold.status} · {candidate ? candidate.kind : 'nothing selected'} · {fold.remembered} remembered · digest{' '}
              {(fold.digest ?? '').slice(0, 16) || '—'}…
            </span>
            <span>{fold.upgrade?.execution ?? 'NOT_EXECUTED'} · compression is not permission</span>
          </p>

          <ul className="single-body-records">
            {fold.outward.map((entry) => (
              <li key={entry.path}>
                <b>{entry.path}</b>
                <span>{entry.role}</span>
                <small>{entry.hash.slice(0, 12)}…</small>
              </li>
            ))}
          </ul>

          <button type="button" className="single-body-badge" onClick={() => void foldRepo()} disabled={loading}>
            {loading ? 'FOLDING…' : 'FOLD AGAIN'}
          </button>
          <small className="single-body-empty">{fold.evidenceBoundary}</small>
        </>
      )}
    </section>
  );
}
