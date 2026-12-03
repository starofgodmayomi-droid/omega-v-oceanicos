import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { FLIP_SWITCH, requireHumanAuthorization } from '../../src/flip-switch.ts';
import { HUMAN_ROOT_CONTRACT, authorizeFiniteStep } from '../../src/delta/human-root.ts';
import { computeTensorOrigin, expectedDavChecksum, verifyDavChecksum } from '../../src/sigma/kai.ts';
import { inspectSpineStub } from '../../src/theta/spine.ts';
import { BRAIN_ENDPOINT_STUB } from '../../src/psi/brain.ts';
import { frameHumanMessage } from '../../src/psi/pidgin.ts';
import { compressWaterCycle } from '../../src/omega/water.ts';
import { MIRROR_SURFACE_SPEC } from '../../src/omega/mirror.ts';

test('FLIP_SWITCH defaults to false and fails closed without explicit human approval', () => {
  assert.equal(FLIP_SWITCH, false);
  assert.equal(HUMAN_ROOT_CONTRACT.flipSwitchDefault, false);
  assert.equal(HUMAN_ROOT_CONTRACT.daemonAutoWrite, false);
  assert.throws(
    () => requireHumanAuthorization('auto-evolve-repo'),
    /NOT_EXECUTED: human authorization required/,
  );
  assert.throws(
    () => authorizeFiniteStep('auto-merge'),
    /NOT_EXECUTED: human authorization required/,
  );
  assert.equal(authorizeFiniteStep('human-reviewed-step', true), true);
});

test('Σ KAI Shield verifies T[0,0,0,0]=0 and 2·N^4·(N-1) across N=4,6,8', () => {
  assert.equal(computeTensorOrigin(), 0);
  assert.equal(expectedDavChecksum(4), 1536);
  assert.equal(expectedDavChecksum(6), 12960);
  assert.equal(expectedDavChecksum(8), 57344);
  assert.equal(verifyDavChecksum(4).checksum, 1536);
  assert.equal(verifyDavChecksum(6).checksum, 12960);
  assert.equal(verifyDavChecksum(8).checksum, 57344);
});

test('Θ Ψ Ω stubs label unverified services optional and Glober hero assets exist on disk', () => {
  assert.equal(inspectSpineStub({}).meshStatus, 'STUB_OPTIONAL');
  assert.equal(BRAIN_ENDPOINT_STUB.liveStatus, 'UNVERIFIED_OPTIONAL');
  assert.equal(frameHumanMessage('No forget who you be', 'Checks passed').boundary, 'SYMBOL_NOT_PROOF');
  assert.equal(compressWaterCycle('sync').status, 'UNVERIFIED_LOCAL_CYCLE');
  assert.equal(MIRROR_SURFACE_SPEC.heroAsset, '/Glober/hero.jpg');

  const root = process.cwd();
  for (const rel of [
    'HANDOFF_PROMPT.md',
    'public/hero.jpg',
    'public/Glober/hero.jpg',
    'public/Glober/index.html',
    'apps/web/public/hero.jpg',
    'apps/web/public/Glober/hero.jpg',
  ]) {
    assert.equal(existsSync(join(root, rel)), true, `missing expected drop artifact: ${rel}`);
  }
});
