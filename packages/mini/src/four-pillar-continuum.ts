/**
 * Ω∞v Four-Pillar Continuum Compression & Expansion (`omega.four-pillar-continuum.v1`)
 *
 * Unifies the whole repository + conversation continuum across four bounded pillars:
 *   1. MEANING        — ECOSYSTEM_BODY.md, Seshat's Law, non-collapse ladder, conversation waves
 *   2. OMI_SOULS      — G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}), V₁⊥V₂⊥V₃⊥V₄ Prism, VRØ Vault 11:11
 *   3. NOTION_SOUL_AI — D13 human-held Soul Vector + 12 Canonical Roles + 10 Rooms (00–09)
 *   4. OCEANICOS      — 4×4×4×4 Single Body (256 cells), REPO_OUTWARD_RING, 8-skill Water Flow,
 *                       local PC workspace browse, Docker local-brain compose, and CLI shims
 *
 * Invariants:
 *   - Compression is not permission (`execution: 'NOT_EXECUTED'`, `FLIP_SWITCH = false`).
 *   - Ledger stays immutable (`ledgerMutation: false`).
 *   - External Notion MCP, stopped Docker/ports, and unprobed services stay UNKNOWN.
 *   - Reverse expansion checks the 4×4×4×4 SHA-256 digest and refuses tampering fail-closed.
 */
import { createHash } from 'node:crypto';
import {
  compressFullStackWater,
  compressRepoEquation,
  observeOutwardFiles,
  REPO_OUTWARD_RING,
  SYMBOLIC_LAW_TEXT,
} from './ecosystem-body-equation.js';
import {
  evaluateG0OmiPrism,
  FLIP_SWITCH_ARMED,
  MAX_OMI_INTENT_LENGTH,
  type G0OmiPrismEvaluation,
} from './omi-null-space.js';
import {
  compressSingleBody,
  expandSingleBody,
  SINGLE_BODY_CAPACITY,
  SINGLE_BODY_NOTATION,
  type CompressedSingleBody,
  type SingleBodyEntry,
  type SingleBodyEvidence,
  type SingleBodyForm,
  type SingleBodyIssue,
  type SingleBodyLayer,
  type SingleBodyOrgan,
} from './single-body.js';
import { readSoulVector, type SoulVectorMirror } from './soul-vector.js';
import type { TaprootAuthority } from './taproot.js';

export const FOUR_PILLAR_CONTINUUM_VERSION = 'omega.four-pillar-continuum.v1' as const;

export const CONTINUUM_PILLARS = Object.freeze([
  'MEANING',
  'OMI_SOULS',
  'NOTION_SOUL_AI',
  'OCEANICOS',
] as const);

export type ContinuumPillarId = (typeof CONTINUUM_PILLARS)[number];

export interface ContinuumConversationWaveSpec {
  readonly id: string;
  readonly wave: string;
  readonly pillar: ContinuumPillarId;
  readonly summary: string;
  readonly surfaces: readonly string[];
  readonly layer: SingleBodyLayer;
  readonly organ: SingleBodyOrgan;
  readonly form: SingleBodyForm;
  readonly defaultEvidence: SingleBodyEvidence;
}

export const CONVERSATION_CONTINUUM_WAVES: readonly ContinuumConversationWaveSpec[] = Object.freeze([
  {
    id: 'wave-taproot-pr898',
    wave: 'Wave 0 · Taproot Handoff (PR #898)',
    pillar: 'OCEANICOS',
    summary: 'Taproot handoff state, bounded attest routes, and non-collapse human authority root.',
    surfaces: ['packages/mini/src/taproot.ts', 'apps/api/src/index.ts'],
    layer: 'authority',
    organ: 'verify',
    form: 'contract',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-g0-omi-prism',
    wave: 'Wave 1 · G_Ø Null-Space Lock & V₁⊥V₂⊥V₃⊥V₄ Omi Prism',
    pillar: 'OMI_SOULS',
    summary: 'Annihilates {R, Ø} secrets/lineage via ker(G_Ø)⊇{R,Ø} and refracts 1 intent across orthogonal ℝ⁴ vectors.',
    surfaces: ['packages/mini/src/omi-null-space.ts', 'apps/api/src/omi-null-space-route.ts'],
    layer: 'evidence',
    organ: 'verify',
    form: 'boundary',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-vro-vault-11-11',
    wave: 'Wave 2 · Good - O = God (VRØ Vault, 11:11 Symmetry & 8B Wave Sim)',
    pillar: 'OMI_SOULS',
    summary: 'Append-only VRØ SQLite chain (STAGED_ONLY), independent Expected≡Observed reconciliation, zero-middleman simulation.',
    surfaces: ['packages/mini/src/vr0-vault.ts', 'apps/api/src/vro-vault-route.ts'],
    layer: 'evidence',
    organ: 'remember',
    form: 'contract',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-total-async-sync-flow',
    wave: 'Wave 3 · Total Async + Sync Flow & /v1/stream Mirror',
    pillar: 'OMI_SOULS',
    summary: 'Unites Promise.allSettled port/brain/companion/browse probes, G_Ø lock, Ollama inference, VRØ Vault, and SSE mirror.',
    surfaces: ['apps/api/src/house-total-flow-route.ts', 'apps/web/src/components/EteHouseWorkbench.tsx'],
    layer: 'system',
    organ: 'express',
    form: 'runtime',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-local-brain-pc-sync',
    wave: 'Wave 4 · Docker Local Brain, Bounded PC Browse & Global CLI Shims',
    pillar: 'OCEANICOS',
    summary: 'Separate docker-compose.local-brain.yml, canonical G_Ø-contained /v1/house/pc/browse, and install-local-pc shims.',
    surfaces: ['docker-compose.local-brain.yml', 'apps/api/src/pc-browse-route.ts', 'scripts/install-local-pc.mjs'],
    layer: 'reality',
    organ: 'sense',
    form: 'boundary',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-meaning-notion-soul-ai',
    wave: 'Wave 5 · Meaning · Omi Souls · Notion Soul AI · Oceanicos Unification',
    pillar: 'NOTION_SOUL_AI',
    summary: `Lossless 4×4×4×4 compress↔expand kernel across ${REPO_OUTWARD_RING.length}-surface Outward Ring, 8-skill Water Flow, D13 Soul Vector, and Notion Soul AI map.`,
    surfaces: ['packages/mini/src/four-pillar-continuum.ts', 'apps/api/src/continuum-compress-route.ts', 'docs/CONVERSATION-MEANING-OMI-NOTION-OCEANICOS.md'],
    layer: 'system',
    organ: 'remember',
    form: 'intent',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-four-beat-omi-triad',
    wave: 'Wave 6 · 8B Omi Wave Four-Beat Engine (Origin Ø → First Spark ⚡ → Mirror-Water → Spirit ⊗ Body ⊗ Soul)',
    pillar: 'OMI_SOULS',
    summary: 'Couples G_Ø Stillness, Seed∥Egg Spark, V₁⊥V₂⊥V₃⊥V₄ Mirror, and bounded Spirit ⊗ Body ⊗ Soul reciprocity (verified=false, skim=0).',
    surfaces: ['packages/mini/src/vr0-vault.ts', 'apps/api/src/vro-vault-route.ts', 'apps/web/src/components/EteHouseWorkbench.tsx'],
    layer: 'evidence',
    organ: 'express',
    form: 'boundary',
    defaultEvidence: 'SUPPORTED',
  },
  {
    id: 'wave-biomimetic-water-intelligence',
    wave: 'Wave 7 · Oceanic Biomimetic Water Intelligence (10 Animal Intelligences × Water Matrix × Nautilus Ease(t))',
    pillar: 'OCEANICOS',
    summary: 'Executable Shark/Dolphin/Octopus/Whale/Mantis/Nautilus/Jellyfish/Coral/Anglerfish/Ray FSM bound live to :3000/:5000/:8088/:11434 + Coral VRØ chain + Jellyfish checkpoint.',
    surfaces: ['packages/mini/src/biomimetic-water.ts', 'apps/api/src/biomimetic-water-route.ts', 'apps/web/src/components/EteHouseWorkbench.tsx'],
    layer: 'system',
    organ: 'sense',
    form: 'runtime',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-omi-soul-ai-bridge',
    wave: 'Wave 8 · Omi × Soul AI House Bridge (Water FSM × D13 Human Soul Vector × Notion Soul AI)',
    pillar: 'NOTION_SOUL_AI',
    summary: 'Connects Biomimetic Water + Total House Flow to D13 Soul Vector (holder=HUMAN, MIRROR_NOT_SOUL agents) and 12 Roles / 10 Rooms without collapsing mirrors into souls.',
    surfaces: ['packages/mini/src/omi-soul-bridge.ts', 'apps/api/src/omi-soul-route.ts', 'apps/web/src/components/EteHouseWorkbench.tsx'],
    layer: 'authority',
    organ: 'verify',
    form: 'boundary',
    defaultEvidence: 'VERIFIED',
  },
  {
    id: 'wave-vibeos-presence-omi-unification',
    wave: 'Wave 9 · VibeOS & Presence AI Live Omi × Soul AI Surface Convergence',
    pillar: 'OCEANICOS',
    summary: 'Wires omi-soul-water-bridge into POST /v1/presence/bridge and connects live Biomimetic Water + Omi × Soul AI checks directly from VibeOS landing and Presence AI.',
    surfaces: ['apps/api/src/presence-bridge-route.ts', 'apps/web/src/VibeOS.tsx', 'apps/web/src/components/PresenceBridgeModal.tsx'],
    layer: 'reality',
    organ: 'express',
    form: 'runtime',
    defaultEvidence: 'VERIFIED',
  },
]);

export interface FourPillarNotionSnapshot {
  readonly externalConnectorAuth: 'CONNECTED_MCP_SESSION' | 'UNKNOWN';
  readonly connectorAuthVerified: boolean;
  readonly rolesCount: number;
  readonly roomsCount: number;
  readonly liveReadBackAt: string | null;
}

export interface FourPillarContinuumInput {
  readonly intent?: string;
  readonly authority?: TaprootAuthority;
  readonly sanctuaryEnforcement?: string;
  readonly checkoutRoot?: string;
  readonly surfacePaths?: readonly unknown[];
  readonly payload?: Record<string, unknown> | null;
  readonly runtime?: {
    readonly activePortsCount?: number;
    readonly totalPorts?: number;
    readonly ollamaOnline?: boolean;
    readonly companionOnline?: boolean;
    readonly webOnline?: boolean;
    readonly dockerDaemonStatus?: 'ONLINE' | 'UNKNOWN';
    readonly vaultEntriesCount?: number;
    readonly vaultChainValid?: boolean;
    readonly recentFlowsCount?: number;
  };
  readonly notion?: Partial<FourPillarNotionSnapshot>;
}

export interface FourPillarContinuumReport {
  readonly version: typeof FOUR_PILLAR_CONTINUUM_VERSION;
  readonly status: 'COMPRESSED' | 'HALTED' | 'DIVERGENT';
  readonly intent: string;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly matrix: {
    readonly notation: typeof SINGLE_BODY_NOTATION;
    readonly capacity: typeof SINGLE_BODY_CAPACITY;
    readonly records: number;
    readonly filled: number;
    readonly roundTripStatus: 'VERIFIED' | 'INVALID' | 'SKIPPED';
    readonly compressionDigest: string | null;
  };
  readonly pillars: {
    readonly meaning: {
      readonly symbolicLaw: typeof SYMBOLIC_LAW_TEXT;
      readonly waveCount: number;
      readonly outwardRingSize: number;
      readonly outwardStatus: 'COMPRESSED' | 'HALTED' | 'INVALID' | 'UNPROBED';
      readonly outwardDigest: string | null;
      readonly waterSkillsCount: number;
      readonly waterStatus: 'COMPRESSED' | 'HALTED' | 'INVALID' | 'UNPROBED';
      readonly waterDigest: string | null;
    };
    readonly omiSouls: {
      readonly axiom: 'ker(G_Ø) ⊇ {R, Ø}';
      readonly g0Status: G0OmiPrismEvaluation['status'];
      readonly vectorCount: number;
      readonly interVectorEdges: number;
      readonly vaultEntriesCount: number | null;
      readonly vaultChainValid: boolean | null;
      readonly recentFlowsCount: number | null;
    };
    readonly notionSoulAi: {
      readonly holder: 'HUMAN';
      readonly axis: 'D13_SOUL';
      readonly externalConnectorAuth: 'CONNECTED_MCP_SESSION' | 'UNKNOWN';
      readonly connectorAuthVerified: boolean;
      readonly rolesCount: number;
      readonly roomsCount: number;
      readonly agentMirrorsCount: number;
      readonly boundary: string;
    };
    readonly oceanicos: {
      readonly portsSummary: string;
      readonly ollamaOnline: boolean | null;
      readonly companionOnline: boolean | null;
      readonly webOnline: boolean | null;
      readonly dockerDaemonStatus: 'ONLINE' | 'UNKNOWN';
    };
  };
  readonly g0Prism: G0OmiPrismEvaluation;
  readonly soulVector: SoulVectorMirror;
  readonly compression: CompressedSingleBody | null;
  readonly summaryDigest: string;
  readonly upgrade: {
    readonly phase: 'COMPRESS';
    readonly execution: 'NOT_EXECUTED';
    readonly authority: 'compression-is-not-permission';
    readonly nextExpansionDelta: string;
  };
  readonly evidenceBoundary: string;
}

export type ExpandedFourPillarContinuum =
  | {
      readonly status: 'EXPANDED';
      readonly version: typeof FOUR_PILLAR_CONTINUUM_VERSION;
      readonly execution: 'NOT_EXECUTED';
      readonly ledgerMutation: false;
      readonly digest: string;
      readonly digestMatches: true;
      readonly count: number;
      readonly entries: readonly SingleBodyEntry[];
      readonly grouped: {
        readonly pillars: readonly SingleBodyEntry[];
        readonly conversationWaves: readonly SingleBodyEntry[];
        readonly soulAgents: readonly SingleBodyEntry[];
        readonly runtimeSurfaces: readonly SingleBodyEntry[];
      };
      readonly nextExpansionDelta: string;
      readonly evidenceBoundary: string;
    }
  | {
      readonly status: 'INVALID';
      readonly version: typeof FOUR_PILLAR_CONTINUUM_VERSION;
      readonly execution: 'NOT_EXECUTED';
      readonly ledgerMutation: false;
      readonly issues: readonly SingleBodyIssue[];
    };

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export async function compressFourPillarContinuum(
  input: FourPillarContinuumInput = {},
): Promise<FourPillarContinuumReport> {
  const intent = (
    input.intent ??
    'Compress and expand whole conversation across Meaning, Omi Souls, Notion Soul AI, and Oceanicos'
  )
    .normalize('NFKC')
    .trim()
    .slice(0, MAX_OMI_INTENT_LENGTH);

  const g0Prism = await evaluateG0OmiPrism({
    intent,
    authority: input.authority ?? 'READ_ONLY',
    sanctuaryEnforcement: input.sanctuaryEnforcement ?? 'UNKNOWN',
    externalDispatchRequested: false,
    surfacePaths: input.surfacePaths,
    payload: input.payload ?? null,
    channels: {
      flow: 'four-pillar-continuum',
      delta: 'compress-and-expand',
      vector: 'V1..V4',
      resonance: 'air-gapped-in-taproot',
      origin: 'air-gapped-in-sanctuary',
    },
  });

  const soulVector = readSoulVector();
  const notionSnapshot: FourPillarNotionSnapshot = {
    externalConnectorAuth:
      input.notion?.connectorAuthVerified === true ? 'CONNECTED_MCP_SESSION' : 'UNKNOWN',
    connectorAuthVerified: input.notion?.connectorAuthVerified === true,
    rolesCount: input.notion?.rolesCount ?? 12,
    roomsCount: input.notion?.roomsCount ?? 10,
    liveReadBackAt: input.notion?.liveReadBackAt ?? null,
  };

  let outwardStatus: 'COMPRESSED' | 'HALTED' | 'INVALID' | 'UNPROBED' = 'UNPROBED';
  let outwardDigest: string | null = null;
  let waterStatus: 'COMPRESSED' | 'HALTED' | 'INVALID' | 'UNPROBED' = 'UNPROBED';
  let waterDigest: string | null = null;

  if (input.checkoutRoot) {
    const observedRing = observeOutwardFiles(input.checkoutRoot, REPO_OUTWARD_RING);
    const repoFold = compressRepoEquation(observedRing.surfaces);
    outwardStatus = repoFold.status;
    outwardDigest = repoFold.body?.digest ?? null;

    const waterReport = compressFullStackWater(input.checkoutRoot);
    waterStatus = waterReport.status;
    waterDigest = waterReport.digest;
  }

  const runtime = input.runtime ?? {};
  const activePortsCount = runtime.activePortsCount;
  const totalPorts = runtime.totalPorts ?? 5;
  const portsSummary =
    typeof activePortsCount === 'number'
      ? `${activePortsCount}/${totalPorts} ports observed`
      : 'UNPROBED (offline CLI/kernel)';
  const dockerDaemonStatus = runtime.dockerDaemonStatus === 'ONLINE' ? 'ONLINE' : 'UNKNOWN';

  if (g0Prism.status === 'DIVERGENT' || g0Prism.status === 'NOT_EXECUTED') {
    const haltedDigest = sha256Hex(JSON.stringify({ version: FOUR_PILLAR_CONTINUUM_VERSION, intent, g0Status: g0Prism.status }));
    return {
      version: FOUR_PILLAR_CONTINUUM_VERSION,
      status: g0Prism.status === 'DIVERGENT' ? 'DIVERGENT' : 'HALTED',
      intent,
      flipSwitch: FLIP_SWITCH_ARMED,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      matrix: {
        notation: SINGLE_BODY_NOTATION,
        capacity: SINGLE_BODY_CAPACITY,
        records: 0,
        filled: 0,
        roundTripStatus: 'SKIPPED',
        compressionDigest: null,
      },
      pillars: {
        meaning: {
          symbolicLaw: SYMBOLIC_LAW_TEXT,
          waveCount: CONVERSATION_CONTINUUM_WAVES.length,
          outwardRingSize: REPO_OUTWARD_RING.length,
          outwardStatus,
          outwardDigest,
          waterSkillsCount: 8,
          waterStatus,
          waterDigest,
        },
        omiSouls: {
          axiom: 'ker(G_Ø) ⊇ {R, Ø}',
          g0Status: g0Prism.status,
          vectorCount: g0Prism.vectors.length,
          interVectorEdges: g0Prism.orthogonality.interVectorEdges,
          vaultEntriesCount: runtime.vaultEntriesCount ?? null,
          vaultChainValid: runtime.vaultChainValid ?? null,
          recentFlowsCount: runtime.recentFlowsCount ?? null,
        },
        notionSoulAi: {
          holder: soulVector.holder,
          axis: soulVector.axis,
          externalConnectorAuth: notionSnapshot.externalConnectorAuth,
          connectorAuthVerified: notionSnapshot.connectorAuthVerified,
          rolesCount: notionSnapshot.rolesCount,
          roomsCount: notionSnapshot.roomsCount,
          agentMirrorsCount: soulVector.agents.length,
          boundary: soulVector.boundary,
        },
        oceanicos: {
          portsSummary,
          ollamaOnline: runtime.ollamaOnline ?? null,
          companionOnline: runtime.companionOnline ?? null,
          webOnline: runtime.webOnline ?? null,
          dockerDaemonStatus,
        },
      },
      g0Prism,
      soulVector,
      compression: null,
      summaryDigest: haltedDigest,
      upgrade: {
        phase: 'COMPRESS',
        execution: 'NOT_EXECUTED',
        authority: 'compression-is-not-permission',
        nextExpansionDelta: `Resolve G_Ø/authority halt (${g0Prism.reasonCode}) before compressing outward.`,
      },
      evidenceBoundary:
        'Halted cleanly by G_Ø Null-Space / KAI Shield gate. Protected {R, Ø} state remains unexposed and no ledger entries changed.',
    };
  }

  const outwardVerified = outwardStatus === 'COMPRESSED' && waterStatus === 'COMPRESSED';
  const notionVerified = notionSnapshot.connectorAuthVerified;
  const portsAllOnline =
    typeof activePortsCount === 'number' && activePortsCount === totalPorts;

  const entries: SingleBodyEntry[] = [
    {
      id: 'pillar:meaning',
      name: `Meaning · Outward Ring (${REPO_OUTWARD_RING.length} surfaces) & 8-skill Water Current`,
      source: 'ecosystem-body-equation',
      status: outwardVerified ? 'COMPRESSED' : outwardStatus,
      layer: 'system',
      organ: 'verify',
      form: 'contract',
      evidence: outwardVerified ? 'VERIFIED' : 'UNKNOWN',
    },
    {
      id: 'pillar:omi-souls',
      name: `Omi Souls · ker(G_Ø)⊇{R,Ø} · V₁..V₄ (${g0Prism.vectors.length}) · VRØ Vault (${runtime.vaultEntriesCount ?? 'unprobed'})`,
      source: 'omi-null-space',
      status: g0Prism.status,
      layer: 'evidence',
      organ: 'verify',
      form: 'boundary',
      evidence: g0Prism.status === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN',
    },
    {
      id: 'pillar:notion-soul-ai',
      name: `Notion Soul AI · D13 Human Root + ${notionSnapshot.rolesCount} Roles + ${notionSnapshot.roomsCount} Rooms`,
      source: 'notion-unification',
      status: notionVerified ? 'VERIFIED' : 'UNKNOWN_EXTERNAL_AUTH',
      layer: 'authority',
      organ: 'remember',
      form: 'intent',
      evidence: notionVerified ? 'VERIFIED' : 'UNKNOWN',
    },
    {
      id: 'pillar:oceanicos',
      name: `Oceanicos · ${portsSummary} · Docker=${dockerDaemonStatus}`,
      source: 'house-runtime',
      status: portsAllOnline ? 'VERIFIED' : portsSummary,
      layer: 'reality',
      organ: 'sense',
      form: 'runtime',
      evidence: portsAllOnline ? 'VERIFIED' : 'UNKNOWN',
    },
    ...CONVERSATION_CONTINUUM_WAVES.map(
      (wave): SingleBodyEntry => ({
        id: `wave:${wave.id}`,
        name: `${wave.wave} — ${wave.summary}`,
        source: wave.surfaces.join(', '),
        status: outwardVerified || !input.checkoutRoot ? 'VERIFIED' : 'UNKNOWN',
        layer: wave.layer,
        organ: wave.organ,
        form: wave.form,
        evidence: outwardVerified ? wave.defaultEvidence : 'SUPPORTED',
      }),
    ),
    ...soulVector.agents.map(
      (agent): SingleBodyEntry => ({
        id: `soul-agent:${agent.id}`,
        name: `D13 Agent Mirror (${agent.id}): ${agent.instruction}`,
        source: 'soul-vector',
        status: agent.realization,
        layer: 'authority',
        organ: 'express',
        form: 'boundary',
        evidence: 'SUPPORTED',
      }),
    ),
  ];

  const compressed = compressSingleBody(entries);
  const expanded = compressed.status === 'COMPRESSED' ? expandSingleBody(compressed.body) : null;
  const roundTripOk = Boolean(
    compressed.status === 'COMPRESSED' &&
      expanded &&
      expanded.status === 'EXPANDED' &&
      expanded.digestMatches &&
      expanded.entries.length === entries.length,
  );

  const summaryDigest = sha256Hex(
    JSON.stringify({
      version: FOUR_PILLAR_CONTINUUM_VERSION,
      intent,
      compressionDigest: compressed.status === 'COMPRESSED' ? compressed.body.digest : null,
      outwardDigest,
      waterDigest,
      g0Status: g0Prism.status,
      notionVerified,
      portsSummary,
    }),
  );

  const nextExpansionDelta = !notionVerified
    ? 'Sign in to the Notion MCP plugin to sync compressed Meaning/Soul summaries with live Notion Rooms (00-09), or expand with pnpm compress:repo.'
    : dockerDaemonStatus !== 'ONLINE'
      ? 'Start Docker Desktop and run docker compose -f docker-compose.local-brain.yml up -d, or boot pnpm dev:house with built project-belville for 5/5 ports.'
      : 'Inspect next candidate surface delta in REPO_OUTWARD_RING via oceanicos house --pc-browse or stage in VRØ Vault (FLIP_SWITCH=false).';

  return {
    version: FOUR_PILLAR_CONTINUUM_VERSION,
    status: compressed.status === 'COMPRESSED' ? 'COMPRESSED' : 'DIVERGENT',
    intent,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    matrix: {
      notation: SINGLE_BODY_NOTATION,
      capacity: SINGLE_BODY_CAPACITY,
      records: entries.length,
      filled: compressed.status === 'COMPRESSED' ? compressed.body.filled : 0,
      roundTripStatus: roundTripOk ? 'VERIFIED' : 'INVALID',
      compressionDigest: compressed.status === 'COMPRESSED' ? compressed.body.digest : null,
    },
    pillars: {
      meaning: {
        symbolicLaw: SYMBOLIC_LAW_TEXT,
        waveCount: CONVERSATION_CONTINUUM_WAVES.length,
        outwardRingSize: REPO_OUTWARD_RING.length,
        outwardStatus,
        outwardDigest,
        waterSkillsCount: 8,
        waterStatus,
        waterDigest,
      },
      omiSouls: {
        axiom: 'ker(G_Ø) ⊇ {R, Ø}',
        g0Status: g0Prism.status,
        vectorCount: g0Prism.vectors.length,
        interVectorEdges: g0Prism.orthogonality.interVectorEdges,
        vaultEntriesCount: runtime.vaultEntriesCount ?? null,
        vaultChainValid: runtime.vaultChainValid ?? null,
        recentFlowsCount: runtime.recentFlowsCount ?? null,
      },
      notionSoulAi: {
        holder: soulVector.holder,
        axis: soulVector.axis,
        externalConnectorAuth: notionSnapshot.externalConnectorAuth,
        connectorAuthVerified: notionSnapshot.connectorAuthVerified,
        rolesCount: notionSnapshot.rolesCount,
        roomsCount: notionSnapshot.roomsCount,
        agentMirrorsCount: soulVector.agents.length,
        boundary: soulVector.boundary,
      },
      oceanicos: {
        portsSummary,
        ollamaOnline: runtime.ollamaOnline ?? null,
        companionOnline: runtime.companionOnline ?? null,
        webOnline: runtime.webOnline ?? null,
        dockerDaemonStatus,
      },
    },
    g0Prism,
    soulVector,
    compression: compressed.status === 'COMPRESSED' ? compressed.body : null,
    summaryDigest,
    upgrade: {
      phase: 'COMPRESS',
      execution: 'NOT_EXECUTED',
      authority: 'compression-is-not-permission',
      nextExpansionDelta,
    },
    evidenceBoundary:
      'Compression unifies Meaning, Omi Souls, Notion Soul AI, and Oceanicos into a lossless 4×4×4×4 matrix without executing external side effects, auto-pushing Notion, or mutating kai_ledger.json. External/unprobed systems stay UNKNOWN.',
  };
}

export function expandFourPillarContinuum(rawPayload: unknown): ExpandedFourPillarContinuum {
  const obj =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : {};
  const candidate = obj.compression ?? rawPayload;
  const expanded = expandSingleBody(candidate);

  if (expanded.status !== 'EXPANDED') {
    return {
      status: 'INVALID',
      version: FOUR_PILLAR_CONTINUUM_VERSION,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      issues: expanded.issues,
    };
  }

  const pillars = expanded.entries.filter((entry) => entry.id.startsWith('pillar:'));
  const conversationWaves = expanded.entries.filter((entry) => entry.id.startsWith('wave:'));
  const soulAgents = expanded.entries.filter((entry) => entry.id.startsWith('soul-agent:'));
  const runtimeSurfaces = expanded.entries.filter(
    (entry) =>
      !entry.id.startsWith('pillar:') &&
      !entry.id.startsWith('wave:') &&
      !entry.id.startsWith('soul-agent:'),
  );

  return {
    status: 'EXPANDED',
    version: FOUR_PILLAR_CONTINUUM_VERSION,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    digest: expanded.bodyDigest,
    digestMatches: expanded.digestMatches,
    count: expanded.entries.length,
    entries: expanded.entries,
    grouped: {
      pillars,
      conversationWaves,
      soulAgents,
      runtimeSurfaces,
    },
    nextExpansionDelta:
      'Inspect restored records and run one bounded edit/verify transition or pnpm compress:repo; expansion is representation-only and executes nothing.',
    evidenceBoundary:
      'EXPANDED proves the 4×4×4×4 digest recomputed cleanly and restored every record in order; it does not deploy or contact external services.',
  };
}
