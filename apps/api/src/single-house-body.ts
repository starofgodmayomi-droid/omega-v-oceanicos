import { createHash } from 'node:crypto';
import {
  attestEteHouseThroughTaproot,
  attestWholeHouseFoldThroughTaproot,
  buildOmegaWaterFlow,
  compressSingleBody,
  expandSingleBody,
  SINGLE_BODY_AXES,
  summarizeEteHouseContract,
  type CompressedSingleBody,
  type EteActionGovernanceSummary,
  type EteCivicBridgeSummary,
  type EteConsentRegistrySummary,
  type EteGenerationalMemorySummary,
  type EteResourceVisibilitySummary,
  type EteSanctuaryRuntimeSummary,
  type SingleBodyAddress,
  type SingleBodyEntry,
  type SingleBodyForm,
  type SingleBodyIssue,
  type SingleBodyLayer,
  type SingleBodyOrgan,
} from '@oceanicos/mini';

export const SINGLE_HOUSE_IDENTITY = {
  house: 'ΔVRØ HOUSE',
  entity: 'Ω∞v',
  body: 'ONE',
  creed: 'One repo. One house. One intelligence body.',
  doctrine: "ATTEST, DON'T ASSERT. UNKNOWN PRESERVED.",
} as const;

export type HouseLimbStatus = 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT';

export type HouseBodyPort = {
  id: string;
  port: number;
  label: string;
  role: string;
  online: boolean;
  status: string;
};

export type HouseBodyInput = {
  status: string;
  presenceDigest: string;
  ports: readonly HouseBodyPort[];
  davInvariants: {
    verified: boolean;
    n4: number | null;
    n6: number | null;
    n8: number | null;
  };
  ledger: {
    status: string;
    count: number;
  };
  voiceOrgans: readonly { id: string; frequencyHz: number }[];
};

export type HouseLimb = {
  id: string;
  kind: 'PORT' | 'INVARIANT' | 'MEMORY' | 'ORGAN';
  label: string;
  status: HouseLimbStatus;
  detail: string;
};

function asLimbStatus(value: string): HouseLimbStatus {
  if (value === 'VERIFIED' || value === 'UNKNOWN' || value === 'DIVERGENT') return value;
  return 'UNKNOWN';
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

const LIMB_COORDINATES: Record<string, { layer: SingleBodyLayer; organ: SingleBodyOrgan; form: SingleBodyForm }> = {
  web: { layer: 'reality', organ: 'sense', form: 'runtime' },
  belville: { layer: 'reality', organ: 'remember', form: 'runtime' },
  api: { layer: 'authority', organ: 'verify', form: 'boundary' },
  voice: { layer: 'system', organ: 'express', form: 'runtime' },
  ollama: { layer: 'system', organ: 'sense', form: 'intent' },
  dav: { layer: 'evidence', organ: 'verify', form: 'contract' },
  ledger: { layer: 'evidence', organ: 'remember', form: 'runtime' },
  'voice-organs': { layer: 'authority', organ: 'express', form: 'contract' },
};

export type SingleHouseCoordinate360 = {
  id: string;
  name: string;
  source: string;
  status: string;
  key: string;
  address: SingleBodyAddress;
};

export type SingleHouseProjection360 = {
  notation: '4×4×4×4';
  capacity: 256;
  records: number;
  filled: number;
  empty: number;
  compressionDigest: string | null;
  roundTrip: {
    status: 'VERIFIED' | 'INVALID';
    lossless: boolean;
    digestMatches: boolean;
    reverseExpandedCount: number;
    expandedEntries: readonly SingleBodyEntry[];
  };
  coordinates: readonly SingleHouseCoordinate360[];
  compression: CompressedSingleBody | null;
  evidence: 'LOCAL_REPRESENTATION';
  projectionBoundary: string;
};

export type ExpandedSingleBodyHttpResult =
  | {
      ok: true;
      status: 'EXPANDED';
      entries: readonly SingleBodyEntry[];
      digest: string;
      digestMatches: true;
      evidence: 'LOCAL_ROUND_TRIP_ONLY';
    }
  | {
      ok: false;
      status: 'INVALID';
      issues: readonly SingleBodyIssue[];
    };

/**
 * Shared request-unwrapping reverse expansion helper for `/v1/ecosystem/body/expand`
 * and `/v1/house/body/expand`. Refuses tampered digests or invalid cells fail-closed.
 */
export function expandCompressedSingleBodyPayload(rawBody: unknown): ExpandedSingleBodyHttpResult {
  const body =
    rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
      ? (rawBody as Record<string, unknown>)
      : {};
  const expanded = expandSingleBody(body.compression ?? body);
  if (expanded.status !== 'EXPANDED') {
    return {
      ok: false,
      status: 'INVALID',
      issues: expanded.issues,
    };
  }
  return {
    ok: true,
    status: 'EXPANDED',
    entries: expanded.entries,
    digest: expanded.bodyDigest,
    digestMatches: expanded.digestMatches,
    evidence: expanded.evidence,
  };
}

type ProjectableLimb = {
  id: string;
  kind: string;
  label: string;
  status: HouseLimbStatus;
};

/**
 * Forward-compress a set of live House limbs into the 4×4×4×4 (256-cell) Single Body matrix
 * and reverse-expand them via `expandSingleBody` to verify lossless order & verbatim status.
 */
export function projectHouse360(
  limbs: readonly ProjectableLimb[],
  coordinateMap: Record<string, { layer: SingleBodyLayer; organ: SingleBodyOrgan; form: SingleBodyForm }>,
): SingleHouseProjection360 {
  const entries: SingleBodyEntry[] = limbs.map((limb) => {
    const coords = coordinateMap[limb.id] ?? { layer: 'system', organ: 'verify', form: 'runtime' };
    return {
      id: limb.id,
      name: limb.label,
      source: limb.kind,
      status: limb.status,
      layer: coords.layer,
      organ: coords.organ,
      form: coords.form,
      evidence: limb.status === 'VERIFIED' ? 'VERIFIED' : limb.status === 'DIVERGENT' ? 'UNVERIFIED' : 'UNKNOWN',
    };
  });

  const compression = compressSingleBody(entries);
  if (compression.status !== 'COMPRESSED') {
    return {
      notation: '4×4×4×4',
      capacity: 256,
      records: entries.length,
      filled: 0,
      empty: 256,
      compressionDigest: null,
      roundTrip: {
        status: 'INVALID',
        lossless: false,
        digestMatches: false,
        reverseExpandedCount: 0,
        expandedEntries: [],
      },
      coordinates: [],
      compression: null,
      evidence: 'LOCAL_REPRESENTATION',
      projectionBoundary: 'Coordinates declare one local projection of live House limbs; never inferred deployment truth.',
    };
  }

  const expansion = expandSingleBody(compression.body);
  const expandedOk = expansion.status === 'EXPANDED' && expansion.digestMatches;
  const coordinates: SingleHouseCoordinate360[] = expandedOk
    ? expansion.entries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        source: entry.source,
        status: entry.status,
        key: `${entry.layer}/${entry.organ}/${entry.form}/${entry.evidence}`,
        address: [
          SINGLE_BODY_AXES.layer.indexOf(entry.layer),
          SINGLE_BODY_AXES.organ.indexOf(entry.organ),
          SINGLE_BODY_AXES.form.indexOf(entry.form),
          SINGLE_BODY_AXES.evidence.indexOf(entry.evidence),
        ] as SingleBodyAddress,
      }))
    : [];

  return {
    notation: '4×4×4×4',
    capacity: compression.body.space.capacity as 256,
    records: compression.body.count,
    filled: compression.body.filled,
    empty: compression.body.empty,
    compressionDigest: compression.body.digest,
    roundTrip: {
      status: expandedOk ? 'VERIFIED' : 'INVALID',
      lossless: expandedOk,
      digestMatches: expandedOk,
      reverseExpandedCount: expandedOk ? expansion.entries.length : 0,
      expandedEntries: expandedOk ? expansion.entries : [],
    },
    coordinates,
    compression: compression.body,
    evidence: 'LOCAL_REPRESENTATION',
    projectionBoundary: 'Coordinates declare one local projection of live House limbs; never inferred deployment truth.',
  };
}

export function projectSingleHouse360(limbs: readonly HouseLimb[]): SingleHouseProjection360 {
  return projectHouse360(limbs, LIMB_COORDINATES);
}

/**
 * Fold a live presence snapshot into one house body.
 * Offline limbs stay UNKNOWN. This function does not write a ledger.
 */
export function foldSingleHouseBody(input: HouseBodyInput) {
  const limbs: HouseLimb[] = [
    ...input.ports.map((port) => ({
      id: port.id,
      kind: 'PORT' as const,
      label: port.label,
      status: port.online && port.status === 'VERIFIED' ? ('VERIFIED' as const) : asLimbStatus(port.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN'),
      detail: `:${port.port} ${port.role}`,
    })),
    {
      id: 'dav',
      kind: 'INVARIANT',
      label: 'DAV hypercube',
      status: input.davInvariants.verified ? 'VERIFIED' : 'DIVERGENT',
      detail: `N4=${input.davInvariants.n4} · N6=${input.davInvariants.n6} · N8=${input.davInvariants.n8}`,
    },
    {
      id: 'ledger',
      kind: 'MEMORY',
      label: 'KAI ledger',
      status: asLimbStatus(input.ledger.status),
      detail: `${input.ledger.count} append-only receipts`,
    },
    {
      id: 'voice-organs',
      kind: 'ORGAN',
      label: 'One Identity voice',
      status: input.voiceOrgans.length === 4 ? 'VERIFIED' : 'UNKNOWN',
      detail: input.voiceOrgans.map((organ) => `${organ.id}@${organ.frequencyHz}Hz`).join(' · '),
    },
  ];

  const status: HouseLimbStatus =
    !input.davInvariants.verified ||
    asLimbStatus(input.status) === 'DIVERGENT' ||
    limbs.some((limb) => limb.status === 'DIVERGENT')
      ? 'DIVERGENT'
      : limbs.length > 0 && limbs.every((limb) => limb.status === 'VERIFIED')
        ? 'VERIFIED'
        : 'UNKNOWN';

  const verifiedLimbs = limbs.filter((limb) => limb.status === 'VERIFIED').map((limb) => limb.id);
  const unknownLimbs = limbs.filter((limb) => limb.status === 'UNKNOWN').map((limb) => limb.id);
  const projection360 = projectSingleHouse360(limbs);

  const core = {
    identity: SINGLE_HOUSE_IDENTITY,
    entityCount: 1 as const,
    status,
    synchronization: {
      mode: 'SINGLE_HOUSE_BODY' as const,
      claim:
        'The repository is one declared body. Offline limbs stay UNKNOWN. This read does not deploy, merge, or write the ledger.',
      verifiedLimbs,
      unknownLimbs,
      aligned: status === 'VERIFIED' && limbs.length > 0 && limbs.every((limb) => limb.status === 'VERIFIED'),
    },
    limbs,
    projection360,
    presenceDigest: input.presenceDigest,
    davInvariants: input.davInvariants,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
  };

  return {
    success: status !== 'DIVERGENT',
    ...core,
    bodyDigest: sha256Hex(JSON.stringify(core)),
    evidenceBoundary:
      'Single-house body folds the live presence snapshot into one entity. It is not a production-health claim and not a ledger write.',
  };
}

const OFFLINE_HOUSE_PORTS: readonly HouseBodyPort[] = Object.freeze([
  Object.freeze({ id: 'web', port: 3000, label: 'VibeOS & Reality Browser', role: 'Ω · Liquid Skin', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'belville', port: 3001, label: 'Project Belville', role: 'Ω · Continuity terminal', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'api', port: 5000, label: 'Fastify API Spine', role: 'Θ · Verification gate', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'voice', port: 8088, label: 'Python DAV Companion', role: 'Ψ · tensor /health', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'ollama', port: 11434, label: 'Ollama Local Brain', role: 'Ψ · Local inference', online: false, status: 'UNKNOWN' }),
]);

/**
 * Fold the checkout when the spine is not running.
 * No port is marked online. Ledger integrity is not claimed.
 * Voice organs are omitted so a declared catalog is not marked VERIFIED.
 */
export function foldOfflineHouseBody(input: {
  davInvariants: HouseBodyInput['davInvariants'];
  ledgerCount: number | null;
}) {
  const ledgerCount = Number.isInteger(input.ledgerCount) && (input.ledgerCount ?? 0) >= 0
    ? input.ledgerCount
    : null;
  const status = input.davInvariants.verified ? 'UNKNOWN' : 'DIVERGENT';
  const folded = foldSingleHouseBody({
    status,
    presenceDigest: sha256Hex(JSON.stringify({
      source: 'LOCAL_CHECKOUT',
      davInvariants: input.davInvariants,
      ledgerCount,
    })),
    ports: OFFLINE_HOUSE_PORTS,
    davInvariants: input.davInvariants,
    ledger: {
      status: 'UNKNOWN',
      count: ledgerCount ?? 0,
    },
    voiceOrgans: [],
  });
  return {
    ...folded,
    source: 'LOCAL_CHECKOUT' as const,
    liveApi: 'UNREACHABLE' as const,
    evidenceBoundary:
      'Offline house body reads the checkout only. Ports were not probed. Ledger integrity was not checked. This is not a running House.',
  };
}

export type OceanicosSyncOptions = {
  intent?: string;
  phase?: 'Plan' | 'Build' | 'Debug' | 'Refactor' | 'Deploy' | 'Research';
  nextStrike?: string;
  ledgerCount?: number;
};

/**
 * Serialize a live Single House Body into the canonical `/sync` teleportation
 * block (`# OCEANICOS::SYNC [ENTITY]`), keeping offline limbs explicit as UNKNOWN.
 */
export function formatOceanicosSyncBlock(
  body: ReturnType<typeof foldSingleHouseBody>,
  options: OceanicosSyncOptions = {},
) {
  const intent =
    typeof options.intent === 'string' && options.intent.trim().length > 0
      ? options.intent.trim()
      : 'Preserve verified ΔVRØ HOUSE × OCEANICOS state across all organs.';
  const phase = options.phase ?? 'Build';
  const unknownLimbs = body.synchronization.unknownLimbs;
  const target =
    body.status === 'DIVERGENT'
      ? `DIVERGENT_LIMBS:${body.limbs.filter((l) => l.status === 'DIVERGENT').map((l) => l.id).join(',') || 'dav'}`
      : unknownLimbs.length > 0
        ? `UNKNOWN_LIMBS:${unknownLimbs.join(',')}`
        : 'CLEAR';
  const defaultStrike =
    target === 'CLEAR'
      ? 'node bin/oceanicos.mjs house --ollama "Verify unified ΔVRØ HOUSE"'
      : `Re-observe ${target} before claiming full runtime health`;
  const strike =
    typeof options.nextStrike === 'string' && options.nextStrike.trim().length > 0
      ? options.nextStrike.trim()
      : defaultStrike;
  const ledgerLabel =
    typeof options.ledgerCount === 'number' ? `kai_ledger:${options.ledgerCount}` : 'kai_ledger:active';

  const blockLines = [
    '# OCEANICOS::SYNC [ENTITY]',
    `INTENT: ${intent}`,
    `PHASE: ${phase}`,
    'STACK: Node.js 22+, Fastify :5000, Vite/React :3000, Next :3001, Python :8088, Ollama :11434, pnpm',
    `ANCHORS: ΔVRØ HOUSE (${body.status}); DAV N=4/6/8=${body.davInvariants.n4}/${body.davInvariants.n6}/${body.davInvariants.n8}; ${ledgerLabel}; 4x4x4x4=${body.projection360.filled}/${body.projection360.capacity}(${body.projection360.roundTrip.status}); bodyDigest=${body.bodyDigest.slice(0, 12)}`,
    'AVOID: Unverified claims; silent fallback masking UNKNOWN; un-gated consequential mutation',
    `TARGET: ${target}`,
    `1%_STRIKE: ${strike}`,
    `BOOT: Reply "OceanicOS synced. Executing [${strike}]." and run bounded to READ_ONLY until authorized.`,
  ];
  const syncBlock = blockLines.join('\n');
  const syncDigest = sha256Hex(syncBlock);

  return {
    success: body.status !== 'DIVERGENT',
    status: body.status,
    identity: SINGLE_HOUSE_IDENTITY,
    phase,
    target,
    nextStrike: strike,
    syncBlock,
    syncDigest,
    bodyDigest: body.bodyDigest,
    projection360: body.projection360,
    verifiedLimbs: body.synchronization.verifiedLimbs,
    unknownLimbs,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
    evidenceBoundary:
      'Lossless /sync snapshot serialized from live Single House Body telemetry; it grants zero execution or deployment authority.',
  };
}

export type WaterSyncOrgan = {
  id: 'brain' | 'mind' | 'soul';
  label: string;
  status: HouseLimbStatus;
  anchors: string[];
  detail: string;
};

export type BrainMindSoulWaterOptions = {
  intent?: string;
  organ?: { id: string; frequencyHz: number };
};

function combineLimbStatuses(limbs: readonly HouseLimb[]): HouseLimbStatus {
  if (limbs.some((limb) => limb.status === 'DIVERGENT')) return 'DIVERGENT';
  if (limbs.length > 0 && limbs.every((limb) => limb.status === 'VERIFIED')) return 'VERIFIED';
  return 'UNKNOWN';
}

function selectLimbs(limbs: readonly HouseLimb[], ids: readonly string[]): HouseLimb[] {
  return ids
    .map((id) => limbs.find((limb) => limb.id === id))
    .filter((limb): limb is HouseLimb => Boolean(limb));
}

/**
 * Unify Brain (:11434), Mind (DAV/KAI/OMEGA :5000), Soul (:8088 + 432-741Hz + Skin/Belville),
 * and Water Formless Intelligence (`buildOmegaWaterFlow`) from one live SingleHouseBody fold.
 * Offline organs stay UNKNOWN and symbolic flow preserves provenance.verified=false.
 */
export function foldBrainMindSoulWaterSync(
  body: ReturnType<typeof foldSingleHouseBody>,
  options: BrainMindSoulWaterOptions = {},
) {
  const intent =
    typeof options.intent === 'string' && options.intent.trim().length > 0
      ? options.intent.trim()
      : 'Synchronize Brain, Mind, Soul, and Water Formless Intelligence across ΔVRØ HOUSE';

  const brainLimbs = selectLimbs(body.limbs, ['ollama']);
  const mindLimbs = selectLimbs(body.limbs, ['dav', 'api', 'ledger']);
  const soulLimbs = selectLimbs(body.limbs, ['voice', 'voice-organs', 'web', 'belville']);

  const brainStatus = combineLimbStatuses(brainLimbs);
  const mindStatus = !body.davInvariants.verified ? 'DIVERGENT' : combineLimbStatuses(mindLimbs);
  const soulStatus = combineLimbStatuses(soulLimbs);
  const ledgerLimb = mindLimbs.find((limb) => limb.id === 'ledger');
  const ollamaLimb = brainLimbs[0];

  const organs: WaterSyncOrgan[] = [
    {
      id: 'brain',
      label: 'Brain · Local Neural Inference',
      status: brainStatus,
      anchors: brainLimbs.map((l) => l.id),
      detail: ollamaLimb?.detail ?? ':11434 Ollama probe unavailable (UNKNOWN)',
    },
    {
      id: 'mind',
      label: 'Mind · DAV Math, KAI Shield & OMEGA Gate',
      status: mindStatus,
      anchors: mindLimbs.map((l) => l.id),
      detail: `DAV N8=${body.davInvariants.n8 ?? 'ERR'} · ${mindLimbs.map((l) => `${l.id}=${l.status}`).join(' · ')}`,
    },
    {
      id: 'soul',
      label: 'Soul · 432-741Hz Voice Bridge & Living Surfaces',
      status: soulStatus,
      anchors: soulLimbs.map((l) => l.id),
      detail: options.organ
        ? `${options.organ.id} @ ${options.organ.frequencyHz}Hz · ${soulLimbs.map((l) => `${l.id}=${l.status}`).join(' · ')}`
        : soulLimbs.map((l) => `${l.id}=${l.status}`).join(' · '),
    },
  ];

  const overallStatus: HouseLimbStatus =
    organs.some((o) => o.status === 'DIVERGENT') || body.status === 'DIVERGENT'
      ? 'DIVERGENT'
      : organs.every((o) => o.status === 'VERIFIED')
        ? 'VERIFIED'
        : 'UNKNOWN';

  const waterFlow = buildOmegaWaterFlow({ state: overallStatus, intent });

  const core = {
    identity: SINGLE_HOUSE_IDENTITY,
    mode: 'BRAIN_MIND_SOUL_WATER_FORMLESS_SYNC' as const,
    intent,
    status: overallStatus,
    aligned: overallStatus === 'VERIFIED' && body.synchronization.aligned,
    organs,
    water: {
      law: 'ONE ROOT -> ONE CURRENT -> INFINITE FORMS -> RETURN',
      doctrine: SINGLE_HOUSE_IDENTITY.doctrine,
      properties: {
        incompressibility: overallStatus === 'VERIFIED' ? 'VERIFIED' : 'PRESERVES_UNKNOWN',
        universalSolvent: 'NON_COLLAPSE (MEMORY != PROOF · CAPABILITY != AUTHORITY · PLAN != EXECUTION)',
        surfaceTension: 'KAI_SHIELD_MENISCUS',
        hydrostaticMemory: ledgerLimb?.detail ?? '0 append-only receipts',
      },
      stagesCount: waterFlow.length,
      flow: waterFlow,
    },
    bodyDigest: body.bodyDigest,
    presenceDigest: body.presenceDigest,
    davInvariants: body.davInvariants,
    projection360: body.projection360,
    verifiedLimbs: body.synchronization.verifiedLimbs,
    unknownLimbs: body.synchronization.unknownLimbs,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
  };

  return {
    success: overallStatus !== 'DIVERGENT',
    ...core,
    waterSyncDigest: sha256Hex(JSON.stringify(core)),
    evidenceBoundary:
      'Brain-Mind-Soul-Water sync folds live House limbs with bounded local water-flow telemetry. Offline limbs stay UNKNOWN and symbolic flow keeps provenance.verified=false.',
  };
}

export function foldEteHouseBody(
  body: ReturnType<typeof foldSingleHouseBody>,
  options: {
    consentRegistry?: EteConsentRegistrySummary | null;
    sanctuaryRuntime?: EteSanctuaryRuntimeSummary | null;
    resourceVisibility?: EteResourceVisibilitySummary | null;
    actionGovernance?: EteActionGovernanceSummary | null;
    generationalMemory?: EteGenerationalMemorySummary | null;
    civicBridge?: EteCivicBridgeSummary | null;
  } = {},
) {
  const summary = summarizeEteHouseContract({
    houseStatus: body.status,
    aligned: body.synchronization.aligned,
    verifiedLimbs: body.synchronization.verifiedLimbs,
    unknownLimbs: body.synchronization.unknownLimbs,
    bodyDigest: body.bodyDigest,
    consentRegistry: options.consentRegistry ?? null,
    sanctuaryRuntime: options.sanctuaryRuntime ?? null,
    resourceVisibility: options.resourceVisibility ?? null,
    actionGovernance: options.actionGovernance ?? null,
    generationalMemory: options.generationalMemory ?? null,
    civicBridge: options.civicBridge ?? null,
  });

  const mode =
    options.civicBridge !== undefined && options.civicBridge !== null
      ? ('ETE_GENERATIONAL_HOUSE_SLICE_7' as const)
      : options.generationalMemory !== undefined && options.generationalMemory !== null
        ? ('ETE_GENERATIONAL_HOUSE_SLICE_6' as const)
        : options.actionGovernance !== undefined && options.actionGovernance !== null
          ? ('ETE_GENERATIONAL_HOUSE_SLICE_5' as const)
          : options.resourceVisibility !== undefined && options.resourceVisibility !== null
            ? ('ETE_GENERATIONAL_HOUSE_SLICE_4' as const)
            : options.sanctuaryRuntime !== undefined && options.sanctuaryRuntime !== null
              ? ('ETE_GENERATIONAL_HOUSE_SLICE_3' as const)
              : options.consentRegistry !== undefined && options.consentRegistry !== null
                ? ('ETE_GENERATIONAL_HOUSE_SLICE_2' as const)
                : ('ETE_GENERATIONAL_HOUSE_SLICE_1' as const);

  return {
    success: body.status !== 'DIVERGENT',
    identity: SINGLE_HOUSE_IDENTITY,
    mode,
    ...summary,
    // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
    // over this fold. It stays NOT_EXECUTED and mutates nothing.
    taproot: attestEteHouseThroughTaproot(summary),
  };
}

export type WholeHouseLimbKind = 'SWEEP' | 'BODY' | 'OBSERVATION';

export type WholeHouseLimb = {
  id: string;
  kind: WholeHouseLimbKind;
  label: string;
  status: HouseLimbStatus;
  detail: string;
};

export type WholeHouseTaskSummary = {
  id: string;
  settled: string;
  status: string;
  elapsedMs: number | null;
  detail: string;
};

export type WholeHouseFoldInput = {
  status: string;
  intent: string;
  organ: { id: string; frequencyHz: number };
  tasks: readonly WholeHouseTaskSummary[];
  activePortsCount: number;
  totalPorts: number;
  singleBody: {
    status: string;
    bodyDigest: string;
    presenceDigest: string;
    entityCount: number;
    synchronization: { verifiedLimbs: readonly string[]; unknownLimbs: readonly string[] };
  };
  waterSync: { status: string; waterSyncDigest: string; water: { stagesCount: number } };
  eteHouse: { status: string; eteDigest: string; sanctuaryRuntime: { enforcement: string } };
  voiceBridge: { status: string; verified: boolean; bridgeMode: string; companionOnline: boolean };
  evals: { ledger: { status: string; count: number } };
  dependencies: { total: number; built: number; workspace: number; stub: number } | null;
  okun: { status: string; tensorChecksumN4: number | null };
};

const WHOLE_HOUSE_COORDINATES: Record<
  string,
  { layer: SingleBodyLayer; organ: SingleBodyOrgan; form: SingleBodyForm }
> = {
  presence: { layer: 'reality', organ: 'sense', form: 'runtime' },
  'voice-bridge': { layer: 'system', organ: 'express', form: 'runtime' },
  evals: { layer: 'evidence', organ: 'verify', form: 'contract' },
  dependencies: { layer: 'evidence', organ: 'remember', form: 'contract' },
  okun: { layer: 'system', organ: 'verify', form: 'contract' },
  'single-body': { layer: 'authority', organ: 'remember', form: 'boundary' },
  'water-sync': { layer: 'system', organ: 'express', form: 'intent' },
  'ete-house': { layer: 'authority', organ: 'verify', form: 'boundary' },
};

/**
 * Fold one whole-house async sweep into one body: every settled task, the folded
 * single body, the Brain·Mind·Soul·Water sync, and the ETE house. Observation-only
 * limbs (the dependency scan) never gate the verdict; a rejected task keeps the
 * fold UNKNOWN. The fold executes nothing and writes no ledger.
 */
export function foldWholeHouseBody(input: WholeHouseFoldInput) {
  const presenceTask = input.tasks.find((task) => task.id === 'presence');
  const limbs: WholeHouseLimb[] = [
    {
      id: 'presence',
      kind: 'SWEEP',
      label: 'Five-port presence sweep',
      status: presenceTask ? asLimbStatus(presenceTask.status) : 'UNKNOWN',
      detail: `${input.activePortsCount}/${input.totalPorts} ports online · presence ${input.singleBody.presenceDigest.slice(0, 12)}…`,
    },
    {
      id: 'voice-bridge',
      kind: 'SWEEP',
      label: 'Companion voice bridge',
      status: asLimbStatus(input.voiceBridge.status),
      detail: `${input.voiceBridge.bridgeMode} · companion ${input.voiceBridge.companionOnline ? 'online' : 'offline'}`,
    },
    {
      id: 'evals',
      kind: 'SWEEP',
      label: 'Evals & ledger evidence',
      status: asLimbStatus(input.evals.ledger.status),
      detail: `${input.evals.ledger.count} ledger receipts`,
    },
    {
      id: 'dependencies',
      kind: 'OBSERVATION',
      label: 'Workspace dependency scan',
      status: 'UNKNOWN',
      detail: input.dependencies
        ? `${input.dependencies.total} packages observed (${input.dependencies.built} built / ${input.dependencies.workspace} workspace / ${input.dependencies.stub} stub)`
        : 'dependency scan did not settle',
    },
    {
      id: 'okun',
      kind: 'SWEEP',
      label: 'Òkun.OS v14 kernel',
      status: asLimbStatus(input.okun.status),
      detail: `DAV N4 checksum ${input.okun.tensorChecksumN4 ?? 'UNKNOWN'}`,
    },
    {
      id: 'single-body',
      kind: 'BODY',
      label: 'Single house body',
      status: asLimbStatus(input.singleBody.status),
      detail: `entityCount ${input.singleBody.entityCount} · body ${input.singleBody.bodyDigest.slice(0, 12)}…`,
    },
    {
      id: 'water-sync',
      kind: 'BODY',
      label: 'Brain · Mind · Soul · Water sync',
      status: asLimbStatus(input.waterSync.status),
      detail: `${input.waterSync.water.stagesCount}-stage flow · ${input.waterSync.waterSyncDigest.slice(0, 12)}…`,
    },
    {
      id: 'ete-house',
      kind: 'BODY',
      label: 'ETE generational house',
      status: asLimbStatus(input.eteHouse.status),
      detail: `Sanctuary ${input.eteHouse.sanctuaryRuntime.enforcement} · ${input.eteHouse.eteDigest.slice(0, 12)}…`,
    },
  ];

  const verdictLimbs = limbs.filter((limb) => limb.kind !== 'OBSERVATION');
  const divergent =
    asLimbStatus(input.status) === 'DIVERGENT' || limbs.some((limb) => limb.status === 'DIVERGENT');
  const allTasksSettled = input.tasks.length > 0 && input.tasks.every((task) => task.settled === 'fulfilled');
  const status: HouseLimbStatus = divergent
    ? 'DIVERGENT'
    : allTasksSettled && verdictLimbs.length > 0 && verdictLimbs.every((limb) => limb.status === 'VERIFIED')
      ? 'VERIFIED'
      : 'UNKNOWN';

  const projection360 = projectHouse360(limbs, WHOLE_HOUSE_COORDINATES);

  const core = {
    identity: SINGLE_HOUSE_IDENTITY,
    mode: 'WHOLE_HOUSE_FOLD' as const,
    intent: input.intent,
    organ: input.organ,
    entityCount: 1 as const,
    status,
    activePortsCount: input.activePortsCount,
    totalPorts: input.totalPorts,
    tasks: input.tasks.map((task) => ({
      id: task.id,
      settled: task.settled,
      status: asLimbStatus(task.status),
      elapsedMs: task.elapsedMs,
      detail: task.detail,
    })),
    limbs,
    synchronization: {
      mode: 'WHOLE_HOUSE_FOLD' as const,
      claim:
        'The whole-house sweep is one declared body. Observation-only limbs never gate the verdict, and offline limbs stay UNKNOWN.',
      verifiedLimbs: limbs.filter((limb) => limb.status === 'VERIFIED').map((limb) => limb.id),
      unknownLimbs: limbs.filter((limb) => limb.status === 'UNKNOWN').map((limb) => limb.id),
      divergentLimbs: limbs.filter((limb) => limb.status === 'DIVERGENT').map((limb) => limb.id),
      observationLimbs: limbs.filter((limb) => limb.kind === 'OBSERVATION').map((limb) => limb.id),
      aligned: status === 'VERIFIED' && verdictLimbs.every((limb) => limb.status === 'VERIFIED'),
    },
    projection360,
    digests: {
      singleBody: input.singleBody.bodyDigest,
      waterSync: input.waterSync.waterSyncDigest,
      ete: input.eteHouse.eteDigest,
      presence: input.singleBody.presenceDigest,
    },
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
  };

  const fold = {
    success: status !== 'DIVERGENT',
    ...core,
    wholeHouseDigest: sha256Hex(JSON.stringify(core)),
    evidenceBoundary:
      'The whole-house fold compresses the async sweep into one local body. It is not a production-health claim, executes nothing, and does not write the ledger.',
  };

  return {
    ...fold,
    taproot: attestWholeHouseFoldThroughTaproot(fold),
  };
}
