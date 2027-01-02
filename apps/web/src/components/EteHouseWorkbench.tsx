import { useEffect, useState, type FormEvent } from 'react';
import { summarizeHouseStreamEvent } from '../lib/stream-events';
import {
  eteQuery,
  requestEteJson,
  type BiomimeticWaterResponse,
  type EteActionItem,
  type EteCivicExchangeItem,
  type EteConsentRecord,
  type EteMemoryItem,
  type EteOrganId,
  type EteResourceObservationItem,
  type EteSanctuaryAuditItem,
  type EteSanctuaryState,
  type FourBeatOmiWaveResponse,
  type FourPillarCompressResponse,
  type FourPillarExpandResponse,
  type HouseFlowHistoryResponse,
  type HouseTotalFlowHistoryEntry,
  type HouseTotalFlowResponse,
  type PcBrowseResponse,
  eteApiPath,
  type OmiPrismEvaluateResponse,
  type OmiPrismLawResponse,
  type OmiSoulBridgeResponse,
  type OmiWaveSimulationResponse,
  type SoulPreflightResponse,
  type VroReconcileResponse,
  type VroStageResponse,
  type VroVaultEntryView,
  type VroVaultOverviewResponse,
} from '../ete-house-client';

export type EteWorkbenchTab = 'sanctuary' | 'consents' | 'resources' | 'actions' | 'memories' | 'bridge' | 'omi-prism' | 'vro-vault';

const TAB_LABELS: Array<{ id: EteWorkbenchTab; label: string }> = [
  { id: 'sanctuary', label: 'Sanctuary (Slice 3)' },
  { id: 'consents', label: 'Consents (Slice 2)' },
  { id: 'resources', label: 'Resources & SOUL (Slice 4)' },
  { id: 'actions', label: 'Actions (Slice 5)' },
  { id: 'memories', label: 'Memories (Slice 6)' },
  { id: 'bridge', label: 'Civic Bridge (Slice 7)' },
  { id: 'omi-prism', label: 'G_Ø Prism (V₁–V₄)' },
  { id: 'vro-vault', label: 'VRØ Vault & 11:11' },
];

type Props = {
  activeTab: EteWorkbenchTab;
  onTabChange: (tab: EteWorkbenchTab) => void;
  onRefreshOverview?: () => Promise<void> | void;
};

type FeedbackState = {
  tone: 'neutral' | 'ok' | 'error';
  message: string;
};

export function EteHouseWorkbench({ activeTab, onTabChange, onRefreshOverview }: Props) {
  const [participantId, setParticipantId] = useState('human-root');
  const [actorId, setActorId] = useState('human-root');
  const [activeConsentId, setActiveConsentId] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    tone: 'neutral',
    message: 'Idle in local sanctuary. Trigger any explicit request below.',
  });
  const [busy, setBusy] = useState(false);

  // Slice 3 Sanctuary
  const [sanctuary, setSanctuary] = useState<EteSanctuaryState | null>(null);
  const [sanctuaryAudit, setSanctuaryAudit] = useState<EteSanctuaryAuditItem[]>([]);
  const [sanctuaryReason, setSanctuaryReason] = useState('Human-controlled Sanctuary boundary check');

  // Slice 2 Consents
  const [consents, setConsents] = useState<EteConsentRecord[]>([]);
  const [consentRole, setConsentRole] = useState('adult');
  const [guardianId, setGuardianId] = useState('');
  const [consentScope, setConsentScope] = useState('house:flow house:vitality house:resonance house:delta');
  const [consentPurpose, setConsentPurpose] = useState('Local ETE sanctuary household stewardship');
  const [consentRetentionDays, setConsentRetentionDays] = useState('30');
  const [contributorAttributed, setContributorAttributed] = useState(true);
  const [ageSafeMinimal, setAgeSafeMinimal] = useState(true);

  // Slice 4 Resources & D13 SOUL Preflight
  const [resources, setResources] = useState<EteResourceObservationItem[]>([]);
  const [resourceOrgan, setResourceOrgan] = useState<'flow' | 'vitality'>('flow');
  const [resourceKey, setResourceKey] = useState('cistern.reserve.liters');
  const [resourceSourceId, setResourceSourceId] = useState('local-ultrasonic-level-1');
  const [resourceValue, setResourceValue] = useState('420');
  const [resourceUnit, setResourceUnit] = useState('L');
  const [resourceUncertainty, setResourceUncertainty] = useState('+/-5L');
  const [resourceMaxAge, setResourceMaxAge] = useState('600');

  const [soulActionId, setSoulActionId] = useState('cistern-valve-check');
  const [soulAuthority, setSoulAuthority] = useState(true);
  const [soulConsent, setSoulConsent] = useState(true);
  const [soulBody, setSoulBody] = useState(true);
  const [soulSpirit, setSoulSpirit] = useState(true);
  const [soulEvidence, setSoulEvidence] = useState(true);
  const [presenceImpact, setPresenceImpact] = useState('0.9');
  const [mentalImpact, setMentalImpact] = useState('0.9');
  const [culturalImpact, setCulturalImpact] = useState('0.9');
  const [harmRisk, setHarmRisk] = useState('0.05');
  const [soulResult, setSoulResult] = useState<SoulPreflightResponse | null>(null);
  const [soulMirrorAgentId, setSoulMirrorAgentId] = useState('mind');
  const [soulMirrorClaim, setSoulMirrorClaim] = useState('MIRROR');
  const [omiSoulBridge, setOmiSoulBridge] = useState<OmiSoulBridgeResponse | null>(null);

  // Slice 5 Actions
  const [actions, setActions] = useState<EteActionItem[]>([]);
  const [actionProposerId, setActionProposerId] = useState('flow-planner-worker');
  const [actionResourceId, setActionResourceId] = useState('');
  const [actionDeviceId, setActionDeviceId] = useState('cistern-intake-valve');
  const [actionCapability, setActionCapability] = useState('set-flow-rate');
  const [actionScope, setActionScope] = useState('house:flow:valve');
  const [actionHazard, setActionHazard] = useState('moderate');
  const [actionMagnitude, setActionMagnitude] = useState('20');
  const [actionMinMagnitude, setActionMinMagnitude] = useState('0');
  const [actionMaxMagnitude, setActionMaxMagnitude] = useState('40');
  const [actionMode, setActionMode] = useState<'dry-run' | 'physical'>('dry-run');
  const [actionSafeFail, setActionSafeFail] = useState('close-intake-valve');
  const [actionRecoveryPath, setActionRecoveryPath] = useState('verify-gauge-pressure');
  const [actionHarmRisk, setActionHarmRisk] = useState('0.02');
  const [actionTransitionNote, setActionTransitionNote] = useState('Confirmed gauge pressure and safe limits');

  // Slice 6 Memories
  const [memories, setMemories] = useState<EteMemoryItem[]>([]);
  const [memoryOrgan, setMemoryOrgan] = useState<'resonance' | 'delta'>('resonance');
  const [memoryKind, setMemoryKind] = useState('oral-history');
  const [memoryTitle, setMemoryTitle] = useState('Jakpa Evening River Proverb');
  const [memoryContent, setMemoryContent] = useState('Water remembers every bend without losing its source.');
  const [memoryContext, setMemoryContext] = useState('Attributed by elder at evening table');
  const [memoryReason, setMemoryReason] = useState('Clarified attributed nuance');
  const [memoryCorrectionText, setMemoryCorrectionText] = useState('Water remembers every bend and returns clean.');

  // Slice 7 Civic Bridge
  const [exchanges, setExchanges] = useState<EteCivicExchangeItem[]>([]);
  const [bridgeOrgan, setBridgeOrgan] = useState<Exclude<EteOrganId, 'origin'>>('flow');
  const [bridgeCategory, setBridgeCategory] = useState('community');
  const [bridgeNeed, setBridgeNeed] = useState('Share anonymized rainwater surplus status');
  const [bridgeAffectedScope, setBridgeAffectedScope] = useState('Aggregate cistern liters only; no names');
  const [bridgePurpose, setBridgePurpose] = useState('Neighborhood dry-season water coordination');
  const [bridgeRecipient, setBridgeRecipient] = useState('jakpa-watershed-mesh');
  const [bridgeRetentionDays, setBridgeRetentionDays] = useState('7');
  const [bridgePayload, setBridgePayload] = useState('{"surplusBand":"MODERATE"}');
  const [bridgeExpectedOutcome, setBridgeExpectedOutcome] = useState('ACK_RECEIVED_200');
  const [bridgeExternalDispatch, setBridgeExternalDispatch] = useState(false);
  const [bridgeObservedSource, setBridgeObservedSource] = useState('manual-community-receipt');
  const [bridgeObservedOutcome, setBridgeObservedOutcome] = useState('ACK_RECEIVED_200');

  // G_Ø Null-Space & Omi Orthogonal Prism
  const [omiIntent, setOmiIntent] = useState('Reflect cleared Omi flow without leaking protected ancestral or secret state');
  const [omiAuthority, setOmiAuthority] = useState<'READ_ONLY' | 'AUTONOMOUS'>('READ_ONLY');
  const [omiSurfacePath, setOmiSurfacePath] = useState('docs/G0-NULL-SPACE-OMI-PRISM.md');
  const [omiExternalDispatch, setOmiExternalDispatch] = useState(false);
  const [omiLaw, setOmiLaw] = useState<OmiPrismLawResponse | null>(null);
  const [omiResult, setOmiResult] = useState<OmiPrismEvaluateResponse | null>(null);

  // VRØ Vault, 11:11 Symmetry & Canopy Wave
  const [vroIntent, setVroIntent] = useState('Stage bounded Version Zero canopy delta locally');
  const [vroExpected, setVroExpected] = useState('Local Lagos cistern delta verified');
  const [vroTarget, setVroTarget] = useState('local-canopy-outbox');
  const [vroObserved, setVroObserved] = useState('Local Lagos cistern delta verified');
  const [vroSource, setVroSource] = useState<'caller' | 'independent'>('independent');
  const [vroEntries, setVroEntries] = useState<VroVaultEntryView[]>([]);
  const [vroSummary, setVroSummary] = useState<VroVaultOverviewResponse['summary'] | null>(null);
  const [waveNodes, setWaveNodes] = useState('8');
  const [waveRounds, setWaveRounds] = useState('4');
  const [waveSim, setWaveSim] = useState<OmiWaveSimulationResponse | null>(null);
  const [fourBeatWave, setFourBeatWave] = useState<FourBeatOmiWaveResponse | null>(null);
  const [biomimeticPhase, setBiomimeticPhase] = useState('0.65');
  const [biomimeticIncludeEcho, setBiomimeticIncludeEcho] = useState(false);
  const [biomimeticStageCoral, setBiomimeticStageCoral] = useState(false);
  const [biomimeticWater, setBiomimeticWater] = useState<BiomimeticWaterResponse | null>(null);
  const [flowBrowseUrl, setFlowBrowseUrl] = useState('');
  const [flowPcPath, setFlowPcPath] = useState('docs');
  const [flowUseOllama, setFlowUseOllama] = useState(false);
  const [totalFlowResult, setTotalFlowResult] = useState<HouseTotalFlowResponse | null>(null);
  const [flowHistory, setFlowHistory] = useState<HouseTotalFlowHistoryEntry[]>([]);
  const [pcBrowseResult, setPcBrowseResult] = useState<PcBrowseResponse | null>(null);
  const [fourPillarCompress, setFourPillarCompress] = useState<FourPillarCompressResponse | null>(null);
  const [fourPillarExpand, setFourPillarExpand] = useState<FourPillarExpandResponse | null>(null);
  const [liveFlowPulse, setLiveFlowPulse] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'vro-vault') return;
    let active = true;

    void requestEteJson<HouseFlowHistoryResponse>('/v1/house/flow/history').then((res) => {
      if (active && res.ok && Array.isArray(res.data.flows)) {
        setFlowHistory(res.data.flows);
      }
    });

    if (typeof EventSource === 'undefined') {
      return () => {
        active = false;
      };
    }

    let source: EventSource;
    try {
      source = new EventSource(eteApiPath('/v1/stream'));
    } catch {
      return () => {
        active = false;
      };
    }

    source.onmessage = (evt) => {
      if (!active) return;
      const summary = summarizeHouseStreamEvent(evt.data);
      if (!summary || summary.event !== 'HOUSE_TOTAL_FLOW') return;
      setLiveFlowPulse(summary.summary);
      try {
        const envelope = JSON.parse(String(evt.data ?? '{}')) as { data?: Record<string, unknown> };
        const d = envelope.data ?? {};
        const entry: HouseTotalFlowHistoryEntry = {
          id: typeof d.flowId === 'string' ? d.flowId : `live-${Date.now()}`,
          source: typeof d.source === 'string' ? d.source : 'api',
          intent: typeof d.intent === 'string' ? d.intent : summary.summary,
          status: typeof d.status === 'string' ? d.status : 'UNKNOWN',
          wallClockMs: 0,
          portsActive: typeof d.portsActive === 'number' ? d.portsActive : 0,
          portsTotal: typeof d.portsTotal === 'number' ? d.portsTotal : 5,
          brainStatus: typeof d.engine === 'string' ? 'VERIFIED' : 'UNKNOWN',
          brainEngine: typeof d.engine === 'string' ? d.engine : 'unknown',
          vaultEntryId: typeof d.vaultEntryId === 'string' ? d.vaultEntryId : null,
          browseUrl: typeof d.url === 'string' ? d.url : null,
          pcPath: typeof d.pcPath === 'string' ? d.pcPath : null,
          evidenceHashPrefix: typeof d.hashPrefix === 'string' ? d.hashPrefix : null,
          observedAt: typeof d.observedAt === 'string' ? d.observedAt : new Date().toISOString(),
        };
        setFlowHistory((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 20));
      } catch {
        // Ignore malformed SSE payload
      }
    };

    return () => {
      active = false;
      source.close();
    };
  }, [activeTab]);

  const notifyRefreshOverview = async () => {
    await onRefreshOverview?.();
  };

  const runActionWithFeedback = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setFeedback({ tone: 'neutral', message: 'Request in progress…' });
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  const refreshSanctuary = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ sanctuary?: EteSanctuaryState; recentAudit?: EteSanctuaryAuditItem[] }>(
        '/v1/house/ete/sanctuary',
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Sanctuary check failed (${res.error}): ${res.detail}` });
        return;
      }
      setSanctuary(res.data.sanctuary ?? null);
      setSanctuaryAudit(Array.isArray(res.data.recentAudit) ? res.data.recentAudit : []);
      setFeedback({
        tone: 'ok',
        message: `Sanctuary=${res.data.sanctuary?.enforcement ?? 'UNKNOWN'} · blocked=${res.data.sanctuary?.blockedAttemptsCount ?? 0} · execution=NOT_EXECUTED`,
      });
    });

  const toggleSanctuary = (nextEnabled: boolean) =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ sanctuary?: EteSanctuaryState; recentAudit?: EteSanctuaryAuditItem[] }>(
        '/v1/house/ete/sanctuary',
        {
          method: 'POST',
          body: { enabled: nextEnabled, actorId, reason: sanctuaryReason },
        },
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Sanctuary update denied (${res.error}): ${res.detail}` });
        return;
      }
      setSanctuary(res.data.sanctuary ?? null);
      setSanctuaryAudit(Array.isArray(res.data.recentAudit) ? res.data.recentAudit : []);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Sanctuary updated: ${res.data.sanctuary?.enforcement ?? 'UNKNOWN'} by ${actorId} · ledgerMutation=false`,
      });
    });

  const loadConsents = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ consents?: EteConsentRecord[] }>(
        `/v1/house/ete/consents${eteQuery({ participantId, actorId })}`,
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Consent list blocked (${res.error}): ${res.detail}` });
        return;
      }
      const list = Array.isArray(res.data.consents) ? res.data.consents : [];
      setConsents(list);
      if (!activeConsentId && list[0]?.id) setActiveConsentId(list[0].id);
      setFeedback({ tone: 'ok', message: `Loaded ${list.length} consent grant(s) for ${participantId}.` });
    });

  const handleGrantConsent = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const organIds = consentRole === 'youth' ? ['delta'] : ['flow', 'delta', 'vitality', 'resonance'];
      const payload: Record<string, unknown> = {
        participantId,
        actingParticipantId: actorId,
        actingRole: consentRole === 'youth' ? 'guardian' : consentRole,
        role: consentRole,
        scope: consentScope,
        organIds,
        purposeNote: consentPurpose,
        optIn: true,
        contributorAttributed,
        retentionDays: Number(consentRetentionDays) || 30,
      };
      if (consentRole === 'youth') {
        payload.guardianId = guardianId.trim() || actorId;
        payload.ageSafeMinimalCollection = ageSafeMinimal;
      }
      const res = await requestEteJson<{ consent?: EteConsentRecord }>('/v1/house/ete/consents', {
        method: 'POST',
        body: payload,
      });
      if (!res.ok || !res.data.consent) {
        setFeedback({
          tone: 'error',
          message: `Consent denied (${res.ok ? 'INVALID_RESPONSE' : res.error}): ${res.ok ? 'Missing consent' : res.detail}`,
        });
        return;
      }
      const created = res.data.consent;
      setConsents((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setActiveConsentId(created.id);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Consent ${created.id} (${created.status}) granted for ${created.participantId} · execution=NOT_EXECUTED`,
      });
    });
  };

  const transitionConsent = (id: string, action: 'revoke' | 'delete') =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ consent?: EteConsentRecord }>(
        `/v1/house/ete/consents/${encodeURIComponent(id)}/${action}`,
        {
          method: 'POST',
          body: { actorId, reason: `User requested consent ${action}` },
        },
      );
      if (!res.ok || !res.data.consent) {
        setFeedback({
          tone: 'error',
          message: `Consent ${action} failed (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Unknown error' : res.detail}`,
        });
        return;
      }
      const updated = res.data.consent;
      setConsents((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      await notifyRefreshOverview();
      setFeedback({ tone: 'ok', message: `Consent ${updated.id} transitioned to ${updated.status}.` });
    });

  const loadResources = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ resources?: EteResourceObservationItem[] }>(
        `/v1/house/ete/resources${eteQuery({ consentId: activeConsentId, actorId })}`,
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Resource read blocked (${res.error}): ${res.detail}` });
        return;
      }
      const list = Array.isArray(res.data.resources) ? res.data.resources : [];
      setResources(list);
      if (!actionResourceId && list[0]?.id) setActionResourceId(list[0].id);
      setFeedback({ tone: 'ok', message: `Loaded ${list.length} authorized resource observation(s) · readOnly=true` });
    });

  const handleObserveResource = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const nowIso = new Date().toISOString();
      const res = await requestEteJson<{ resource?: EteResourceObservationItem }>('/v1/house/ete/resources/observe', {
        method: 'POST',
        body: {
          consentId: activeConsentId,
          actorId,
          organId: resourceOrgan,
          resourceKey,
          sourceId: resourceSourceId,
          value: resourceValue,
          unit: resourceUnit || undefined,
          uncertainty: resourceUncertainty,
          maxAgeSeconds: Number(resourceMaxAge) || 600,
          observedAt: nowIso,
          nowIso,
        },
      });
      if (!res.ok || !res.data.resource) {
        setFeedback({
          tone: 'error',
          message: `Resource observation blocked (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing record' : res.detail}`,
        });
        return;
      }
      const created = res.data.resource;
      setResources((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setActionResourceId(created.id);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Observed ${created.resourceKey}=${created.valueText}${created.unit ?? ''} (${created.freshnessStatus}/${created.status}) · physicalControl=${created.physicalControl}`,
      });
    });
  };

  const handleSoulPreflight = (event: FormEvent) =>
    void (async () => {
      event.preventDefault();
      await runActionWithFeedback(async () => {
        const res = await requestEteJson<SoulPreflightResponse>('/v1/house/soul/preflight', {
          method: 'POST',
          body: {
            actionId: soulActionId,
            consentId: activeConsentId || undefined,
            humanAuthorityVerified: soulAuthority,
            humanConsentVerified: soulConsent,
            bodyEvidenceObserved: soulBody,
            spiritEvidenceObserved: soulSpirit,
            soulEvidenceObserved: soulEvidence,
            presenceImpact: Number(presenceImpact),
            mentalWellbeingImpact: Number(mentalImpact),
            culturalVitalityImpact: Number(culturalImpact),
            harmRisk: Number(harmRisk),
          },
        });
        if (!res.ok) {
          const fallback = (res.data as SoulPreflightResponse | null) ?? {
            status: res.error,
            execution: 'NOT_EXECUTED',
            ledgerMutation: false,
            reasons: [res.detail],
          };
          setSoulResult(fallback);
          setFeedback({
            tone: 'error',
            message: `D13 SOUL gate ${fallback.status} (HTTP ${res.status}): ${res.detail}`,
          });
          return;
        }
        setSoulResult(res.data);
        setFeedback({
          tone: 'ok',
          message: `D13 SOUL Preflight=${res.data.status} · execution=${res.data.execution} · ledgerMutation=${String(res.data.ledgerMutation)}`,
        });
      });
    })();

  const handleRunOmiSoulBridge = () =>
    void runActionWithFeedback(async () => {
      const parsedPhase = Number(biomimeticPhase);
      const claimPayload = soulMirrorClaim.trim()
        ? { agentId: soulMirrorAgentId, claim: soulMirrorClaim.trim() }
        : undefined;
      const res = await requestEteJson<OmiSoulBridgeResponse>('/v1/house/omi-soul', {
        method: 'POST',
        body: {
          intent: vroIntent,
          phase_t: Number.isFinite(parsedPhase) ? parsedPhase : 0.65,
          ...(claimPayload ? { claim: claimPayload } : {}),
        },
      });
      if (!res.ok) {
        setOmiSoulBridge((res.data as unknown as OmiSoulBridgeResponse | null) ?? null);
        setFeedback({
          tone: 'error',
          message: `Omi × Soul AI ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setOmiSoulBridge(res.data);
      if (res.data.biomimetic) {
        setBiomimeticWater(res.data.biomimetic);
      }
      setFeedback({
        tone: 'ok',
        message: `Omi × Soul AI ${res.data.status} · holder=${res.data.soulVector.holder} · soulBoundary=${res.data.soulBoundaryStatus} · notion=${res.data.notionSoulAi.externalConnectorAuth} · execution=${res.data.execution}`,
      });
    });

  const loadActions = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ actions?: EteActionItem[] }>(
        `/v1/house/ete/actions${eteQuery({ consentId: activeConsentId, actorId })}`,
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Action list blocked (${res.error}): ${res.detail}` });
        return;
      }
      const list = Array.isArray(res.data.actions) ? res.data.actions : [];
      setActions(list);
      setFeedback({ tone: 'ok', message: `Loaded ${list.length} governed action proposal(s).` });
    });

  const handleProposeAction = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<{ action?: EteActionItem }>('/v1/house/ete/actions', {
        method: 'POST',
        body: {
          consentId: activeConsentId,
          actorId,
          proposerId: actionProposerId,
          organId: 'flow',
          resourceId: actionResourceId || undefined,
          deviceId: actionDeviceId,
          capability: actionCapability,
          requestedScope: actionScope,
          hazardClass: actionHazard,
          proposedMagnitude: Number(actionMagnitude),
          minMagnitude: Number(actionMinMagnitude),
          maxMagnitude: Number(actionMaxMagnitude),
          safeFailureBehavior: actionSafeFail,
          recoveryPath: actionRecoveryPath,
          executionMode: actionMode,
          humanAuthorityVerified: soulAuthority,
          spiritEvidenceObserved: soulSpirit,
          soulEvidenceObserved: soulEvidence,
          presenceImpact: Number(presenceImpact),
          mentalWellbeingImpact: Number(mentalImpact),
          culturalVitalityImpact: Number(culturalImpact),
          harmRisk: Number(actionHarmRisk),
        },
      });
      if (!res.ok || !res.data.action) {
        setFeedback({
          tone: 'error',
          message: `Action proposal blocked (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing action' : res.detail}`,
        });
        return;
      }
      const created = res.data.action;
      setActions((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Action ${created.id} ${created.lifecycleStatus} (SOUL=${created.soulPreflightStatus ?? 'UNKNOWN'}) · physicalControl=${created.physicalControl}`,
      });
    });
  };

  const transitionAction = (id: string, step: 'approve' | 'run' | 'override' | 'recover') =>
    runActionWithFeedback(async () => {
      const body: Record<string, unknown> = { actorId };
      if (step === 'approve') body.note = actionTransitionNote;
      if (step === 'override') body.reason = actionTransitionNote;
      if (step === 'recover') {
        body.recoveryNote = actionTransitionNote;
        if (actionResourceId) body.resourceId = actionResourceId;
      }
      const res = await requestEteJson<{ action?: EteActionItem }>(
        `/v1/house/ete/actions/${encodeURIComponent(id)}/${step}`,
        { method: 'POST', body },
      );
      if (!res.ok || !res.data.action) {
        setFeedback({
          tone: 'error',
          message: `Action ${step} halted (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing action' : res.detail} · physicalControl=NOT_EXECUTED`,
        });
        return;
      }
      const updated = res.data.action;
      setActions((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Action ${updated.id} -> ${updated.lifecycleStatus} · physicalControl=${updated.physicalControl}`,
      });
    });

  const loadMemories = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ memories?: EteMemoryItem[] }>(
        `/v1/house/ete/memories${eteQuery({ consentId: activeConsentId, actorId })}`,
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Memory list blocked (${res.error}): ${res.detail}` });
        return;
      }
      const list = Array.isArray(res.data.memories) ? res.data.memories : [];
      setMemories(list);
      setFeedback({
        tone: 'ok',
        message: `Loaded ${list.length} attributed generational memory entry(s) · verifiedFact=false`,
      });
    });

  const handleCreateMemory = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<{ memory?: EteMemoryItem }>('/v1/house/ete/memories', {
        method: 'POST',
        body: {
          consentId: activeConsentId,
          actorId,
          contributorId: actorId,
          organId: memoryOrgan,
          kind: memoryKind,
          claimType: memoryOrgan === 'delta' ? 'LEARNING_REFLECTION' : 'CONTRIBUTOR_STORY',
          title: memoryTitle,
          contentText: memoryContent,
          contextNote: memoryContext,
          requestedScope: memoryOrgan === 'delta' ? 'house:delta:lessons' : 'house:resonance:stories',
          claimVerifiedFact: false,
        },
      });
      if (!res.ok || !res.data.memory) {
        setFeedback({
          tone: 'error',
          message: `Memory intake rejected (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing memory' : res.detail}`,
        });
        return;
      }
      const created = res.data.memory;
      setMemories((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Memory ${created.id} stored (${created.epistemicStatus} · verifiedFact=${String(created.verifiedFact)})`,
      });
    });
  };

  const transitionMemory = (id: string, step: 'correct' | 'withdraw' | 'delete') =>
    runActionWithFeedback(async () => {
      const body: Record<string, unknown> = { actorId, reason: memoryReason };
      if (step === 'correct') body.contentText = memoryCorrectionText;
      const res = await requestEteJson<{ memory?: EteMemoryItem }>(
        `/v1/house/ete/memories/${encodeURIComponent(id)}/${step}`,
        { method: 'POST', body },
      );
      if (!res.ok || !res.data.memory) {
        setFeedback({
          tone: 'error',
          message: `Memory ${step} rejected (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing memory' : res.detail}`,
        });
        return;
      }
      const updated = res.data.memory;
      setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Memory ${updated.id} -> ${updated.lifecycleStatus} (v${updated.version} · ${updated.epistemicStatus} · verifiedFact=${String(updated.verifiedFact)})`,
      });
    });

  const loadExchanges = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<{ exchanges?: EteCivicExchangeItem[] }>(
        `/v1/house/ete/bridge${eteQuery({ consentId: activeConsentId, actorId })}`,
      );
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Bridge read blocked (${res.error}): ${res.detail}` });
        return;
      }
      const list = Array.isArray(res.data.exchanges) ? res.data.exchanges : [];
      setExchanges(list);
      setFeedback({
        tone: 'ok',
        message: `Loaded ${list.length} minimized civic exchange(s) · transport=NONE · externalNetworkSent=false`,
      });
    });

  const handleStageBridge = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<{ exchange?: EteCivicExchangeItem }>('/v1/house/ete/bridge', {
        method: 'POST',
        body: {
          consentId: activeConsentId,
          actorId,
          organId: bridgeOrgan,
          resourceCategory: bridgeCategory,
          need: bridgeNeed,
          affectedScope: bridgeAffectedScope,
          purpose: bridgePurpose,
          recipient: bridgeRecipient,
          retentionDays: Number(bridgeRetentionDays) || 7,
          revocationPath: activeConsentId ? `POST /v1/house/ete/consents/${activeConsentId}/revoke` : '',
          minimizedPayload: bridgePayload,
          dataMinimized: true,
          requestedScope: `house:${bridgeOrgan}:bridge`,
          expectedOutcome: bridgeExpectedOutcome,
          externalDispatchRequested: bridgeExternalDispatch,
          humanAuthorityVerified: soulAuthority,
          bodyEvidenceObserved: soulBody,
          spiritEvidenceObserved: soulSpirit,
          soulEvidenceObserved: soulEvidence,
          presenceImpact: Number(presenceImpact),
          mentalWellbeingImpact: Number(mentalImpact),
          culturalVitalityImpact: Number(culturalImpact),
          harmRisk: Number(harmRisk),
        },
      });
      if (!res.ok || !res.data.exchange) {
        setFeedback({
          tone: 'error',
          message: `Bridge halted (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing exchange' : res.detail} · transport=NONE`,
        });
        return;
      }
      const created = res.data.exchange;
      setExchanges((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Bridge ${created.id} staged (${created.dispatchStatus}) · transport=${created.transport} · externalNetworkSent=${String(created.externalNetworkSent)}`,
      });
    });
  };

  const transitionBridge = (id: string, step: 'observe' | 'disconnect') =>
    runActionWithFeedback(async () => {
      const body: Record<string, unknown> =
        step === 'observe'
          ? { actorId, observationSource: bridgeObservedSource, observedOutcome: bridgeObservedOutcome }
          : { actorId, reason: 'Manual participant civic disconnect' };
      const res = await requestEteJson<{ exchange?: EteCivicExchangeItem }>(
        `/v1/house/ete/bridge/${encodeURIComponent(id)}/${step}`,
        { method: 'POST', body },
      );
      if (!res.ok || !res.data.exchange) {
        setFeedback({
          tone: 'error',
          message: `Bridge ${step} failed (${res.ok ? 'ERROR' : res.error}): ${res.ok ? 'Missing exchange' : res.detail}`,
        });
        return;
      }
      const updated = res.data.exchange;
      setExchanges((prev) => prev.map((ex) => (ex.id === updated.id ? updated : ex)));
      await notifyRefreshOverview();
      setFeedback({
        tone: 'ok',
        message: `Bridge ${updated.id} -> ${updated.dispatchStatus} · transport=${updated.transport}`,
      });
    });

  const loadOmiPrismLaw = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<OmiPrismLawResponse>('/v1/house/omi-prism');
      if (!res.ok) {
        setOmiLaw(null);
        setFeedback({ tone: 'error', message: `G_Ø Null-Space check failed (${res.error}): ${res.detail}` });
        return;
      }
      setOmiLaw(res.data);
      setFeedback({
        tone: 'ok',
        message: `G_Ø Null-Space ${res.data.status} · Sanctuary=${res.data.sanctuary?.enforcement ?? 'UNKNOWN'} · flipSwitch=${String(res.data.flipSwitch)} · execution=${res.data.execution}`,
      });
    });

  const handleEvaluateOmiPrism = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const trimmedPaths = omiSurfacePath
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const res = await requestEteJson<OmiPrismEvaluateResponse>('/v1/house/omi-prism', {
        method: 'POST',
        body: {
          intent: omiIntent,
          authority: omiAuthority,
          externalDispatchRequested: omiExternalDispatch,
          surfacePaths: trimmedPaths,
          channels: {
            flow: 'lagos-local-mesh',
            delta: 'dav-1536',
            vector: 'V1..V4',
            resonance: 'air-gapped-in-taproot',
            origin: 'air-gapped-in-sanctuary',
          },
        },
      });
      if (!res.ok) {
        setOmiResult((res.data as OmiPrismEvaluateResponse | null) ?? null);
        setFeedback({
          tone: 'error',
          message: `G_Ø Omi Prism ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setOmiResult(res.data);
      setFeedback({
        tone: 'ok',
        message: `G_Ø Omi Prism ${res.data.status} (${res.data.reasonCode}) · vectors=${res.data.vectors?.length ?? 0} · flipSwitch=${String(res.data.flipSwitch)} · execution=${res.data.execution}`,
      });
    });
  };

  const refreshVroVault = () =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<VroVaultOverviewResponse>('/v1/house/vro-vault');
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `VRØ Vault check failed (${res.error}): ${res.detail}` });
        return;
      }
      setVroSummary(res.data.summary ?? null);
      setVroEntries(Array.isArray(res.data.entries) ? res.data.entries : []);
      setFeedback({
        tone: 'ok',
        message: `VRØ Vault total=${res.data.summary?.total ?? 0} · verified=${res.data.summary?.verified ?? 0} · externalSends=0 · execution=${res.data.execution}`,
      });
    });

  const handleStageVroDelta = (event: FormEvent) => {
    event.preventDefault();
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<VroStageResponse>('/v1/house/vro-vault/stage', {
        method: 'POST',
        body: {
          intent: vroIntent,
          expected: vroExpected,
          target: vroTarget,
          channels: {
            flow: 'lagos-local-mesh',
            delta: 'vr0-delta',
            vector: 'V1_FLOW',
            resonance: 'air-gapped-in-taproot',
            origin: 'air-gapped-in-sanctuary',
          },
        },
      });
      if (!res.ok || !res.data.entry) {
        setFeedback({
          tone: 'error',
          message: `VRØ stage blocked (${res.ok ? 'ERROR' : res.error}, HTTP ${res.status}): ${res.ok ? 'Missing entry' : res.detail}`,
        });
        return;
      }
      const created = res.data.entry;
      setVroEntries((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setFeedback({
        tone: 'ok',
        message: `VRØ ${created.id} staged (${created.status} · ${created.outboxState} · transport=${created.transport})`,
      });
    });
  };

  const reconcileVroEntry = (id: string) =>
    runActionWithFeedback(async () => {
      const res = await requestEteJson<VroReconcileResponse>(
        `/v1/house/vro-vault/${encodeURIComponent(id)}/reconcile`,
        {
          method: 'POST',
          body: { observed: vroObserved, source: vroSource },
        },
      );
      if (!res.ok || !res.data.entry) {
        setFeedback({
          tone: 'error',
          message: `11:11 reconcile ${res.ok ? 'ERROR' : res.error} (HTTP ${res.status}): ${res.ok ? 'Missing entry' : res.detail}`,
        });
        return;
      }
      const updated = res.data.entry;
      setVroEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedback({
        tone: 'ok',
        message: `11:11 symmetry ${res.data.symmetry11_11} · ${updated.status} · execution=${res.data.execution}`,
      });
    });

  const handleSimulateOmiWave = () =>
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<OmiWaveSimulationResponse>('/v1/house/omi-wave/simulate', {
        method: 'POST',
        body: { nodes: Number(waveNodes) || 8, rounds: Number(waveRounds) || 4, unitFlow: 10, supportWeight: 1 },
      });
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Omi Wave simulation rejected (${res.error}): ${res.detail}` });
        return;
      }
      setWaveSim(res.data);
      setFeedback({
        tone: 'ok',
        message: `Omi Wave ${res.data.status} (verified=${String(res.data.verified)}, middlemanSkim=${res.data.middlemanSkim}, externalPayments=${res.data.externalPayments})`,
      });
    });

  const handleRunFourBeatOmiWave = () =>
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<FourBeatOmiWaveResponse>('/v1/house/omi-wave/four-beat', {
        method: 'POST',
        body: {
          intent: vroIntent,
          context: vroExpected,
          nodes: Number(waveNodes) || 8,
          rounds: Number(waveRounds) || 4,
          unitFlow: 10,
          supportWeight: 1,
          channels: {
            flow: 'canopy-proof-of-flow',
            delta: 'four-beat',
            vector: 'V1..V4',
            resonance: 'air-gapped-in-taproot',
            origin: 'air-gapped-in-sanctuary',
          },
        },
      });
      if (!res.ok) {
        setFeedback({ tone: 'error', message: `Four-Beat Wave ${res.error} (HTTP ${res.status}): ${res.detail}` });
        return;
      }
      setFourBeatWave(res.data);
      setFeedback({
        tone: 'ok',
        message: `Four-Beat Wave ${res.data.status} (${res.data.triad?.formula ?? 'Spirit ⊗ Body ⊗ Soul'} · verified=${String(res.data.verified)} · execution=${res.data.execution})`,
      });
    });

  const handleRunBiomimeticWater = () =>
    void runActionWithFeedback(async () => {
      const parsedPhase = Number(biomimeticPhase);
      const res = await requestEteJson<BiomimeticWaterResponse>('/v1/house/biomimetic', {
        method: 'POST',
        body: {
          intent: vroIntent,
          phase_t: Number.isFinite(parsedPhase) ? parsedPhase : 0.65,
          ...(biomimeticIncludeEcho
            ? {
                expected: vroExpected,
                observed: vroObserved,
                observationSource: vroSource,
              }
            : {}),
          stageCoral: biomimeticStageCoral,
          channels: {
            flow: 'biomimetic-water-matrix',
            delta: 'nautilus-ease',
            vector: 'octopus-8-arms',
            resonance: 'air-gapped-in-taproot',
            origin: 'air-gapped-in-sanctuary',
          },
        },
      });
      if (!res.ok) {
        setBiomimeticWater((res.data as BiomimeticWaterResponse | null) ?? null);
        setFeedback({ tone: 'error', message: `Biomimetic Water ${res.error} (HTTP ${res.status}): ${res.detail}` });
        return;
      }
      setBiomimeticWater(res.data);
      const staged = res.data.coralStagedEntry;
      if (staged) {
        setVroEntries((prev) => [staged, ...prev.filter((item) => item.id !== staged.id)]);
      }
      setFeedback({
        tone: 'ok',
        message: `Biomimetic Water ${res.data.status} (${res.data.receipt.biomimetic_organ} · ${res.data.nautilus.stage} Ease=${res.data.nautilus.ease} · execution=${res.data.execution}${staged ? ` · coral=${staged.id}` : ''})`,
      });
    });

  const handleBrowsePcWorkspace = () =>
    void runActionWithFeedback(async () => {
      const targetPath = flowPcPath.trim() || '.';
      const res = await requestEteJson<PcBrowseResponse>('/v1/house/pc/browse', {
        method: 'POST',
        body: { path: targetPath },
      });
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: `PC Browse ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setPcBrowseResult(res.data);
      setFeedback({
        tone: 'ok',
        message: `PC Browse ${res.data.kind} (${res.data.relativePath}) · G_Ø enforced · execution=${res.data.execution}`,
      });
    });

  const handleRefreshFlowHistory = () =>
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<HouseFlowHistoryResponse>('/v1/house/flow/history');
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: `Flow Mirror ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      const flows = Array.isArray(res.data.flows) ? res.data.flows : [];
      setFlowHistory(flows);
      setFeedback({
        tone: 'ok',
        message: `PC↔Web Flow Mirror synchronized (${flows.length} recorded flow(s)) · execution=${res.data.execution ?? 'NOT_EXECUTED'}`,
      });
    });

  const handleCompressFourPillars = () =>
    void runActionWithFeedback(async () => {
      const res = await requestEteJson<FourPillarCompressResponse>('/v1/house/continuum/compress', {
        method: 'POST',
        body: { intent: vroIntent },
      });
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: `4-Pillar Compress ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setFourPillarCompress(res.data);
      setFourPillarExpand(null);
      setFeedback({
        tone: 'ok',
        message: `4-Pillar Compress ${res.data.status} · matrix=${res.data.matrix?.records ?? 0}/${res.data.matrix?.capacity ?? 256} · notion=${res.data.pillars?.notionSoulAi?.externalConnectorAuth ?? 'UNKNOWN'} · execution=${res.data.execution ?? 'NOT_EXECUTED'}`,
      });
    });

  const handleExpandFourPillars = () =>
    void runActionWithFeedback(async () => {
      if (!fourPillarCompress?.compression) {
        setFeedback({
          tone: 'error',
          message: 'Compress 4 Pillars first so a verified 4×4×4×4 payload is present.',
        });
        return;
      }
      const res = await requestEteJson<FourPillarExpandResponse>('/v1/house/continuum/expand', {
        method: 'POST',
        body: { compression: fourPillarCompress.compression },
      });
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: `4-Pillar Expand ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setFourPillarExpand(res.data);
      setFeedback({
        tone: 'ok',
        message: `4-Pillar Expand ${res.data.status} · restored=${res.data.count ?? 0} · digestMatches=${String(res.data.digestMatches ?? false)} · execution=${res.data.execution ?? 'NOT_EXECUTED'}`,
      });
    });

  const handleRunTotalFlow = () =>
    void runActionWithFeedback(async () => {
      const parsedPhase = Number(biomimeticPhase);
      const res = await requestEteJson<HouseTotalFlowResponse>('/v1/house/flow', {
        method: 'POST',
        body: {
          source: 'web-ui',
          intent: vroIntent,
          expected: vroExpected,
          ...(Number.isFinite(parsedPhase) ? { phase_t: parsedPhase } : {}),
          ...(flowBrowseUrl.trim() ? { browseUrl: flowBrowseUrl.trim() } : {}),
          ...(flowPcPath.trim() ? { pcPath: flowPcPath.trim() } : {}),
          useExternalModel: flowUseOllama,
          channels: {
            flow: 'lagos-local-mesh',
            delta: 'total-flow',
            vector: 'V1..V4',
            resonance: 'air-gapped-in-taproot',
            origin: 'air-gapped-in-sanctuary',
          },
        },
      });
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: `Total Flow ${res.error} (HTTP ${res.status}): ${res.detail}`,
        });
        return;
      }
      setTotalFlowResult(res.data);
      if (res.data.biomimetic) {
        setBiomimeticWater(res.data.biomimetic);
      }
      if (res.data.omiSoul) {
        setOmiSoulBridge(res.data.omiSoul);
      }
      const createdFlow: HouseTotalFlowHistoryEntry = {
        id: res.data.flowId ?? `ui-${Date.now()}`,
        source: res.data.source ?? 'web-ui',
        intent: res.data.intent,
        status: res.data.status,
        wallClockMs: 0,
        portsActive: res.data.asyncLanes?.presence?.activePortsCount ?? 0,
        portsTotal: res.data.asyncLanes?.presence?.totalPorts ?? 5,
        brainStatus: res.data.brain?.status ?? 'UNKNOWN',
        brainEngine: res.data.brain?.engine ?? 'none',
        vaultEntryId: res.data.vaultEntry?.id ?? null,
        browseUrl: res.data.asyncLanes?.browse?.url ?? (flowBrowseUrl.trim() || null),
        pcPath: res.data.asyncLanes?.pc?.relativePath ?? (flowPcPath.trim() || null),
        evidenceHashPrefix: res.data.brain?.evidenceHash ? res.data.brain.evidenceHash.slice(0, 12) : null,
        observedAt: new Date().toISOString(),
      };
      setFlowHistory((prev) => [createdFlow, ...prev.filter((item) => item.id !== createdFlow.id)].slice(0, 20));
      if (res.data.vaultEntry) {
        setVroEntries((prev) => [
          res.data.vaultEntry!,
          ...prev.filter((item) => item.id !== res.data.vaultEntry!.id),
        ]);
      }
      setFeedback({
        tone: 'ok',
        message: `Total Flow ${res.data.status} · brain=${res.data.brain?.engine ?? 'none'} · vectors=${res.data.g0Prism?.vectors?.length ?? 0} · execution=${res.data.execution}`,
      });
    });

  return (
    <section className="ete-workbench" aria-label="ETE Generational House Slices 2-7 Workbench">
      <div className="ete-workbench-context">
        <label>
          <span>Participant ID</span>
          <input value={participantId} onChange={(e) => setParticipantId(e.target.value)} />
        </label>
        <label>
          <span>Actor ID</span>
          <input value={actorId} onChange={(e) => setActorId(e.target.value)} />
        </label>
        <label>
          <span>Active Consent ID</span>
          <input
            value={activeConsentId}
            placeholder="Grant or select a consent"
            onChange={(e) => setActiveConsentId(e.target.value)}
          />
        </label>
      </div>

      <div
        className="ete-workbench-feedback"
        data-tone={feedback.tone}
        role={feedback.tone === 'error' ? 'alert' : 'status'}
        aria-live="polite"
      >
        {feedback.message}
      </div>

      <div className="ete-workbench-tabs" role="tablist" aria-label="ETE Slice controls">
        {TAB_LABELS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="ete-workbench-tab"
            data-active={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'sanctuary' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Sanctuary slice panel">
          <div className="ete-pane-actions">
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void refreshSanctuary()}>
              Refresh Sanctuary
            </button>
            <label className="ete-inline-field">
              <span>Sanctuary Reason</span>
              <input value={sanctuaryReason} onChange={(e) => setSanctuaryReason(e.target.value)} />
            </label>
            <button type="button" className="ete-btn ete-btn-primary" disabled={busy} onClick={() => void toggleSanctuary(true)}>
              Enforce Sanctuary No-Egress
            </button>
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void toggleSanctuary(false)}>
              Set Sanctuary Standby
            </button>
          </div>
          {sanctuary && (
            <p className="ete-meta-line">
              Enforcement: <strong>{sanctuary.enforcement}</strong> · Blocked attempts:{' '}
              <strong>{sanctuary.blockedAttemptsCount ?? 0}</strong> · Protected routes:{' '}
              <strong>{sanctuary.enforcedRoutesCount ?? 4}</strong>
            </p>
          )}
          {sanctuaryAudit.length > 0 && (
            <ul className="ete-record-list">
              {sanctuaryAudit.slice(0, 5).map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.eventType ?? 'AUDIT'}</strong> · {entry.actorId ?? 'system'} ·{' '}
                  {entry.reason ?? entry.route ?? 'policy check'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'consents' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Consents slice panel">
          <form className="ete-form-grid" onSubmit={handleGrantConsent}>
            <label>
              <span>Participant Role</span>
              <select value={consentRole} onChange={(e) => setConsentRole(e.target.value)}>
                <option value="adult">adult</option>
                <option value="elder">elder</option>
                <option value="guardian">guardian</option>
                <option value="youth">youth</option>
              </select>
            </label>
            <label>
              <span>Guardian ID (youth)</span>
              <input value={guardianId} placeholder="guardian-1" onChange={(e) => setGuardianId(e.target.value)} />
            </label>
            <label>
              <span>Purpose Scope</span>
              <input value={consentScope} onChange={(e) => setConsentScope(e.target.value)} />
            </label>
            <label>
              <span>Purpose Note</span>
              <input value={consentPurpose} onChange={(e) => setConsentPurpose(e.target.value)} />
            </label>
            <label>
              <span>Retention Days</span>
              <input type="number" min="1" value={consentRetentionDays} onChange={(e) => setConsentRetentionDays(e.target.value)} />
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={contributorAttributed}
                onChange={(e) => setContributorAttributed(e.target.checked)}
              />
              <span>Contributor attributed</span>
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={ageSafeMinimal}
                onChange={(e) => setAgeSafeMinimal(e.target.checked)}
              />
              <span>Age-safe minimal collection</span>
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Grant Consent
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadConsents()}>
                Load Consents
              </button>
            </div>
          </form>
          {consents.length > 0 && (
            <ul className="ete-record-list">
              {consents.map((consent) => (
                <li key={consent.id} className="ete-record-item">
                  <div>
                    <strong>{consent.id}</strong> · {consent.participantId} ({consent.role}) ·{' '}
                    <span className="ete-badge">{consent.status}</span> · scope: {consent.scope}
                  </div>
                  <div className="ete-row-buttons">
                    <button type="button" className="ete-btn" onClick={() => setActiveConsentId(consent.id)}>
                      Use Consent
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionConsent(consent.id, 'revoke')}>
                      Revoke
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionConsent(consent.id, 'delete')}>
                      Erase
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'resources' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Resources and SOUL slice panel">
          <form className="ete-form-grid" onSubmit={handleObserveResource}>
            <label>
              <span>Resource Organ</span>
              <select value={resourceOrgan} onChange={(e) => setResourceOrgan(e.target.value as 'flow' | 'vitality')}>
                <option value="flow">flow</option>
                <option value="vitality">vitality</option>
              </select>
            </label>
            <label>
              <span>Resource Key</span>
              <input value={resourceKey} onChange={(e) => setResourceKey(e.target.value)} />
            </label>
            <label>
              <span>Authorized Source ID</span>
              <input value={resourceSourceId} onChange={(e) => setResourceSourceId(e.target.value)} />
            </label>
            <label>
              <span>Observed Value</span>
              <input value={resourceValue} onChange={(e) => setResourceValue(e.target.value)} />
            </label>
            <label>
              <span>Unit</span>
              <input value={resourceUnit} onChange={(e) => setResourceUnit(e.target.value)} />
            </label>
            <label>
              <span>Uncertainty</span>
              <input value={resourceUncertainty} onChange={(e) => setResourceUncertainty(e.target.value)} />
            </label>
            <label>
              <span>Max Age (seconds)</span>
              <input type="number" min="1" value={resourceMaxAge} onChange={(e) => setResourceMaxAge(e.target.value)} />
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Record Observation
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadResources()}>
                Load Resources
              </button>
            </div>
          </form>

          {resources.length > 0 && (
            <ul className="ete-record-list">
              {resources.map((item) => (
                <li key={item.id} className="ete-record-item">
                  <div>
                    <strong>{item.resourceKey}</strong> = {item.valueText}
                    {item.unit ? ` ${item.unit}` : ''} (±{item.uncertainty}) ·{' '}
                    <span className="ete-badge">{item.freshnessStatus}</span> ·{' '}
                    <span className="ete-badge">{item.status}</span> · physicalControl={item.physicalControl}
                  </div>
                  <button type="button" className="ete-btn" onClick={() => setActionResourceId(item.id)}>
                    Bind to Action
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="ete-subpanel ete-form-grid" onSubmit={handleSoulPreflight} aria-label="D13 SOUL preflight check">
            <label>
              <span>SOUL Action ID</span>
              <input value={soulActionId} onChange={(e) => setSoulActionId(e.target.value)} />
            </label>
            <label>
              <span>Presence Impact (0-1)</span>
              <input type="number" step="0.05" min="0" max="1" value={presenceImpact} onChange={(e) => setPresenceImpact(e.target.value)} />
            </label>
            <label>
              <span>Mental Wellbeing Impact (0-1)</span>
              <input type="number" step="0.05" min="0" max="1" value={mentalImpact} onChange={(e) => setMentalImpact(e.target.value)} />
            </label>
            <label>
              <span>Cultural Vitality Impact (0-1)</span>
              <input type="number" step="0.05" min="0" max="1" value={culturalImpact} onChange={(e) => setCulturalImpact(e.target.value)} />
            </label>
            <label>
              <span>Harm Risk (0-1)</span>
              <input type="number" step="0.01" min="0" max="1" value={harmRisk} onChange={(e) => setHarmRisk(e.target.value)} />
            </label>
            <label className="ete-checkbox">
              <input type="checkbox" checked={soulAuthority} onChange={(e) => setSoulAuthority(e.target.checked)} />
              <span>Human Authority Verified</span>
            </label>
            <label className="ete-checkbox">
              <input type="checkbox" checked={soulConsent} onChange={(e) => setSoulConsent(e.target.checked)} />
              <span>Human Consent Verified</span>
            </label>
            <label className="ete-checkbox">
              <input type="checkbox" checked={soulBody} onChange={(e) => setSoulBody(e.target.checked)} />
              <span>Body Evidence Observed</span>
            </label>
            <label className="ete-checkbox">
              <input type="checkbox" checked={soulSpirit} onChange={(e) => setSoulSpirit(e.target.checked)} />
              <span>Spirit Evidence Observed</span>
            </label>
            <label className="ete-checkbox">
              <input type="checkbox" checked={soulEvidence} onChange={(e) => setSoulEvidence(e.target.checked)} />
              <span>Soul Evidence Observed</span>
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn" disabled={busy}>
                Run D13 SOUL Pre-Flight
              </button>
              {soulResult && (
                <span className="ete-meta-line">
                  Verdict: <strong>{soulResult.status}</strong> · execution={soulResult.execution}
                  {soulResult.reasons && soulResult.reasons.length > 0 ? ` · ${soulResult.reasons.join(', ')}` : ''}
                </span>
              )}
            </div>
          </form>

          <div className="ete-subpanel ete-form-grid" aria-label="Omi × Soul AI bridge panel">
            <p className="ete-meta-line">
              <strong>Omi × Soul AI House Bridge</strong> · Water FSM + D13 Soul Vector (holder=HUMAN,{' '}
              <code>MIRROR_NOT_SOUL</code>) + Notion Rooms (00–09).
            </p>
            <label>
              <span>Agent Mirror Layer</span>
              <select value={soulMirrorAgentId} onChange={(e) => setSoulMirrorAgentId(e.target.value)}>
                <option value="mind">mind</option>
                <option value="voice">voice</option>
                <option value="spine">spine</option>
                <option value="hands">hands</option>
                <option value="soul">soul (rejected as agent)</option>
              </select>
            </label>
            <label>
              <span>Mirror Claim Test</span>
              <select value={soulMirrorClaim} onChange={(e) => setSoulMirrorClaim(e.target.value)}>
                <option value="">Mirror Read Only (no claim)</option>
                <option value="MIRROR">MIRROR (admitted NOT_EXECUTED)</option>
                <option value="DONE">DONE (held UNKNOWN)</option>
                <option value="I_AM_THE_SOUL">I_AM_THE_SOUL (halted DIVERGENT)</option>
                <option value="INFINITE_CREATION_REALIZED">INFINITE_CREATION_REALIZED (halted DIVERGENT)</option>
              </select>
            </label>
            <div className="ete-pane-actions">
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleRunOmiSoulBridge()}>
                Run Omi × Soul AI Bridge
              </button>
            </div>
            {omiSoulBridge && (
              <div>
                <p className="ete-meta-line">
                  Bridge (<strong>{omiSoulBridge.status}</strong> · {omiSoulBridge.reasonCode}): soulBoundary=
                  <strong>{omiSoulBridge.soulBoundaryStatus}</strong> · holder=
                  <strong>{omiSoulBridge.soulVector.holder}</strong> · done=
                  <strong>{String(omiSoulBridge.soulVector.omi.done)}</strong> · Water=
                  <strong>{omiSoulBridge.biomimetic.status}</strong> ({omiSoulBridge.biomimetic.nautilus.stage}) · Notion=
                  <strong>{omiSoulBridge.notionSoulAi.externalConnectorAuth}</strong> (
                  {omiSoulBridge.notionSoulAi.rolesCount} roles / {omiSoulBridge.notionSoulAi.roomsCount} rooms) · execution=
                  <strong>{omiSoulBridge.execution}</strong>
                </p>
                {omiSoulBridge.claimAdmission && (
                  <p className="ete-meta-line">
                    Claim Verdict: <strong>{omiSoulBridge.claimAdmission.status}</strong> (
                    <code>{omiSoulBridge.claimAdmission.reason}</code> · agent=
                    {omiSoulBridge.claimAdmission.agentId ?? 'none'})
                  </p>
                )}
                <ul className="ete-record-list" aria-label="D13 Mirror Agents">
                  {omiSoulBridge.soulVector.agents.map((agent) => (
                    <li key={agent.id} className="ete-record-item">
                      <strong>{agent.id}</strong> · <span className="ete-badge">{agent.realization}</span> ·{' '}
                      {agent.instruction}
                    </li>
                  ))}
                </ul>
                <p className="ete-meta-line">
                  Next Δ: {omiSoulBridge.nextDelta}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'actions' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Actions slice panel">
          <form className="ete-form-grid" onSubmit={handleProposeAction}>
            <label>
              <span>Proposer ID</span>
              <input value={actionProposerId} onChange={(e) => setActionProposerId(e.target.value)} />
            </label>
            <label>
              <span>Resource ID</span>
              <input value={actionResourceId} placeholder="Fresh resource ID" onChange={(e) => setActionResourceId(e.target.value)} />
            </label>
            <label>
              <span>Device ID</span>
              <input value={actionDeviceId} onChange={(e) => setActionDeviceId(e.target.value)} />
            </label>
            <label>
              <span>Capability</span>
              <input value={actionCapability} onChange={(e) => setActionCapability(e.target.value)} />
            </label>
            <label>
              <span>Requested Scope</span>
              <input value={actionScope} onChange={(e) => setActionScope(e.target.value)} />
            </label>
            <label>
              <span>Hazard Class</span>
              <select value={actionHazard} onChange={(e) => setActionHazard(e.target.value)}>
                <option value="low">low</option>
                <option value="moderate">moderate</option>
                <option value="high">high</option>
              </select>
            </label>
            <label>
              <span>Execution Mode</span>
              <select value={actionMode} onChange={(e) => setActionMode(e.target.value as 'dry-run' | 'physical')}>
                <option value="dry-run">dry-run</option>
                <option value="physical">physical (fail-closed NOT_EXECUTED)</option>
              </select>
            </label>
            <label>
              <span>Proposed Magnitude</span>
              <input type="number" value={actionMagnitude} onChange={(e) => setActionMagnitude(e.target.value)} />
            </label>
            <label>
              <span>Min Magnitude</span>
              <input type="number" value={actionMinMagnitude} onChange={(e) => setActionMinMagnitude(e.target.value)} />
            </label>
            <label>
              <span>Max Magnitude</span>
              <input type="number" value={actionMaxMagnitude} onChange={(e) => setActionMaxMagnitude(e.target.value)} />
            </label>
            <label>
              <span>Safe Failure Behavior</span>
              <input value={actionSafeFail} onChange={(e) => setActionSafeFail(e.target.value)} />
            </label>
            <label>
              <span>Recovery Path</span>
              <input value={actionRecoveryPath} onChange={(e) => setActionRecoveryPath(e.target.value)} />
            </label>
            <label>
              <span>Action Harm Risk</span>
              <input type="number" step="0.01" min="0" max="1" value={actionHarmRisk} onChange={(e) => setActionHarmRisk(e.target.value)} />
            </label>
            <label>
              <span>Approval / Override / Recovery Note</span>
              <input value={actionTransitionNote} onChange={(e) => setActionTransitionNote(e.target.value)} />
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Propose Action
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadActions()}>
                Load Actions
              </button>
            </div>
          </form>

          {actions.length > 0 && (
            <ul className="ete-record-list">
              {actions.map((action) => (
                <li key={action.id} className="ete-record-item">
                  <div>
                    <strong>{action.deviceId}</strong> ({action.capability}, {action.executionMode}) ·{' '}
                    <span className="ete-badge">{action.lifecycleStatus}</span> · SOUL={action.soulPreflightStatus ?? 'UNKNOWN'} ·
                    physicalControl={action.physicalControl}
                  </div>
                  <div className="ete-row-buttons">
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionAction(action.id, 'approve')}>
                      Approve
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionAction(action.id, 'run')}>
                      Run
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionAction(action.id, 'override')}>
                      Override
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionAction(action.id, 'recover')}>
                      Recover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'memories' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Memories slice panel">
          <p className="ete-meta-line">
            Epistemic guarantee: <strong>CONTRIBUTOR_ATTRIBUTED_UNVERIFIED</strong> ·{' '}
            <strong>verifiedFact = false</strong> (attributed perspective, never asserted as objective truth).
          </p>
          <form className="ete-form-grid" onSubmit={handleCreateMemory}>
            <label>
              <span>Memory Organ</span>
              <select value={memoryOrgan} onChange={(e) => setMemoryOrgan(e.target.value as 'resonance' | 'delta')}>
                <option value="resonance">resonance</option>
                <option value="delta">delta</option>
              </select>
            </label>
            <label>
              <span>Memory Kind</span>
              <select value={memoryKind} onChange={(e) => setMemoryKind(e.target.value)}>
                <option value="oral-history">oral-history</option>
                <option value="proverb">proverb</option>
                <option value="lesson">lesson</option>
                <option value="family-story">family-story</option>
              </select>
            </label>
            <label>
              <span>Memory Title</span>
              <input value={memoryTitle} onChange={(e) => setMemoryTitle(e.target.value)} />
            </label>
            <label>
              <span>Memory Context Note</span>
              <input value={memoryContext} onChange={(e) => setMemoryContext(e.target.value)} />
            </label>
            <label>
              <span>Story / Reflection Text</span>
              <textarea rows={2} value={memoryContent} onChange={(e) => setMemoryContent(e.target.value)} />
            </label>
            <label>
              <span>Corrected Content</span>
              <input value={memoryCorrectionText} onChange={(e) => setMemoryCorrectionText(e.target.value)} />
            </label>
            <label>
              <span>Revision / Withdrawal Reason</span>
              <input value={memoryReason} onChange={(e) => setMemoryReason(e.target.value)} />
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Record Attributed Memory
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadMemories()}>
                Load Memories
              </button>
            </div>
          </form>

          {memories.length > 0 && (
            <ul className="ete-record-list">
              {memories.map((memory) => (
                <li key={memory.id} className="ete-record-item">
                  <div>
                    <strong>{memory.title}</strong> (v{memory.version}, {memory.contributorId}) ·{' '}
                    <span className="ete-badge">{memory.epistemicStatus}</span> ·{' '}
                    <span className="ete-badge">{memory.lifecycleStatus}</span> · verifiedFact={String(memory.verifiedFact)}
                    <p className="ete-memory-text">{memory.contentText}</p>
                  </div>
                  <div className="ete-row-buttons">
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionMemory(memory.id, 'correct')}>
                      Apply Correction
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionMemory(memory.id, 'withdraw')}>
                      Withdraw
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionMemory(memory.id, 'delete')}>
                      Erase Memory
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'bridge' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="Civic Bridge slice panel">
          <p className="ete-meta-line">
            Outbox rule: <strong>transport = NONE</strong> · <strong>externalNetworkSent = false</strong> · raw Origin/memory leakage always rejected.
          </p>
          <form className="ete-form-grid" onSubmit={handleStageBridge}>
            <label>
              <span>Bridge Organ</span>
              <select
                value={bridgeOrgan}
                onChange={(e) => setBridgeOrgan(e.target.value as Exclude<EteOrganId, 'origin'>)}
              >
                <option value="flow">flow</option>
                <option value="delta">delta</option>
                <option value="vitality">vitality</option>
                <option value="resonance">resonance</option>
              </select>
            </label>
            <label>
              <span>Resource Category</span>
              <select value={bridgeCategory} onChange={(e) => setBridgeCategory(e.target.value)}>
                <option value="community">community</option>
                <option value="environmental">environmental</option>
                <option value="educational">educational</option>
                <option value="public-infrastructure">public-infrastructure</option>
              </select>
            </label>
            <label>
              <span>Declared Need</span>
              <input value={bridgeNeed} onChange={(e) => setBridgeNeed(e.target.value)} />
            </label>
            <label>
              <span>Affected Scope</span>
              <input value={bridgeAffectedScope} onChange={(e) => setBridgeAffectedScope(e.target.value)} />
            </label>
            <label>
              <span>Purpose</span>
              <input value={bridgePurpose} onChange={(e) => setBridgePurpose(e.target.value)} />
            </label>
            <label>
              <span>Recipient</span>
              <input value={bridgeRecipient} onChange={(e) => setBridgeRecipient(e.target.value)} />
            </label>
            <label>
              <span>Bridge Retention Days</span>
              <input type="number" min="1" value={bridgeRetentionDays} onChange={(e) => setBridgeRetentionDays(e.target.value)} />
            </label>
            <label>
              <span>Minimized Payload</span>
              <input value={bridgePayload} onChange={(e) => setBridgePayload(e.target.value)} />
            </label>
            <label>
              <span>Expected Outcome</span>
              <input value={bridgeExpectedOutcome} onChange={(e) => setBridgeExpectedOutcome(e.target.value)} />
            </label>
            <label>
              <span>Observed Source</span>
              <input value={bridgeObservedSource} onChange={(e) => setBridgeObservedSource(e.target.value)} />
            </label>
            <label>
              <span>Observed Outcome</span>
              <input value={bridgeObservedOutcome} onChange={(e) => setBridgeObservedOutcome(e.target.value)} />
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={bridgeExternalDispatch}
                onChange={(e) => setBridgeExternalDispatch(e.target.checked)}
              />
              <span>External dispatch requested (blocked under Sanctuary)</span>
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Stage Civic Exchange
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadExchanges()}>
                Load Civic Exchanges
              </button>
            </div>
          </form>

          {exchanges.length > 0 && (
            <ul className="ete-record-list">
              {exchanges.map((exchange) => (
                <li key={exchange.id} className="ete-record-item">
                  <div>
                    <strong>{exchange.recipient}</strong> ({exchange.resourceCategory}) ·{' '}
                    <span className="ete-badge">{exchange.dispatchStatus}</span> · transport={exchange.transport} ·
                    externalNetworkSent={String(exchange.externalNetworkSent)}
                  </div>
                  <div className="ete-row-buttons">
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionBridge(exchange.id, 'observe')}>
                      Reconcile Observed
                    </button>
                    <button type="button" className="ete-btn" disabled={busy} onClick={() => void transitionBridge(exchange.id, 'disconnect')}>
                      Disconnect
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {activeTab === 'omi-prism' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="G_Ø Null-Space and Omi Prism panel">
          <p className="ete-meta-line">
            Axiom: <strong>ker(G_Ø) ⊇ {'{R, Ø}'}</strong> · <strong>FLIP_SWITCH = false</strong> ·{' '}
            <strong>transport = NONE</strong> · protected Taproot/Origin keys annihilate to null before Canopy staging.
          </p>
          <div className="ete-pane-actions">
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void loadOmiPrismLaw()}>
              Verify G_Ø Null-Space Laws
            </button>
          </div>
          {omiLaw && (
            <p className="ete-meta-line">
              Law check: <strong>{omiLaw.status}</strong> · Sanctuary:{' '}
              <strong>{omiLaw.sanctuary?.enforcement ?? 'UNKNOWN'}</strong> · ker(G_Ø)⊇{'{R,Ø}'}=
              <strong>{String(omiLaw.selfCheck?.kernelBasisCheck?.kerSupersetVerified ?? false)}</strong> · DAV N4=
              {omiLaw.selfCheck?.dav?.n4 ?? '—'} · N6={omiLaw.selfCheck?.dav?.n6 ?? '—'} · N8=
              {omiLaw.selfCheck?.dav?.n8 ?? '—'}
            </p>
          )}
          <form className="ete-form-grid" onSubmit={handleEvaluateOmiPrism}>
            <label>
              <span>Omi Prism Intent</span>
              <input value={omiIntent} onChange={(e) => setOmiIntent(e.target.value)} />
            </label>
            <label>
              <span>Authority</span>
              <select
                value={omiAuthority}
                onChange={(e) => setOmiAuthority(e.target.value as 'READ_ONLY' | 'AUTONOMOUS')}
              >
                <option value="READ_ONLY">READ_ONLY</option>
                <option value="AUTONOMOUS">AUTONOMOUS</option>
              </select>
            </label>
            <label>
              <span>Surface Paths (comma-separated)</span>
              <input value={omiSurfacePath} onChange={(e) => setOmiSurfacePath(e.target.value)} />
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={omiExternalDispatch}
                onChange={(e) => setOmiExternalDispatch(e.target.checked)}
              />
              <span>External dispatch requested (blocked by FLIP_SWITCH=false / Sanctuary)</span>
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Evaluate G_Ø Prism
              </button>
            </div>
          </form>
          {omiResult && (
            <div>
              <p className="ete-meta-line">
                Verdict: <strong>{omiResult.status}</strong> ({omiResult.reasonCode}) · Annihilated{' '}
                {'{R,Ø}'}: <strong>{omiResult.g0Projection?.kernelAnnihilated?.totalCount ?? 0}</strong> · Orthogonal{' '}
                V₁–V₄: <strong>{omiResult.orthogonality?.vectorCount ?? 0}</strong> (edges=
                {omiResult.orthogonality?.interVectorEdges ?? 0}) · canopy=
                <strong>{omiResult.canopy?.status ?? 'HALTED'}</strong> · execution=
                <strong>{omiResult.execution}</strong>
              </p>
              {Array.isArray(omiResult.vectors) && omiResult.vectors.length > 0 && (
                <ul className="ete-record-list">
                  {omiResult.vectors.map((vec) => (
                    <li key={vec.id} className="ete-record-item">
                      <strong>
                        {vec.symbol} {vec.id} ({vec.label})
                      </strong>{' '}
                      · basis=[{vec.basis.join(',')}] · <span className="ete-badge">{vec.status}</span> · digest=
                      {vec.vectorDigest.slice(0, 12)}…
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      {activeTab === 'vro-vault' && (
        <div className="ete-workbench-pane" role="tabpanel" aria-label="VRØ Vault, 11:11 Symmetry, and Omi Wave panel">
          <p className="ete-meta-line">
            <strong>Good - O = God (VRØ Vault)</strong> · 11:11 symmetry separates Expected from Observed ·{' '}
            <strong>transport = NONE</strong> · <strong>externalSendsExecuted = 0</strong>.
          </p>
          <div className="ete-pane-actions">
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void refreshVroVault()}>
              Refresh VRØ Vault
            </button>
            <label className="ete-inline-field">
              <span>Wave Nodes (2–64)</span>
              <input value={waveNodes} onChange={(e) => setWaveNodes(e.target.value)} />
            </label>
            <label className="ete-inline-field">
              <span>Rounds (1–8)</span>
              <input value={waveRounds} onChange={(e) => setWaveRounds(e.target.value)} />
            </label>
            <label className="ete-inline-field">
              <span>Phase t (0–1)</span>
              <input value={biomimeticPhase} onChange={(e) => setBiomimeticPhase(e.target.value)} />
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={biomimeticIncludeEcho}
                onChange={(e) => setBiomimeticIncludeEcho(e.target.checked)}
              />
              <span>Bind 11:11 Echo Pair</span>
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={biomimeticStageCoral}
                onChange={(e) => setBiomimeticStageCoral(e.target.checked)}
              />
              <span>Stage Verified Coral (STAGED_ONLY)</span>
            </label>
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleSimulateOmiWave()}>
              Simulate Bounded Omi Wave
            </button>
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleRunFourBeatOmiWave()}>
              Run Four-Beat Omi Wave
            </button>
            <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleRunBiomimeticWater()}>
              Run Biomimetic Water Loop
            </button>
          </div>
          {vroSummary && (
            <p className="ete-meta-line">
              Vault entries: <strong>{vroSummary.total}</strong> · STAGED_ONLY:{' '}
              <strong>{vroSummary.stagedOnly}</strong> · VERIFIED: <strong>{vroSummary.verified}</strong> · chainValid=
              <strong>{String(vroSummary.chain?.valid ?? false)}</strong>
            </p>
          )}
          {waveSim && (
            <p className="ete-meta-line">
              Wave Simulation: <strong>{waveSim.status}</strong> (verified={String(waveSim.verified)}) · nodes=
              {waveSim.nodeCount} · rounds={waveSim.roundCount} · conservedFlow={waveSim.totalConservedFlow} ·
              middlemanSkim={waveSim.middlemanSkim} · payments={waveSim.externalPayments}
              {waveSim.triad ? ` · ${waveSim.triad.formula} (∂Soul/∂t>=0=${String(waveSim.triad.soul.deltaSoulNonNegative)})` : ''}
            </p>
          )}
          {fourBeatWave && (
            <div>
              <p className="ete-meta-line">
                Four-Beat Wave: <strong>{fourBeatWave.oneLineTruth}</strong> ·{' '}
                <strong>{fourBeatWave.triad?.formula ?? 'Spirit ⊗ Body ⊗ Soul'}</strong> · status=
                <strong>{fourBeatWave.status}</strong> (verified={String(fourBeatWave.verified)}, payments=
                {fourBeatWave.externalPayments}, execution={fourBeatWave.execution})
              </p>
              {Array.isArray(fourBeatWave.beats) && fourBeatWave.beats.length > 0 && (
                <ul className="ete-record-list" aria-label="Four-Beat Engine stages">
                  {fourBeatWave.beats.map((b) => (
                    <li key={b.id} className="ete-record-item">
                      <strong>
                        Beat {b.beat} {b.symbol} {b.title}
                      </strong>{' '}
                      · <span className="ete-badge">{b.status}</span> · {b.summary}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {biomimeticWater && (
            <div>
              <p className="ete-meta-line">
                Biomimetic Water (<strong>{biomimeticWater.status}</strong> ·{' '}
                <strong>{biomimeticWater.receipt.biomimetic_organ}</strong>): water_state=
                <strong>{biomimeticWater.receipt.water_state}</strong> · Nautilus{' '}
                <strong>{biomimeticWater.nautilus.stage}</strong> (t={biomimeticWater.nautilus.phase_t}, Ease=
                {biomimeticWater.nautilus.ease}) · arms=
                <strong>{biomimeticWater.octopusArms.length}/8</strong> · DAV8=
                <strong>{biomimeticWater.dolphinPod.dav8Checksum ?? 'ERR'}</strong> · hash=
                <code>{biomimeticWater.receipt.evidence_hash.slice(0, 12)}…</code>
              </p>
              <p className="ete-meta-line">
                Dolphin Pod: <code>:3000</code>={String(biomimeticWater.dolphinPod.web3000Online ?? 'UNKNOWN')} ·{' '}
                <code>:5000</code>={String(biomimeticWater.dolphinPod.api5000Online ?? 'UNKNOWN')} ·{' '}
                <code>:8088</code>={String(biomimeticWater.dolphinPod.companion8088Online ?? 'UNKNOWN')} ·{' '}
                Anglerfish <code>:11434</code>=
                <strong>{biomimeticWater.anglerfishHadal?.hadalMode ?? 'UNPROBED'}</strong> (
                {biomimeticWater.anglerfishHadal?.models?.length ?? 0} model(s)) · Coral Vault=
                <strong>{biomimeticWater.coralReef?.entriesTotal ?? 0}</strong> (chainValid=
                {String(biomimeticWater.coralReef?.chainValid ?? 'UNKNOWN')}) · Jellyfish Checkpoint=
                <code>{biomimeticWater.jellyfishRecovery?.checkpointId ?? 'GENESIS'}</code> · 888Hz=
                {biomimeticWater.abundance888Hz.layers.join('/')}
              </p>
              {biomimeticWater.coralStagedEntry && (
                <p className="ete-meta-line">
                  Coral Staged: <code>{biomimeticWater.coralStagedEntry.id}</code> (
                  {biomimeticWater.coralStagedEntry.outboxState} · transport=
                  {biomimeticWater.coralStagedEntry.transport})
                </p>
              )}
              {Array.isArray(biomimeticWater.animalStatuses) && biomimeticWater.animalStatuses.length > 0 && (
                <ul className="ete-record-list" aria-label="Ten Ocean Animal Intelligences">
                  {biomimeticWater.animalStatuses.map((organ) => (
                    <li key={organ.id} className="ete-record-item">
                      <strong>{organ.animal}</strong> ({organ.principle}) ·{' '}
                      <span className="ete-badge">{organ.status}</span> · {organ.detail}
                    </li>
                  ))}
                </ul>
              )}
              {Array.isArray(biomimeticWater.octopusArms) && biomimeticWater.octopusArms.length > 0 && (
                <ul className="ete-record-list" aria-label="Eight Octopus Worker Arms">
                  {biomimeticWater.octopusArms.map((arm) => (
                    <li key={arm.channel} className="ete-record-item">
                      <strong>
                        Arm {arm.arm} ({arm.channel})
                      </strong>{' '}
                      · <span className="ete-badge">{arm.status}</span> · {arm.role} ·{' '}
                      <code>{arm.digestPrefix}</code>
                    </li>
                  ))}
                </ul>
              )}
              {Array.isArray(biomimeticWater.waterPhysics) && biomimeticWater.waterPhysics.length > 0 && (
                <ul className="ete-record-list" aria-label="Hydrodynamic Water Physics Laws">
                  {biomimeticWater.waterPhysics.map((prop) => (
                    <li key={prop.id} className="ete-record-item">
                      <strong>{prop.id}</strong> ({prop.metric}) · {prop.law}
                    </li>
                  ))}
                </ul>
              )}
              <pre aria-label="Biomimetic Section VI Output Receipt">
                {JSON.stringify(biomimeticWater.receipt, null, 2)}
              </pre>
            </div>
          )}
          <form className="ete-form-grid" onSubmit={handleStageVroDelta}>
            <label>
              <span>VRØ Intent</span>
              <input value={vroIntent} onChange={(e) => setVroIntent(e.target.value)} />
            </label>
            <label>
              <span>11:11 Left Pillar (Expected)</span>
              <input value={vroExpected} onChange={(e) => setVroExpected(e.target.value)} />
            </label>
            <label>
              <span>Outbox Target</span>
              <input value={vroTarget} onChange={(e) => setVroTarget(e.target.value)} />
            </label>
            <label>
              <span>11:11 Right Pillar (Observed)</span>
              <input value={vroObserved} onChange={(e) => setVroObserved(e.target.value)} />
            </label>
            <label>
              <span>Observation Source</span>
              <select
                value={vroSource}
                onChange={(e) => setVroSource(e.target.value as 'caller' | 'independent')}
              >
                <option value="independent">independent</option>
                <option value="caller">caller</option>
              </select>
            </label>
            <label>
              <span>Optional Browse URL (HTTPS / House Port)</span>
              <input
                value={flowBrowseUrl}
                placeholder="http://127.0.0.1:5000/v1/continuum/audit"
                onChange={(e) => setFlowBrowseUrl(e.target.value)}
              />
            </label>
            <label>
              <span>Optional PC Repo Path (G_Ø Contained)</span>
              <input
                value={flowPcPath}
                placeholder="docs"
                onChange={(e) => setFlowPcPath(e.target.value)}
              />
            </label>
            <label className="ete-checkbox">
              <input
                type="checkbox"
                checked={flowUseOllama}
                onChange={(e) => setFlowUseOllama(e.target.checked)}
              />
              <span>Opt in local Ollama Brain (:11434)</span>
            </label>
            <div className="ete-pane-actions">
              <button type="submit" className="ete-btn ete-btn-primary" disabled={busy}>
                Stage VRØ Delta
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleRunTotalFlow()}>
                Run Total Async+Sync Flow
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleBrowsePcWorkspace()}>
                Browse PC Repo
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleRefreshFlowHistory()}>
                Refresh Flow Mirror
              </button>
              <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleCompressFourPillars()}>
                Compress 4 Pillars
              </button>
              {fourPillarCompress?.compression && (
                <button type="button" className="ete-btn" disabled={busy} onClick={() => void handleExpandFourPillars()}>
                  Expand 4 Pillars
                </button>
              )}
            </div>
          </form>
          {fourPillarCompress && (
            <p className="ete-meta-line">
              4 Pillars (<strong>{fourPillarCompress.status}</strong>): Meaning=
              <strong>{fourPillarCompress.pillars?.meaning?.outwardRingSize ?? 0}</strong> ring · Omi=
              <strong>{fourPillarCompress.pillars?.omiSouls?.vectorCount ?? 0}</strong> vectors · NotionSoulAI=
              <strong>{fourPillarCompress.pillars?.notionSoulAi?.externalConnectorAuth ?? 'UNKNOWN'}</strong> (
              {fourPillarCompress.pillars?.notionSoulAi?.rolesCount ?? 12} roles) · Oceanicos=
              <strong>{fourPillarCompress.pillars?.oceanicos?.portsSummary ?? 'UNKNOWN'}</strong> · 4×4×4×4=
              <strong>{fourPillarCompress.matrix?.roundTripStatus ?? 'SKIPPED'}</strong> · next=
              {fourPillarCompress.upgrade?.nextExpansionDelta ?? '—'}
            </p>
          )}
          {fourPillarExpand && (
            <p className="ete-meta-line">
              Expanded: <strong>{fourPillarExpand.status}</strong> · count=
              <strong>{fourPillarExpand.count ?? 0}</strong> · waves=
              <strong>{fourPillarExpand.grouped?.conversationWaves?.length ?? 0}</strong> · pillars=
              <strong>{fourPillarExpand.grouped?.pillars?.length ?? 0}</strong> · digestMatches=
              <strong>{String(fourPillarExpand.digestMatches ?? false)}</strong> · execution=
              <strong>{fourPillarExpand.execution}</strong>
            </p>
          )}
          {liveFlowPulse && (
            <p className="ete-meta-line">
              Live Stream Pulse: <strong>{liveFlowPulse}</strong>
            </p>
          )}
          {totalFlowResult && (
            <p className="ete-meta-line">
              Total Flow: <strong>{totalFlowResult.status}</strong> · ports=
              {totalFlowResult.asyncLanes?.presence?.activePortsCount ?? 0}/
              {totalFlowResult.asyncLanes?.presence?.totalPorts ?? 5} · brain=
              <strong>{totalFlowResult.brain?.status ?? 'UNKNOWN'}</strong> (
              {totalFlowResult.brain?.engine ?? 'none'}) · canopy=
              <strong>{totalFlowResult.canopy?.status ?? 'STAGED_ONLY'}</strong> · execution=
              <strong>{totalFlowResult.execution}</strong>
              {totalFlowResult.biomimetic
                ? ` · biomimetic=${totalFlowResult.biomimetic.status} (${totalFlowResult.biomimetic.nautilus.stage} Ease=${totalFlowResult.biomimetic.nautilus.ease})`
                : ''}
            </p>
          )}
          {pcBrowseResult && (
            <div>
              <p className="ete-meta-line">
                PC Repo (<strong>{pcBrowseResult.machine?.repoName ?? 'workspace'}</strong>):{' '}
                <strong>{pcBrowseResult.relativePath}</strong> ({pcBrowseResult.kind}) · ollama=
                <strong>{pcBrowseResult.machine?.ollamaCli ?? 'offline/missing'}</strong> · docker=
                <strong>{pcBrowseResult.machine?.dockerCli ?? 'missing'}</strong> · composeLocalBrain=
                <strong>{String(pcBrowseResult.machine?.dockerComposeLocalBrain ?? false)}</strong>
              </p>
              {Array.isArray(pcBrowseResult.entries) && pcBrowseResult.entries.length > 0 && (
                <ul className="ete-record-list">
                  {pcBrowseResult.entries.slice(0, 12).map((item) => (
                    <li key={item.path} className="ete-record-item">
                      <strong>{item.path}</strong> · {item.type}
                      {typeof item.sizeBytes === 'number' ? ` · ${item.sizeBytes}B` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {flowHistory.length > 0 && (
            <ul className="ete-record-list" aria-label="PC to Web Live Flow Mirror">
              {flowHistory.slice(0, 8).map((flowItem) => (
                <li key={flowItem.id} className="ete-record-item">
                  <strong>{flowItem.id}</strong> [{flowItem.source}] ·{' '}
                  <span className="ete-badge">{flowItem.status}</span> · ports={flowItem.portsActive}/
                  {flowItem.portsTotal} · {flowItem.brainEngine} · {flowItem.intent}
                </li>
              ))}
            </ul>
          )}
          {vroEntries.length > 0 && (
            <ul className="ete-record-list">
              {vroEntries.map((entry) => (
                <li key={entry.id} className="ete-record-item">
                  <div>
                    <strong>{entry.id}</strong> (#{entry.sequence}) ·{' '}
                    <span className="ete-badge">{entry.status}</span> · {entry.outboxState} · transport=
                    {entry.transport} · {entry.expected}
                  </div>
                  <div className="ete-row-buttons">
                    <button
                      type="button"
                      className="ete-btn"
                      disabled={busy}
                      onClick={() => void reconcileVroEntry(entry.id)}
                    >
                      Reconcile 11:11 Symmetry
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
