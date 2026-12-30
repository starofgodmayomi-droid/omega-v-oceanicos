import React, { useCallback, useEffect, useState } from 'react';

// Same browser-facing default as App: /api is proxied to the API by Vite.
const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type HouseCompression = {
  status?: string;
  remembered?: number;
  reconciliation?: string | null;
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
 * Compression is not permission; nothing here executes or upgrades.
 */
export function HouseUpgradePanel() {
  const [house, setHouse] = useState<HouseCompression | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const upgrade = house?.upgrade;
  const selected = upgrade?.selected ?? null;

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
    </section>
  );
}
