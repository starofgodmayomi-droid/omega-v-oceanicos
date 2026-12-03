import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { FLIP_SWITCH, requireHumanAuthorization } from '../../src/flip-switch.ts';
import {
  HUMAN_ROOT_CONTRACT,
  assertHumanAuthorized,
  authorizeFiniteStep,
} from '../../src/delta/human-root.ts';
import {
  INVARIANT_N4,
  ORIGIN_T0,
  computeTensorOrigin,
  expectedDavChecksum,
  tensorDimension,
  validateLedgerEntry,
  verifyDavChecksum,
  verifyInvariantLaw,
} from '../../src/sigma/kai.ts';
import { getSpineStatus, inspectSpineStub } from '../../src/theta/spine.ts';
import { BRAIN_ENDPOINT_STUB, checkBrainWitness } from '../../src/psi/brain.ts';
import { frameHumanMessage, translateTensorState } from '../../src/psi/pidgin.ts';
import {
  SPIRAL_LAW,
  compressWaterCycle,
  syncReflectionState,
} from '../../src/omega/water.ts';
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
  assert.throws(
    () =>
      assertHumanAuthorized({
        operator: 'AVRO_HOUSE',
        authorized: true,
        detachmentMode: true,
        timestamp: '2026-12-03T00:00:00.000Z',
      }),
    /BLOCKED \[Δ\/human-root\]: FLIP_SWITCH is false/,
  );
  assert.equal(authorizeFiniteStep('human-reviewed-step', true), true);
});

test('Σ KAI Shield verifies T[0,0,0,0]=0, 2·N^4·(N-1) across N=4,6,8, and ledger entry hashing', () => {
  assert.equal(ORIGIN_T0, 0);
  assert.equal(INVARIANT_N4, 1536);
  assert.equal(computeTensorOrigin(), 0);
  assert.equal(tensorDimension(4), 1536);
  assert.equal(expectedDavChecksum(4), 1536);
  assert.equal(expectedDavChecksum(6), 12960);
  assert.equal(expectedDavChecksum(8), 57344);
  assert.deepEqual(verifyInvariantLaw(), {
    n4: 1536,
    n6: 12960,
    n8: 57344,
    t0: 0,
    verified: true,
  });
  assert.equal(verifyDavChecksum(4).checksum, 1536);
  assert.equal(verifyDavChecksum(6).checksum, 12960);
  assert.equal(verifyDavChecksum(8).checksum, 57344);

  assert.throws(() => validateLedgerEntry(null), /KAI_SHIELD: Invalid ledger schema/);
  assert.throws(() => validateLedgerEntry(['raw']), /KAI_SHIELD: Invalid ledger schema/);
  const digest = validateLedgerEntry({ entryId: 'belville-0001', n: 4, dimension: 1536, t0: 0 });
  assert.match(digest, /^[0-9a-f]{64}$/);
});

test('Θ Ψ Ω stubs, Belville tensor bridge, schema file, and Glober hero assets align', async () => {
  assert.equal(inspectSpineStub({}).meshStatus, 'STUB_OPTIONAL');
  assert.deepEqual(getSpineStatus({}), { port: 5000, mode: 'STUB_OPTIONAL', toolCount: 0 });
  assert.deepEqual(getSpineStatus({ COMPOSIO_API_KEY: 'test-key' }), {
    port: 5000,
    mode: 'ACTIVE',
    toolCount: 6000,
  });

  assert.equal(BRAIN_ENDPOINT_STUB.liveStatus, 'UNVERIFIED_OPTIONAL');
  const brain = await checkBrainWitness();
  assert.ok(brain.status === 'VERIFIED_PRIMARY' || brain.status === 'DEGRADED_SECONDARY');

  assert.equal(frameHumanMessage('No forget who you be', 'Checks passed').boundary, 'SYMBOL_NOT_PROOF');
  assert.deepEqual(translateTensorState(4), {
    source: 'NUMPY_DETERMINISTIC',
    n: 4,
    dimension: 1536,
    originT0: 0,
    belvilleCipherSeed: 6,
    synchronized: true,
  });

  assert.equal(compressWaterCycle('sync').status, 'UNVERIFIED_LOCAL_CYCLE');
  assert.deepEqual(syncReflectionState('abc123'), {
    port: 3000,
    layer: 'WATER_SYNC',
    law: SPIRAL_LAW,
    reflectionHash: 'abc123',
    readOnly: true,
  });
  assert.equal(MIRROR_SURFACE_SPEC.heroAsset, '/Glober/hero.jpg');

  const root = process.cwd();
  for (const rel of [
    'HANDOFF_PROMPT.md',
    'kai_ledger.schema.json',
    'companion/python/main.py',
    'public/hero.jpg',
    'public/Glober/hero.jpg',
    'public/Glober/index.html',
    'apps/web/public/hero.jpg',
    'apps/web/public/Glober/hero.jpg',
    'apps/web/public/Glober/index.html',
  ]) {
    assert.equal(existsSync(join(root, rel)), true, `missing expected drop artifact: ${rel}`);
  }

  const schema = JSON.parse(readFileSync(join(root, 'kai_ledger.schema.json'), 'utf8'));
  assert.equal(schema.title, 'KaiLedgerEntry');
  assert.equal(schema.properties.flipSwitch.const, false);
  assert.equal(schema.properties.t0.const, 0);
});
