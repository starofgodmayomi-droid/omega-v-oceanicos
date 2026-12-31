/**
 * Repo / ecosystem fold — one attested, expandable 4×4×4×4 body over the
 * declared outward ring of this checkout.
 *
 * Three statements are kept apart on purpose:
 *   - the equation (`compressRepoEquation`) reads each declared path once and
 *     remembers its SHA-256; a missing or empty file halts the fold instead of
 *     inventing evidence;
 *   - the souls (brain / mind / soul) group those surfaces by role and stay
 *     UNKNOWN unless every surface in the group was actually read;
 *   - the projection (`compressSingleBody`) folds the same ring into the
 *     4×4×4×4 space so expansion can restore every record losslessly.
 *
 * Nothing here deploys, merges, upgrades, writes the ledger, or executes.
 */
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import {
  attestRepoFoldThroughTaproot,
  compressRepoEquation,
  compressSingleBody,
  expandRepoEquation,
  expandSingleBody,
  observeOutwardFiles,
  reconcileOutwardExpansion,
  REPO_OUTWARD_RING,
  type OutwardSurface,
  type SingleBodyEntry,
  type SingleBodyEvidence,
  type SingleBodyForm,
  type SingleBodyLayer,
  type SingleBodyOrgan,
} from '@oceanicos/mini';
import { SINGLE_HOUSE_IDENTITY, type HouseLimbStatus } from './single-house-body.js';

type RepoRole = OutwardSurface['role'];

export type RepoSurfaceRecord = {
  id: string;
  path: string;
  role: RepoRole;
  status: 'OBSERVED' | 'UNKNOWN';
  evidence: string | null;
  observedHash: string | null;
};

export type RepoSoul = {
  id: 'brain' | 'mind' | 'soul';
  label: string;
  status: HouseLimbStatus;
  anchors: string[];
  detail: string;
};

/**
 * The house's three organs, projected onto the outward ring by role. A surface
 * belongs to exactly one soul, so the souls partition the declared ring.
 */
const SOUL_ORGANS: readonly { id: RepoSoul['id']; label: string; roles: readonly RepoRole[] }[] = [
  { id: 'brain', label: 'Brain · kernel & contract', roles: ['kernel', 'contract'] },
  { id: 'mind', label: 'Mind · api, cli & tests', roles: ['api', 'cli', 'test'] },
  { id: 'soul', label: 'Soul · web, skill & docs', roles: ['web', 'skill', 'docs'] },
];

const ROLE_COORDINATES: Record<RepoRole, { layer: SingleBodyLayer; organ: SingleBodyOrgan; form: SingleBodyForm }> = {
  kernel: { layer: 'system', organ: 'remember', form: 'contract' },
  contract: { layer: 'authority', organ: 'verify', form: 'contract' },
  api: { layer: 'system', organ: 'express', form: 'runtime' },
  cli: { layer: 'system', organ: 'express', form: 'boundary' },
  test: { layer: 'evidence', organ: 'verify', form: 'runtime' },
  web: { layer: 'reality', organ: 'express', form: 'runtime' },
  skill: { layer: 'reality', organ: 'sense', form: 'intent' },
  docs: { layer: 'evidence', organ: 'remember', form: 'intent' },
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * The checkout this process serves. `OMEGA_REPO_ROOT` wins so a deployment can
 * point the fold at a mounted checkout; otherwise the API runs from the repo
 * root (compose `working_dir: /app`) and that directory is the ring's root.
 */
export function resolveRepoRoot(): string {
  const configured = process.env.OMEGA_REPO_ROOT;
  if (typeof configured === 'string' && configured.trim().length > 0) return resolve(configured.trim());
  return resolve(process.cwd());
}

export type RepoFoldOptions = {
  root?: string;
  ring?: readonly OutwardSurface[];
};

export function foldRepoEcosystemBody(options: RepoFoldOptions = {}) {
  const root = resolve(options.root ?? resolveRepoRoot());
  const ring = options.ring ?? REPO_OUTWARD_RING;
  const observed = observeOutwardFiles(root, ring);
  const equation = compressRepoEquation(observed.surfaces);

  const surfaces: RepoSurfaceRecord[] = observed.surfaces.map((surface) => ({
    id: surface.id,
    path: surface.path,
    role: surface.role,
    status: surface.evidence ? 'OBSERVED' : 'UNKNOWN',
    evidence: surface.evidence ?? null,
    observedHash: surface.observed || null,
  }));

  const souls: RepoSoul[] = SOUL_ORGANS.map((soul) => {
    const members = surfaces.filter((surface) => soul.roles.includes(surface.role));
    const readCount = members.filter((member) => member.status === 'OBSERVED').length;
    const status: HouseLimbStatus =
      members.length > 0 && readCount === members.length ? 'VERIFIED' : 'UNKNOWN';
    return {
      id: soul.id,
      label: soul.label,
      status,
      anchors: members.map((member) => member.id),
      detail: `${readCount}/${members.length} declared surfaces read`,
    };
  });

  const entries: SingleBodyEntry[] = surfaces.map((surface) => {
    const coordinate = ROLE_COORDINATES[surface.role] ?? ROLE_COORDINATES.docs;
    const evidence: SingleBodyEvidence = surface.status === 'OBSERVED' ? 'VERIFIED' : 'UNKNOWN';
    return {
      id: surface.id,
      name: `${surface.role} · ${surface.path}`,
      source: surface.path,
      status: surface.status,
      layer: coordinate.layer,
      organ: coordinate.organ,
      form: coordinate.form,
      evidence,
    };
  });
  const projection = compressSingleBody(entries);
  const expansion = projection.status === 'COMPRESSED' ? expandSingleBody(projection.body) : null;

  // Expand the equation's own memory and compare it to the bytes on disk. This
  // is Expected ≡ Observed for the ring this process just read. A halted fold
  // remembers nothing, so it reconciles nothing: comparing zero surfaces must
  // never read as a vacuous VERIFIED.
  const equationExpansion =
    equation.status === 'COMPRESSED' && equation.body ? expandRepoEquation(equation.body) : null;
  const reconciliation =
    equationExpansion && equationExpansion.status === 'EXPANDED'
      ? reconcileOutwardExpansion(root, equationExpansion)
      : null;

  const status: HouseLimbStatus =
    equation.status === 'INVALID' || projection.status === 'INVALID'
      ? 'DIVERGENT'
      : souls.some((soul) => soul.status === 'DIVERGENT')
        ? 'DIVERGENT'
        : equation.status === 'COMPRESSED' &&
            souls.every((soul) => soul.status === 'VERIFIED') &&
            reconciliation?.status === 'VERIFIED'
          ? 'VERIFIED'
          : 'UNKNOWN';

  const core = {
    identity: SINGLE_HOUSE_IDENTITY,
    mode: 'REPO_ECOSYSTEM_FOLD' as const,
    root,
    entityCount: 1 as const,
    status,
    ring: {
      declared: ring.length,
      observed: surfaces.filter((surface) => surface.status === 'OBSERVED').length,
    },
    souls,
    surfaces,
    compression: {
      law: equation.body?.law ?? null,
      status: equation.status,
      digest: equation.body?.digest ?? null,
      memory: equation.body?.memory.length ?? 0,
      halt: equation.body?.halt ?? null,
      upgrade: equation.upgrade,
    },
    reconciliation: {
      status: reconciliation?.status ?? 'UNKNOWN',
      compared: reconciliation?.compared ?? 0,
    },
    projection360:
      projection.status === 'COMPRESSED'
        ? {
            space: projection.body.space,
            projection: 'body.souls.v1',
            projectionBoundary:
              'coordinates are a declared projection of each ring role, not inferred truth',
            count: projection.body.count,
            filled: projection.body.filled,
            empty: projection.body.empty,
            digest: projection.body.digest,
            records: entries.length,
            compression: projection.body,
            roundTrip:
              expansion && expansion.status === 'EXPANDED'
                ? {
                    status: 'VERIFIED' as const,
                    entries: expansion.entries.length,
                    digestMatches: true as const,
                    lossless: true as const,
                  }
                : { status: 'INVALID' as const, entries: 0, digestMatches: false as const, lossless: false as const },
          }
        : { status: 'INVALID' as const, issues: projection.issues },
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
  };

  const fold = {
    success: status !== 'DIVERGENT',
    ...core,
    repoDigest: sha256Hex(JSON.stringify(core)),
    evidenceBoundary:
      'The repo/ecosystem fold compresses the declared outward ring into one local body. COMPRESSED means this process read each path and the bytes were non-empty; it is not a deploy, a merge, or permission to upgrade, and it executes nothing and writes no ledger.',
  };

  return { ...fold, taproot: attestRepoFoldThroughTaproot(fold) };
}

export type RepoFoldExpansionResult =
  | {
      ok: true;
      status: 'EXPANDED';
      entries: readonly SingleBodyEntry[];
      digest: string;
      digestMatches: true;
      evidence: 'LOCAL_ROUND_TRIP_ONLY';
    }
  | { ok: false; status: 'INVALID'; issues: readonly unknown[] };

/**
 * Restore the 4×4×4×4 body handed back by the fold. A tampered digest is
 * refused by `expandSingleBody` before any record is returned.
 */
export function expandRepoFoldPayload(payload: unknown): RepoFoldExpansionResult {
  const body =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {};
  const compression = 'compression' in body ? body.compression : body;
  const expansion = expandSingleBody(compression);
  if (expansion.status !== 'EXPANDED') {
    return { ok: false, status: 'INVALID', issues: expansion.issues };
  }
  return {
    ok: true,
    status: 'EXPANDED',
    entries: expansion.entries,
    digest: expansion.bodyDigest,
    digestMatches: true,
    evidence: 'LOCAL_ROUND_TRIP_ONLY',
  };
}

type FastifyLike = {
  get: (path: string, handler: (request: any) => unknown) => unknown;
  post: (path: string, handler: (request: any, reply: any) => unknown) => unknown;
};

export function registerRepoFoldRoutes(fastify: FastifyLike): void {
  // The root is deployment configuration (`OMEGA_REPO_ROOT`), never a caller
  // parameter: a request may not point the ring at an arbitrary directory.
  const foldHandler = async () => ({
    ...foldRepoEcosystemBody(),
    observedAt: new Date().toISOString(),
  });

  for (const path of ['/v1/repo/fold', '/api/v1/repo/fold']) {
    fastify.get(path, foldHandler);
  }

  const expandHandler = async (request: any, reply: any) => {
    const result = expandRepoFoldPayload(request.body);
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

  for (const path of ['/v1/repo/fold/expand', '/api/v1/repo/fold/expand']) {
    fastify.post(path, expandHandler);
  }
}
