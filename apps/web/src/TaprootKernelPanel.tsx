import { useEffect, useState } from 'react';
import './TaprootKernelPanel.css';

/**
 * ΔVRØ Taproot Kernel — the five-step loop, mirrored from the API.
 *
 *   OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER
 *
 * The panel shows the law the API serves (anchors, layers, order, self-check)
 * and lets one record be attested by hand. The digest is computed in the
 * browser and recomputed by the API; a mismatch comes back DIVERGENT. Nothing
 * here executes anything: the kernel's own `execution` stays NOT_EXECUTED.
 */

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

type Verdict = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

type Anchor = { id: string; name: string; gloss: string; rule: string };
type Layer = { id: string; name: string; role: string };
type StepOrder = { step: string; layer: string; anchor: string };
type SelfCheckCase = { id: string; expected: Verdict; observed: Verdict; halt: string | null; matches: boolean };

type KernelLaw = {
  notation: string;
  entity: string;
  status: Verdict;
  order: StepOrder[];
  anchors: Anchor[];
  layers: Layer[];
  verdicts: Verdict[];
  selfCheck: { status: Verdict; cases: SelfCheckCase[] };
  execution: string;
  ledgerMutation: boolean;
  boundary: string;
};

type StepRecord = { step: string; layer: string; anchor: string; status: Verdict; detail: string };

type RecordVerdict = {
  status: Verdict;
  steps: StepRecord[];
  halt: string | null;
  reason: string | null;
  meaning: { symbols: string[]; authority: string; note: string };
  execution: string;
  anchorDigest: string | null;
  boundary: string;
};

const SAMPLE_CLAIM = 'The taproot kernel attests a record';
const SAMPLE_OBSERVED = 'the gate recomputed the digest and met the declared expectation';

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function TaprootKernelPanel() {
  const [law, setLaw] = useState<KernelLaw | null>(null);
  const [lawError, setLawError] = useState<string | null>(null);

  const [claim, setClaim] = useState(SAMPLE_CLAIM);
  const [observed, setObserved] = useState(SAMPLE_OBSERVED);
  const [granted, setGranted] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [symbol, setSymbol] = useState('omi');

  const [record, setRecord] = useState<RecordVerdict | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/v1/taproot/kernel`)
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled) return;
        if (!payload?.order) throw new Error(payload?.error || 'kernel law unavailable');
        setLaw(payload as KernelLaw);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLawError(error instanceof Error ? error.message : 'kernel law unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const attest = async () => {
    setRunning(true);
    setRecordError(null);
    try {
      const payload = {
        claim,
        observation: { source: 'taproot-panel', detail: 'entered in the surface by hand', epistemic: 'FACT' },
        observed,
        evidence: { kind: 'digest', digest: await sha256Hex(observed) },
        authority: { granted, required: 'READ_ONLY' },
        action: { declared: 'attest this record' },
        symbols: symbol.trim() ? [symbol.trim()] : [],
      };
      const response = await fetch(`${API_BASE_URL}/v1/taproot/kernel`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const verdict = await response.json();
      if (!response.ok || !verdict?.status) {
        throw new Error(verdict?.error || `kernel refused (${response.status})`);
      }
      setRecord(verdict as RecordVerdict);
    } catch (error) {
      setRecord(null);
      setRecordError(error instanceof Error ? error.message : 'kernel unavailable');
    } finally {
      setRunning(false);
    }
  };

  const selfCheck = law?.status ?? 'UNKNOWN';

  return (
    <section className="taproot" aria-label="ΔVRØ taproot kernel · five-step loop">
      <header className="taproot-header">
        <div>
          <span className="taproot-kicker">ΔVRØ TAPROOT KERNEL · {law?.entity ?? 'OCEANICOS Ω∞v'}</span>
          <h3>Reality is final authority</h3>
        </div>
        <span className={`taproot-badge taproot-badge-${selfCheck.toLowerCase()}`} aria-label="Kernel self-check status">
          SELF-CHECK {selfCheck}
        </span>
      </header>

      {lawError && <p className="taproot-error" role="status">Kernel law unavailable · {lawError}</p>}

      <ol className="taproot-chain" aria-label="Taproot loop order">
        {(law?.order ?? []).map((entry, index) => (
          <li key={entry.step}>
            <b>{index + 1}. {entry.step}</b>
            <span>{entry.layer}</span>
            <small>{entry.anchor}</small>
          </li>
        ))}
        {!law?.order?.length && <li className="taproot-empty">No loop observed — the API has not answered yet.</li>}
      </ol>

      <div className="taproot-anchors">
        {(law?.anchors ?? []).map((anchor) => (
          <article className="taproot-anchor" key={anchor.id}>
            <b>{anchor.name}</b>
            <span>{anchor.gloss}</span>
            <small>{anchor.rule}</small>
          </article>
        ))}
      </div>

      <div className="taproot-layers">
        {(law?.layers ?? []).map((layer) => (
          <div className="taproot-layer" key={layer.id}>
            <b>{layer.id}</b>
            <span>{layer.name}</span>
            <small>{layer.role}</small>
          </div>
        ))}
      </div>

      <div className="taproot-self-check">
        <span className="taproot-label">SELF-CHECK · {law?.selfCheck?.status ?? 'UNKNOWN'}</span>
        <ul>
          {(law?.selfCheck?.cases ?? []).map((entry) => (
            <li key={entry.id} className={entry.matches ? 'is-match' : 'is-miss'}>
              <b>{entry.id}</b>
              <span>{entry.observed}</span>
              <small>expected {entry.expected}{entry.halt ? ` · halted at ${entry.halt}` : ''}</small>
            </li>
          ))}
          {!law?.selfCheck?.cases?.length && <li className="taproot-empty">No fixtures observed yet.</li>}
        </ul>
      </div>

      <div className="taproot-attest">
        <span className="taproot-label">ATTEST ONE RECORD</span>
        <label>
          <span>claim</span>
          <input value={claim} onChange={(event) => setClaim(event.target.value)} />
        </label>
        <label>
          <span>observed</span>
          <textarea value={observed} onChange={(event) => setObserved(event.target.value)} rows={2} />
        </label>
        <label>
          <span>authority granted</span>
          <select value={granted} onChange={(event) => setGranted(event.target.value as 'READ_ONLY' | 'AUTONOMOUS')}>
            <option value="READ_ONLY">READ_ONLY</option>
            <option value="AUTONOMOUS">AUTONOMOUS</option>
          </select>
        </label>
        <label>
          <span>symbol (creative meaning only)</span>
          <input value={symbol} onChange={(event) => setSymbol(event.target.value)} />
        </label>
        <button type="button" onClick={attest} disabled={running || !claim.trim() || !observed.trim()}>
          {running ? 'ATTESTING…' : 'ATTEST RECORD'}
        </button>
      </div>

      {recordError && <p className="taproot-error" role="status">Record refused · {recordError}</p>}

      {record && (
        <div className="taproot-record">
          <div className="taproot-record-head">
            <b className={`taproot-verdict taproot-verdict-${record.status.toLowerCase()}`}>{record.status}</b>
            <span>
              execution {record.execution}
              {record.halt ? ` · halted at ${record.halt} (${record.reason})` : ''}
            </span>
          </div>
          <ol className="taproot-steps">
            {record.steps.map((step) => (
              <li key={step.step} className={`taproot-step taproot-step-${step.status.toLowerCase()}`}>
                <b>{step.step}</b>
                <span>{step.layer} · {step.anchor}</span>
                <small>{step.status} — {step.detail}</small>
              </li>
            ))}
          </ol>
          <p className="taproot-meaning">
            symbols kept as {record.meaning.authority.toLowerCase().replace('_', ' ')}
            {record.meaning.symbols.length ? `: ${record.meaning.symbols.join(', ')}` : ' — none supplied'}
          </p>
          <p className="taproot-digest">
            anchor {record.anchorDigest ? `${record.anchorDigest.slice(0, 16)}…` : 'UNKNOWN'}
          </p>
          <p className="taproot-boundary">{record.boundary}</p>
        </div>
      )}
    </section>
  );
}
