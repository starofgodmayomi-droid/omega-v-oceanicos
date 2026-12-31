import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compressRepoTowardUpgrade, type EquationBody } from '../../packages/mini/src/ecosystem-body-equation.ts';
import { mirrorUniverseBuildersVector } from '../../packages/mini/src/universe-builders-vector.ts';

const body = {
  law: 'omega.ecosystem-body.y.v1',
  source: 'in-process',
  reality: 'Expected ≡ Observed',
  status: 'COMPRESSED',
  memory: [{ hash: 'abc' }],
  halt: null,
  digest: 'e06be9294aaea8130496991236096168f2fd92c3481584fc89e485884394a943',
} as EquationBody;

const snapshot = {
  repository: 'starofgodmayomi-droid/omega-v-oceanicos',
  ref: 'main',
  headSha: 'f5fee6acacfffb2ffaa70421653a2dbe36150c2e',
  clean: true,
  observedAt: '2026-12-30T23:00:00Z',
};

test('omi and soul mirror the house upgrade and do not deploy it', () => {
  const upgrade = compressRepoTowardUpgrade(body);
  const vector = mirrorUniverseBuildersVector({ upgrade, repository: snapshot });
  assert.equal(vector.status, 'MIRRORED');
  assert.equal(vector.mindset.observe, 'omi');
  assert.equal(vector.mindset.authorize, 'soul');
  assert.equal(vector.soul.holder, 'HUMAN');
  assert.equal(vector.soul.agentClaim, 'REFUSED');
  const soulSource = readFileSync(new URL('../../packages/mini/src/soul-vector.ts', import.meta.url), 'utf8');
  assert.match(soulSource, /holder: 'HUMAN'/);
  assert.match(soulSource, /agentClaim: 'REFUSED'/);
  assert.match(soulSource, /execution: 'NOT_EXECUTED'/);
  assert.equal(vector.deployment, 'NOT_EXECUTED');
  assert.equal(vector.execution, 'NOT_EXECUTED');
  assert.equal(vector.upgradeId, upgrade.selected?.id);
  assert.equal(vector.mirror.status, 'OBSERVED');
  assert.equal(vector.proposal?.status, 'PROPOSED');
  assert.equal(vector.proposal?.worker, 'repo-builder');
  assert.match(vector.asksFor, /Review upgrade\./);
  assert.match(vector.asksFor, /may not write, merge, or deploy/);
});

test('a deploy request is not soul authority', () => {
  const upgrade = compressRepoTowardUpgrade(body);
  const vector = mirrorUniverseBuildersVector({ upgrade, repository: snapshot, deployRequested: true });
  assert.equal(vector.status, 'UNKNOWN');
  assert.equal(vector.proposal, null);
  assert.equal(vector.deployment, 'NOT_EXECUTED');
  assert.match(vector.reason, /Soul does not infer deployment authority/);
});

test('an illegible upgrade asks for nothing', () => {
  const vector = mirrorUniverseBuildersVector({ upgrade: null, repository: null });
  assert.equal(vector.status, 'UNKNOWN');
  assert.equal(vector.mirror.status, 'UNKNOWN');
  assert.equal(vector.proposal, null);
  assert.match(vector.asksFor, /does not ask the House to change/);
});
