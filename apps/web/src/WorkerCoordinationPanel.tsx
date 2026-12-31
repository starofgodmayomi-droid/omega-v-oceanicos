import React, { useEffect, useState } from 'react';
import { theme, humanStatus } from './oceanicosTheme';

type Worker = { workerId: string; role?: string; capabilities?: string[]; status?: string; leaseCount?: number; lease?: { leaseId?: string; expiresAt?: string } | null };
type TaprootStep = { step: string; layer: string; anchor: string; status: string; detail: string };
/** The five-step ΔVRØ record the API attests over this same worker lease read. */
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
type WorkersPayload = { success?: boolean; activeWorkers?: Worker[]; taproot?: TaprootRecord | null };
type ObservationState = 'OBSERVED' | 'UNKNOWN' | 'DIVERGENT';

export function WorkerCoordinationPanel() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [taproot, setTaproot] = useState<TaprootRecord | null>(null);
  const [state, setState] = useState<ObservationState>('UNKNOWN');
  const [observedAt, setObservedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const response = await fetch('/api/v1/omega/workers');
        const payload = (await response.json()) as WorkersPayload;
        if (!response.ok || payload.success === false) throw new Error('HTTP ' + response.status);
        if (cancelled) return;
        setWorkers(Array.isArray(payload.activeWorkers) ? payload.activeWorkers : []);
        setTaproot(payload.taproot ?? null);
        setState('OBSERVED');
        setObservedAt(new Date().toISOString());
        setError(null);
      } catch (cause) {
        if (cancelled) return;
        setState('UNKNOWN');
        setTaproot(null);
        setError(cause instanceof Error ? cause.message : 'worker observation unavailable');
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 10000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, []);

  // The coordination read reports leaseCount per instance; it carries no lease rows.
  const leaseCountOf = (worker: Worker) => worker.leaseCount ?? (worker.lease?.leaseId ? 1 : 0);
  const activeLeases = workers.reduce((total, worker) => total + leaseCountOf(worker), 0);
  const taprootStatus = taproot?.status ?? 'UNKNOWN';
  return (
    <section aria-label="Worker coordination observation" style={{ padding: '16px', marginTop: '16px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall, background: theme.surfaceDeep }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
        <div>
          <span className="whole-ecosystem-label">WORKER COORDINATION</span>
          <h3 style={{ margin: '4px 0', color: theme.text }}>ROLE · INSTANCE · LEASE</h3>
        </div>
        <span style={{ padding: '4px 10px', borderRadius: theme.radiusPill, border: '1px solid ' + (state === 'OBSERVED' ? theme.verified : theme.warning) + '55', color: state === 'OBSERVED' ? theme.verified : theme.warning, background: (state === 'OBSERVED' ? theme.verified : theme.warning) + '12', fontSize: '11px', fontWeight: 700 }}>{state}</span>
      </div>
      <p style={{ color: theme.textMuted, fontSize: '12px', margin: '8px 0 14px' }}>Runtime observation only. This surface does not grant authority, execute work, or imply health.</p>
      {error ? <div style={{ color: theme.warning, fontSize: '12px' }}>UNKNOWN · {error}</div> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
          <Metric label="Instances" value={String(workers.length)} />
          <Metric label="Active leases" value={String(activeLeases)} />
          <Metric label="Observation" value={observedAt ? new Date(observedAt).toLocaleTimeString() : '—'} />
        </div>
        <div style={{ marginTop: '12px', display: 'grid', gap: '6px' }}>
          {workers.length === 0 ? <div style={{ color: theme.textDim, fontSize: '12px' }}>No active worker instances observed.</div> : workers.map((worker) => (
            <div key={worker.workerId} style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 0.8fr', gap: '8px', padding: '8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}>
              <span style={{ fontFamily: theme.fontMono, fontSize: '11px', color: theme.text }}>{worker.workerId}</span>
              <span style={{ fontSize: '11px', color: theme.textMuted }}>role: {worker.role ?? 'UNKNOWN'}</span>
              <span style={{ fontSize: '11px', color: leaseCountOf(worker) > 0 ? theme.accent : theme.textDim }}>{leaseCountOf(worker) > 0 ? 'LEASED' : humanStatus(worker.status ?? 'UNKNOWN')}</span>
            </div>
          ))}
        </div>
      </>}
      <section aria-label="ΔVRØ taproot record over this worker lease read" style={{ marginTop: '14px', padding: '10px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
          <span className="whole-ecosystem-label">ΔVRØ TAPROOT · OBSERVE → REMEMBER</span>
          <span style={{ padding: '2px 8px', borderRadius: theme.radiusPill, border: '1px solid ' + (taprootStatus === 'VERIFIED' ? theme.verified : taprootStatus === 'DIVERGENT' ? theme.warning : theme.textDim) + '55', color: taprootStatus === 'VERIFIED' ? theme.verified : taprootStatus === 'DIVERGENT' ? theme.warning : theme.textDim, fontSize: '10px', fontWeight: 700 }}>TAPROOT {taprootStatus}</span>
        </div>
        {taproot ? <>
          <ol style={{ margin: '8px 0 0', paddingLeft: '16px', display: 'grid', gap: '3px' }}>
            {(taproot.steps ?? []).map((step) => (
              <li key={step.step} data-status={step.status.toLowerCase()} style={{ fontSize: '11px', color: theme.textMuted }}>
                <span style={{ fontFamily: theme.fontMono, color: theme.text }}>{step.step}</span> · {step.layer} · {step.anchor} · {step.status}
                <span style={{ color: theme.textDim }}> — {step.detail}</span>
              </li>
            ))}
          </ol>
          <p style={{ color: theme.textMuted, fontSize: '11px', margin: '8px 0 4px' }}>
            {taproot.halt ? `halt ${taproot.halt}${taproot.reason ? ` · ${taproot.reason}` : ''}` : 'no halt'} · execution {taproot.execution ?? 'NOT_EXECUTED'} · ledgerMutation {String(taproot.ledgerMutation ?? false)} · anchor {taproot.anchorDigest ? `${taproot.anchorDigest.slice(0, 12)}…` : 'none'}
          </p>
          <small style={{ color: theme.textDim, fontSize: '10px' }}>{taproot.boundary}</small>
        </> : <p style={{ color: theme.textDim, fontSize: '11px', margin: '8px 0 0' }}>No taproot record in this read — the worker lease read is unattested (UNKNOWN).</p>}
      </section>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div style={{ padding: '8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSmall }}><div style={{ color: theme.textDim, fontSize: '10px' }}>{label}</div><strong style={{ color: theme.text, fontSize: '15px' }}>{value}</strong></div>;
}
