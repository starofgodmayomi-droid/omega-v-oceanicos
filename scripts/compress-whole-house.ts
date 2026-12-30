/**
 * Compress the whole tracked House, not only the declared outward ring.
 *
 * The equation folds at most MAX_EQUATION_SURFACES surfaces at once, so the House
 * enters in bounded lanes: every readable tracked file is hashed into a lane of at
 * most 64 surfaces, each lane is folded and expanded back, and the lane digests are
 * folded into one body. Files above MAX_OBSERVED_FILE_BYTES are named, never dropped.
 *
 * COMPRESSED means this process read each folded file inside the repo and the bytes
 * were non-empty. It is not a deploy, a merge, or permission to upgrade:
 * upgrade.execution stays NOT_EXECUTED.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  compressRepoEquation,
  expandRepoEquation,
  MAX_EQUATION_SURFACES,
  MAX_OBSERVED_FILE_BYTES,
  type RepoOutwardRole,
} from '../packages/mini/src/ecosystem-body-equation.ts';

const root = process.argv[2] ?? process.cwd();

const CONTRACT_FILES =
  /^(ECOSYSTEM_BODY|CHARTER|SWARM_PROTOCOL|AGENTS|CLAUDE|OMEGA_UPGRADE_MAX_COMPRESS|SECURITY|LICENSE|MANIFEST)\.md$/;

const roleFor = (path: string): RepoOutwardRole => {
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

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

const trackedFiles = (): string[] =>
  execFileSync('git', ['-C', root, 'ls-files', '-z'], { maxBuffer: 64 * 1024 * 1024 })
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .sort();

type Surface = {
  id: string;
  path: string;
  role: RepoOutwardRole;
  evidence: string | null;
  scam: boolean;
  authority: number;
  required: number;
  expected: string;
  observed: string;
};

const observed: Surface[] = [];
const unreadable: Array<{ path: string; reason: string }> = [];
const overCeiling: Array<{ path: string; bytes: number }> = [];
const ids = new Set<string>();

const idFor = (path: string): string => {
  const base = path.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(0, 58);
  let id = /^[a-z0-9]/.test(base) ? base : `f-${base}`;
  let suffix = 2;
  while (ids.has(id)) {
    id = `${base.slice(0, 54)}-${suffix++}`;
  }
  ids.add(id);
  return id;
};

for (const path of trackedFiles()) {
  let size = 0;
  try {
    size = statSync(join(root, path)).size;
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
  const bytes = readFileSync(join(root, path));
  const hash = sha256(bytes);
  observed.push({
    id: idFor(path),
    path,
    role: roleFor(path),
    evidence: `filesystem:${bytes.length}`,
    scam: false,
    authority: 1,
    required: 1,
    expected: hash,
    observed: hash,
  });
}

const lanes: Surface[][] = [];
for (let index = 0; index < observed.length; index += MAX_EQUATION_SURFACES) {
  lanes.push(observed.slice(index, index + MAX_EQUATION_SURFACES));
}

const laneReports = lanes.map((lane, index) => {
  const compression = compressRepoEquation(lane);
  const expansion = compression.body ? expandRepoEquation(compression.body) : null;
  let reconciliation = 'INVALID';
  if (expansion && expansion.status === 'EXPANDED') {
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
  return {
    lane: index,
    files: lane.length,
    first: lane[0]?.path ?? null,
    last: lane[lane.length - 1]?.path ?? null,
    status: compression.status,
    digest: compression.body?.digest ?? null,
    reconciliation,
  };
});

const laneSurfaces: Surface[] = laneReports.map((report) => ({
  id: `lane-${String(report.lane).padStart(2, '0')}`,
  path: `lanes/${String(report.lane).padStart(2, '0')}.body`,
  role: 'contract',
  evidence: report.digest ? `lanes:${report.files}` : null,
  scam: false,
  authority: 1,
  required: 1,
  expected: report.digest ?? '',
  observed: report.digest ?? '',
}));

const house = compressRepoEquation(laneSurfaces);

const report = {
  root,
  law: 'ECOSYSTEM_BODY.md',
  tracked: observed.length + overCeiling.length + unreadable.length,
  folded: observed.length,
  lanes: laneReports.length,
  laneCapacity: MAX_EQUATION_SURFACES,
  fileCeilingBytes: MAX_OBSERVED_FILE_BYTES,
  overCeiling,
  unreadable,
  laneReports,
  status: house.status,
  digest: house.body?.digest ?? null,
  remembered: house.body?.memory.length ?? 0,
  halt: house.body?.halt ?? null,
  upgrade: house.upgrade,
  issues: house.issues,
  evidenceBoundary:
    'COMPRESSED means every folded file was read inside the repo and was non-empty; files above the observation ceiling are named, not folded. It is not a deploy, a merge, or permission to upgrade. upgrade.execution stays NOT_EXECUTED.',
};

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
const reconciled = laneReports.every(
  (lane) => lane.status === 'COMPRESSED' && lane.reconciliation === 'VERIFIED',
);
if (house.status === 'COMPRESSED' && reconciled) process.exit(0);
if (house.status === 'INVALID' || house.body?.halt) process.exit(2);
process.exit(1);
