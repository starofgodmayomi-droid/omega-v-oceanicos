import { useRef, useState, type FormEvent } from 'react';
import './OneUIMirrorPortal.css';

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

function vectorCountFor(length: number): number {
  if (length <= 48) return 1;
  if (length <= 96) return 2;
  if (length <= 160) return 3;
  return 4;
}

export function OneUIMirrorPortal() {
  const [intent, setIntent] = useState('');
  const [waves, setWaves] = useState<LocalWave[]>([]);
  const nextId = useRef(0);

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
            Reflect one seed into up to four bounded preview lanes. This surface does not dispatch
            work or claim a verified result.
          </p>
          <div className="oneui-boundary" role="status">
            <span>LOCAL UI STATE</span>
            <span>NO API CALLS</span>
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
              <strong>USER-STATED · NOT PROBED</strong>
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
