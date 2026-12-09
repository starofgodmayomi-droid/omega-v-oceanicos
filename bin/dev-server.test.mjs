import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { houseBootPlan } from './dev-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a missing API dist is a build, not a started spine', () => {
  const plan = houseBootPlan('/repo', { exists: () => false, fullHouse: true });
  assert.equal(plan.needsApiBuild, true);
  assert.equal(plan.fullHouse, true);
  assert.equal(plan.execution, 'NOT_EXECUTED');
  assert.equal(plan.apiDist, path.join('/repo', 'apps', 'api', 'dist', 'index.js'));
});

test('an existing API dist does not ask for another build', () => {
  const plan = houseBootPlan('/repo', { exists: () => true });
  assert.equal(plan.needsApiBuild, false);
  assert.equal(plan.execution, 'NOT_EXECUTED');
});

test('dry-run prints the plan and does not stay running', () => {
  const result = spawnSync(process.execPath, [path.join(root, 'bin', 'dev-server.mjs'), '--dry-run'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0);
  const payload = JSON.parse(result.stdout.slice(result.stdout.lastIndexOf('{')));
  assert.equal(payload.execution, 'NOT_EXECUTED');
  assert.equal(typeof payload.needsApiBuild, 'boolean');
  assert.equal(result.stdout.includes('Starting API server'), false);
});
