import React, { useCallback, useEffect, useState } from 'react';

// Same browser-facing default as App: /api is proxied to the API by Vite.
const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type HouseExpansionEntry = {
  index: number;
  id: string;
  path: string;
  role: string;
  observed: string;
};

type HouseExpansion = {
  status?: string;
  entries?: HouseExpansionEntry[];
  digestMatches?: boolean;
};

type HouseCompression = {
  status?: string;
  remembered?: number;
  reconciliation?: string | null;
  compression?: unknown;
  halt?: { verdict: string; path: string; reason: string } | null;
  upgrade?: {
    execution: string;
    authority: string;
    selected: { id: string; kind: string; evidenceHash: string } | null;
    reason: string;
  };
};

/**
 * ∆VRØ HOUSE compression readout — what the upgrade asks.
 *
 * Reads GET /v1/ecosystem/equation/house: the server observes the house ring
 * from disk, compresses it, and names at most one unexecuted upgrade candidate.
 * EXPAND HOUSE posts the compressed body to POST /v1/ecosystem/equation/expand
 * and lists the restored records. Compression is not permission; nothing here
 * executes or upgrades.
 */
export function HouseUpgradePanel() {
  const [house, setHouse] = useState<HouseCompression | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expansion, setExpansion] = useState<HouseExpansion | null>(null);
  const [expanding, setExpanding] = useState(false);
  const [expandError, setExpandError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/equation/house`);
      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.issues?.[0]?.message || `house compression unavailable (${response.status})`);
      }
      setHouse(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'house compression unavailable');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const expand = async () => {
    if (!house?.compression) return;
    setExpanding(true);
    setExpandError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/v1/ecosystem/equation/expand`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ compression: house.compression }),
      });
      const payload = await response.json();
      if (!response.ok || payload?.status !== 'EXPANDED') {
        throw new Error(payload?.issues?.[0]?.message || `expansion refused (${response.status})`);
      }
      setExpansion(payload);
    } catch (err) {
      setExpansion(null);
      setExpandError(err instanceof Error ? err.message : 'expansion unavailable');
    } finally {
      setExpanding(false);
    }
  };

  const upgrade = house?.upgrade;
  const selected = upgrade?.selected ?? null;
  const restored = expansion?.entries ?? [];

  return (
    <section className="ecosystem-body-strip" aria-label="∆VRØ HOUSE compression upgrade">
      <div className="ecosystem-body-heading">
        <span>∆VRØ HOUSE COMPRESSION · {house?.status ?? (error ? 'UNKNOWN' : 'OBSERVING')}</span>
        <strong>{house?.reconciliation ?? 'UNKNOWN'}</strong>
      </div>
      <div className="ecosystem-body-layers">
        <span><b>remembered</b> {house?.remembered ?? 0}</span>
        <span><b>upgrade asks</b> {selected ? `${selected.kind} · ${selected.id}` : 'none'}</span>
        <span><b>execution</b> {upgrade?.execution ?? 'NOT_EXECUTED'}</span>
      </div>
      <small>
        {error
          ? `House compression unavailable — ${error}`
          : selected
            ? `${upgrade?.reason ?? 'Review the verified memory.'} · compression-is-not-permission`
            : house?.halt
              ? `HALTED ${house.halt.verdict} · ${house.halt.path} · ${house.halt.reason}`
              : 'Waiting for the API to observe the house ring.'}
      </small>
      <div className="single-body-controls">
        <button type="button" onClick={expand} disabled={expanding || !house?.compression}>
          {expanding ? 'EXPANDING…' : 'EXPAND HOUSE'}
        </button>
        <span className="single-body-digest">
          {expansion
            ? `EXPANDED · ${restored.length} records · digest ${expansion.digestMatches ? 'MATCHES' : 'MISMATCH'}`
            : 'compression → expansion is a local round trip only'}
        </span>
      </div>
      {expandError && <p className="single-body-error" role="status">House expansion refused · {expandError}</p>}
      {restored.length > 0 && (
        <ol className="single-body-records" aria-label="Restored house records">
          {restored.map((entry) => (
            <li key={`${entry.id}-${entry.index}`}>
              <b>{entry.path}</b>
              <span>{entry.role}</span>
              <small>{entry.observed.slice(0, 12)}</small>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
