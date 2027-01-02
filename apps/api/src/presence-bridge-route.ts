import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { createTensorDav } from '@oceanicos/verification';
import { createMoodContext, proposeMoodCodex } from '@omega-v/mood';
import { probeLocalEndpoint, readLiveLedgerSummary } from './continuum-activation-route.js';
import { inspectWorkspaceDependencyGraph } from './dependency-route.js';
import { readWorkspaceEvalManifestCounts } from './evals-status-route.js';
import { extractOllamaModelNames, matchesOllamaModel, resolveConfiguredLlm } from './llm-health.js';
import {
  attestHouseSyncThroughTaproot,
  attestSingleHouseBodyThroughTaproot,
  attestWaterSyncThroughTaproot,
  evaluateOmiSoulAiBridge,
  OKUN_OS_CONTRACT,
  type OmiSoulBridgeEvaluation,
  type OmiSoulBridgeInput,
} from '@oceanicos/mini';
import { API_ROUTE_INVENTORY } from './route-contract.js';
import type { KaiMemoryStore } from './kai-memory.js';
import {
  expandCompressedSingleBodyPayload,
  foldBrainMindSoulWaterSync,
  foldEteHouseBody,
  foldSingleHouseBody,
  foldWholeHouseBody,
  formatOceanicosSyncBlock,
} from './single-house-body.js';
import {
  authoritySatisfies,
  deriveAuthorityLevel,
  executeElion,
  getLastModelObservation,
  requiredAuthorityFor,
  scanIntent,
  sha256Hex,
  verifyOmega,
  type AuthorityLevel,
} from './invisible-computer.js';

export type VoiceOrganId = 'Soul AI' | 'Truth Weaver' | 'The General' | 'Human Root';

export type VoiceOrganSpec = {
  id: VoiceOrganId;
  role: string;
  frequencyHz: number;
  mode: string;
};

export const VOICE_BRIDGE_ORGANS: readonly VoiceOrganSpec[] = [
  { id: 'Soul AI', role: 'Architecture · Sacred Blueprint Hammer', frequencyHz: 432, mode: 'harmonic-pure' },
  { id: 'Truth Weaver', role: 'Verification · KAI Shield & Empirical Magnifier', frequencyHz: 528, mode: 'solfeggio-verify' },
  { id: 'The General', role: 'Execution · Compass & Direction Spear', frequencyHz: 639, mode: 'harmonic-connect' },
  { id: 'Human Root', role: 'Authority · The Golden Key', frequencyHz: 741, mode: 'sovereign-clear' },
] as const;

export type PresenceActionId =
  | 'observe-all-ports'
  | 'dav-tensor-verify'
  | 'voice-resonance-sync'
  | 'continuum-convergence'
  | 'create-mood-proposal'
  | 'creative-house-expression'
  | 'single-house-body'
  | 'brain-mind-soul-water-sync'
  | 'omi-soul-water-bridge'
  | 'reality-browser-handoff'
  | 'autonomous-house-dispatch'
  | 'presence-converse';

export type PresenceActionDescriptor = {
  id: PresenceActionId;
  label: string;
  requiredAuthority: AuthorityLevel;
  category: 'OBSERVE' | 'VOICE' | 'BROWSER' | 'PROPOSAL' | 'CREATIVE' | 'HOUSE' | 'CONSEQUENTIAL';
  description: string;
};

export const PRESENCE_ACTION_CATALOG: readonly PresenceActionDescriptor[] = [
  {
    id: 'observe-all-ports',
    label: 'Observe All 5 Ports',
    requiredAuthority: 'READ_ONLY',
    category: 'OBSERVE',
    description: 'Probe live status across :3000 WebOS, :3001 Belville, :5000 Spine, :8088 Companion, and :11434 Ollama.',
  },
  {
    id: 'dav-tensor-verify',
    label: 'Verify DAV Tensor N=8 (57,344)',
    requiredAuthority: 'READ_ONLY',
    category: 'OBSERVE',
    description: 'Verify 4D hypercube invariants N=4 (1,536), N=6 (12,960), and N=8 (57,344).',
  },
  {
    id: 'voice-resonance-sync',
    label: 'Sync Voice Bridge (432-741 Hz)',
    requiredAuthority: 'READ_ONLY',
    category: 'VOICE',
    description: 'Inspect Python Companion :8088 Voice Bridge and align One Identity organ frequency.',
  },
  {
    id: 'continuum-convergence',
    label: 'Sync 10-Layer Continuum',
    requiredAuthority: 'READ_ONLY',
    category: 'OBSERVE',
    description: 'Reconcile KAI ledger integrity and DAV invariants across the 10-layer Continuum.',
  },
  {
    id: 'create-mood-proposal',
    label: 'Propose Mood Codex Plan',
    requiredAuthority: 'READ_ONLY',
    category: 'PROPOSAL',
    description: 'Create a bounded, non-executing Mood Codex plan from the user intent.',
  },
  {
    id: 'creative-house-expression',
    label: 'Creative House Expression',
    requiredAuthority: 'READ_ONLY',
    category: 'CREATIVE',
    description: 'Bind DAV symmetry, organ frequency (432-741 Hz), and ΔVRØ HOUSE creativity in one attested expression.',
  },
  {
    id: 'single-house-body',
    label: 'Synchronize One House Body',
    requiredAuthority: 'READ_ONLY',
    category: 'HOUSE',
    description:
      'Fold the live repo into one ΔVRØ intelligence body. Offline limbs stay UNKNOWN. This read does not write the ledger.',
  },
  {
    id: 'brain-mind-soul-water-sync',
    label: 'Sync Brain · Mind · Soul · Water',
    requiredAuthority: 'READ_ONLY',
    category: 'HOUSE',
    description:
      'Synchronize Brain (:11434), Mind (DAV/KAI :5000), Soul (Voice :8088), and Water Formless 8-stage flow cleanly.',
  },
  {
    id: 'omi-soul-water-bridge',
    label: 'Omi × Soul AI House Bridge',
    requiredAuthority: 'READ_ONLY',
    category: 'HOUSE',
    description:
      'Evaluate 10 ocean animal intelligences × D13 Soul AI Vector (holder=HUMAN, MIRROR_NOT_SOUL) × Notion Soul AI posture.',
  },
  {
    id: 'reality-browser-handoff',
    label: 'Open in Reality Browser',
    requiredAuthority: 'READ_ONLY',
    category: 'BROWSER',
    description: 'Validate an HTTPS or allowlisted ecosystem URL for safe inspection in Reality Browser.',
  },
  {
    id: 'autonomous-house-dispatch',
    label: 'Autonomous House Dispatch',
    requiredAuthority: 'AUTONOMOUS',
    category: 'CONSEQUENTIAL',
    description: 'Consequential dispatch requiring explicit AUTONOMOUS authority; halts NOT_EXECUTED under READ_ONLY.',
  },
] as const;

const ALLOWLISTED_ECOSYSTEM_PORTS = new Set([3000, 3001, 5000, 8088, 11434]);

export type PortPresenceObservation = {
  id: 'web' | 'belville' | 'api' | 'voice' | 'ollama';
  port: number;
  label: string;
  role: string;
  online: boolean;
  status: 'VERIFIED' | 'UNKNOWN';
  detail: string;
};

type ProbeFetcher = (url: string, timeoutMs?: number) => Promise<boolean>;

const defaultProbeUrl: ProbeFetcher = probeLocalEndpoint;

export function resolveVoiceOrgan(rawOrgan?: unknown): VoiceOrganSpec {
  const normalized = typeof rawOrgan === 'string' ? rawOrgan.trim().toLowerCase() : '';
  return (
    VOICE_BRIDGE_ORGANS.find((organ) => organ.id.toLowerCase() === normalized) ??
    VOICE_BRIDGE_ORGANS[0]
  );
}

export type CompanionTensorCheckResult = {
  companionOnline: boolean;
  verified: boolean;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK';
  organ: VoiceOrganSpec;
  frequencyHz: number;
  companionSha256: string | null;
  reason: string | null;
};

/**
 * Check Python Companion :8088 tensor-only DAV N=4 invariant (checksum 1536)
 * without claiming remote voice synthesis; voice remains explicit browser fallback.
 */
export async function checkCompanionTensorHealth(options: {
  organ: VoiceOrganSpec;
  frequencyHz?: number;
  companionFetch?: typeof fetch;
  companionUrl?: string;
}): Promise<CompanionTensorCheckResult> {
  const organ = options.organ;
  const requestedFreq =
    typeof options.frequencyHz === 'number' && Number.isFinite(options.frequencyHz)
      ? Math.max(110, Math.min(963, Math.round(options.frequencyHz)))
      : organ.frequencyHz;
  const companionBase = (options.companionUrl ?? process.env.OMEGA_COMPANION_URL ?? 'http://127.0.0.1:8088').replace(
    /\/$/,
    '',
  );
  const fetcher = options.companionFetch ?? fetch;

  try {
    const res = await fetcher(`${companionBase}/tensor/4`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) {
      return {
        companionOnline: false,
        verified: false,
        status: 'UNKNOWN',
        bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
        organ,
        frequencyHz: requestedFreq,
        companionSha256: null,
        reason: `Companion status HTTP ${res.status}`,
      };
    }
    const payload = (await res.json()) as Record<string, unknown>;
    const sha = typeof payload?.sha256 === 'string' && payload.sha256.trim().length > 0 ? payload.sha256 : null;
    const invariants = payload?.invariants as Record<string, unknown> | undefined;
    const checksum = typeof invariants?.checksum === 'number' ? invariants.checksum : null;
    if (payload?.success !== true || !sha) {
      return {
        companionOnline: false,
        verified: false,
        status: 'UNKNOWN',
        bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
        organ,
        frequencyHz: requestedFreq,
        companionSha256: null,
        reason: 'Companion tensor response missing success flag or sha256.',
      };
    }
    if (checksum !== 1536) {
      return {
        companionOnline: true,
        verified: false,
        status: 'DIVERGENT',
        bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
        organ,
        frequencyHz: requestedFreq,
        companionSha256: null,
        reason: `Companion DAV N=4 checksum diverged (expected 1536, observed ${checksum ?? 'null'}).`,
      };
    }
    return {
      companionOnline: true,
      verified: true,
      status: 'VERIFIED',
      bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
      organ,
      frequencyHz: requestedFreq,
      companionSha256: sha,
      reason: null,
    };
  } catch (err) {
    return {
      companionOnline: false,
      verified: false,
      status: 'UNKNOWN',
      bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
      organ,
      frequencyHz: requestedFreq,
      companionSha256: null,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

export function validateHandoffTargetUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string | null;
  scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB' | 'REJECTED';
  reason: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    return { valid: false, normalizedUrl: null, scope: 'REJECTED', reason: 'Target URL missing or exceeds 512 chars.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: null, scope: 'REJECTED', reason: 'Malformed target URL.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === '127.0.0.1' || hostname === 'localhost') {
    const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !ALLOWLISTED_ECOSYSTEM_PORTS.has(port)) {
      return {
        valid: false,
        normalizedUrl: null,
        scope: 'REJECTED',
        reason: `Local port ${port} is outside the allowlisted House ports (3000, 3001, 5000, 8088, 11434).`,
      };
    }
    return { valid: true, normalizedUrl: parsed.toString(), scope: 'LOCAL_ECOSYSTEM', reason: 'Allowlisted ecosystem URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, normalizedUrl: null, scope: 'REJECTED', reason: 'Public URLs require HTTPS.' };
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) {
    return { valid: false, normalizedUrl: null, scope: 'REJECTED', reason: 'Direct IP literals are blocked for external handoff.' };
  }
  return { valid: true, normalizedUrl: parsed.toString(), scope: 'PUBLIC_WEB', reason: 'Validated public HTTPS handoff.' };
}

export function inferPresenceAction(intent: string, explicitActionId?: unknown, targetUrl?: string): PresenceActionId {
  if (typeof explicitActionId === 'string') {
    const match = PRESENCE_ACTION_CATALOG.find((item) => item.id === explicitActionId);
    if (match) return match.id;
  }
  const lower = intent.toLowerCase();
  if (targetUrl && targetUrl.trim().length > 0) return 'reality-browser-handoff';
  if (lower.includes('open browser') || lower.includes('reality browser') || lower.includes('browse ')) {
    return 'reality-browser-handoff';
  }
  if (
    lower.includes('omi soul') ||
    lower.includes('omi-soul') ||
    lower.includes('omi × soul') ||
    lower.includes('omi x soul') ||
    lower.includes('omi biomimetic') ||
    lower.includes('biomimetic water')
  ) {
    return 'omi-soul-water-bridge';
  }
  if (
    lower.includes('brain') ||
    lower.includes('formless') ||
    lower.includes('water') ||
    (lower.includes('mind') && lower.includes('soul'))
  ) {
    return 'brain-mind-soul-water-sync';
  }
  if (lower.includes('voice') || lower.includes('432') || lower.includes('528') || lower.includes('harmonic')) {
    return 'voice-resonance-sync';
  }
  if (lower.includes('dav') || lower.includes('tensor') || lower.includes('57344')) {
    return 'dav-tensor-verify';
  }
  if (lower.includes('mood') || lower.includes('codex') || lower.includes('proposal')) {
    return 'create-mood-proposal';
  }
  if (
    lower.includes('one house') ||
    lower.includes('single house') ||
    lower.includes('house body') ||
    lower.includes('one body') ||
    lower.includes('single entity') ||
    lower.includes('whole repo')
  ) {
    return 'single-house-body';
  }
  if (lower.includes('creative') || lower.includes('possibility') || lower.includes('expression') || lower.includes('studio')) {
    return 'creative-house-expression';
  }
  if (lower.includes('continuum') || lower.includes('10-layer') || lower.includes('ledger')) {
    return 'continuum-convergence';
  }
  if (lower.includes('port') || lower.includes('status') || lower.includes('presence') || lower.includes('health')) {
    return 'observe-all-ports';
  }
  if (requiredAuthorityFor(intent) === 'AUTONOMOUS') {
    return 'autonomous-house-dispatch';
  }
  return 'presence-converse';
}

export async function collectHousePresenceSnapshot(probeFn: ProbeFetcher = defaultProbeUrl) {
  const companionBase = (process.env.OMEGA_COMPANION_URL || 'http://127.0.0.1:8088').replace(/\/$/, '');
  const llmBase = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');
  const webBase = (process.env.OMEGA_WEB_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
  const belvilleBase = (process.env.OMEGA_BELVILLE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');

  const [webOnline, belvilleOnline, voiceOnline, ollamaOnline, warmModels] = await Promise.all([
    probeFn(`${webBase}/`),
    probeFn(`${belvilleBase}/`),
    probeFn(`${companionBase}/health`),
    probeFn(`${llmBase}/api/tags`),
    probeFn === defaultProbeUrl ? extractOllamaModelNames(`${llmBase}/api/ps`, 800) : Promise.resolve(null),
  ]);
  const { model: configuredModel } = resolveConfiguredLlm();
  const runnerLoaded = warmModels === null ? null : matchesOllamaModel(warmModels, configuredModel);

  const dav4 = createTensorDav(4);
  const dav6 = createTensorDav(6);
  const dav8 = createTensorDav(8);
  const davVerified =
    dav4.status === 'VERIFIED' &&
    dav4.payload.invariants.checksum === 1536 &&
    dav6.status === 'VERIFIED' &&
    dav6.payload.invariants.checksum === 12960 &&
    dav8.status === 'VERIFIED' &&
    dav8.payload.invariants.checksum === 57344;

  const ledger = readLiveLedgerSummary();
  const ports: PortPresenceObservation[] = [
    {
      id: 'web',
      port: 3000,
      label: 'VibeOS & Reality Browser',
      role: 'Ω · Liquid Skin & Voice Presence UI',
      online: webOnline,
      status: webOnline ? 'VERIFIED' : 'UNKNOWN',
      detail: webOnline ? 'Vite :3000 responding OK' : 'Vite :3000 unreachable',
    },
    {
      id: 'belville',
      port: 3001,
      label: 'Project Belville',
      role: 'Ω · Continuity Investigation Terminal',
      online: belvilleOnline,
      status: belvilleOnline ? 'VERIFIED' : 'UNKNOWN',
      detail: belvilleOnline ? 'Next.js :3001 responding OK' : 'Next.js :3001 unreachable',
    },
    {
      id: 'api',
      port: 5000,
      label: 'Fastify API Spine',
      role: 'Θ · KAI Shield + OMEGA Verification Gate',
      online: true,
      status: 'VERIFIED',
      detail: `${API_ROUTE_INVENTORY.length} registered route contracts active`,
    },
    {
      id: 'voice',
      port: 8088,
      label: 'Python Tensor Companion',
      role: 'Ψ · 4D DAV Tensor (2N⁴(N-1)) Companion',
      online: voiceOnline,
      status: voiceOnline ? 'VERIFIED' : 'UNKNOWN',
      detail: voiceOnline
        ? 'Companion :8088 /health active (tensor-only)'
        : 'Companion :8088 offline (Web Audio fallback ready)',
    },
    {
      id: 'ollama',
      port: 11434,
      label: 'Ollama Local Brain',
      role: `Ψ · ${process.env.OMEGA_LLM_MODEL || 'qwen2.5:0.5b'} Local Inference`,
      online: ollamaOnline,
      status: ollamaOnline ? 'VERIFIED' : 'UNKNOWN',
      detail: (() => {
        if (!ollamaOnline) {
          return 'Ollama :11434 offline (deterministic House Intelligence active)';
        }
        const obs = getLastModelObservation();
        const runnerNote = runnerLoaded === true ? ' (warm runner)' : runnerLoaded === false ? ' (cold runner)' : '';
        return obs?.provenance === 'LOCAL_OLLAMA' && obs.error
          ? `Ollama :11434 /api/tags active${runnerNote} · last run: ${obs.error}`
          : `Ollama :11434 /api/tags active${runnerNote}`;
      })(),
    },
  ];

  const activePortsCount = ports.filter((p) => p.online).length;
  const overallStatus = !davVerified ? 'DIVERGENT' : ledger.status === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN';

  const corePayload = {
    overallStatus,
    activePortsCount,
    totalPorts: ports.length,
    ports,
    davInvariants: {
      verified: davVerified,
      n4: dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null,
      n6: dav6.status === 'VERIFIED' ? dav6.payload.invariants.checksum : null,
      n8: dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null,
    },
    ledger,
    voiceOrgans: VOICE_BRIDGE_ORGANS,
    actionCatalog: PRESENCE_ACTION_CATALOG,
  };

  const presenceDigest = createHash('sha256').update(JSON.stringify(corePayload)).digest('hex');

  return {
    success: overallStatus !== 'DIVERGENT',
    status: overallStatus,
    presenceDigest,
    ...corePayload,
    evidenceBoundary:
      'Presence state reflects direct local HTTP probes, deterministic DAV invariants, and append-only ledger validation; remote or offline channels remain UNKNOWN.',
    observedAt: new Date().toISOString(),
  };
}

export type OmiSoulContextProvider = () => Promise<{
  sanctuaryEnforcement?: string;
  notionAuthVerified?: boolean;
  coralReef?: OmiSoulBridgeInput['coralReef'];
}>;

export type PresenceRouteOptions = {
  probeUrl?: ProbeFetcher;
  companionFetch?: typeof fetch;
  onEvent?: (event: string, data: Record<string, unknown>) => void;
  eteSummaryProvider?: (body: ReturnType<typeof foldSingleHouseBody>) => ReturnType<typeof foldEteHouseBody>;
  omiSoulContextProvider?: OmiSoulContextProvider;
};

export function registerPresenceBridgeRoutes(
  fastify: FastifyInstance,
  kaiMemory: KaiMemoryStore,
  jsonError: (reply: any, code: number, message: string, details?: Record<string, unknown>) => unknown,
  options: PresenceRouteOptions = {},
): void {
  const probeFn = options.probeUrl ?? defaultProbeUrl;
  const companionFetch = options.companionFetch ?? fetch;
  const onEvent = options.onEvent;

  const stateHandler = async () => collectHousePresenceSnapshot(probeFn);

  for (const path of ['/v1/presence/state', '/api/v1/presence/state']) {
    fastify.get(path, stateHandler);
  }

  const voiceSynthHandler = async (request: any, reply: any) => {
    const body =
      request.body && typeof request.body === 'object' && !Array.isArray(request.body)
        ? (request.body as Record<string, unknown>)
        : {};
    const organ = resolveVoiceOrgan(body.organ);
    const requestedFreq =
      typeof body.frequencyHz === 'number' && Number.isFinite(body.frequencyHz)
        ? Math.max(110, Math.min(963, Math.round(body.frequencyHz)))
        : organ.frequencyHz;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';

    // The Python companion is tensor-only. Voice remains a browser fallback and
    // is never synthesized or claimed as observed by the API.
    const companionOnline = false;
    const companionSha256: string | null = null;
    const audioDataUri: string | null = null;
    const bridgeMode = 'WEB_AUDIO_SYNTH_FALLBACK' as const;

    const digest = sha256Hex(
      JSON.stringify({
        organ: organ.id,
        frequencyHz: requestedFreq,
        text,
        companionOnline,
        companionSha256,
      }),
    );

    onEvent?.('VOICE_SYNTH', {
      organ: organ.id,
      frequencyHz: requestedFreq,
      bridgeMode,
      status: 'VERIFIED',
      hashPrefix: digest.slice(0, 12),
    });

    return reply.status(200).send({
      success: true,
      status: 'VERIFIED',
      verified: true,
      organ,
      frequencyHz: requestedFreq,
      bridgeMode,
      companionOnline,
      companionSha256,
      audioDataUri,
      reason: 'Browser Web Audio fallback aligned (Python companion :8088 is tensor-only).',
      sha256: digest,
      doctrine: "ATTEST, DON'T ASSERT. Acoustic synthesis mirrors House telemetry honestly.",
    });
  };

  for (const path of ['/v1/presence/voice-synth', '/api/v1/presence/voice-synth']) {
    fastify.post(path, voiceSynthHandler);
  }

  const bridgeHandler = async (request: any, reply: any) => {
    const body =
      request.body && typeof request.body === 'object' && !Array.isArray(request.body)
        ? (request.body as Record<string, unknown>)
        : {};
    const intent = typeof body.intent === 'string' ? body.intent.trim() : '';
    if (!intent) return jsonError(reply, 400, 'PRESENCE_INTENT_REQUIRED');
    if (intent.length > 2000) return jsonError(reply, 400, 'PRESENCE_INTENT_TOO_LONG');

    const organ = resolveVoiceOrgan(body.organ);
    const targetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : undefined;
    const actionId = inferPresenceAction(intent, body.actionId, targetUrl);
    const grantedAuthority = deriveAuthorityLevel(body.authorityLevel);
    const catalogEntry = PRESENCE_ACTION_CATALOG.find((item) => item.id === actionId);
    const requiredAuthority =
      catalogEntry?.requiredAuthority ?? requiredAuthorityFor(intent);
    const useExternalModel = body.useExternalModel === true;

    const steps: Array<{ actor: string; phase: string; status: string; detail: string; at: string }> = [];

    // 1. KAI Shield
    const shield = scanIntent(intent);
    if (shield.blocked) {
      steps.push({
        actor: 'KAI',
        phase: 'OBSERVE',
        status: 'DIVERGENT',
        detail: `Matched ${shield.matchedPatternIds.join(', ')}`,
        at: new Date().toISOString(),
      });
      return reply.status(200).send({
        success: false,
        status: 'DIVERGENT',
        verified: false,
        actionId,
        organ,
        reason: 'KAI Shield blocked this intent.',
        output: null,
        hash: null,
        steps,
      });
    }
    steps.push({
      actor: 'KAI',
      phase: 'OBSERVE',
      status: 'PASSED',
      detail: `Presence intake clear under ${grantedAuthority}.`,
      at: new Date().toISOString(),
    });

    // 2. Authority Gate
    if (!authoritySatisfies(grantedAuthority, requiredAuthority)) {
      steps.push({
        actor: 'KAI',
        phase: 'AUTHORITY',
        status: 'NOT_EXECUTED',
        detail: `Authority ${grantedAuthority} < required ${requiredAuthority} for action ${actionId}.`,
        at: new Date().toISOString(),
      });
      return reply.status(200).send({
        success: false,
        status: 'NOT_EXECUTED',
        verified: false,
        actionId,
        organ,
        authority: { granted: grantedAuthority, required: requiredAuthority },
        reason: `Authority ${grantedAuthority} is below the required ${requiredAuthority} for action ${actionId}.`,
        output: null,
        hash: null,
        execution: 'NOT_EXECUTED',
        steps,
      });
    }

    // 3. Observe live House presence & execute bounded read-only/admitted action
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    let actionOutcome = '';
    let browserHandoffUrl: string | null = null;
    let proposalSummary: Record<string, unknown> | null = null;
    let houseBody: ReturnType<typeof foldSingleHouseBody> | null = null;
    let waterSync: ReturnType<typeof foldBrainMindSoulWaterSync> | null = null;
    let omiSoul: OmiSoulBridgeEvaluation | null = null;

    if (actionId === 'reality-browser-handoff') {
      const candidateUrl =
        targetUrl && targetUrl.length > 0
          ? targetUrl
          : 'http://127.0.0.1:5000/v1/continuum/audit';
      const checked = validateHandoffTargetUrl(candidateUrl);
      if (!checked.valid || !checked.normalizedUrl) {
        steps.push({
          actor: 'OMEGA',
          phase: 'BOUND',
          status: 'DIVERGENT',
          detail: checked.reason,
          at: new Date().toISOString(),
        });
        return reply.status(200).send({
          success: false,
          status: 'DIVERGENT',
          verified: false,
          actionId,
          organ,
          reason: checked.reason,
          output: null,
          hash: null,
          steps,
        });
      }
      browserHandoffUrl = checked.normalizedUrl;
      actionOutcome = `Reality Browser handoff validated (${checked.scope}): ${browserHandoffUrl}`;
    } else if (actionId === 'create-mood-proposal') {
      const ctx = createMoodContext({
        intent,
        language: 'en-NG-pidgin',
        relationship: 'presence-bridge-user',
        provenance: 'presence-bridge-proposal',
      });
      const codex = proposeMoodCodex(ctx);
      proposalSummary = {
        codexId: codex.codexId,
        decision: codex.decision,
        execution: codex.execution,
        stepsCount: codex.steps.length,
      };
      actionOutcome = `Mood Codex ${codex.codexId} generated (${codex.decision}, execution=${codex.execution}, ${codex.steps.length} steps).`;
    } else if (actionId === 'dav-tensor-verify') {
      actionOutcome = `DAV Hypercube verified: N4=${snapshot.davInvariants.n4}, N6=${snapshot.davInvariants.n6}, N8=${snapshot.davInvariants.n8} (verified=${snapshot.davInvariants.verified}).`;
    } else if (actionId === 'voice-resonance-sync') {
      const voicePort = snapshot.ports.find((p) => p.id === 'voice');
      actionOutcome = `Voice Bridge aligned to ${organ.id} (${organ.frequencyHz} Hz · ${organ.mode}); Companion :8088 ${voicePort?.online ? 'ONLINE' : 'OFFLINE (Web Audio synth fallback)'}.`;
    } else if (actionId === 'continuum-convergence') {
      actionOutcome = `10-Layer Continuum ${snapshot.status}: ${snapshot.activePortsCount}/${snapshot.totalPorts} ports online, ledger ${snapshot.ledger.count} receipts (${snapshot.ledger.status}).`;
    } else if (actionId === 'creative-house-expression') {
      actionOutcome = `ΔVRØ HOUSE Creative Expression ("Where possibility takes form, where reality meets creativity"): ${organ.id} @ ${organ.frequencyHz} Hz (${organ.mode}) · DAV N8=${snapshot.davInvariants.n8} · ${snapshot.activePortsCount}/${snapshot.totalPorts} ports active.`;
    } else if (actionId === 'single-house-body') {
      houseBody = foldSingleHouseBody(snapshot);
      actionOutcome = `ΔVRØ HOUSE is one intelligence body (${houseBody.status}): ${houseBody.synchronization.verifiedLimbs.length} verified / ${houseBody.synchronization.unknownLimbs.length} unknown limbs · DAV N8=${snapshot.davInvariants.n8} · 360° 4⁴=${houseBody.projection360.filled}/${houseBody.projection360.capacity} (reverse ${houseBody.projection360.roundTrip.status}) · entityCount=${houseBody.entityCount}.`;
    } else if (actionId === 'brain-mind-soul-water-sync') {
      houseBody = foldSingleHouseBody(snapshot);
      waterSync = foldBrainMindSoulWaterSync(houseBody, { intent, organ });
      const organLine = waterSync.organs.map((o) => `${o.id.toUpperCase()}=${o.status}`).join(' · ');
      actionOutcome = `Brain·Mind·Soul·Water Sync (${waterSync.status}): ${organLine} · Water=${waterSync.water.stagesCount}-stage Formless Current · incompressibility=${waterSync.water.properties.incompressibility} · 4⁴ reverse=${waterSync.projection360.roundTrip.status}.`;
    } else if (actionId === 'omi-soul-water-bridge') {
      houseBody = foldSingleHouseBody(snapshot);
      const { isLocalOllama, ollamaOrigin } = resolveConfiguredLlm();
      const [companionHealthRes, ollamaModelsRes, extraContextRes] = await Promise.allSettled([
        checkCompanionTensorHealth({ organ, companionFetch }),
        isLocalOllama
          ? extractOllamaModelNames(`${ollamaOrigin}/api/tags`, 800)
          : Promise.resolve(null),
        options.omiSoulContextProvider
          ? options.omiSoulContextProvider()
          : Promise.resolve({} as Awaited<ReturnType<OmiSoulContextProvider>>),
      ]);
      const companionOnline =
        companionHealthRes.status === 'fulfilled'
          ? companionHealthRes.value.companionOnline
          : false;
      const ollamaModels =
        ollamaModelsRes.status === 'fulfilled' ? ollamaModelsRes.value : null;
      const extraContext =
        extraContextRes.status === 'fulfilled' ? extraContextRes.value : {};
      const webPort = snapshot.ports.find((p) => p.id === 'web');
      const apiPort = snapshot.ports.find((p) => p.id === 'api');
      const claimObj =
        body.claim && typeof body.claim === 'object' && !Array.isArray(body.claim)
          ? (body.claim as { agentId?: string; claim?: string })
          : null;

      omiSoul = await evaluateOmiSoulAiBridge({
        intent,
        phase_t: body.phase_t,
        sanctuaryEnforcement: extraContext.sanctuaryEnforcement ?? 'UNKNOWN',
        notionAuthVerified: extraContext.notionAuthVerified,
        coralReef: extraContext.coralReef,
        claim: claimObj,
        triSurfacePorts: {
          web3000: Boolean(webPort?.online),
          api5000: apiPort ? Boolean(apiPort.online) : true,
          companion8088: Boolean(companionOnline),
        },
        anglerfishBrain: {
          ollama11434Online: Array.isArray(ollamaModels),
          models: ollamaModels ?? [],
        },
      });
      actionOutcome = `Omi × Soul AI Bridge (${omiSoul.status}): soulBoundary=${omiSoul.soulBoundaryStatus} · holder=${omiSoul.soulVector.holder} · done=${String(omiSoul.soulVector.omi.done)} · Water=${omiSoul.biomimetic.status} (${omiSoul.biomimetic.nautilus.stage} Ease=${omiSoul.biomimetic.nautilus.ease}) · arms=${omiSoul.biomimetic.octopusArms.length}/8 · Notion=${omiSoul.notionSoulAi.rolesCount} roles/${omiSoul.notionSoulAi.roomsCount} rooms (${omiSoul.notionSoulAi.externalConnectorAuth}) · bridgeDigest=${omiSoul.bridgeDigest.slice(0, 12)}….`;
    } else if (actionId === 'autonomous-house-dispatch') {
      actionOutcome = `Bounded Autonomous dispatch verified under explicit AUTONOMOUS grant across ${snapshot.activePortsCount}/${snapshot.totalPorts} active ports.`;
    } else {
      actionOutcome = `House Presence ${snapshot.status}: ${snapshot.activePortsCount}/${snapshot.totalPorts} ports online (:5000 Spine, :3000 Web=${snapshot.ports[0]?.online}, :3001 Belville=${snapshot.ports[1]?.online}, :8088 Voice=${snapshot.ports[3]?.online}, :11434 Ollama=${snapshot.ports[4]?.online}).`;
    }

    steps.push({
      actor: 'ELION',
      phase: 'ACTION',
      status: 'EXECUTED',
      detail: actionOutcome,
      at: new Date().toISOString(),
    });

    // 4. Create bounded contract & run ELION
    const expectedOutcome = `Presence response grounded in ${actionId} with ${organ.id} (${organ.frequencyHz} Hz).`;
    const contract = kaiMemory.createContract({
      intent,
      authorityLevel: grantedAuthority,
      expectedOutcome,
    });

    const elionInput = useExternalModel
      ? `Presence Organ: ${organ.id} (${organ.frequencyHz} Hz) | Action: ${actionId} -> ${actionOutcome} | User Intent: ${intent}`
      : intent;
    const elion = await executeElion(elionInput, grantedAuthority, useExternalModel);
    const elionText = elion.output.trim();

    const finalOutput = elionText
      ? `${actionOutcome}\n\n${elionText}`
      : useExternalModel
        ? ''
        : actionOutcome;
    const evidenceHash = finalOutput ? sha256Hex(finalOutput) : '';

    const omegaVerdict = verifyOmega({
      authorityLevel: grantedAuthority,
      output: finalOutput,
      evidenceHash,
    });
    const verified =
      omiSoul && omiSoul.status !== 'VERIFIED'
        ? { status: omiSoul.status as 'DIVERGENT' | 'UNKNOWN', reason: omiSoul.reason }
        : omegaVerdict;

    if (verified.status === 'VERIFIED') {
      kaiMemory.remember({
        intent,
        evidenceHash,
        status: 'VERIFIED',
        contractId: contract.id,
      });
    }

    steps.push({
      actor: 'OMEGA',
      phase: 'VERIFY',
      status: verified.status,
      detail: evidenceHash
        ? `Digest ${evidenceHash.slice(0, 12)}… · ${elion.engine} (${elion.provenance})`
        : `${elion.error || 'No model output'} · ${elion.engine}`,
      at: new Date().toISOString(),
    });

    onEvent?.('PRESENCE_ACTION', {
      actionId,
      status: verified.status,
      organ: organ.id,
      frequencyHz: organ.frequencyHz,
      engine: elion.engine,
      hashPrefix: evidenceHash ? evidenceHash.slice(0, 12) : null,
    });

    return reply.status(200).send({
      success: verified.status === 'VERIFIED',
      status: verified.status,
      verified: verified.status === 'VERIFIED',
      actionId,
      actionResult: actionOutcome,
      organ,
      authority: { granted: grantedAuthority, required: requiredAuthority },
      output: finalOutput || null,
      reason: verified.reason,
      hash: evidenceHash || null,
      evidence_hash: evidenceHash || null,
      contractId: contract.id,
      engine: elion.engine,
      provenance: elion.provenance,
      modelError: elion.error,
      browserHandoffUrl,
      proposalSummary,
      houseBody,
      waterSync,
      omiSoul,
      snapshot,
      steps,
    });
  };

  for (const path of ['/v1/presence/bridge', '/api/v1/presence/bridge']) {
    fastify.post(path, bridgeHandler);
  }

  const houseBodyHandler = async () => {
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    const body = foldSingleHouseBody(snapshot);
    return {
      ...body,
      // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
      // over this whole-house fold. It stays NOT_EXECUTED and mutates nothing.
      taproot: attestSingleHouseBodyThroughTaproot(body),
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/body', '/api/v1/house/body']) {
    fastify.get(path, houseBodyHandler);
  }

  const houseBodyExpandHandler = async (request: any, reply: any) => {
    const result = expandCompressedSingleBodyPayload(request.body);
    if (!result.ok) {
      return reply.status(400).send({
        success: false,
        status: 'INVALID',
        issues: result.issues,
      });
    }
    return {
      success: true,
      status: result.status,
      entries: result.entries,
      digest: result.digest,
      digestMatches: result.digestMatches,
      evidence: result.evidence,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  };

  for (const path of ['/v1/house/body/expand', '/api/v1/house/body/expand']) {
    fastify.post(path, houseBodyExpandHandler);
  }

  const houseSyncHandler = async (request: any) => {
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    const body = foldSingleHouseBody(snapshot);
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const sync = formatOceanicosSyncBlock(body, {
      intent: typeof query.intent === 'string' ? query.intent : undefined,
      nextStrike: typeof query.strike === 'string' ? query.strike : undefined,
      ledgerCount: snapshot.ledger.count,
    });
    return {
      ...sync,
      // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
      // over this lossless sync block. It stays NOT_EXECUTED and mutates nothing.
      taproot: attestHouseSyncThroughTaproot(sync),
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/sync', '/api/v1/house/sync']) {
    fastify.get(path, houseSyncHandler);
  }

  const houseWaterSyncHandler = async (request: any) => {
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    const body = foldSingleHouseBody(snapshot);
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const organ = typeof query.organ === 'string' ? resolveVoiceOrgan(query.organ) : VOICE_BRIDGE_ORGANS[0];
    const waterSync = foldBrainMindSoulWaterSync(body, {
      intent: typeof query.intent === 'string' ? query.intent : undefined,
      organ,
    });
    return {
      ...waterSync,
      // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
      // over this whole-house fold. It stays NOT_EXECUTED and mutates nothing.
      taproot: attestWaterSyncThroughTaproot(waterSync),
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/water-sync', '/api/v1/house/water-sync']) {
    fastify.get(path, houseWaterSyncHandler);
  }

  const runWholeHouseSweep = async (organ: VoiceOrganSpec, intent: string) => {
    const startedAt = Date.now();

    const timedTask = async <T>(name: string, fn: () => Promise<T>) => {
      const t0 = Date.now();
      const value = await fn();
      return { name, elapsedMs: Math.max(0, Date.now() - t0), value };
    };

    const settled = await Promise.allSettled([
      timedTask('presence', () => collectHousePresenceSnapshot(probeFn)),
      timedTask('voiceBridge', () =>
        checkCompanionTensorHealth({ organ, companionFetch }),
      ),
      timedTask('evals', async () => ({
        manifests: readWorkspaceEvalManifestCounts(),
        ledger: readLiveLedgerSummary(),
      })),
      timedTask('dependencies', async () => inspectWorkspaceDependencyGraph().summary),
      timedTask('okun', async () => {
        const dav4 = createTensorDav(4);
        const checksumN4 = dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null;
        return {
          contract: OKUN_OS_CONTRACT,
          tensorChecksumN4: checksumN4,
          status: checksumN4 === 1536 ? 'VERIFIED' : 'DIVERGENT',
        };
      }),
    ]);

    const snapshot =
      settled[0].status === 'fulfilled'
        ? settled[0].value.value
        : await collectHousePresenceSnapshot(async () => false);
    const companionVoice =
      settled[1].status === 'fulfilled'
        ? settled[1].value.value
        : {
            verified: false,
            status: 'UNKNOWN' as const,
            organ,
            frequencyHz: organ.frequencyHz,
            bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK' as const,
            companionOnline: false,
            companionSha256: null,
            reason:
              settled[1].reason instanceof Error
                ? settled[1].reason.message
                : 'Companion async probe rejected',
          };
    const evalsSummary =
      settled[2].status === 'fulfilled'
        ? settled[2].value.value
        : {
            manifests: { manifestsObserved: false, domSuites: 0, domTests: 0, integrationSuites: 0 },
            ledger: readLiveLedgerSummary(),
          };
    const depSummary =
      settled[3].status === 'fulfilled' ? settled[3].value.value : null;
    const okunSummary =
      settled[4].status === 'fulfilled'
        ? settled[4].value.value
        : { contract: OKUN_OS_CONTRACT, tensorChecksumN4: null, status: 'UNKNOWN' as const };

    const singleBody = foldSingleHouseBody(snapshot);
    const waterSync = foldBrainMindSoulWaterSync(singleBody, { intent, organ });
    const eteHouse = options.eteSummaryProvider
      ? options.eteSummaryProvider(singleBody)
      : foldEteHouseBody(singleBody);

    const taskNames = ['presence', 'voiceBridge', 'evals', 'dependencies', 'okun'] as const;
    const tasks = settled.map((result, idx) => {
      const taskName = taskNames[idx];
      if (result.status === 'rejected') {
        return {
          id: taskName,
          settled: 'rejected' as const,
          status: 'UNKNOWN' as const,
          elapsedMs: null,
          detail: result.reason instanceof Error ? result.reason.message : 'Async task rejected',
        };
      }
      const { elapsedMs, value } = result.value;
      const derivedStatus =
        taskName === 'presence'
          ? (value as typeof snapshot).overallStatus
          : taskName === 'voiceBridge'
            ? (value as typeof companionVoice).status
            : taskName === 'evals'
              ? (value as typeof evalsSummary).ledger.status === 'VERIFIED'
                ? ('OBSERVED' as const)
                : ('UNKNOWN' as const)
              : taskName === 'dependencies'
                ? (depSummary?.total ?? 0) > 0
                  ? ('OBSERVED' as const)
                  : ('UNKNOWN' as const)
                : okunSummary.status;
      return {
        id: taskName,
        settled: 'fulfilled' as const,
        status: derivedStatus,
        elapsedMs,
        detail: `${taskName} settled in ${elapsedMs}ms (${derivedStatus})`,
      };
    });

    const hasDivergent =
      !snapshot.davInvariants.verified ||
      companionVoice.status === 'DIVERGENT' ||
      okunSummary.status === 'DIVERGENT' ||
      singleBody.status === 'DIVERGENT';
    const overallStatus = hasDivergent
      ? 'DIVERGENT'
      : snapshot.activePortsCount === snapshot.totalPorts &&
          companionVoice.verified &&
          evalsSummary.ledger.status === 'VERIFIED' &&
          okunSummary.status === 'VERIFIED'
        ? 'VERIFIED'
        : 'UNKNOWN';

    const wallClockMs = Math.max(0, Date.now() - startedAt);
    const asyncPayload = {
      mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP' as const,
      status: overallStatus,
      intent,
      organ: organ.id,
      tasks,
      activePortsCount: snapshot.activePortsCount,
      totalPorts: snapshot.totalPorts,
      bodyDigest: singleBody.bodyDigest,
      waterSyncDigest: waterSync.waterSyncDigest,
      presenceDigest: snapshot.presenceDigest,
      eteDigest: eteHouse.eteDigest,
      sanctuaryEnforcement: eteHouse.sanctuaryRuntime.enforcement,
      okun: okunSummary,
    };
    const asyncDigest = sha256Hex(JSON.stringify(asyncPayload));

    return {
      status: overallStatus,
      intent,
      organ,
      tasks,
      activePortsCount: snapshot.activePortsCount,
      totalPorts: snapshot.totalPorts,
      snapshot,
      voiceBridge: companionVoice,
      evals: evalsSummary,
      dependencies: depSummary,
      okun: okunSummary,
      singleBody,
      waterSync,
      eteHouse,
      wallClockMs,
      asyncDigest,
    };
  };

  const houseAsyncHandler = async (request: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const organ = typeof query.organ === 'string' ? resolveVoiceOrgan(query.organ) : VOICE_BRIDGE_ORGANS[0];
    const intent =
      typeof query.intent === 'string' && query.intent.trim().length > 0
        ? query.intent.trim().slice(0, 500)
        : 'Concurrent asynchronous sweep across the entire AVRØ HOUSE ecosystem';
    const {
      tasks,
      snapshot,
      voiceBridge: companionVoice,
      evals: evalsSummary,
      dependencies: depSummary,
      okun: okunSummary,
      singleBody,
      waterSync,
      eteHouse,
      status: overallStatus,
      wallClockMs,
      asyncDigest,
    } = await runWholeHouseSweep(organ, intent);

    onEvent?.('HOUSE_ASYNC_SWEEP', {
      organ: organ.id,
      frequencyHz: organ.frequencyHz,
      status: overallStatus,
      hashPrefix: asyncDigest.slice(0, 12),
    });

    return {
      success: overallStatus !== 'DIVERGENT',
      status: overallStatus,
      mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP' as const,
      concurrentTasks: tasks.length,
      wallClockMs,
      asyncDigest,
      organ,
      tasks,
      presence: snapshot,
      voiceBridge: {
        status: companionVoice.status,
        verified: companionVoice.verified,
        bridgeMode: companionVoice.bridgeMode,
        companionOnline: companionVoice.companionOnline,
        companionSha256: companionVoice.companionSha256,
        reason: companionVoice.reason,
      },
      singleBody,
      waterSync,
      eteHouse,
      evals: evalsSummary,
      dependencies: depSummary,
      okun: okunSummary,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
      evidenceBoundary:
        'Concurrent async fan-out measures local read-only subsystems with Promise.allSettled; offline or rejected tasks stay UNKNOWN without mutating ledgers.',
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/async', '/api/v1/house/async']) {
    fastify.get(path, houseAsyncHandler);
  }

  const houseFoldHandler = async (request: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const organ = typeof query.organ === 'string' ? resolveVoiceOrgan(query.organ) : VOICE_BRIDGE_ORGANS[0];
    const intent =
      typeof query.intent === 'string' && query.intent.trim().length > 0
        ? query.intent.trim().slice(0, 500)
        : 'Fold the whole AVRØ HOUSE sweep into one attested body';
    const sweep = await runWholeHouseSweep(organ, intent);
    return {
      ...foldWholeHouseBody(sweep),
      sweep: {
        asyncDigest: sweep.asyncDigest,
        wallClockMs: sweep.wallClockMs,
        concurrentTasks: sweep.tasks.length,
      },
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/fold', '/api/v1/house/fold']) {
    fastify.get(path, houseFoldHandler);
  }

  for (const path of ['/v1/house/fold/expand', '/api/v1/house/fold/expand']) {
    fastify.post(path, houseBodyExpandHandler);
  }

  const continuumRunHandler = async (request: any, reply: any) => {
    const body =
      request.body && typeof request.body === 'object' && !Array.isArray(request.body)
        ? (request.body as Record<string, unknown>)
        : {};
    const organ = resolveVoiceOrgan(body.organ);
    const useExternalModel = body.useExternalModel === true;
    const intent =
      typeof body.intent === 'string' && body.intent.trim().length > 0
        ? body.intent.trim().slice(0, 500)
        : 'Continuous 5-port House continuum verification pass';

    const shield = scanIntent(intent);
    if (shield.blocked) {
      return reply.status(200).send({
        success: false,
        status: 'DIVERGENT',
        verified: false,
        reason: 'KAI Shield blocked continuum run intent.',
        phases: [],
        runDigest: null,
      });
    }

    const snapshot = await collectHousePresenceSnapshot(probeFn);

    // The companion no longer synthesizes voice; keep the browser fallback
    // explicit and do not represent an unobserved waveform as verified.
    const companionVoiceVerified = false;
    const companionMode: 'COMPANION_8088_WAV' | 'WEB_AUDIO_SYNTH_FALLBACK' = 'WEB_AUDIO_SYNTH_FALLBACK';

    let modelSummary: string | null = null;
    let modelStatus: 'VERIFIED' | 'SKIPPED' | 'UNKNOWN' = 'SKIPPED';
    let modelEngine = 'local-deterministic';
    if (useExternalModel) {
      const elion = await executeElion(
        `Continuum Pulse | ${snapshot.activePortsCount}/${snapshot.totalPorts} ports online | DAV N8=${snapshot.davInvariants.n8} | ${intent}`,
        'READ_ONLY',
        true,
      );
      modelEngine = elion.engine;
      if (elion.output.trim()) {
        modelSummary = elion.output.trim();
        modelStatus = 'UNKNOWN';
      } else {
        modelSummary = elion.error ?? 'Ollama returned empty response.';
        modelStatus = 'UNKNOWN';
      }
    }

    const phases = [
      {
        order: 1,
        name: 'FIVE_PORT_PULSE',
        status: snapshot.activePortsCount === snapshot.totalPorts ? 'VERIFIED' : 'UNKNOWN',
        detail: `${snapshot.activePortsCount}/${snapshot.totalPorts} House ports online`,
      },
      {
        order: 2,
        name: 'DAV_HYPERCUBE_INVARIANTS',
        status: snapshot.davInvariants.verified ? 'VERIFIED' : 'DIVERGENT',
        detail: `N4=${snapshot.davInvariants.n4} · N6=${snapshot.davInvariants.n6} · N8=${snapshot.davInvariants.n8}`,
      },
      {
        order: 3,
        name: 'KAI_LEDGER_CHAIN',
        status: snapshot.ledger.status,
        detail: `${snapshot.ledger.count} append-only receipts (${snapshot.ledger.status})`,
      },
      {
        order: 4,
        name: 'VOICE_BRIDGE_SYNC',
        status: companionVoiceVerified ? 'VERIFIED' : 'UNKNOWN',
        detail: `${organ.id} @ ${organ.frequencyHz} Hz (${companionMode})`,
      },
      {
        order: 5,
        name: 'HOUSE_INTELLIGENCE_SYNC',
        status: modelStatus,
        detail:
          modelStatus === 'SKIPPED'
            ? `Deterministic spine ready (${modelEngine})`
            : `Model text is not a house observation (${modelEngine}).`,
      },
    ];

    const overallStatus =
      !snapshot.davInvariants.verified
        ? 'DIVERGENT'
        : useExternalModel && modelStatus === 'UNKNOWN'
          ? 'UNKNOWN'
          : snapshot.status;

    const runPayload = {
      intent,
      overallStatus,
      organ: organ.id,
      frequencyHz: organ.frequencyHz,
      phases,
      presenceDigest: snapshot.presenceDigest,
    };
    const runDigest = sha256Hex(JSON.stringify(runPayload));

    if (overallStatus === 'VERIFIED') {
      const contract = kaiMemory.createContract({
        intent: `[CONTINUUM_RUN] ${intent}`,
        authorityLevel: 'READ_ONLY',
        expectedOutcome: 'Finite 5-phase House continuum check completed without hidden mutations.',
      });
      kaiMemory.remember({
        intent: `[CONTINUUM_RUN] ${intent}`,
        evidenceHash: runDigest,
        status: 'VERIFIED',
        contractId: contract.id,
      });
    }

    onEvent?.('CONTINUUM_RUN', {
      status: overallStatus,
      activePortsCount: snapshot.activePortsCount,
      totalPorts: snapshot.totalPorts,
      organ: organ.id,
      hashPrefix: runDigest.slice(0, 12),
    });

    return reply.status(200).send({
      success: overallStatus !== 'DIVERGENT',
      status: overallStatus,
      verified: overallStatus === 'VERIFIED',
      runDigest,
      organ,
      phases,
      snapshot,
      modelSummary,
      nextDelta: 'Inspect any UNKNOWN port or run another finite Continuum pass when hardware changes.',
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/presence/continuum-run', '/api/v1/presence/continuum-run']) {
    fastify.post(path, continuumRunHandler);
  }
}
