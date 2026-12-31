import { execFileSync } from 'node:child_process';
import {
  compressRepoEquation,
  observeOutwardFiles,
  REPO_OUTWARD_RING,
} from '../packages/mini/src/ecosystem-body-equation.ts';
import { mirrorUniverseBuildersVector } from '../packages/mini/src/universe-builders-vector.ts';

const root = process.cwd();
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const observed = observeOutwardFiles(root, REPO_OUTWARD_RING);
const compression = compressRepoEquation(observed.surfaces);
const vector = mirrorUniverseBuildersVector({
  upgrade: compression.upgrade,
  repository: {
    repository: 'starofgodmayomi-droid/omega-v-oceanicos',
    ref: 'main',
    headSha: head,
    clean: true,
    observedAt: new Date().toISOString(),
  },
});

process.stdout.write(`${JSON.stringify({
  house: {
    status: compression.status,
    ring: REPO_OUTWARD_RING.length,
    digest: compression.body?.digest ?? null,
  },
  vector: {
    id: vector.id,
    mindset: vector.mindset,
    soul: vector.soul,
    status: vector.status,
    deployment: vector.deployment,
    execution: vector.execution,
    asksFor: vector.asksFor,
    upgradeId: vector.upgradeId,
    evidenceHash: vector.evidenceHash,
    mirror: vector.mirror.status,
    proposal: vector.proposal
      ? { worker: vector.proposal.worker, status: vector.proposal.status, evidence: vector.proposal.evidence }
      : null,
    reason: vector.reason,
  },
}, null, 2)}\n`);
process.exit(vector.status === 'MIRRORED' && vector.deployment === 'NOT_EXECUTED' ? 0 : 2);
