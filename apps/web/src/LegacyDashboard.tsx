import React, { useState, useEffect, useRef } from 'react';
import { EcosystemPanel } from './EcosystemPanel';
import { RealityPanel } from './RealityPanel';
import { TransitionProvenancePanel } from './TransitionProvenancePanel';
import { AmbientBar } from './AmbientBar';
import { IntentFlow } from './IntentFlow';
import { SystemControlsPanel } from './SystemControlsPanel';
import { SystemHealthPanel } from './SystemHealthPanel';
import { DependencyMapPanel } from './DependencyMapPanel';
import { ObservationStreamPanel } from './ObservationStreamPanel';
import { OreadConsole } from './OreadConsole';
import { MoodCodexPanel } from './MoodCodexPanel';
import { DivergenceAlertsPanel } from './DivergenceAlertsPanel';
import { ValueNavigatorPanel } from './ValueNavigatorPanel';
import { VoosPanel } from './VoosPanel';
import { DeusReceiptCard } from './DeusReceiptCard';
import type { VoosReceipt } from './voos-receipt';
import { ConnectorPanel } from './ConnectorPanel';
import { DeepSection } from './DeepSection';
import { WholeEcosystemDashboard } from './WholeEcosystemDashboard';
import { InvisibleComputer } from './InvisibleComputer';
import { EntityBodyPanel, type EntityBodyContract, type EntityVisibility } from './EntityBodyPanel';
import {
  EntityVisibilitySettings,
  type EntityVisibilitySaveStatus,
} from './EntityVisibilitySettings';
import { WaterFlowPanel } from './WaterFlowPanel';
import { TensorDavVisualizer } from './components/TensorDavVisualizer';
import { projectCommandWaterFlow } from './water-flow-panel-model';
import { LifecycleFlow, deriveStageStates, type LifecycleStage } from './LifecycleFlow';
import { GlobeViewport } from './GlobeViewport';
import { bindGlobeEvidence } from './globe-shell';
import { ExperienceSwitcher } from './ExperienceSwitcher';
import { omegaApprovalRequest } from './omega-approval-request';
import {
  theme,
  statusColor,
  humanStatus,
  KeyPair,
  MeshConvergenceReceipt,
  KernelCapabilitySnapshot,
} from './oceanicosTheme';

// Use the browser-facing Vite/API proxy by default. A blank default sends
// /v1/* to Vite itself, which returns the app HTML instead of API JSON.
// VITE_API_URL remains available for a separately hosted API origin.
const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  const text = await response.text();
  let payload: any = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`API returned invalid JSON (${response.status})`);
  }
  if (!response.ok) {
    throw new Error(payload?.error || payload?.message || `API request failed (${response.status})`);
  }
  return payload as T;
}

const MODE_BUTTONS = [
  { icon: '✦', label: 'Create', template: 'Create a new ' },
  { icon: '◇', label: 'Explore', template: 'Explore the current state of ' },
  { icon: '⚙', label: 'Build', template: 'Build and test ' },
  { icon: '◎', label: 'Change', template: 'Change ' },
];

export function LegacyDashboard({ onClose }: { onClose: () => void }) {
  const [tip, setTip] = useState<any>(null);
  const [ledgerIntegrity, setLedgerIntegrity] = useState<{
    valid: boolean;
    height: number;
    genesisHash: string | null;
    tipHash: string | null;
    brokenAt?: number;
    reason?: string;
  } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [keyPair, setKeyPair] = useState<KeyPair | null>(null);
  const [signRequests, setSignRequests] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [voosReceipt, setVoosReceipt] = useState<VoosReceipt | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const [minerActive, setMinerActive] = useState(false);
  const [minerInterval, setMinerInterval] = useState(5000);
  const [minerStats, setMinerStats] = useState<{ totalMined: number; lastBlockTime: string }>({
    totalMined: 0,
    lastBlockTime: '',
  });

  const [meshSimulation, setMeshSimulation] = useState<MeshConvergenceReceipt | null>(null);
  const [meshLoading, setMeshLoading] = useState(false);

  const [moodData, setMoodData] = useState<any>(null);
  const [ecosystemBody, setEcosystemBody] = useState<any>(null);
  const [entityBody, setEntityBody] = useState<EntityBodyContract | null>(null);
  const [entityVisibilityStatus, setEntityVisibilityStatus] =
    useState<EntityVisibilitySaveStatus>('idle');
  const [settingsOpen, setSettingsOpen] = useState(() => window.location.hash === '#settings');
  const [attestationData, setAttestationData] = useState<any>(null);
  const [attestLoading, setAttestLoading] = useState(false);
  const [kernelCapabilities, setKernelCapabilities] = useState<KernelCapabilitySnapshot | null>(null);
  const [kernelCapabilitiesError, setKernelCapabilitiesError] = useState<string | null>(null);
  const [omegaIntent, setOmegaIntent] = useState('');
  const [omegaObservedState, setOmegaObservedState] = useState('');
  const [omegaCommand, setOmegaCommand] = useState<any>(null);
  const [omegaLoading, setOmegaLoading] = useState(false);
  const [notionSchemaSync, setNotionSchemaSync] = useState<any>(null);

  const [openStageId, setOpenStageId] = useState<string | null>(null);
  const [globeMax, setGlobeMax] = useState(false);
  const [backgroundWorkspaceOpen, setBackgroundWorkspaceOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [tipReachable, setTipReachable] = useState<boolean | null>(null);
  const [tipRouteStatus, setTipRouteStatus] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  const syncNotionSchema = async () => {
    try {
      const data = await apiRequest<any>('/v1/notion/schema-sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ schemaName: 'omega.notion.ledger.v1' }),
      });
      if (data?.sync) {
        setNotionSchemaSync({ status: data.status, ...data.sync });
      }
    } catch {
      setNotionSchemaSync({
        status: 'UNKNOWN',
        observationSummary: {
          count: 0,
          integrity: null,
          latestHash: null,
          latestStatus: 'UNKNOWN',
          liveNotionObserved: false,
        },
      });
    }
  };

  const fetchMinerStatus = async () => {
    try {
      const data = await apiRequest<any>('/v1/miner/status');
      if (data.success && data.miner) {
        setMinerActive(data.miner.active);
        setMinerInterval(data.miner.intervalMs);
        setMinerStats({
          totalMined: data.miner.totalMined,
          lastBlockTime: data.miner.lastBlockTime,
        });
      }
    } catch {
      /* ambient — don't surface miner status errors */
    }
  };

  const fetchKernelCapabilities = async () => {
    try {
      const data = await apiRequest<{ success: boolean; capability?: KernelCapabilitySnapshot }>(
        '/v1/kernel/capabilities'
      );
      if (!data.success || !data.capability) throw new Error('invalid capability response');
      setKernelCapabilities(data.capability);
      setKernelCapabilitiesError(null);
    } catch (err: any) {
      setKernelCapabilities(null);
      setKernelCapabilitiesError(
        err instanceof Error ? err.message : 'capability snapshot unavailable'
      );
    }
  };

  const fetchMood = async () => {
    try {
      const data = await apiRequest<any>('/v1/mood');
      setMoodData(data);
    } catch {
      /* ambient */
    }
  };
  const fetchEcosystemBody = async () => {
    try {
      const data = await apiRequest<any>('/v1/ecosystem/body');
      if (data.success) setEcosystemBody(data);
    } catch {
      /* ambient — the API may be mounted separately from the web surface */
    }
  };

  const setEntityVisibility = async (id: string, visibility: EntityVisibility) => {
    setEntityVisibilityStatus('saving');
    try {
      const data = await apiRequest<EntityBodyContract>(
        `/v1/ecosystem/entities/${encodeURIComponent(id)}/visibility`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ visibility }),
        }
      );
      setEntityBody(data);
      setEntityVisibilityStatus('saved');
    } catch (err: any) {
      setEntityVisibilityStatus('error');
      setLastError(err instanceof Error ? err.message : 'visibility update failed');
    }
  };

  const resetEntityVisibility = async () => {
    setEntityVisibilityStatus('saving');
    try {
      const data = await apiRequest<EntityBodyContract>('/v1/ecosystem/entities/visibility', {
        method: 'DELETE',
      });
      setEntityBody(data);
      setEntityVisibilityStatus('saved');
    } catch (err: any) {
      setEntityVisibilityStatus('error');
      setLastError(err instanceof Error ? err.message : 'visibility reset failed');
    }
  };

  useEffect(() => {
    const onHashChange = () => setSettingsOpen(window.location.hash === '#settings');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const fetchEntityBody = async () => {
    try {
      const data = await apiRequest<EntityBodyContract>('/v1/ecosystem/entities');
      if (data.success) setEntityBody(data);
    } catch {
      /* ambient — a missing visibility config renders nothing rather than inventing it */
    }
  };

  useEffect(() => {
    fetchMinerStatus();
    fetchKernelCapabilities();
    fetchMood();
    fetchEcosystemBody();
    fetchEntityBody();

    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      es?.close();
      try {
        es = new EventSource(apiUrl('/v1/stream'));
        eventSourceRef.current = es;

        es.onopen = () => {
          attempt = 0;
          setReconnectAttempt(0);
          setStreamConnected(true);
          setLastError(null);
        };

        es.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            if (payload.block) {
              setTip(payload.block);
              setHistory((prev) => {
                const exists = prev.some((b) => b.hash === payload.block.hash);
                if (exists) return prev;
                return [payload.block, ...prev.slice(0, 14)];
              });
              setMinerStats((prev) => ({
                totalMined: prev.totalMined + 1,
                lastBlockTime: payload.block.timestamp,
              }));
            }
          } catch {
            /* skip malformed event */
          }
        };

        es.onerror = () => {
          es?.close();
          setStreamConnected(false);
          attempt += 1;
          setReconnectAttempt(attempt);
          void fetchTipFallback();
          const delay = Math.min(30_000, 1_000 * 2 ** Math.min(attempt - 1, 4));
          reconnectTimer = setTimeout(connect, delay);
        };
      } catch {
        setStreamConnected(false);
      }
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      es?.close();
    };
  }, []);

  // REST polling — always refresh ledger integrity; use tip only when SSE is down.
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active) return;
      try {
        const d = await apiRequest<any>('/v1/block/tip');
        if (!active) return;
        setTipReachable(true);
        setTipRouteStatus(typeof d.status === 'string' ? d.status : null);
        if (d.integrity) setLedgerIntegrity(d.integrity);
        if (!streamConnected && d.tip) {
          setTip(d.tip);
          setHistory((prev) => {
            const exists = prev.some((b) => b.hash === d.tip.hash);
            return exists ? prev : [d.tip, ...prev.slice(0, 14)];
          });
        }
      } catch {
        if (!active) return;
        setTipReachable(false);
        setTipRouteStatus(null);
      }
    };
    poll();
    const interval = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [streamConnected]);

  const fetchTipFallback = async () => {
    try {
      const d = await apiRequest<any>('/v1/block/tip');
      setTipReachable(true);
      setTipRouteStatus(typeof d.status === 'string' ? d.status : null);
      if (d.integrity) setLedgerIntegrity(d.integrity);
      if (d.tip) {
        setTip(d.tip);
        setHistory((prev) => (prev.length === 0 ? [d.tip] : prev));
      }
    } catch {
      setTipReachable(false);
      setTipRouteStatus(null);
    }
  };

  const proposeOmegaCommand = async () => {
    setOmegaLoading(true);
    setLastError(null);
    try {
      const data = await apiRequest<any>('/v1/omega/commands', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          intent: omegaIntent,
          requestedBy: 'dashboard-user',
          workers: ['planner', 'tester'],
          idempotencyKey: `dashboard-${Date.now()}`,
          context: { stateBefore: tip?.hash ?? 'unknown', observationKind: 'supplied-state' },
        }),
      });
      setOmegaCommand(data);
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setOmegaLoading(false);
    }
  };

  const observeOmegaReality = async () => {
    if (!omegaCommand?.command?.commandId || !omegaObservedState.trim()) return;
    setOmegaLoading(true);
    try {
      const data = await apiRequest<any>(
        `/v1/omega/commands/${omegaCommand.command.commandId}/observe`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            observedState: omegaObservedState.trim(),
          }),
        }
      );
      setOmegaCommand(data);
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setOmegaLoading(false);
    }
  };

  const approveOmegaCommand = async () => {
    if (!omegaCommand?.command?.commandId) return;
    setOmegaLoading(true);
    try {
      const data = await apiRequest<any>(
        `/v1/omega/commands/${omegaCommand.command.commandId}/approve`,
        omegaApprovalRequest()
      );
      setOmegaCommand(data);
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setOmegaLoading(false);
    }
  };

  const executeOmegaCommand = async () => {
    if (!omegaCommand?.command?.commandId) return;
    setOmegaLoading(true);
    try {
      const data = await apiRequest<any>(
        `/v1/omega/commands/${omegaCommand.command.commandId}/execute`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      setOmegaCommand(data);
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setOmegaLoading(false);
    }
  };

  const generateServerKeys = async () => {
    try {
      const data = await apiRequest<any>('/v1/auth/keypair', { method: 'POST' });
      if (data.success) {
        setKeyPair({
          publicKey: data.publicKey,
          privateKey: data.privateKey,
          type: 'ED25519_SERVER',
        });
        setSignRequests(true);
      }
    } catch (err: any) {
      setLastError(err.message);
    }
  };

  const generateWebCryptoKeys = async () => {
    try {
      if (!window.crypto || !window.crypto.subtle) {
        throw new Error('WebCrypto API not supported');
      }
      const keyPairGen = await window.crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify']
      );
      const exportedPub = await window.crypto.subtle.exportKey('spki', keyPairGen.publicKey);
      const pubB64 = btoa(String.fromCharCode(...new Uint8Array(exportedPub)));
      const pemPub = `-----BEGIN PUBLIC KEY-----\n${pubB64.match(/.{1,64}/g)?.join('\n')}\n-----END PUBLIC KEY-----`;
      setKeyPair({
        publicKey: pemPub,
        privateKey: '[SECURE_ENCLAVE_HARDWARE_PROTECTED_KEY]',
        type: 'WEBCRYPTO_ENCLAVE',
      });
      setSignRequests(true);
    } catch (err: any) {
      await generateServerKeys();
    }
  };

  const toggleMiner = async () => {
    try {
      if (minerActive) {
        const data = await apiRequest<any>('/v1/miner/stop', { method: 'POST' });
        if (data.success) setMinerActive(false);
      } else {
        const data = await apiRequest<any>('/v1/miner/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ intervalMs: minerInterval }),
        });
        if (data.success) setMinerActive(true);
      }
    } catch (err: any) {
      setLastError(err.message);
    }
  };

  const runMeshSimulation = async () => {
    setMeshLoading(true);
    setLastError(null);
    try {
      const data = await apiRequest<any>('/v1/mesh/simulate');
      if (data.success && data.convergence) {
        setMeshSimulation(data.convergence);
      }
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setMeshLoading(false);
    }
  };

  const requestAttestation = async () => {
    setAttestLoading(true);
    setLastError(null);
    try {
      const data = await apiRequest<any>('/v1/attest', { method: 'POST' });
      if (data.success && data.attestation) {
        setAttestationData(data.attestation);
      }
    } catch (err: any) {
      setLastError(err.message);
    } finally {
      setAttestLoading(false);
    }
  };

  const cycle = async () => {
    setLoading(true);
    setLastError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (signRequests && keyPair) {
        if (keyPair.type === 'ED25519_SERVER') {
          const signData = await apiRequest<any>('/v1/block/sign', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: 'EXECUTE_OMNI_CYCLE', privateKey: keyPair.privateKey }),
          });
          if (signData.signature) {
            headers['x-omega-signature'] = signData.signature;
            headers['x-omega-public-key'] = keyPair.publicKey;
          }
        }
      }
      const data = await apiRequest<any>('/v1/cycle', {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
      if (!data.success) {
        setLastError(data.error || 'Cycle execution rejected');
      } else if (data.block) {
        setTip(data.block);
      }
    } catch (err: any) {
      setLastError(err.message);
      await fetchTipFallback();
    } finally {
      setLoading(false);
    }
  };

  const dismissCommand = () => {
    setOmegaCommand(null);
    setOmegaIntent('');
  };

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openSection = (id: string) => {
    setOpenSections((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  // The front prompt creates the bounded command; its full receipt lives in the
  // background workspace, so this makes the created command reachable in one move.
  const revealOmegaReceipt = () => {
    setBackgroundWorkspaceOpen(true);
    openSection('flow');
    requestAnimationFrame(() => {
      document
        .getElementById('background-full-stack-workspace')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const simulationMode = kernelCapabilities?.execution === 'SIMULATION';
  const humanGateRequired = kernelCapabilities?.humanAuthorizationRequired ?? true;

  const stageStates = deriveStageStates(omegaCommand);

  const lifecycleStages: LifecycleStage[] = [
    {
      id: 'intent',
      icon: '✦',
      label: 'Intent',
      subtitle: omegaCommand?.command?.intent || 'What shall we make real?',
      state: stageStates.intent,
    },
    {
      id: 'evidence',
      icon: '👁',
      label: 'Evidence',
      subtitle: "What the system knows and doesn't know",
      state: stageStates.evidence,
      detail: <RealityPanel />,
    },
    {
      id: 'authority',
      icon: '🔐',
      label: 'Authority',
      subtitle: humanGateRequired ? 'Human approval required' : 'Autonomous',
      state: stageStates.authority,
    },
    {
      id: 'admit',
      icon: '◇',
      label: 'Admission',
      subtitle: omegaCommand?.command?.change?.decision
        ? `Decision: ${omegaCommand.command.change.decision}`
        : 'Awaiting admission',
      state: stageStates.admit,
    },
    {
      id: 'execute',
      icon: '⚙',
      label: 'Execute',
      subtitle: simulationMode ? 'Bounded simulation' : 'Bounded action',
      state: stageStates.execute,
    },
    {
      id: 'observe',
      icon: '📡',
      label: 'Observe',
      subtitle: 'What actually happened',
      state: stageStates.observe,
      detail: (
        <ObservationStreamPanel
          tip={tip}
          history={history}
          minerActive={minerActive}
          minerStats={minerStats}
          integrity={ledgerIntegrity}
        />
      ),
    },
    {
      id: 'verify',
      icon: '✓',
      label: 'Verify',
      subtitle: omegaCommand?.reality?.classification
        ? humanStatus(omegaCommand.reality.classification)
        : 'Does reality match the proposition?',
      state: stageStates.verify,
    },
    {
      id: 'remember',
      icon: '🧠',
      label: 'Remember',
      subtitle: ledgerIntegrity
        ? ledgerIntegrity.valid
          ? `integrity valid · height ${ledgerIntegrity.height}`
          : `DEGRADED · ${ledgerIntegrity.reason ?? 'unverified'}`
        : 'Lineage and memory',
      state: stageStates.remember,
      detail: <TransitionProvenancePanel />,
    },
    {
      id: 'next',
      icon: '↺',
      label: 'Next Δ',
      subtitle: 'The next finite transition',
      state: stageStates.next,
    },
    {
      id: 'ecosystem',
      icon: '🌊',
      label: 'Ecosystem',
      subtitle: 'Capability layers and evidence',
      state: 'available' as const,
      detail: (
        <>
          {ecosystemBody && (
            <section className="ecosystem-body-strip" aria-label="Unified full-stack ecosystem body">
              <div className="ecosystem-body-heading">
                <span>Ω∞v FULL-STACK BODY · {ecosystemBody.bodyVersion}</span>
                <strong>{ecosystemBody.status}</strong>
              </div>
              <div className="ecosystem-body-layers">
                {Object.entries(ecosystemBody.layers ?? {}).map(([name, layer]: [string, any]) => (
                  <span key={name} title={layer.contract ?? layer.status}>
                    <b>{name}</b> {layer.status}
                  </span>
                ))}
              </div>
              <small>{ecosystemBody.expansion?.moduleInvariant} · read-only · bounded · append-only</small>
            </section>
          )}
          <EcosystemPanel />
        </>
      ),
    },
    {
      id: 'dependencies',
      icon: '🗺',
      label: 'Dependencies',
      subtitle: 'Package graph · earned vs not-yet-earned',
      state: 'available' as const,
      detail: <DependencyMapPanel />,
    },
    {
      id: 'system',
      icon: '⚙',
      label: 'System',
      subtitle: 'Mining, mesh, attestation, identity',
      state: 'available' as const,
      detail: (
        <>
          <SystemHealthPanel />
          <SystemControlsPanel
          onCycle={cycle}
          cycleLoading={loading}
          minerActive={minerActive}
          minerInterval={minerInterval}
          onToggleMiner={toggleMiner}
          onSetMinerInterval={setMinerInterval}
          meshSimulation={meshSimulation}
          meshLoading={meshLoading}
          onRunMesh={runMeshSimulation}
          attestationData={attestationData}
          attestLoading={attestLoading}
          onRequestAttestation={requestAttestation}
          moodData={moodData}
          onFetchMood={fetchMood}
          keyPair={keyPair}
          onGenerateWebCrypto={generateWebCryptoKeys}
          onGenerateServerKeys={generateServerKeys}
          signRequests={signRequests}
          onSetSignRequests={setSignRequests}
        />
        </>
      ),
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: theme.bgGradient,
        color: theme.text,
        fontFamily: theme.fontSans,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      <GlobeViewport
        active={globeMax}
        evidence={bindGlobeEvidence({
          reachable: tipReachable,
          tipRouteStatus,
          tipEvidenceStatus: tip?.evidence?.status ?? null,
          chainIntact: ledgerIntegrity ? ledgerIntegrity.valid : null,
        })}
      />
      {/* Progressive disclosure: this whole instrument panel is one level
          deeper than the Vibe OS chat and is only mounted when opened. */}
      <div style={{ position: 'relative', zIndex: 2, padding: '10px 24px 0' }}>
        <ExperienceSwitcher
          active="dashboard"
          onChange={(view) => {
            if (view === 'vibe') onClose();
          }}
        />
      </div>

      {/* Ambient status bar */}
      <div style={{ position: 'relative', zIndex: 2 }}>
      <AmbientBar
        connected={streamConnected}
        reconnectAttempt={reconnectAttempt}
        simulationMode={simulationMode}
        identityActive={!!keyPair}
        realityStatus={tip?.evidence?.status ?? null}
        epochsRemembered={history.length}
        miningActive={minerActive}
      />
      </div>

      {/* Error toast */}
      {lastError && (
        <div
          style={{
            margin: '12px 28px 0',
            padding: '10px 16px',
            borderRadius: theme.radiusSmall,
            background: `${theme.warning}11`,
            border: `1px solid ${theme.warning}33`,
            color: theme.warning,
            fontSize: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{lastError}</span>
          <button
            onClick={() => setLastError(null)}
            style={{
              background: 'none',
              border: 'none',
              color: theme.warning,
              cursor: 'pointer',
              fontSize: '14px',
              padding: '0 4px',
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* Main surface */}
      <main
        style={{
          maxWidth: globeMax ? '1100px' : '720px',
          width: '100%',
          margin: '0 auto',
          padding: '60px 24px 40px',
          flex: 1,
          position: 'relative',
          zIndex: 1,
        }}
      >
        {settingsOpen ? (
          <EntityVisibilitySettings
            data={entityBody}
            status={entityVisibilityStatus}
            onVisibilityChange={setEntityVisibility}
            onReset={resetEntityVisibility}
          />
        ) : (
          <>
        {/* Logo */}
        <div
          style={{
            fontSize: '13px',
            fontWeight: 800,
            letterSpacing: '0.2em',
            color: theme.accent,
            textAlign: 'center',
            marginBottom: '8px',
          }}
        >
          💧 OCEANICOS
        </div>
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <button
            type="button"
            aria-pressed={globeMax}
            onClick={() => setGlobeMax((v) => !v)}
            style={{
              background: 'transparent',
              border: `1px solid ${theme.borderBright}`,
              color: theme.accent,
              borderRadius: theme.radiusPill,
              padding: '6px 14px',
              fontSize: '11px',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            {globeMax ? 'Exit globe view' : 'Globe view'}
          </button>
          <a
            href="#settings"
            style={{
              display: 'inline-block',
              marginLeft: '8px',
              border: `1px solid ${theme.borderBright}`,
              color: theme.accent,
              borderRadius: theme.radiusPill,
              padding: '6px 14px',
              fontSize: '11px',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            Settings
          </a>
        </div>

        {/* Compressed front view: the whole body is summarized here; detailed organs stay in the background workspace. */}
        <section
          aria-label="Compressed whole ecosystem front view"
          style={{
            margin: '18px 0 24px',
            padding: '14px 16px',
            border: `1px solid ${theme.borderBright}`,
            borderRadius: theme.radiusSmall,
            background: `${theme.surfaceDeep}cc`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: theme.accent, fontSize: '11px', letterSpacing: '0.14em', fontWeight: 700 }}>WHOLE ECOSYSTEM · COMPRESSED BODY</div>
              <div style={{ color: theme.textMuted, fontSize: '11px', marginTop: '5px' }}>
                Mood {moodData?.evaluation?.state ?? moodData?.status ?? 'UNKNOWN'} · {streamConnected ? 'live stream connected' : 'awaiting observation'} · {humanGateRequired ? 'human gate required' : 'authority state unknown'}
              </div>
            </div>
            <button
              type="button"
              aria-expanded={backgroundWorkspaceOpen}
              aria-controls="background-full-stack-workspace"
              onClick={() => setBackgroundWorkspaceOpen((open) => !open)}
              style={{
                border: `1px solid ${theme.borderBright}`,
                borderRadius: theme.radiusPill,
                background: 'transparent',
                color: theme.accent,
                padding: '8px 12px',
                fontSize: '10px',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer',
              }}
            >
              {backgroundWorkspaceOpen ? 'Close background workspace' : 'Open background full-stack'}
            </button>
          </div>
          {voosReceipt ? <DeusReceiptCard receipt={voosReceipt} /> : null}
          <EntityBodyPanel data={entityBody} scope="front" />
        </section>

        <section
          id="background-full-stack-workspace"
          aria-label="Background full-stack workspace"
          aria-hidden={!backgroundWorkspaceOpen}
          style={{ display: backgroundWorkspaceOpen ? 'block' : 'none' }}
        >
          <DeepSection
            id="execution-proof"
            title="Execution & proof tools"
            subtitle="Invisible Online Computer · Entity tensor projection"
            isOpen={!!openSections['execution-proof']}
            onToggle={toggleSection}
          >
            <div style={{ display: 'grid', gap: '14px', padding: '14px' }}>
              <InvisibleComputer />
              <TensorDavVisualizer />
            </div>
          </DeepSection>
          <WholeEcosystemDashboard
            streamConnected={streamConnected}
            simulationMode={simulationMode}
            humanGateRequired={humanGateRequired}
            realityStatus={tip?.evidence?.status}
            ledgerIntegrity={ledgerIntegrity}
            history={history}
            ecosystemBody={ecosystemBody}
            omegaCommand={omegaCommand}
            notionSchemaSync={notionSchemaSync}
            onSyncNotionSchema={() => void syncNotionSchema()}
            onFocusCommand={setOmegaIntent}
          />
          <DeepSection
            id="water-flow"
            title="KAI water-flow trace"
            subtitle="Finite provenance trace of a pipeline receipt — never an execution"
            isOpen={!!openSections['water-flow']}
            onToggle={toggleSection}
            keepMounted
          >
            <div style={{ padding: '14px' }}>
              <WaterFlowPanel frames={projectCommandWaterFlow(omegaCommand)} />
            </div>
          </DeepSection>
          <EntityBodyPanel data={entityBody} scope="full" />
        </section>

        {/* Prompt */}
        <h1
          style={{
            fontSize: '28px',
            fontWeight: 600,
            color: theme.text,
            textAlign: 'center',
            margin: '0 0 28px',
            letterSpacing: '-0.5px',
          }}
        >
          What shall we make real?
        </h1>

        {/* Input */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            alignItems: 'stretch',
          }}
        >
          <input
            value={omegaIntent}
            onChange={(e) => setOmegaIntent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && omegaIntent.trim() && !omegaLoading) {
                proposeOmegaCommand();
              }
            }}
            maxLength={2000}
            placeholder="Tell me what you're trying to do…"
            style={{
              flex: 1,
              padding: '14px 18px',
              background: theme.surface,
              border: `1px solid ${theme.borderBright}`,
              borderRadius: theme.radiusPill,
              color: theme.text,
              fontFamily: theme.fontSans,
              fontSize: '15px',
              outline: 'none',
            }}
          />
          <button
            onClick={proposeOmegaCommand}
            disabled={omegaLoading || !omegaIntent.trim()}
            style={{
              padding: '0 22px',
              borderRadius: theme.radiusPill,
              border: 'none',
              background: omegaLoading || !omegaIntent.trim() ? `${theme.accent}44` : theme.accent,
              color: theme.bg,
              fontFamily: theme.fontSans,
              fontSize: '18px',
              fontWeight: 700,
              cursor: omegaLoading || !omegaIntent.trim() ? 'not-allowed' : 'pointer',
              opacity: omegaLoading || !omegaIntent.trim() ? 0.5 : 1,
              transition: 'opacity 0.2s',
            }}
          >
            →
          </button>
        </div>

        {/* Front-facing receipt: the created command must be visible where it was asked for. */}
        {omegaCommand?.command && (
          <div
            role="status"
            aria-label="Command receipt"
            style={{
              marginTop: '14px',
              padding: '12px 16px',
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              background: theme.surface,
              border: `1px solid ${theme.borderBright}`,
              borderRadius: theme.radiusSmall,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '10px',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: theme.textMuted,
                }}
              >
                Command {omegaCommand.command.status} · not executed
              </div>
              <div
                style={{
                  marginTop: '4px',
                  fontFamily: theme.fontMono,
                  fontSize: '12px',
                  color: theme.text,
                  overflowWrap: 'anywhere',
                }}
              >
                {omegaCommand.command.commandId}
              </div>
            </div>
            <button
              type="button"
              onClick={revealOmegaReceipt}
              style={{
                padding: '8px 16px',
                borderRadius: theme.radiusPill,
                border: `1px solid ${theme.borderBright}`,
                background: 'transparent',
                color: theme.accent,
                fontFamily: theme.fontSans,
                fontSize: '11px',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer',
              }}
            >
              Review &amp; authorize
            </button>
          </div>
        )}

        {/* Mode buttons */}
        <div
          style={{
            display: 'flex',
            gap: '10px',
            marginTop: '14px',
            flexWrap: 'wrap',
          }}
        >
          {MODE_BUTTONS.map((mode) => (
            <button
              key={mode.label}
              onClick={() => setOmegaIntent(mode.template)}
              style={{
                padding: '8px 16px',
                borderRadius: theme.radiusPill,
                border: `1px solid ${theme.border}`,
                background: 'transparent',
                color: theme.textMuted,
                fontFamily: theme.fontSans,
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'border-color 0.2s, color 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = theme.borderBright;
                e.currentTarget.style.color = theme.text;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = theme.border;
                e.currentTarget.style.color = theme.textMuted;
              }}
            >
              {mode.icon} {mode.label}
            </button>
          ))}
        </div>

        <section
          aria-label="Background working mood and backend full-stack organs"
          aria-hidden={!backgroundWorkspaceOpen}
          style={{ display: backgroundWorkspaceOpen ? 'block' : 'none' }}
        >
          <DeepSection
            id="flow"
            title="Intent flow"
            subtitle="Propose → approve → execute → observe, bounded by authority"
            isOpen={!!openSections.flow}
            onToggle={toggleSection}
            keepMounted
          >
            <div style={{ padding: '14px' }}>
              <IntentFlow
                command={omegaCommand}
                loading={omegaLoading}
                onApprove={approveOmegaCommand}
                onExecute={executeOmegaCommand}
                onObserve={observeOmegaReality}
                observedState={omegaObservedState}
                onObservedStateChange={setOmegaObservedState}
                onViewEvidence={() => {
                  openSection('lifecycle');
                  setOpenStageId('evidence');
                }}
                onViewTimeline={() => {
                  openSection('lifecycle');
                  setOpenStageId('remember');
                }}
                onDismiss={dismissCommand}
                simulationMode={simulationMode}
                humanGateRequired={humanGateRequired}
              />
            </div>
          </DeepSection>

          <DeepSection
            id="organs"
            title="Ambient organs"
            subtitle="ƆREADE console · mood codex · divergence alerts"
            isOpen={!!openSections.organs}
            onToggle={toggleSection}
            keepMounted
          >
            <div style={{ padding: '14px' }}>
              <OreadConsole />
              <MoodCodexPanel />
              <DivergenceAlertsPanel />
            </div>
          </DeepSection>

          <DeepSection
            id="value"
            title="Value & connectors"
            subtitle="Value navigator proposals · GitHub connector observation"
            isOpen={!!openSections.value}
            onToggle={toggleSection}
            keepMounted
          >
            <div style={{ padding: '14px' }}>
              <ValueNavigatorPanel />
              <VoosPanel receipt={voosReceipt} onReceipt={setVoosReceipt} />
              <ConnectorPanel />
            </div>
          </DeepSection>
        </section>
          </>
        )}
      </main>

      {/* Mirror-water lifecycle flow */}
      <div
        aria-hidden={!backgroundWorkspaceOpen}
        style={{
          maxWidth: '720px',
          width: '100%',
          margin: '0 auto',
          padding: '8px 24px 60px',
          display: backgroundWorkspaceOpen && !settingsOpen ? 'block' : 'none',
        }}
      >
        <DeepSection
          id="lifecycle"
          title="Mirror-water lifecycle"
          subtitle="Nine evidence-backed stages — nothing collapses on assumption"
          isOpen={!!openSections.lifecycle}
          onToggle={toggleSection}
          keepMounted
        >
          <div style={{ padding: '14px' }}>
            <LifecycleFlow
              stages={lifecycleStages}
              openStageId={openStageId}
              onStageToggle={(id) => setOpenStageId(id || null)}
            />
          </div>
        </DeepSection>
      </div>
    </div>
  );
}
