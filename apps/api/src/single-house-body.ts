import { createHash } from 'node:crypto';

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

  const status: HouseLimbStatus = !input.davInvariants.verified
    ? 'DIVERGENT'
    : asLimbStatus(input.status);

  const verifiedLimbs = limbs.filter((limb) => limb.status === 'VERIFIED').map((limb) => limb.id);
  const unknownLimbs = limbs.filter((limb) => limb.status === 'UNKNOWN').map((limb) => limb.id);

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
      aligned: limbs.every((limb) => limb.status !== 'DIVERGENT'),
    },
    limbs,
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
    `ANCHORS: ΔVRØ HOUSE (${body.status}); DAV N=4/6/8=${body.davInvariants.n4}/${body.davInvariants.n6}/${body.davInvariants.n8}; ${ledgerLabel}; bodyDigest=${body.bodyDigest.slice(0, 12)}`,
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
    verifiedLimbs: body.synchronization.verifiedLimbs,
    unknownLimbs,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
    evidenceBoundary:
      'Lossless /sync snapshot serialized from live Single House Body telemetry; it grants zero execution or deployment authority.',
  };
}
