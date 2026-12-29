import { useEffect, useRef, useState } from 'react';
import { EteHouseWorkbench, type EteWorkbenchTab } from './components/EteHouseWorkbench';
import { requestEteJson, type EteHouseOverviewPayload, type EteOrganId } from './ete-house-client';

export type EteHouseNode = EteOrganId;

type LiveEteState = {
  status: string;
  householdTelemetry: string;
  sanctuaryEnforcement: string;
  resourceStatus: string;
  resourceFresh: number | null;
  resourceStale: number | null;
  resourceDivergent: number | null;
  actionStatus: string;
  actionProposed: number | null;
  actionApproved: number | null;
  actionRecovered: number | null;
  memoryStatus: string;
  memoryActive: number | null;
  memoryCorrected: number | null;
  bridgeStatus: string;
  bridgeQueued: number | null;
  bridgeObserved: number | null;
  physicalControl: string;
  taprootStatus: string;
};

const UNKNOWN_LIVE_STATE: LiveEteState = {
  status: 'UNKNOWN',
  householdTelemetry: 'UNKNOWN',
  sanctuaryEnforcement: 'UNKNOWN',
  resourceStatus: 'UNKNOWN',
  resourceFresh: null,
  resourceStale: null,
  resourceDivergent: null,
  actionStatus: 'UNKNOWN',
  actionProposed: null,
  actionApproved: null,
  actionRecovered: null,
  memoryStatus: 'UNKNOWN',
  memoryActive: null,
  memoryCorrected: null,
  bridgeStatus: 'UNKNOWN',
  bridgeQueued: null,
  bridgeObserved: null,
  physicalControl: 'NOT_EXECUTED',
  taprootStatus: 'UNKNOWN',
};

const NODE_TO_TAB: Record<EteHouseNode, EteWorkbenchTab> = {
  origin: 'sanctuary',
  flow: 'resources',
  vitality: 'resources',
  delta: 'actions',
  resonance: 'memories',
};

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
  const [workbenchTab, setWorkbenchTab] = useState<EteWorkbenchTab>('sanctuary');
  const [probing, setProbing] = useState(false);
  const [probeFeedback, setProbeFeedback] = useState<{ role: 'status' | 'alert'; message: string } | null>(null);
  const [liveState, setLiveState] = useState<LiveEteState>(UNKNOWN_LIVE_STATE);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const probeLiveEteHouse = async () => {
    if (probing) return;
    abortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    abortRef.current = controller;
    setProbing(true);
    setProbeFeedback({ role: 'status', message: 'Checking live ETE House overview…' });
    try {
      const result = await requestEteJson<EteHouseOverviewPayload>('/v1/house/ete', {
        signal: controller?.signal,
      });
      if (controller?.signal.aborted || !mountedRef.current) return;
      if (!result.ok) {
        if (result.error === 'ABORTED') return;
        setLiveState(UNKNOWN_LIVE_STATE);
        const responseStatus = result.status > 0 ? ` (HTTP ${result.status})` : '';
        setProbeFeedback({
          role: 'alert',
          message: `ETE overview unavailable: ${result.error}${responseStatus}. ${result.detail} Summary remains UNKNOWN.`,
        });
        return;
      }
      const payload = result.data;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.success !== true) {
        setLiveState(UNKNOWN_LIVE_STATE);
        setProbeFeedback({
          role: 'alert',
          message: 'ETE overview returned an invalid response. Summary remains UNKNOWN.',
        });
        return;
      }
      setLiveState({
        status: typeof payload.status === 'string' ? payload.status : 'UNKNOWN',
        householdTelemetry:
          typeof payload.householdTelemetry === 'string' ? payload.householdTelemetry : 'UNKNOWN',
        sanctuaryEnforcement: payload.sanctuaryRuntime?.enforcement ?? 'UNKNOWN',
        resourceStatus: payload.resourceVisibility?.status ?? 'UNKNOWN',
        resourceFresh: typeof payload.resourceVisibility?.fresh === 'number' ? payload.resourceVisibility.fresh : null,
        resourceStale: typeof payload.resourceVisibility?.stale === 'number' ? payload.resourceVisibility.stale : null,
        resourceDivergent:
          typeof payload.resourceVisibility?.divergent === 'number' ? payload.resourceVisibility.divergent : null,
        actionStatus: payload.actionGovernance?.status ?? 'UNKNOWN',
        actionProposed:
          typeof payload.actionGovernance?.proposed === 'number' ? payload.actionGovernance.proposed : null,
        actionApproved:
          typeof payload.actionGovernance?.approved === 'number' ? payload.actionGovernance.approved : null,
        actionRecovered:
          typeof payload.actionGovernance?.recovered === 'number' ? payload.actionGovernance.recovered : null,
        memoryStatus: payload.generationalMemory?.status ?? 'UNKNOWN',
        memoryActive:
          typeof payload.generationalMemory?.active === 'number' ? payload.generationalMemory.active : null,
        memoryCorrected:
          typeof payload.generationalMemory?.corrected === 'number' ? payload.generationalMemory.corrected : null,
        bridgeStatus: payload.civicBridge?.status ?? 'UNKNOWN',
        bridgeQueued:
          typeof payload.civicBridge?.queuedLocal === 'number' ? payload.civicBridge.queuedLocal : null,
        bridgeObserved:
          typeof payload.civicBridge?.observed === 'number' ? payload.civicBridge.observed : null,
        physicalControl: typeof payload.physicalControl === 'string' ? payload.physicalControl : 'NOT_EXECUTED',
        taprootStatus: typeof payload.taproot?.status === 'string' ? payload.taproot.status : 'UNKNOWN',
      });
      setProbeFeedback({
        role: 'status',
        message: 'ETE overview response received; summary reflects this response only.',
      });
    } finally {
      if (mountedRef.current) setProbing(false);
    }
  };

  const handleSelectNode = (nodeId: EteHouseNode) => {
    setActiveNode(nodeId);
    setWorkbenchTab(NODE_TO_TAB[nodeId]);
  };

  const active = NODES.find((node) => node.id === activeNode) ?? NODES[0];
  const stillnessContent =
    activeNode !== 'origin'
      ? {
          heading: 'Return to stillness',
          detail: 'Selecting a node remains local until human consent is explicit.',
        }
      : liveState.sanctuaryEnforcement === 'NO_EGRESS_ENFORCED'
        ? {
            heading: 'Stillness is active',
            detail: 'Sanctuary no-egress is enforced for configured external routes.',
          }
        : liveState.sanctuaryEnforcement === 'STANDBY_OPEN'
          ? {
              heading: 'Sanctuary is in standby',
              detail: 'Configured external egress routes are not currently blocked.',
            }
          : {
              heading: 'Sanctuary status unverified',
              detail: 'Probe live status to observe the current no-egress state.',
            };

  return (
    <main className="ete-house-panel" aria-label="💧 ∆VRØ House sanctuary">
      <header className="ete-house-header">
        <div>
          <span className="ete-house-kicker">ETE GENERATIONAL HOUSE</span>
          <h1>💧 ∆VRØ HOUSE</h1>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="ete-house-close"
            onClick={() => void probeLiveEteHouse()}
            disabled={probing}
          >
            {probing ? 'Probing ETE…' : 'Probe Live ETE House'}
          </button>
          <button type="button" className="ete-house-close" onClick={onClose} aria-label="Close ΔVRØ House">
            Close
          </button>
        </div>
      </header>

      <section className="ete-stillness" aria-label="Ø Origin stillness ritual">
        <div className="ete-stillness-orb" aria-hidden="true">Ø</div>
        <div>
          <strong>{stillnessContent.heading}</strong>
          <p>{stillnessContent.detail}</p>
          <p aria-label="ETE live Slice 3-7 status">
            ETE: {liveState.status} · Sanctuary={liveState.sanctuaryEnforcement} · Telemetry=
            {liveState.householdTelemetry} · Resources={liveState.resourceStatus} (fresh{' '}
            {liveState.resourceFresh ?? '—'} · stale {liveState.resourceStale ?? '—'} · divergent{' '}
            {liveState.resourceDivergent ?? '—'}) · Actions={liveState.actionStatus} (proposed{' '}
            {liveState.actionProposed ?? '—'} · approved {liveState.actionApproved ?? '—'} · recovered{' '}
            {liveState.actionRecovered ?? '—'}) · Memories={liveState.memoryStatus} (active{' '}
            {liveState.memoryActive ?? '—'} · corrected {liveState.memoryCorrected ?? '—'}) · Bridge=
            {liveState.bridgeStatus} (queued {liveState.bridgeQueued ?? '—'} · observed{' '}
            {liveState.bridgeObserved ?? '—'}) · physicalControl={liveState.physicalControl} · Taproot=
            {liveState.taprootStatus}
          </p>
          {probeFeedback && (
            <p role={probeFeedback.role} aria-live={probeFeedback.role === 'alert' ? 'assertive' : 'polite'}>
              {probeFeedback.message}
            </p>
          )}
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
            onClick={() => handleSelectNode(node.id)}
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

      <EteHouseWorkbench
        activeTab={workbenchTab}
        onTabChange={setWorkbenchTab}
        onRefreshOverview={probeLiveEteHouse}
      />
    </main>
  );
}
