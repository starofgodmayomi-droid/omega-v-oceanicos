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
    /** False when the tensor was not computed. Missing observation stays UNKNOWN, not DIVERGENT. */
    observed?: boolean;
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
      status: input.davInvariants.observed === false
        ? 'UNKNOWN'
        : input.davInvariants.verified
          ? 'VERIFIED'
          : 'DIVERGENT',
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

  const davUnobserved = input.davInvariants.observed === false;
  const status: HouseLimbStatus = !davUnobserved && !input.davInvariants.verified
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

const OFFLINE_HOUSE_PORTS: readonly HouseBodyPort[] = [
  { id: 'web', port: 3000, label: 'VibeOS', role: 'Skin', online: false, status: 'UNKNOWN' },
  { id: 'belville', port: 3001, label: 'Belville', role: 'Flesh', online: false, status: 'UNKNOWN' },
  { id: 'api', port: 5000, label: 'Spine', role: 'Gate', online: false, status: 'UNKNOWN' },
  { id: 'voice', port: 8088, label: 'Voice', role: 'Organ', online: false, status: 'UNKNOWN' },
  { id: 'ollama', port: 11434, label: 'Brain', role: 'Local', online: false, status: 'UNKNOWN' },
];

/**
 * Fold this checkout when the spine is not running.
 * Every port stays UNKNOWN. Ledger integrity is not claimed. Nothing is written.
 */
export function foldOfflineHouseBody(input: {
  davInvariants: HouseBodyInput['davInvariants'];
  ledgerCount: number | null;
}) {
  return foldSingleHouseBody({
    status: 'UNKNOWN',
    presenceDigest: '',
    ports: OFFLINE_HOUSE_PORTS,
    davInvariants: input.davInvariants,
    ledger: { status: 'UNKNOWN', count: input.ledgerCount ?? 0 },
    voiceOrgans: [],
  });
}
