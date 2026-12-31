import { useCallback, useEffect, useState } from 'react';
import './RepoRingPanel.css';

/**
 * Ω∞v whole-repository ring — the outward ring read from disk asynchronously.
 *
 * GET /v1/ecosystem/repo awaits a read of each declared outward path, folds the
 * hashes into one body and reconciles the expansion against the same disk.
 * EXPAND sends that body back so the API restores the records and re-reads them.
 *
 * Evidence boundary: a VERIFIED reconciliation is a hash comparison of this
 * checkout. It is not a deploy, a merge or permission to upgrade, and
 * `upgrade.execution` stays NOT_EXECUTED.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type MemoryEntry = {
  index: number;
  id: string;
  path: string;
  role: string;
  evidence: string;
  hash: string;
};

type CompressedBody = {
  law: string;
  status: string;
  digest: string;
  memory: MemoryEntry[];
  halt: unknown;
};

type RepoRead = {
  status: string;
  ring: number;
  remembered: number;
  digest: string | null;
  halt: unknown;
  reconciliation: string | null;
  compression?: CompressedBody | null;
  issues?: Array<{ message?: string }>;
};

type RepoExpansion = {
  status: string;
  entries: number;
  digestMatches?: boolean;
  reconciliation?: { status: string; compared: number; issues?: Array<{ message?: string }> };
};

const short = (value?: string | null) => (value ? `${value.slice(0, 16)}…` : 'UNKNOWN');

export function RepoRingPanel() {
  const [read, setRead] = useState<RepoRead | null>(null);
  const [expansion, setExpansion] = useState<RepoExpansion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const observe = useCallback(async () => {
    setLoading(true);
    setError(null);
    setExpansion(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/repo`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.issues?.[0]?.message || `read refused (${response.status})`);
      }
      setRead(payload);
    } catch (err) {
      setRead(null);
      setError(err instanceof Error ? err.message : 'repository read unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void observe();
  }, [observe]);

  const expand = async () => {
    const compression = read?.compression;
    if (!compression) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/repo/expand`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ compression }),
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
  const reconciliation = expansion?.reconciliation?.status ?? read?.reconciliation ?? 'UNKNOWN';
  const memory = read?.compression?.memory ?? [];

  return (
    <section className="repo-ring" aria-label="Ω∞v whole repository ring · async disk read">
      <header className="repo-ring-header">
        <div>
          <span className="repo-ring-kicker">Ω∞v WHOLE REPOSITORY RING · ASYNC DISK READ</span>
          <h3>The House reads its own checkout</h3>
        </div>
        <span className={`repo-ring-badge repo-ring-badge-${status.toLowerCase()}`}>FOLD {status}</span>
      </header>

      <p className="repo-ring-equation" aria-label="Ring equation">
        {read?.ring ?? 0} declared outward paths
        <strong>{read?.remembered ?? 0} remembered</strong>
        <span>reconciliation {reconciliation}</span>
      </p>

      <div className="repo-ring-controls">
        <button type="button" onClick={observe} disabled={loading}>
          {loading ? 'READING…' : 'READ FROM DISK'}
        </button>
        <button type="button" onClick={expand} disabled={loading || !read?.compression}>
          EXPAND
        </button>
        <s className="repo-ring-digest">digest {short(read?.digest)}</s>
      </div>

      {error && <p className="repo-ring-error" role="status">Repository read refused · {error}</p>}

      {expansion && (
        <p className="repo-ring-restored" role="status">
          EXPANDED {expansion.entries} records · reconciled {expansion.reconciliation?.status ?? 'UNKNOWN'}
          {typeof expansion.reconciliation?.compared === 'number' ? ` · ${expansion.reconciliation.compared} paths re-read` : ''}
        </p>
      )}

      {read?.halt ? (
        <p className="repo-ring-error" role="status">Fold halted before remembering — no upgrade selected.</p>
      ) : null}

      <ol className="repo-ring-records">
        {memory.map((entry) => (
          <li key={entry.id}>
            <b>{entry.id}</b>
            <span>{entry.role}</span>
            <small>{entry.path}</small>
            <small>{entry.hash.slice(0, 12)}</small>
          </li>
        ))}
        {!memory.length && !error && (
          <li className="repo-ring-empty">No compression body observed — the API has not answered yet.</li>
        )}
      </ol>

      <small className="repo-ring-boundary">
        A verified ring is a hash comparison of this checkout. Nothing was deployed, merged or upgraded.
      </small>
    </section>
  );
}
