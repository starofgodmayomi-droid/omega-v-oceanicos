import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractProbeErrorMessage,
  fetchProbeJson,
  isAbortError,
  postProbeJson,
  requestProbeEnvelope,
} from './probe-response';
import './TaprootKernelPanel.css';

/**
 * ΔVRØ Taproot Kernel — the five-step loop, mirrored from the API.
 *
 *   OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER
 *
 * Concurrently probes the read-only Taproot Kernel (`/v1/taproot/kernel`),
 * Cent-Flow digest attestation (`/v1/taproot/cent-flow`), and Òkun Water & Oil
 * compression (`/v1/okun/compress`) with `Promise.allSettled`, preserving
 * `UNKNOWN` / `DIVERGENT` fail-closed. Nothing executes or mutates ledgers.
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

type CentFlowSurface = {
  status: Verdict;
  fileState: string;
  fileSha256: string | null;
  orderExecution: string;
  mt5Compile: string;
  reason: string | null;
};

type WaterOilSurface = {
  status: Verdict;
  waterStatus: string;
  oilStatus: string;
  davChecksumN4: number | null;
  syncWuRedactionVerified: boolean;
  liveGatedFailClosed: boolean;
  filled: number;
  capacity: number;
  lossless: boolean;
  compressionDigest: string | null;
  taprootStatus: Verdict;
  execution: string;
  ledgerMutation: boolean;
  reason: string | null;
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

function asVerdict(value: unknown): Verdict {
  return value === 'VERIFIED' || value === 'DIVERGENT' || value === 'NOT_EXECUTED' ? value : 'UNKNOWN';
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function TaprootKernelPanel() {
  const [law, setLaw] = useState<KernelLaw | null>(null);
  const [lawError, setLawError] = useState<string | null>(null);
  const [centFlow, setCentFlow] = useState<CentFlowSurface | null>(null);
  const [waterOil, setWaterOil] = useState<WaterOilSurface | null>(null);
  const [probing, setProbing] = useState(false);

  const [claim, setClaim] = useState(SAMPLE_CLAIM);
  const [observed, setObserved] = useState(SAMPLE_OBSERVED);
  const [granted, setGranted] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [symbol, setSymbol] = useState('omi');

  const [record, setRecord] = useState<RecordVerdict | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const mountedRef = useRef(true);
  const probeSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const attestAbortRef = useRef<AbortController | null>(null);

  const refreshProbes = useCallback(async () => {
    const seq = ++probeSeqRef.current;
    abortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    abortRef.current = controller;
    const init: RequestInit | undefined = controller ? { signal: controller.signal } : undefined;
    const canCommit = () => mountedRef.current && probeSeqRef.current === seq;

    setProbing(true);
    const [kernelRes, centRes, okunRes] = await Promise.allSettled([
      fetchProbeJson<KernelLaw>(`${API_BASE_URL}/v1/taproot/kernel`, {
        init,
        formatHttpError: (status) => `kernel law unavailable (${status})`,
      }).then((payload) => {
        if (!payload?.order) throw new Error('kernel law unavailable');
        return payload;
      }),
      fetchProbeJson<Record<string, unknown>>(`${API_BASE_URL}/v1/taproot/cent-flow`, {
        init,
        formatHttpError: (status) => `cent-flow unavailable (${status})`,
      }).then((payload) => {
        if (!payload || typeof payload.status !== 'string') {
          throw new Error('cent-flow unavailable');
        }
        return {
          status: asVerdict(payload.status),
          fileState: typeof payload.fileState === 'string' ? payload.fileState : 'UNKNOWN',
          fileSha256: typeof payload.fileSha256 === 'string' ? payload.fileSha256 : null,
          orderExecution: typeof payload.orderExecution === 'string' ? payload.orderExecution : 'NOT_EXECUTED',
          mt5Compile: typeof payload.mt5Compile === 'string' ? payload.mt5Compile : 'NOT_EXECUTED',
          reason: typeof payload.reason === 'string' ? payload.reason : null,
        } satisfies CentFlowSurface;
      }),
      requestProbeEnvelope<Record<string, unknown>>(`${API_BASE_URL}/v1/okun/compress`, init).then(
        ({ ok, status, data: payload, parseError }) => {
          const water = payload?.water as Record<string, unknown> | undefined;
          const oil = payload?.oil as Record<string, unknown> | undefined;
          const hasCompressionShape = Boolean(
            payload && typeof payload.status === 'string' && water && oil,
          );
          if (!hasCompressionShape) {
            if (!ok) {
              const message =
                extractProbeErrorMessage(payload) || `water/oil compression unavailable (${status})`;
              throw new Error(message);
            }
            if (parseError) throw parseError;
            throw new Error('water/oil compression unavailable');
          }
          const rawVerdict = asVerdict(payload!.status);
          const resolvedStatus: Verdict = !ok && rawVerdict === 'VERIFIED' ? 'UNKNOWN' : rawVerdict;
          const security = payload!.security as Record<string, unknown> | undefined;
          const projection360 = payload!.projection360 as Record<string, unknown> | undefined;
          const roundTrip = projection360?.roundTrip as Record<string, unknown> | undefined;
          const taproot = payload!.taproot as Record<string, unknown> | undefined;
          return {
            status: resolvedStatus,
            waterStatus: typeof water!.status === 'string' ? water!.status : 'UNKNOWN',
            oilStatus: typeof oil!.status === 'string' ? oil!.status : 'UNKNOWN',
            davChecksumN4: typeof payload!.davChecksumN4 === 'number' ? payload!.davChecksumN4 : null,
            syncWuRedactionVerified: security?.syncWuRedactionVerified === true,
            liveGatedFailClosed: security?.liveGatedFailClosed === true,
            filled: typeof projection360?.filled === 'number' ? projection360.filled : 0,
            capacity: typeof projection360?.capacity === 'number' ? projection360.capacity : 256,
            lossless: roundTrip?.lossless === true,
            compressionDigest: typeof payload!.compressionDigest === 'string' ? payload!.compressionDigest : null,
            taprootStatus: asVerdict(taproot?.status),
            execution: typeof payload!.execution === 'string' ? payload!.execution : 'NOT_EXECUTED',
            ledgerMutation: payload!.ledgerMutation === true,
            reason: typeof payload!.reason === 'string' ? payload!.reason : null,
          } satisfies WaterOilSurface;
        },
      ),
    ]);

    if (!canCommit()) return;

    if (kernelRes.status === 'fulfilled') {
      setLaw(kernelRes.value);
      setLawError(null);
    } else {
      setLawError(kernelRes.reason instanceof Error ? kernelRes.reason.message : 'kernel law unavailable');
    }

    if (centRes.status === 'fulfilled') {
      setCentFlow(centRes.value);
    } else {
      setCentFlow({
        status: 'UNKNOWN',
        fileState: 'UNKNOWN',
        fileSha256: null,
        orderExecution: 'NOT_EXECUTED',
        mt5Compile: 'NOT_EXECUTED',
        reason: centRes.reason instanceof Error ? centRes.reason.message : 'cent-flow unavailable',
      });
    }

    if (okunRes.status === 'fulfilled') {
      setWaterOil(okunRes.value);
    } else {
      setWaterOil({
        status: 'UNKNOWN',
        waterStatus: 'UNKNOWN',
        oilStatus: 'UNKNOWN',
        davChecksumN4: null,
        syncWuRedactionVerified: false,
        liveGatedFailClosed: false,
        filled: 0,
        capacity: 256,
        lossless: false,
        compressionDigest: null,
        taprootStatus: 'UNKNOWN',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        reason: okunRes.reason instanceof Error ? okunRes.reason.message : 'water/oil compression unavailable',
      });
    }

    setProbing(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refreshProbes();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      attestAbortRef.current?.abort();
    };
  }, [refreshProbes]);

  const attest = async () => {
    attestAbortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    attestAbortRef.current = controller;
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
      const verdict = await postProbeJson<RecordVerdict>(`${API_BASE_URL}/v1/taproot/kernel`, payload, {
        signal: controller?.signal,
        formatHttpError: (status) => `kernel refused (${status})`,
      });
      if (!mountedRef.current) return;
      if (!verdict?.status) {
        throw new Error('kernel refused (empty response)');
      }
      setRecord(verdict);
    } catch (error) {
      if (isAbortError(error) || !mountedRef.current) return;
      setRecord(null);
      setRecordError(error instanceof Error ? error.message : 'kernel unavailable');
    } finally {
      if (mountedRef.current) setRunning(false);
    }
  };

  const selfCheck = law?.status ?? 'UNKNOWN';
  const centStatus = centFlow?.status ?? 'UNKNOWN';
  const waterOilStatus = waterOil?.status ?? 'UNKNOWN';

  return (
    <section className="taproot" aria-label="ΔVRØ taproot kernel · five-step loop">
      <header className="taproot-header">
        <div>
          <span className="taproot-kicker">ΔVRØ TAPROOT KERNEL · {law?.entity ?? 'OCEANICOS Ω∞v'}</span>
          <h3>Reality is final authority</h3>
        </div>
        <div className="taproot-header-actions">
          <button
            type="button"
            className="taproot-refresh"
            onClick={() => void refreshProbes()}
            disabled={probing}
          >
            {probing ? 'PROBING…' : 'REFRESH PROBES'}
          </button>
          <span className={`taproot-badge taproot-badge-${selfCheck.toLowerCase()}`} aria-label="Kernel self-check status">
            SELF-CHECK {selfCheck}
          </span>
        </div>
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

      <div className="taproot-surfaces">
        <article className="taproot-surface" aria-label="Water and oil compression summary">
          <div className="taproot-surface-head">
            <span className="taproot-label">ÒKUN WATER &amp; OIL COMPRESSION</span>
            <span className={`taproot-badge taproot-badge-${waterOilStatus.toLowerCase()}`}>
              {waterOilStatus}
            </span>
          </div>
          {waterOil?.reason ? (
            <small className="taproot-surface-meta">
              {waterOil.reason} · execution {waterOil.execution} · ledgerMutation {String(waterOil.ledgerMutation)}
            </small>
          ) : (
            <small className="taproot-surface-meta">
              water={waterOil?.waterStatus ?? 'UNKNOWN'} · oil={waterOil?.oilStatus ?? 'UNKNOWN'} · DAV N=4={waterOil?.davChecksumN4 ?? '—'} ·{' '}
              Sync.Wu={String(Boolean(waterOil?.syncWuRedactionVerified))} · Àṣẹ={String(Boolean(waterOil?.liveGatedFailClosed))} ·{' '}
              4⁴ {waterOil?.filled ?? 0}/{waterOil?.capacity ?? 256} (lossless={String(Boolean(waterOil?.lossless))}) ·{' '}
              taproot {waterOil?.taprootStatus ?? 'UNKNOWN'} · execution {waterOil?.execution ?? 'NOT_EXECUTED'} · ledgerMutation {String(Boolean(waterOil?.ledgerMutation))}
              {waterOil?.compressionDigest ? ` · ${waterOil.compressionDigest.slice(0, 12)}…` : ''}
            </small>
          )}
        </article>

        <article className="taproot-surface" aria-label="Cent-flow source attestation">
          <div className="taproot-surface-head">
            <span className="taproot-label">DELTA-VRØ CENT-FLOW SOURCE</span>
            <span className={`taproot-badge taproot-badge-${centStatus.toLowerCase()}`}>
              {centStatus}
            </span>
          </div>
          <small className="taproot-surface-meta">
            file={centFlow?.fileState ?? 'UNKNOWN'} · orderExecution={centFlow?.orderExecution ?? 'NOT_EXECUTED'} ·{' '}
            mt5Compile={centFlow?.mt5Compile ?? 'NOT_EXECUTED'}
            {centFlow?.fileSha256 ? ` · sha256 ${centFlow.fileSha256.slice(0, 12)}…` : ''}
            {centFlow?.reason ? ` · ${centFlow.reason}` : ''}
          </small>
        </article>
      </div>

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
