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

/** Declared voice catalog. A complete catalog is not a claim that :8088 is up. */
export const DECLARED_HOUSE_VOICE_ORGANS = Object.freeze([
  Object.freeze({ id: 'Soul AI', frequencyHz: 432 }),
  Object.freeze({ id: 'Truth Weaver', frequencyHz: 528 }),
  Object.freeze({ id: 'The General', frequencyHz: 639 }),
  Object.freeze({ id: 'Human Root', frequencyHz: 741 }),
]);

const OFFLINE_HOUSE_PORTS: readonly HouseBodyPort[] = Object.freeze([
  Object.freeze({ id: 'web', port: 3000, label: 'VibeOS & Reality Browser', role: 'Ω · Liquid Skin', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'belville', port: 3001, label: 'Project Belville', role: 'Ω · Continuity terminal', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'api', port: 5000, label: 'Fastify API Spine', role: 'Θ · Verification gate', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'voice', port: 8088, label: 'Python Voice Bridge', role: 'Ψ · Companion', online: false, status: 'UNKNOWN' }),
  Object.freeze({ id: 'ollama', port: 11434, label: 'Ollama Local Brain', role: 'Ψ · Local inference', online: false, status: 'UNKNOWN' }),
]);

/**
 * Fold the checkout when the spine is not running.
 * No port is marked online. Ledger integrity is not claimed.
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
    voiceOrgans: DECLARED_HOUSE_VOICE_ORGANS,
  });
  return {
    ...folded,
    source: 'LOCAL_CHECKOUT' as const,
    liveApi: 'UNREACHABLE' as const,
    evidenceBoundary:
      'Offline house body reads the checkout only. Ports were not probed. Ledger integrity was not checked. This is not a running House.',
  };
}
