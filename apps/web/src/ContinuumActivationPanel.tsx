import React, { useCallback, useEffect, useRef, useState } from 'react';
import { theme, humanStatus } from './oceanicosTheme';
import { isAbortError, readProbeJsonPayload } from './probe-response';

type ContinuumLayer = {
  layer: number;
  symbol: string;
  name: string;
  status: string;
  detail: string;
};

type ContinuumActivationPayload = {
  success?: boolean;
  status?: string;
  overallStatus?: string;
  activationDigest?: string;
  equation?: string;
  law?: string;
  davInvariants?: {
    n4: number | null;
    n6: number | null;
    n8: number | null;
  };
  ledger?: {
    count: number;
    status: string;
    integrity?: string;
    reason?: string | null;
  };
  layers?: ContinuumLayer[];
  timestamp?: string;
};

function statusColor(status: string | undefined): string {
  if (status === 'VERIFIED') return theme.verified;
  if (status === 'DIVERGENT') return theme.divergent;
  return theme.warning;
}

async function fetchContinuumActivation(signal?: AbortSignal): Promise<ContinuumActivationPayload> {
  const response = await fetch('/api/v1/continuum/activation', signal ? { signal } : undefined);
  const { data: payload, parseError } = await readProbeJsonPayload<ContinuumActivationPayload>(response);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (parseError) throw parseError;
  if (!payload || !Array.isArray(payload.layers)) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (payload.status === 'VERIFIED' && payload.ledger?.integrity !== 'verified-receipt-schema') {
    throw new Error('VERIFIED continuum telemetry lacks verified ledger integrity');
  }
  return payload;
}

/**
 * Live 5-Layer SAOS Continuum Activation telemetry card.
 * Queries GET /api/v1/continuum/activation and renders observed layer status,
 * DAV N=4/6/8 checksums, ledger count, and SHA-256 activation digest.
 */
export function ContinuumActivationPanel() {
  const [data, setData] = useState<ContinuumActivationPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    try {
      const payload = await fetchContinuumActivation(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;
      setData(payload);
      setError(null);
    } catch (cause) {
      if (!mountedRef.current || controller.signal.aborted || isAbortError(cause)) return;
      setData(null);
      setError(cause instanceof Error ? cause.message : 'continuum telemetry unavailable');
    } finally {
      if (mountedRef.current && controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [refresh]);

  const overallStatus = data?.status ?? data?.overallStatus ?? 'UNKNOWN';
  const badgeColor = statusColor(overallStatus);

  return (
    <section
      aria-label="Continuum activation telemetry"
      style={{
        padding: '16px',
        marginTop: '16px',
        border: '1px solid ' + theme.border,
        borderRadius: theme.radiusSmall,
        background: theme.surfaceDeep,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <span className="whole-ecosystem-label">5-LAYER SAOS CONTINUUM · LIVE ACTIVATION</span>
          <h3 style={{ margin: '4px 0', color: theme.text }}>Δ → Ψ → Θ → Σ → Ω → 1</h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            style={{
              padding: '4px 10px',
              borderRadius: theme.radiusPill,
              border: '1px solid ' + theme.border,
              background: 'transparent',
              color: theme.text,
              fontSize: '11px',
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading ? 'REFRESHING…' : 'REFRESH CONTINUUM'}
          </button>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: theme.radiusPill,
              border: '1px solid ' + badgeColor + '55',
              color: badgeColor,
              background: badgeColor + '12',
              fontSize: '11px',
              fontWeight: 700,
            }}
          >
            {overallStatus}
          </span>
        </div>
      </div>

      {data?.equation && (
        <p style={{ color: theme.textMuted, fontSize: '11px', fontFamily: theme.fontMono, margin: '8px 0 4px', wordBreak: 'break-word' }}>
          {data.equation}
        </p>
      )}
      {data?.law && (
        <p style={{ color: theme.textDim, fontSize: '11px', margin: '0 0 12px' }}>
          {data.law}
        </p>
      )}

      {error && !data ? (
        <div style={{ color: theme.warning, fontSize: '12px', marginTop: '8px' }}>
          UNKNOWN · {error}
        </div>
      ) : !data ? (
        <div style={{ color: theme.textDim, fontSize: '12px', marginTop: '8px' }}>
          UNKNOWN · awaiting continuum activation observation
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', marginTop: '10px' }}>
            <div style={{ padding: '8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}>
              <span style={{ display: 'block', fontSize: '10px', color: theme.textDim }}>DAV INVARIANTS (N=4/6/8)</span>
              <strong style={{ fontSize: '12px', fontFamily: theme.fontMono, color: theme.text }}>
                {data.davInvariants ? `${data.davInvariants.n4 ?? '—'} / ${data.davInvariants.n6 ?? '—'} / ${data.davInvariants.n8 ?? '—'}` : '—'}
              </strong>
            </div>
            <div style={{ padding: '8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}>
              <span style={{ display: 'block', fontSize: '10px', color: theme.textDim }}>KAI LEDGER</span>
              <strong style={{ fontSize: '12px', fontFamily: theme.fontMono, color: theme.text }}>
                {data.ledger ? `${data.ledger.count} receipts (${data.ledger.status})` : 'UNKNOWN'}
              </strong>
              {data.ledger?.integrity && (
                <span style={{ display: 'block', marginTop: '4px', fontSize: '10px', color: data.ledger.integrity === 'verified-receipt-schema' ? theme.verified : theme.warning }}>
                  {data.ledger.integrity === 'verified-receipt-schema' ? 'receipt schema verified' : `integrity unknown${data.ledger.reason ? ` · ${data.ledger.reason}` : ''}`}
                </span>
              )}
            </div>
            <div style={{ padding: '8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}>
              <span style={{ display: 'block', fontSize: '10px', color: theme.textDim }}>ACTIVATION DIGEST</span>
              <strong style={{ fontSize: '12px', fontFamily: theme.fontMono, color: theme.text }}>
                {data.activationDigest ? `${data.activationDigest.slice(0, 16)}…` : '—'}
              </strong>
            </div>
          </div>

          <div style={{ marginTop: '12px', display: 'grid', gap: '6px' }}>
            {(data.layers ?? []).map((layer) => {
              const lColor = statusColor(layer.status);
              return (
                <div
                  key={layer.layer}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '0.5fr 1.2fr 1.8fr 0.6fr',
                    gap: '8px',
                    alignItems: 'center',
                    padding: '8px',
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radiusSmall,
                  }}
                >
                  <span style={{ fontFamily: theme.fontMono, fontSize: '11px', color: theme.text }}>
                    L{layer.layer} · {layer.symbol}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: theme.text }}>{layer.name}</span>
                  <span style={{ fontSize: '11px', color: theme.textMuted }}>{layer.detail}</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: lColor, textAlign: 'right' }}>
                    {humanStatus(layer.status)}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
