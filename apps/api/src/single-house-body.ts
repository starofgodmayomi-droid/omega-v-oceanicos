import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export type FiniteEntity = {
  id: string;
  path: string;
  status: 'VERIFIED' | 'UNKNOWN';
  detail: string;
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
  /** null or omitted means the workspace was not observed. An array means it was. */
  finiteEntities?: readonly FiniteEntity[] | null;
};

export type HouseLimb = {
  id: string;
  kind: 'PORT' | 'INVARIANT' | 'MEMORY' | 'ORGAN' | 'ENTITY';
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

/** Walk upward until pnpm-workspace.yaml is found. Returns null if it is not. */
export function findHouseRoot(start: string): string | null {
  let dir = path.resolve(start);
  for (let i = 0; i < 10; i += 1) {
    if (existsSync(path.join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

/**
 * Read literal package paths from pnpm-workspace.yaml.
 * VERIFIED means package.json was observed on disk. It does not mean the package is running.
 * A declared path with no package.json stays UNKNOWN. Globs are skipped, not invented.
 */
export function observeAdmittedEntities(root: string): FiniteEntity[] {
  const workspacePath = path.join(root, 'pnpm-workspace.yaml');
  if (!existsSync(workspacePath)) return [];
  const text = readFileSync(workspacePath, 'utf8');
  const paths: string[] = [];
  let inPackages = false;
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('packages:')) {
      inPackages = true;
      continue;
    }
    if (inPackages && line && !line.startsWith('-') && !line.startsWith('#')) break;
    if (!inPackages || !line.startsWith('-')) continue;
    const quoted = line.match(/'([^']+)'|"([^"]+)"/);
    const rel = quoted?.[1] ?? quoted?.[2];
    if (!rel || rel.includes('*')) continue;
    paths.push(rel);
  }

  return paths.map((rel) => {
    const slug = rel.split('/').filter(Boolean).pop() ?? rel;
    const id = `entity:${slug}`;
    const pkg = path.join(root, rel, 'package.json');
    if (!existsSync(pkg)) {
      return {
        id,
        path: rel,
        status: 'UNKNOWN' as const,
        detail: 'Declared in pnpm-workspace.yaml. package.json missing. Runtime NOT_EXECUTED.',
      };
    }
    return {
      id,
      path: rel,
      status: 'VERIFIED' as const,
      detail: 'package.json observed. Runtime health NOT_EXECUTED.',
    };
  });
}

export function observeHouseEntitiesFromHere(moduleUrl: string): FiniteEntity[] | null {
  const here = path.dirname(fileURLToPath(moduleUrl));
  const root = findHouseRoot(here);
  return root ? observeAdmittedEntities(root) : null;
}

/**
 * Fold a live presence snapshot into one house body.
 * Offline limbs stay UNKNOWN. This function does not write a ledger.
 * entityCount stays 1. finiteEntityCount is the admitted workspace packages inside that one body.
 */
export function foldSingleHouseBody(input: HouseBodyInput) {
  const entities = input.finiteEntities ?? [];
  const entitiesObserved = Array.isArray(input.finiteEntities);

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
    {
      id: 'truth-weaver',
      kind: 'ORGAN',
      label: 'Truth Weaver',
      status: entitiesObserved ? 'VERIFIED' : 'UNKNOWN',
      detail: entitiesObserved
        ? `Lens applied to ${entities.length} admitted entities. File presence is not runtime health. UNKNOWN stays UNKNOWN.`
        : 'Workspace observation was not supplied.',
    },
    ...entities.map((entity) => ({
      id: entity.id,
      kind: 'ENTITY' as const,
      label: entity.path,
      status: entity.status,
      detail: entity.detail,
    })),
  ];

  const status: HouseLimbStatus = !input.davInvariants.verified
    ? 'DIVERGENT'
    : asLimbStatus(input.status);

  const verifiedLimbs = limbs.filter((limb) => limb.status === 'VERIFIED').map((limb) => limb.id);
  const unknownLimbs = limbs.filter((limb) => limb.status === 'UNKNOWN').map((limb) => limb.id);

  const core = {
    identity: SINGLE_HOUSE_IDENTITY,
    entityCount: 1 as const,
    finiteEntityCount: entities.length,
    status,
    synchronization: {
      mode: 'SINGLE_HOUSE_BODY' as const,
      claim:
        'The repository is one declared body with finite admitted entities inside it. Offline limbs stay UNKNOWN. File presence is not runtime health. This read does not deploy, merge, or write the ledger.',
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
      'Single-house body folds the live presence snapshot and admitted workspace entities into one entity. Package.json observation is not runtime health. It is not a production-health claim and not a ledger write.',
  };
}
