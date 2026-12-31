/**
 * Whole-House lanes: compress the tracked House, then expand it back.
 *
 * The ecosystem-body equation folds at most MAX_EQUATION_SURFACES surfaces at
 * once, so the House enters in bounded lanes. This module owns that lane logic
 * once, for both directions and for both execution modes:
 *
 *   sync   — one lane at a time, synchronous reads
 *   async  — lanes and file reads interleaved through runBoundedParallel
 *
 * Both modes hash the same files in the same order, so they must produce the
 * same lane digests and the same House digest. Expansion reverses the receipt:
 * the House body yields the lane digests, each lane body yields its file
 * entries, and every entry is re-read from the checkout and compared to the
 * observed hash it was folded from.
 *
 * COMPRESSED / EXPANDED mean the bytes were read inside the repo. Neither is a
 * deploy, a merge, or permission to upgrade: upgrade.execution stays
 * NOT_EXECUTED.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { readFile as readFileAsync, stat as statAsync } from 'node:fs/promises';
import { join } from 'node:path';
import {
  compressRepoEquation,
  expandRepoEquation,
  MAX_EQUATION_SURFACES,
  MAX_OBSERVED_FILE_BYTES,
  type EquationBody,
  type RepoOutwardRole,
} from '../../packages/mini/src/ecosystem-body-equation.ts';
import { runBoundedParallel } from '../../packages/mini/src/parallel.ts';

export { MAX_EQUATION_SURFACES, MAX_OBSERVED_FILE_BYTES };

export type WholeHouseMode = 'sync' | 'async';

export type WholeHouseSurface = {
  readonly id: string;
  readonly path: string;
  readonly role: RepoOutwardRole;
  readonly evidence: string | null;
  readonly scam: boolean;
  readonly authority: number;
  readonly required: number;
  readonly expected: string;
  readonly observed: string;
};

export type WholeHouseObservation = {
  readonly tracked: number;
  readonly surfaces: WholeHouseSurface[];
  readonly unreadable: Array<{ path: string; reason: string }>;
  readonly overCeiling: Array<{ path: string; bytes: number }>;
};

export type LaneReconciliation = 'VERIFIED' | 'DIVERGENT' | 'INVALID';

export type LaneReport = {
  readonly lane: number;
  readonly files: number;
  readonly first: string | null;
  readonly last: string | null;
  readonly status: string;
  readonly digest: string | null;
  readonly reconciliation: LaneReconciliation;
};

export type LaneFold = { readonly report: LaneReport; readonly body: EquationBody | null };

export type WholeHouseReceipt = {
  readonly mode: WholeHouseMode;
  readonly body: EquationBody;
  readonly laneBodies: Array<EquationBody | null>;
};

export type WholeHouseExpansion = {
  readonly mode: WholeHouseMode;
  readonly status: 'EXPANDED' | 'INVALID';
  readonly digest: string | null;
  readonly digestMatches: boolean;
  readonly lanes: Array<{
    lane: number;
    digestMatches: boolean;
    files: number;
    reconciled: number;
    divergent: string[];
    issues: string[];
  }>;
  readonly reconciledFiles: number;
  readonly issues: string[];
  readonly reconciled: boolean;
};

const CONTRACT_FILES =
  /^(ECOSYSTEM_BODY|CHARTER|SWARM_PROTOCOL|AGENTS|CLAUDE|OMEGA_UPGRADE_MAX_COMPRESS|SECURITY|LICENSE|MANIFEST)\.md$/;

export const roleFor = (path: string): RepoOutwardRole => {
  if (CONTRACT_FILES.test(path)) return 'contract';
  if (path.startsWith('packages/')) return 'kernel';
  if (path.startsWith('apps/api/')) return 'api';
  if (path.startsWith('apps/web/')) return 'web';
  if (path.startsWith('bin/') || path.startsWith('scripts/')) return 'cli';
  if (path.startsWith('skills/') || path.startsWith('.claude/skills/')) return 'skill';
  if (path.startsWith('tests/') || path.includes('__tests__') || /\.test\.[cm]?[jt]sx?$/.test(path)) {
    return 'test';
  }
  return 'docs';
};

export const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

export const listTrackedFiles = (root: string): string[] =>
  execFileSync('git', ['-C', root, 'ls-files', '-z'], { maxBuffer: 64 * 1024 * 1024 })
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .sort();

/** Lane ids are allocated from the sorted path list, so both modes agree. */
const allocateIds = (paths: readonly string[]): string[] => {
  const used = new Set<string>();
  return paths.map((path) => {
    const base = path.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(0, 58);
    const stem = /^[a-z0-9]/.test(base) ? base : `f-${base}`;
    let id = stem;
    let suffix = 2;
    while (used.has(id)) {
      id = `${stem.slice(0, 54)}-${suffix++}`;
    }
    used.add(id);
    return id;
  });
};

const surfaceFor = (path: string, id: string, bytes: Buffer): WholeHouseSurface => {
  const hash = sha256(bytes);
  return {
    id,
    path,
    role: roleFor(path),
    evidence: `filesystem:${bytes.length}`,
    scam: false,
    authority: 1,
    required: 1,
    expected: hash,
    observed: hash,
  };
};

const byPath = (a: { path: string }, b: { path: string }): number => (a.path < b.path ? -1 : 1);

export function observeSurfaces(root: string): WholeHouseObservation {
  const paths = listTrackedFiles(root);
  const ids = allocateIds(paths);
  const observation: WholeHouseObservation = {
    tracked: paths.length,
    surfaces: [],
    unreadable: [],
    overCeiling: [],
  };
  paths.forEach((path, index) => {
    let size = 0;
    try {
      size = statSync(join(root, path)).size;
    } catch {
      observation.unreadable.push({ path, reason: 'missing' });
      return;
    }
    if (size < 1) {
      observation.unreadable.push({ path, reason: 'empty' });
      return;
    }
    if (size > MAX_OBSERVED_FILE_BYTES) {
      observation.overCeiling.push({ path, bytes: size });
      return;
    }
    observation.surfaces.push(surfaceFor(path, ids[index], readFileSync(join(root, path))));
  });
  return observation;
}

export async function observeSurfacesAsync(
  root: string,
  concurrency = 8,
): Promise<WholeHouseObservation> {
  const paths = listTrackedFiles(root);
  const ids = allocateIds(paths);
  const slots: Array<WholeHouseSurface | null> = new Array(paths.length).fill(null);
  const unreadable: Array<{ path: string; reason: string }> = [];
  const overCeiling: Array<{ path: string; bytes: number }> = [];
  let cursor = 0;
  const worker = async (): Promise<void> => {
    for (let index = cursor++; index < paths.length; index = cursor++) {
      const path = paths[index];
      let size = 0;
      try {
        size = (await statAsync(join(root, path))).size;
      } catch {
        unreadable.push({ path, reason: 'missing' });
        continue;
      }
      if (size < 1) {
        unreadable.push({ path, reason: 'empty' });
        continue;
      }
      if (size > MAX_OBSERVED_FILE_BYTES) {
        overCeiling.push({ path, bytes: size });
        continue;
      }
      slots[index] = surfaceFor(path, ids[index], await readFileAsync(join(root, path)));
    }
  };
  const workers = Math.max(1, Math.min(concurrency, paths.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return {
    tracked: paths.length,
    surfaces: slots.filter((slot): slot is WholeHouseSurface => slot !== null),
    unreadable: unreadable.sort(byPath),
    overCeiling: overCeiling.sort(byPath),
  };
}

export const planLanes = (surfaces: readonly WholeHouseSurface[]): WholeHouseSurface[][] => {
  const lanes: WholeHouseSurface[][] = [];
  for (let index = 0; index < surfaces.length; index += MAX_EQUATION_SURFACES) {
    lanes.push(surfaces.slice(index, index + MAX_EQUATION_SURFACES));
  }
  return lanes;
};

const laneReport = (
  lane: WholeHouseSurface[],
  laneIndex: number,
  compression: { status: string; body: EquationBody | null },
  reconciliation: LaneReconciliation,
): LaneFold => ({
  body: compression.body,
  report: {
    lane: laneIndex,
    files: lane.length,
    first: lane[0]?.path ?? null,
    last: lane[lane.length - 1]?.path ?? null,
    status: compression.status,
    digest: compression.body?.digest ?? null,
    reconciliation,
  },
});

export function foldLane(lane: WholeHouseSurface[], laneIndex: number, root: string): LaneFold {
  const compression = compressRepoEquation(lane);
  const body = compression.body;
  let reconciliation: LaneReconciliation = 'INVALID';
  if (body) {
    const expansion = expandRepoEquation({ compression: body });
    if (expansion.status === 'EXPANDED') {
      reconciliation = expansion.entries.every((entry) => {
        try {
          return sha256(readFileSync(join(root, entry.path))) === entry.observed;
        } catch {
          return false;
        }
      })
        ? 'VERIFIED'
        : 'DIVERGENT';
    }
  }
  return laneReport(lane, laneIndex, compression, reconciliation);
}

export async function foldLaneAsync(
  lane: WholeHouseSurface[],
  laneIndex: number,
  root: string,
): Promise<LaneFold> {
  const compression = compressRepoEquation(lane);
  const body = compression.body;
  let reconciliation: LaneReconciliation = 'INVALID';
  if (body) {
    const expansion = expandRepoEquation({ compression: body });
    if (expansion.status === 'EXPANDED') {
      const checks = await Promise.all(
        expansion.entries.map(async (entry) => {
          try {
            return sha256(await readFileAsync(join(root, entry.path))) === entry.observed;
          } catch {
            return false;
          }
        }),
      );
      reconciliation = checks.every(Boolean) ? 'VERIFIED' : 'DIVERGENT';
    }
  }
  return laneReport(lane, laneIndex, compression, reconciliation);
}

export function foldLanes(lanes: WholeHouseSurface[][], root: string): LaneFold[] {
  return lanes.map((lane, index) => foldLane(lane, index, root));
}

export async function foldLanesAsync(
  lanes: WholeHouseSurface[][],
  options: { root: string; concurrency: number },
): Promise<LaneFold[]> {
  const results = await runBoundedParallel(
    lanes.map((lane, index) => ({
      id: `lane-${index}`,
      admit: () => 'ALLOW' as const,
      run: () => foldLaneAsync(lane, index, options.root),
    })),
    { maxConcurrency: options.concurrency },
  );
  return results.map((result, index) => {
    if (result.status === 'FULFILLED' && result.value) return result.value;
    return {
      body: null,
      report: {
        lane: index,
        files: lanes[index].length,
        first: lanes[index][0]?.path ?? null,
        last: lanes[index][lanes[index].length - 1]?.path ?? null,
        status: 'INVALID',
        digest: null,
        reconciliation: 'INVALID' as const,
      },
    };
  });
}

export const laneSurface = (report: LaneReport): WholeHouseSurface => ({
  id: `lane-${String(report.lane).padStart(2, '0')}`,
  path: `lanes/${String(report.lane).padStart(2, '0')}.body`,
  role: 'contract',
  evidence: report.digest ? `lanes:${report.files}` : null,
  scam: false,
  authority: 1,
  required: 1,
  expected: report.digest ?? '',
  observed: report.digest ?? '',
});

export const compressHouse = (reports: readonly LaneReport[]) =>
  compressRepoEquation(reports.map(laneSurface));

/**
 * Reverse a whole-House receipt: House body → lane digests → lane bodies → file
 * entries, each compared to the bytes currently in the checkout. A receipt whose
 * lane digests disagree with its lane bodies is refused, never reconciled.
 */
export async function expandHouseReceipt(
  receipt: unknown,
  options: { root: string; mode: WholeHouseMode; concurrency?: number },
): Promise<WholeHouseExpansion> {
  const { root, mode } = options;
  const concurrency = Math.max(1, options.concurrency ?? 4);
  const invalid = (issues: string[]): WholeHouseExpansion => ({
    mode,
    status: 'INVALID',
    digest: null,
    digestMatches: false,
    lanes: [],
    reconciledFiles: 0,
    issues,
    reconciled: false,
  });

  if (!isRecord(receipt)) return invalid(['receipt must be an object']);
  const body = receipt.body;
  const laneBodies = receipt.laneBodies;
  if (!isRecord(body)) return invalid(['receipt.body must be a compressed House body']);
  if (!Array.isArray(laneBodies)) return invalid(['receipt.laneBodies must be an array']);

  const house = expandRepoEquation({ compression: body });
  if (house.status !== 'EXPANDED') {
    return invalid(house.issues.map((issue) => `${issue.code} ${issue.field}: ${issue.message}`));
  }

  const expandLane = async (index: number) => {
    const entry = house.entries[index];
    const laneBody = laneBodies[index];
    const digestMatches =
      isRecord(laneBody) && typeof laneBody.digest === 'string' && laneBody.digest === entry.expected;
    if (!digestMatches) {
      return {
        lane: index,
        digestMatches: false,
        files: 0,
        reconciled: 0,
        divergent: [entry.path],
        issues: ['DIGEST_MISMATCH lane body does not match the House lane digest'],
      };
    }
    const expansion = expandRepoEquation({ compression: laneBody });
    if (expansion.status !== 'EXPANDED') {
      return {
        lane: index,
        digestMatches: true,
        files: 0,
        reconciled: 0,
        divergent: [],
        issues: expansion.issues.map((issue) => `${issue.code} ${issue.field}`),
      };
    }
    const divergent: string[] = [];
    if (mode === 'async') {
      const checks = await Promise.all(
        expansion.entries.map(async (item) => {
          try {
            return { path: item.path, ok: sha256(await readFileAsync(join(root, item.path))) === item.observed };
          } catch {
            return { path: item.path, ok: false };
          }
        }),
      );
      for (const check of checks) if (!check.ok) divergent.push(check.path);
    } else {
      for (const item of expansion.entries) {
        let ok = false;
        try {
          ok = sha256(readFileSync(join(root, item.path))) === item.observed;
        } catch {
          ok = false;
        }
        if (!ok) divergent.push(item.path);
      }
    }
    return {
      lane: index,
      digestMatches: true,
      files: expansion.entries.length,
      reconciled: expansion.entries.length - divergent.length,
      divergent,
      issues: [] as string[],
    };
  };

  const lanes =
    mode === 'async'
      ? (
          await runBoundedParallel(
            house.entries.map((_, index) => ({
              id: `lane-${index}`,
              admit: () => 'ALLOW' as const,
              run: () => expandLane(index),
            })),
            { maxConcurrency: concurrency },
          )
        ).map((result, index) =>
          result.status === 'FULFILLED' && result.value
            ? result.value
            : {
                lane: index,
                digestMatches: false,
                files: 0,
                reconciled: 0,
                divergent: [],
                issues: ['lane expansion rejected'],
              },
        )
      : await Promise.all(house.entries.map((_, index) => expandLane(index)));

  const reconciledFiles = lanes.reduce((total, lane) => total + lane.reconciled, 0);
  const reconciled =
    lanes.length === house.entries.length &&
    lanes.every((lane) => lane.digestMatches && lane.divergent.length === 0 && lane.issues.length === 0);

  return {
    mode,
    status: 'EXPANDED',
    digest: house.digest,
    digestMatches: house.digestMatches,
    lanes,
    reconciledFiles,
    issues: lanes.flatMap((lane) => lane.issues),
    reconciled,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
