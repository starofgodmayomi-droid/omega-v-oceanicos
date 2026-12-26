import { useState } from 'react';

export type EteHouseNode = 'flow' | 'delta' | 'vitality' | 'resonance' | 'origin';

const NODES: Array<{
  id: EteHouseNode;
  symbol: string;
  label: string;
  short: string;
  detail: string;
}> = [
  {
    id: 'flow',
    symbol: '💧',
    label: 'Flow',
    short: 'Sustenance',
    detail: 'Water, air, energy, nourishment, shared surplus.',
  },
  {
    id: 'delta',
    symbol: '∆',
    label: 'Delta',
    short: 'Learning',
    detail: 'Waking and dream threshold notes, held only with consent.',
  },
  {
    id: 'vitality',
    symbol: 'V',
    label: 'Vitality',
    short: 'Vision',
    detail: 'Circadian care, presence, health, and future direction.',
  },
  {
    id: 'resonance',
    symbol: 'R',
    label: 'Resonance',
    short: 'Roots',
    detail: 'Ancestral voices, family memory, shared meals, belonging.',
  },
  {
    id: 'origin',
    symbol: 'Ø',
    label: 'Origin',
    short: 'Stillness',
    detail: 'Local encrypted sanctuary. Nothing leaves this boundary.',
  },
];

type Props = {
  onClose: () => void;
};

export function EteHousePanel({ onClose }: Props) {
  const [activeNode, setActiveNode] = useState<EteHouseNode>('origin');

  const active = NODES.find((node) => node.id === activeNode) ?? NODES[0];

  return (
    <main className="ete-house-panel" aria-label="💧 ∆VRØ House sanctuary">
      <header className="ete-house-header">
        <div>
          <span className="ete-house-kicker">ETE GENERATIONAL HOUSE</span>
          <h1>💧 ∆VRØ HOUSE</h1>
        </div>
        <button type="button" className="ete-house-close" onClick={onClose} aria-label="Close ΔVRØ House">
          Close
        </button>
      </header>

      <section className="ete-stillness" aria-label="Ø Origin stillness ritual">
        <div className="ete-stillness-orb" aria-hidden="true">Ø</div>
        <div>
          <strong>{activeNode === 'origin' ? 'Stillness is active' : 'Return to stillness'}</strong>
          <p>
            {activeNode === 'origin'
              ? 'The sovereign local boundary is quiet. No external sync is authorized.'
              : 'Selecting a node remains local until human consent is explicit.'}
          </p>
        </div>
      </section>

      <nav className="ete-node-dock" aria-label="💧 ∆VRØ five-node dock">
        {NODES.map((node) => (
          <button
            key={node.id}
            type="button"
            className="ete-node"
            data-active={activeNode === node.id}
            aria-current={activeNode === node.id ? 'page' : undefined}
            onClick={() => setActiveNode(node.id)}
          >
            <span className="ete-node-symbol" aria-hidden="true">{node.symbol}</span>
            <span className="ete-node-name">{node.label}</span>
            <span className="ete-node-short">{node.short}</span>
          </button>
        ))}
      </nav>

      <section className="ete-node-detail" aria-live="polite" aria-label={`${active.label} node detail`}>
        <div>
          <span className="ete-node-detail-symbol" aria-hidden="true">{active.symbol}</span>
          <h2>{active.label} · {active.short}</h2>
        </div>
        <p>{active.detail}</p>
      </section>

      <section className="ete-lineage" aria-label="R Resonance and V Vitality constellation">
        <div className="ete-lineage-heading">
          <span>R ↔ V</span>
          <strong>Golden-filament lineage / vision</strong>
        </div>
        <svg
          className="ete-lineage-map"
          viewBox="0 0 640 230"
          role="img"
          aria-label="Ancestral roots linked to future vision by a golden filament"
        >
          <defs>
            <radialGradient id="ete-gold" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff4c7" />
              <stop offset="55%" stopColor="#d98a2b" />
              <stop offset="100%" stopColor="#70431c" />
            </radialGradient>
          </defs>
          <path d="M70 170 C180 40 250 205 320 115 C390 25 455 190 570 60" fill="none" stroke="url(#ete-gold)" strokeWidth="3" />
          <circle cx="70" cy="170" r="18" fill="#0f172a" stroke="#d98a2b" strokeWidth="3" />
          <circle cx="320" cy="115" r="23" fill="#070b19" stroke="#f5d076" strokeWidth="3" />
          <circle cx="570" cy="60" r="18" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
          <text x="58" y="215" fill="#d9c18a" fontSize="12">R · ROOTS</text>
          <text x="286" y="174" fill="#f5d076" fontSize="12">PRESENCE</text>
          <text x="540" y="25" fill="#a8dff4" fontSize="12">V · VISION</text>
        </svg>
      </section>
    </main>
  );
}
