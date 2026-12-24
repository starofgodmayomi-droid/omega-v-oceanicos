import React from 'react';

const HOUSE_LAYERS = [
  ['01', 'Frontend Surface', 'The conversational and visual entry points: Vibe OS, dashboard, and user-facing controls.'],
  ['02', 'Backend Spine & Orchestrator', 'The API and orchestration boundary for bounded requests, sessions, and task routing.'],
  ['03', 'Inference Engine & Acceleration', 'Local and frontier inference, model routing, and compute acceleration.'],
  ['04', 'Sandboxed Execution & Computer Use', 'Isolated execution and browser automation within explicit host boundaries.'],
  ['05', 'Memory, Vector & Ledger Storage', 'Durable state, semantic retrieval, and append-only evidence receipts.'],
  ['06', 'Tool Protocols & Live Grounding', 'Authorized connectors, tool protocols, files, and grounded external information.'],
  ['07', 'Real-Time Multimodal & Streaming', 'Voice, video, multimodal interaction, and event-stream delivery.'],
  ['08', 'Trust, Safety & Provenance', 'Policy boundaries, verification, provenance, and human authorization.'],
  ['09', 'Automated Evals & Data Flywheel', 'Continuous tests, evaluations, benchmarks, and evidence-led improvement.'],
  ['10', 'Edge, Caching & FinOps Infrastructure', 'Caching, rate and cost controls, offline resilience, and efficient delivery.'],
] as const;

export function HouseBlueprintPanel() {
  return (
    <section aria-labelledby="house-blueprint-heading" style={{ margin: '18px 0', padding: '16px', border: '1px solid rgba(125,211,252,.2)', borderRadius: '16px', background: 'linear-gradient(145deg, rgba(8,47,73,.38), rgba(2,6,23,.48))' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <span className="whole-ecosystem-label">ÃVRØ HOUSE · ARCHITECTURE BLUEPRINT</span>
          <h3 id="house-blueprint-heading" style={{ margin: '6px 0 4px', fontSize: '1.05rem' }}>Explore the ten layers</h3>
          <small>One house · distinct responsibilities · connected by governed interfaces</small>
        </div>
        <span style={{ border: '1px solid rgba(250,204,21,.35)', borderRadius: '999px', padding: '5px 9px', color: '#fde68a', fontSize: '10px', letterSpacing: '.08em' }}>DESIGN MAP · RUNTIME UNKNOWN</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '9px', marginTop: '14px' }}>
        {HOUSE_LAYERS.map(([number, name, description]) => (
          <details key={number} style={{ border: '1px solid rgba(148,163,184,.18)', borderRadius: '10px', padding: '10px 12px', background: 'rgba(15,23,42,.55)' }}>
            <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '9px', fontSize: '12px', fontWeight: 650, lineHeight: 1.45 }}>
              <span style={{ color: '#67e8f9', fontVariantNumeric: 'tabular-nums' }}>{number}</span><span>{name}</span>
            </summary>
            <p style={{ margin: '10px 0 7px', color: 'var(--text-secondary, #cbd5e1)', fontSize: '12px', lineHeight: 1.55 }}>{description}</p>
            <small style={{ color: '#fcd34d', fontSize: '10px', letterSpacing: '.06em' }}>RUNTIME STATUS: UNKNOWN</small>
          </details>
        ))}
      </div>
      <p style={{ margin: '12px 0 0', color: 'var(--text-secondary, #94a3b8)', fontSize: '11px', lineHeight: 1.5 }}>Layer descriptions follow the canonical ten-layer specification. This view maps architecture; it does not claim that every service is currently running or connected.</p>
    </section>
  );
}
