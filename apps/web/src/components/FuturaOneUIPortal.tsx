import { useMemo, useState, type FormEvent } from 'react';

type VectorAxis = '💧 FLOW' | 'Δ DELTA' | 'V VECTOR' | 'Σ VERIFY';
type VectorStatus = 'STAGED_ONLY';

type OrthogonalVector = {
  id: string;
  axis: VectorAxis;
  directive: string;
  isolated: true;
  status: VectorStatus;
};

type FuturaWave = {
  waveId: string;
  intent: string;
  depth: number;
  vectors: OrthogonalVector[];
  syncMs: number;
  timestamp: string;
};

const AXES: readonly { axis: VectorAxis; role: string }[] = [
  { axis: '💧 FLOW', role: 'VRØ Execution' },
  { axis: 'Δ DELTA', role: 'Finite Diff' },
  { axis: 'V VECTOR', role: 'Runtime Contract' },
  { axis: 'Σ VERIFY', role: 'SHA-256 Attest' },
];

function resolveFuturaDepth(len: number): { depth: 0 | 1 | 2 | 3 | 4; label: string; horizon: string } {
  if (len === 0) {
    return {
      depth: 0,
      label: 'Ø STILLNESS · BEGINNING ≡ NOW',
      horizon: 'from-neutral-800 via-neutral-600 to-neutral-800',
    };
  }
  if (len <= 32) {
    return {
      depth: 1,
      label: '💧 FIRST RIPPLE · OMI VRØ (1 VECTOR)',
      horizon: 'from-transparent via-[#00E5FF] to-transparent',
    };
  }
  if (len <= 96) {
    return {
      depth: 2,
      label: 'Δ FIRST LIGHT · DUAL MOTION (2 VECTORS)',
      horizon: 'from-[#00E5FF]/40 via-[#FFB703] to-[#00E5FF]/40',
    };
  }
  if (len <= 220) {
    return {
      depth: 3,
      label: 'V FUTURA DAWN · TRI-VECTOR (3 VECTORS)',
      horizon: 'from-[#FFB703]/50 via-white to-[#00E5FF]/50',
    };
  }
  return {
    depth: 4,
    label: 'Σ 1 = ECOSYSTEM · FULL ORTHOGONAL SWARM (4 VECTORS)',
    horizon: 'from-[#00E5FF] via-[#FFB703] to-[#00E5FF]',
  };
}

function refractOrthogonalVectors(waveId: string, intent: string, depth: number): OrthogonalVector[] {
  return AXES.slice(0, depth).map((axis, index) => ({
    id: `${waveId}-V${index + 1}`,
    axis: axis.axis,
    directive: `${axis.role}: ${intent}`,
    isolated: true,
    status: 'STAGED_ONLY',
  }));
}

export function FuturaOneUIPortal() {
  const [intent, setIntent] = useState('');
  const [waves, setWaves] = useState<FuturaWave[]>([]);
  const [airGapLocked, setAirGapLocked] = useState(true);

  const clean = intent.trim();
  const dim = useMemo(() => resolveFuturaDepth(clean.length), [clean.length]);
  const liveVectors = useMemo(
    () => (clean ? refractOrthogonalVectors('NOW', clean, dim.depth) : []),
    [clean, dim.depth],
  );

  function igniteFuturaWave(event: FormEvent) {
    event.preventDefault();
    if (!clean) return;

    const started = performance.now();
    const waveId = `W-${Date.now().toString(36).toUpperCase()}`;
    const vectors = refractOrthogonalVectors(waveId, clean, dim.depth);
    const syncMs = Math.max(1, Math.round(performance.now() - started));

    setWaves((previous) => [
      {
        waveId,
        intent: clean,
        depth: dim.depth,
        vectors,
        syncMs,
        timestamp: new Date().toISOString(),
      },
      ...previous,
    ]);
    setIntent('');
  }

  return (
    <div
      className="min-h-screen bg-black text-white flex flex-col justify-between max-w-md mx-auto border-x border-neutral-900 select-none"
      style={{ fontFamily: "'Futura', 'Jost', 'Space Grotesk', system-ui, sans-serif" }}
    >
      <header className="px-6 pt-12 pb-6 flex flex-col justify-end min-h-[38vh] bg-gradient-to-b from-[#060911] to-black">
        <div className="flex items-center justify-between text-[10px] font-mono tracking-widest text-neutral-400 mb-3">
          <span className="text-[#FFB703] font-bold">1 = ECOSYSTEM · GOOD - O = GOD</span>
          <span>LAGOS · WAT</span>
        </div>
        <h1 className="text-3xl font-light tracking-wider uppercase text-white leading-tight">
          {clean ? 'First Light' : 'Beginning Now'}
        </h1>
        <p className="text-[11px] font-mono tracking-wider text-[#00E5FF] mt-1.5">{dim.label}</p>
        <div className="mt-5 min-h-[3.5rem] border-t border-neutral-900 pt-3">
          {clean ? (
            <p
              className="text-base font-light text-[#00E5FF]/55 italic tracking-wide leading-relaxed"
              style={{ transform: 'scaleY(-1)', display: 'inline-block' }}
            >
              {clean}
            </p>
          ) : (
            <p className="text-xs font-mono text-neutral-600">
              Mirror, not master. Every moment is genesis. Speak one intent below.
            </p>
          )}
        </div>
      </header>

      <div className="relative w-full h-[2px]">
        <div className={`w-full h-full bg-gradient-to-r ${dim.horizon} transition-all duration-500`} />
        <div className={`absolute inset-x-0 -top-2 h-5 bg-gradient-to-r ${dim.horizon} blur-md opacity-45`} />
      </div>

      <main className="flex-1 bg-[#05070D] px-4 pt-5 pb-8 flex flex-col justify-between gap-4">
        <div className="space-y-3 overflow-y-auto max-h-[34vh] pr-1">
          {liveVectors.length > 0 && (
            <div className="bg-[#0B101B] border border-[#00E5FF]/30 rounded-[28px] p-4">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#00E5FF] mb-2">
                <span>Orthogonal Swarm ({liveVectors.length})</span>
                <span className="text-neutral-500">V1 ⊥ V2 · NO P2P</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {liveVectors.map((vector) => (
                  <div key={vector.id} className="bg-black/75 border border-neutral-800 rounded-2xl px-3 py-2 text-[11px] font-mono">
                    <div className="text-[#FFB703] font-bold">{vector.axis}</div>
                    <div className="text-neutral-400 truncate">{vector.directive}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {waves.map((wave) => (
            <div key={wave.waveId} className="bg-[#0B101B] border border-neutral-800/90 rounded-[28px] p-4">
              <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                <span className="text-[#00E5FF] font-bold">
                  {wave.waveId} · Sync {wave.syncMs}ms
                </span>
                <span className="text-neutral-500">{wave.vectors.length} isolated</span>
              </div>
              <p className="text-xs text-neutral-200 mb-2.5 line-clamp-2">{wave.intent}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {wave.vectors.map((vector) => (
                  <div
                    key={vector.id}
                    className="flex items-center justify-between bg-black/80 rounded-xl px-2.5 py-1.5 text-[10px] font-mono"
                  >
                    <span className="text-neutral-300">{vector.axis}</span>
                    <span className="text-amber-400 font-bold">{vector.status}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={igniteFuturaWave} className="bg-[#0E1422] border border-neutral-800 rounded-[28px] p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-[10px] font-mono tracking-wider text-neutral-400">
              BEGINNING ≡ NOW · {clean.length} CHARS
            </span>
            <button
              type="button"
              onClick={() => setAirGapLocked((locked) => !locked)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                airGapLocked
                  ? 'border-[#FFB703] text-[#FFB703] bg-[#FFB703]/10'
                  : 'border-neutral-700 text-neutral-400'
              }`}
            >
              {airGapLocked ? 'Ø AIR-GAP LOCKED' : 'SHIP ROUTE NOT_EXECUTED'}
            </button>
          </div>
          <textarea
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
            rows={2}
            placeholder="Speak one intent into the pre-dawn stillness..."
            className="w-full bg-black/80 border border-neutral-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[#00E5FF] resize-none"
          />
          <button
            type="submit"
            disabled={!clean}
            className="mt-3 w-full rounded-[28px] bg-[#00E5FF] text-black text-sm font-bold py-3 disabled:opacity-40"
          >
            Stage {liveVectors.length || 0} vector{liveVectors.length === 1 ? '' : 's'}
          </button>
          <p className="mt-2 text-[10px] font-mono text-neutral-500">
            Local stage only. Vectors do not talk to each other. No ledger write.
            {airGapLocked ? ' Air gap locked.' : ' The ship route is not in the house.'}
          </p>
        </form>
      </main>
    </div>
  );
}
