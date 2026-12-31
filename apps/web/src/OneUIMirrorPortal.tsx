import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import './OneUIMirrorPortal.css';

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const MAX_INTENT_LENGTH = 240;
const MAX_WAVES = 16;
const VECTOR_LANES = [
  { id: 'V₁', label: 'FLOW', detail: 'Intent surface' },
  { id: 'V₂', label: 'DELTA', detail: 'Finite change' },
  { id: 'V₃', label: 'VECTOR', detail: 'Local projection' },
  { id: 'V₄', label: 'MIRROR', detail: 'Review surface' },
] as const;

type LocalWave = {
  id: string;
  intent: string;
  vectorCount: number;
};

type TaprootMirror =
  | { status: 'CHECKING' }
  | { status: 'UNKNOWN'; detail: string }
  | { status: 'DIVERGENT'; detail: string; declaredHash: string; recomputedHash: string }
  | {
      status: 'VERIFIED';
      kernel: string;
      busMode: 'ASYNC' | 'SYNC';
      busPeer: string;
      activeVector: string;
      hardConstraints: string[];
      stateHash: string;
      nextFiniteAction: string;
      boundary: string;
    };

function vectorCountFor(length: number): number {
  if (length <= 48) return 1;
  if (length <= 96) return 2;
  if (length <= 160) return 3;
  return 4;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseTaprootMirror(payload: unknown): TaprootMirror | null {
  if (
    !isRecord(payload) ||
    payload.success !== true ||
    payload.status !== 'VERIFIED' ||
    payload.execution !== 'NOT_EXECUTED' ||
    payload.ledgerMutation !== false ||
    typeof payload.kernel !== 'string' ||
    typeof payload.active_vector !== 'string' ||
    !payload.active_vector ||
    typeof payload.state_hash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(payload.state_hash) ||
    typeof payload.next_finite_action !== 'string' ||
    !payload.next_finite_action ||
    typeof payload.boundary !== 'string'
  ) {
    return null;
  }

  const bus = payload.bus;
  const hardConstraints = payload.hard_constraints;
  if (
    !isRecord(bus) ||
    (bus.mode !== 'ASYNC' && bus.mode !== 'SYNC') ||
    typeof bus.peer !== 'string' ||
    !Array.isArray(hardConstraints) ||
    !hardConstraints.every((constraint) => typeof constraint === 'string')
  ) {
    return null;
  }

  return {
    status: 'VERIFIED',
    kernel: payload.kernel,
    busMode: bus.mode,
    busPeer: bus.peer,
    activeVector: payload.active_vector,
    hardConstraints,
    stateHash: payload.state_hash,
    nextFiniteAction: payload.next_finite_action,
    boundary: payload.boundary,
  };
}

async function readTaprootState(): Promise<TaprootMirror> {
  const response = await fetch(`${API_BASE_URL}/v1/taproot/state`, {
    method: 'GET',
    headers: { accept: 'application/json' },
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const reason =
      isRecord(payload) && typeof payload.error === 'string'
        ? payload.error
        : `HTTP_${response.status}`;
    // A mismatch the API observed is not the same as a state nobody could read.
    if (response.status === 422 && isRecord(payload) && payload.status === 'DIVERGENT') {
      return {
        status: 'DIVERGENT',
        detail: reason,
        declaredHash: typeof payload.expected_hash === 'string' ? payload.expected_hash : '',
        recomputedHash: typeof payload.observed_hash === 'string' ? payload.observed_hash : '',
      };
    }
    throw new Error(reason);
  }

  const mirror = parseTaprootMirror(payload);
  if (!mirror) throw new Error('TAPROOT_STATE_SCHEMA_INVALID');
  return mirror;
}

export function OneUIMirrorPortal() {
  const [intent, setIntent] = useState('');
  const [waves, setWaves] = useState<LocalWave[]>([]);
  const [taproot, setTaproot] = useState<TaprootMirror>({ status: 'CHECKING' });
  const nextId = useRef(0);
  const taprootRequestId = useRef(0);

  const refreshTaproot = useCallback(async () => {
    const requestId = ++taprootRequestId.current;
    setTaproot({ status: 'CHECKING' });
    try {
      const mirror = await readTaprootState();
      if (requestId === taprootRequestId.current) setTaproot(mirror);
    } catch (error: unknown) {
      if (requestId !== taprootRequestId.current) return;
      setTaproot({
        status: 'UNKNOWN',
        detail: error instanceof Error ? error.message : 'TAPROOT_STATE_UNAVAILABLE',
      });
    }
  }, []);

  useEffect(() => {
    void refreshTaproot();
    return () => {
      taprootRequestId.current += 1;
    };
  }, [refreshTaproot]);

  const submitLocalPreview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const boundedIntent = intent.trim();
    if (!boundedIntent) return;

    nextId.current += 1;
    setWaves((current) =>
      [
        {
          id: `VRØ-${nextId.current}`,
          intent: boundedIntent,
          vectorCount: vectorCountFor(boundedIntent.length),
        },
        ...current,
      ].slice(0, MAX_WAVES)
    );
    setIntent('');
  };

  return (
    <main className="oneui-mirror-portal" aria-label="One UI Mirror-Water local preview">
      <header className="oneui-horizon">
        <div className="oneui-horizon-copy">
          <span className="oneui-kicker">ONE INTENT · LOCAL PREVIEW</span>
          <h1>Mirror-water</h1>
          <p>
            Reflect one seed into up to four bounded preview lanes. The read-only Taproot handoff
            does not prove deployment or authorize execution.
          </p>
          <div className="oneui-boundary" role="status">
            <span>LOCAL UI STATE</span>
            <span>READ-ONLY TAPROOT GET</span>
            <span>NOT EXECUTED</span>
          </div>
        </div>
        <div className="oneui-reflection" aria-hidden="true">
          <span>1</span>
          <span className="oneui-reflection-line" />
          <span className="oneui-reflection-copy">MIRROR, NOT MASTER</span>
        </div>
      </header>

      <div className="oneui-waterline" aria-hidden="true">
        <span>Ø</span>
        <span />
        <span>⚡</span>
      </div>

      <section className="oneui-symmetry" aria-label="11:11 alignment map">
        <div className="oneui-symmetry-heading">
          <div>
            <span className="oneui-kicker">11:11 · EXPECTED ≡ OBSERVED</span>
            <h2>Intent meets reality</h2>
          </div>
          <span className="oneui-symmetry-badge">SYMBOLIC MAP · NOT PROOF</span>
        </div>
        <div className="oneui-symmetry-grid">
          <article className="oneui-pillar">
            <span className="oneui-pillar-kicker">LEFT 11 · EXPECTED</span>
            <h3>Intent + root</h3>
            <div className="oneui-pillar-row">
              <span>Human intent</span>
              <strong>USER-STATED</strong>
            </div>
            <div className="oneui-pillar-row">
              <span>Ete / Taproot</span>
              <strong>
                {taproot.status === 'CHECKING'
                  ? 'CHECKING'
                  : taproot.status === 'VERIFIED'
                    ? 'VERIFIED · LOCAL HANDOFF'
                    : `${taproot.status} · ${taproot.detail}`}
              </strong>
            </div>
          </article>
          <div className="oneui-symmetry-horizon" aria-label="Mirror-water · local preview only">
            <span aria-hidden="true">:</span>
            <strong>MIRROR-WATER</strong>
            <small>LOCAL PREVIEW · NOT EXECUTED</small>
          </div>
          <article className="oneui-pillar oneui-pillar-observed">
            <span className="oneui-pillar-kicker">RIGHT 11 · OBSERVED</span>
            <h3>Proof + canopy</h3>
            <div className="oneui-pillar-row">
              <span>Σ proof</span>
              <strong>UNKNOWN · NO RECEIPT</strong>
            </div>
            <div className="oneui-pillar-row">
              <span>Canopy runtime</span>
              <strong>UNKNOWN · NOT OBSERVED</strong>
            </div>
          </article>
        </div>
        <section className="oneui-taproot-mirror" aria-label="Taproot read-only mirror">
          <div className="oneui-taproot-heading">
            <div>
              <span className="oneui-pillar-kicker">TAPROOT · READ-ONLY MIRROR</span>
              <h3>Omi vector handoff</h3>
            </div>
            <div className="oneui-taproot-actions">
              <button
                type="button"
                className="oneui-taproot-refresh"
                aria-label="Refresh Taproot handoff"
                onClick={() => void refreshTaproot()}
                disabled={taproot.status === 'CHECKING'}
              >
                REFRESH
              </button>
              <span
                className={`oneui-taproot-status oneui-taproot-status-${taproot.status.toLowerCase()}`}
                role="status"
                aria-live="polite"
              >
                {taproot.status}
              </span>
            </div>
          </div>
          {taproot.status === 'VERIFIED' ? (
            <>
              <div className="oneui-taproot-grid">
                <div className="oneui-taproot-cell">
                  <span>KERNEL</span>
                  <strong>{taproot.kernel}</strong>
                </div>
                <div className="oneui-taproot-cell">
                  <span>BUS</span>
                  <strong>{taproot.busMode} · {taproot.busPeer}</strong>
                </div>
                <div className="oneui-taproot-cell">
                  <span>ACTIVE VECTOR · LOCAL FILE</span>
                  <code>{taproot.activeVector}</code>
                </div>
                <div className="oneui-taproot-cell">
                  <span>NEXT FINITE ACTION · NOT RUN</span>
                  <code>{taproot.nextFiniteAction}</code>
                </div>
                <div className="oneui-taproot-cell">
                  <span>HANDOFF HASH · REPORTED</span>
                  <code>{taproot.stateHash.slice(0, 16)}…</code>
                </div>
                <div className="oneui-taproot-cell">
                  <span>DECLARED CONSTRAINTS</span>
                  <strong>{taproot.hardConstraints.join(' · ')}</strong>
                </div>
              </div>
              <p className="oneui-taproot-note">{taproot.boundary}</p>
            </>
          ) : taproot.status === 'DIVERGENT' ? (
            <>
              <p className="oneui-taproot-note">
                Declared hash does not match the recomputed hash · {taproot.detail}. The handoff is
                not shown as verified.
              </p>
              <div className="oneui-taproot-grid">
                <div className="oneui-taproot-cell">
                  <span>DECLARED HASH</span>
                  <code>{taproot.declaredHash || 'NOT REPORTED'}</code>
                </div>
                <div className="oneui-taproot-cell">
                  <span>RECOMPUTED HASH</span>
                  <code>{taproot.recomputedHash || 'NOT REPORTED'}</code>
                </div>
              </div>
            </>
          ) : (
            <p className="oneui-taproot-note">
              {taproot.status === 'CHECKING'
                ? 'Reading the local handoff state…'
                : `Taproot state unavailable · ${taproot.detail}`}
            </p>
          )}
          <p className="oneui-taproot-boundary">
            Read-only GET · execution NOT_EXECUTED · no ledger write. The four preview lanes remain
            visual labels; this mirror does not dispatch a swarm.
          </p>
        </section>
        <p className="oneui-symmetry-note">
          11:11 is a design mapping here, not a live equality or verified state. Runtime evidence is
          required before the observed pillar can leave UNKNOWN.
        </p>
      </section>

      <section className="oneui-workspace" aria-label="Local preview workspace">
        <div className="oneui-workspace-heading">
          <div>
            <span className="oneui-kicker">SEED → MIRROR</span>
            <h2>Bounded preview</h2>
          </div>
          <span className="oneui-stage-badge">STAGED_ONLY</span>
        </div>

        <div className="oneui-wave-list" aria-live="polite" aria-relevant="additions">
          {waves.length === 0 ? (
            <p className="oneui-empty">
              No local preview yet. Text stays in this tab and clears when this surface closes.
            </p>
          ) : (
            waves.map((wave) => (
              <article className="oneui-wave-card" key={wave.id}>
                <div className="oneui-wave-meta">
                  <strong>{wave.id}</strong>
                  <span>STAGED_ONLY · NOT EXECUTED</span>
                </div>
                <p className="oneui-wave-intent">{wave.intent}</p>
                <div
                  className="oneui-vector-grid"
                  aria-label={`${wave.vectorCount} local preview lanes`}
                >
                  {VECTOR_LANES.slice(0, wave.vectorCount).map((lane) => (
                    <div className="oneui-vector-lane" key={lane.id}>
                      <span className="oneui-vector-id">{lane.id}</span>
                      <strong>{lane.label}</strong>
                      <span>{lane.detail}</span>
                      <small>STAGED_ONLY</small>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>

        <form className="oneui-composer" onSubmit={submitLocalPreview}>
          <label htmlFor="oneui-intent">Seed / intent</label>
          <textarea
            id="oneui-intent"
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
            maxLength={MAX_INTENT_LENGTH}
            placeholder="Write a bounded idea to preview locally…"
            rows={3}
          />
          <div className="oneui-composer-footer">
            <span>{intent.length}/{MAX_INTENT_LENGTH} · kept in this tab only</span>
            <button type="submit" disabled={!intent.trim()}>
              Create local preview
            </button>
          </div>
        </form>
        <p className="oneui-scope-note">
          Preview lanes are visual labels only. No swarm, model, ledger, connector, or external
          outbox is invoked.
        </p>
      </section>
    </main>
  );
}
