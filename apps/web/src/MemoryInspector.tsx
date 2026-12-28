import { useEffect, useState } from 'react';
import { statusColor } from './oceanicosTheme';

/*
 * KAI memory inspector — `MEMORY != PROOF`.
 *
 * A remembered row keeps the digest, not the text, so a reconciliation has to be
 * handed the preimage again. Every verdict rendered here is the one the API
 * recomputed; nothing is decided on this side, and nothing is executed.
 */

type MemoryRecord = {
  id: string;
  timestamp: string;
  intent: string;
  evidence_hash: string;
  status: string;
  contract_id?: string | null;
};

type MemoryContract = {
  id: string;
  intent: string;
  authority_level: string;
  expected_outcome: string;
};

type ReconcileCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

type ReconcileResult = {
  status: string;
  reason: string | null;
  checks: ReconcileCheck[];
};

export function MemoryInspector({
  apiBaseUrl,
  memoryId,
  onClose,
}: {
  apiBaseUrl: string;
  memoryId: string;
  onClose: () => void;
}) {
  const [record, setRecord] = useState<MemoryRecord | null>(null);
  const [contract, setContract] = useState<MemoryContract | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [preimage, setPreimage] = useState('');
  const [reconciling, setReconciling] = useState(false);
  const [reconciliation, setReconciliation] = useState<ReconcileResult | null>(null);
  const [reconcileError, setReconcileError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRecord(null);
    setContract(null);
    setDetailError(null);
    setReconciliation(null);
    setReconcileError(null);
    setPreimage('');

    void (async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/kai/memory/${encodeURIComponent(memoryId)}`);
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `Memory read failed (${response.status})`);
        }
        if (cancelled) return;
        setRecord(payload?.record ?? null);
        setContract(payload?.contract ?? null);
      } catch (err) {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : 'Memory read failed');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, memoryId]);

  const reconcile = async () => {
    if (reconciling || !record) return;
    setReconciling(true);
    setReconcileError(null);
    try {
      const response = await fetch(
        `${apiBaseUrl}/kai/memory/${encodeURIComponent(memoryId)}/reconcile`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ output: preimage }),
        }
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || `Reconciliation failed (${response.status})`);
      }
      setReconciliation({
        status: typeof payload?.status === 'string' ? payload.status : 'UNKNOWN',
        reason: typeof payload?.reason === 'string' ? payload.reason : null,
        checks: Array.isArray(payload?.checks) ? payload.checks : [],
      });
    } catch (err) {
      setReconcileError(err instanceof Error ? err.message : 'Reconciliation failed');
    } finally {
      setReconciling(false);
    }
  };

  const verdictTone = statusColor(reconciliation?.status ?? record?.status ?? 'UNKNOWN');

  return (
    <section className="ioc-memory-inspector" aria-label="KAI memory inspector">
      <div className="ioc-memory-inspector-header">
        <h3>KAI MEMORY · {memoryId.slice(0, 8)}</h3>
        <button type="button" className="ioc-inspector-close" onClick={onClose}>
          Close
        </button>
      </div>

      {detailError && (
        <p role="alert" className="ioc-memory-error">
          {detailError}
        </p>
      )}

      {record && (
        <dl className="ioc-memory-facts">
          <div>
            <dt>Recorded</dt>
            <dd>{record.timestamp}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd style={{ color: statusColor(record.status) }}>{record.status}</dd>
          </div>
          <div>
            <dt>Intent</dt>
            <dd>{record.intent}</dd>
          </div>
          <div>
            <dt>Digest</dt>
            <dd>{record.evidence_hash}</dd>
          </div>
          <div>
            <dt>Contract</dt>
            <dd>
              {contract
                ? `${contract.authority_level} · ${contract.expected_outcome}`
                : 'none bound to this row'}
            </dd>
          </div>
        </dl>
      )}

      <label className="ioc-memory-preimage">
        <span>Preimage — the output to recompute against the digest</span>
        <textarea
          aria-label="Memory preimage"
          value={preimage}
          onChange={(event) => setPreimage(event.target.value)}
          rows={3}
          placeholder="Paste the output this row remembered…"
        />
      </label>
      <button
        type="button"
        className="ioc-memory-reconcile"
        onClick={() => void reconcile()}
        disabled={reconciling || !record}
      >
        {reconciling ? 'RECONCILING…' : 'Reconcile'}
      </button>

      {reconcileError && (
        <p role="alert" className="ioc-memory-error">
          {reconcileError}
        </p>
      )}

      {reconciliation && (
        <div className="ioc-memory-verdict" data-status={reconciliation.status}>
          <strong style={{ color: verdictTone }}>{reconciliation.status}</strong>
          {reconciliation.reason && <span>{reconciliation.reason}</span>}
          <ul className="ioc-memory-checks">
            {reconciliation.checks.map((check) => (
              <li key={check.id} data-passed={check.passed ? 'true' : 'false'}>
                {check.passed ? '✓' : '✕'} {check.label} · {check.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="ioc-memory-note">
        MEMORY ≠ PROOF · the row keeps the digest, not the text, so a matching preimage only
        reconciles this row. Nothing here is executed or upgraded.
      </p>
    </section>
  );
}
