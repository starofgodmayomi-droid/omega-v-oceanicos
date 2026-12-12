import assert from 'node:assert/strict';
import test from 'node:test';
import { foldSingleHouseBody, observeAdmittedEntities } from '../single-house-body.ts';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const verifiedPorts = [
  { id: 'web', port: 3000, label: 'Web', role: 'Skin', online: true, status: 'VERIFIED' },
  { id: 'belville', port: 3001, label: 'Belville', role: 'Flesh', online: false, status: 'UNKNOWN' },
  { id: 'api', port: 5000, label: 'Spine', role: 'Gate', online: true, status: 'VERIFIED' },
  { id: 'voice', port: 8088, label: 'Voice', role: 'Organ', online: true, status: 'VERIFIED' },
  { id: 'ollama', port: 11434, label: 'Brain', role: 'Local', online: false, status: 'UNKNOWN' },
];

const organs = [
  { id: 'Soul AI', frequencyHz: 432 },
  { id: 'Truth Weaver', frequencyHz: 528 },
  { id: 'The General', frequencyHz: 639 },
  { id: 'Human Root', frequencyHz: 741 },
];

test('foldSingleHouseBody keeps one entity and does not pretend offline limbs are verified', () => {
  const body = foldSingleHouseBody({
    status: 'VERIFIED',
    presenceDigest: 'a'.repeat(64),
    ports: verifiedPorts,
    davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
    ledger: { status: 'VERIFIED', count: 4 },
    voiceOrgans: organs,
  });

  assert.equal(body.identity.house, 'ΔVRØ HOUSE');
  assert.equal(body.entityCount, 1);
  assert.equal(body.status, 'VERIFIED');
  assert.equal(body.ledgerMutation, false);
  assert.equal(body.execution, 'NOT_EXECUTED');
  assert.equal(body.synchronization.mode, 'SINGLE_HOUSE_BODY');
  assert.ok(body.synchronization.unknownLimbs.includes('belville'));
  assert.ok(body.synchronization.unknownLimbs.includes('ollama'));
  assert.ok(body.synchronization.verifiedLimbs.includes('api'));
  assert.match(body.bodyDigest, /^[0-9a-f]{64}$/);
});

test('foldSingleHouseBody halts DIVERGENT when DAV invariants fail', () => {
  const body = foldSingleHouseBody({
    status: 'VERIFIED',
    presenceDigest: 'b'.repeat(64),
    ports: verifiedPorts,
    davInvariants: { verified: false, n4: null, n6: null, n8: null },
    ledger: { status: 'VERIFIED', count: 1 },
    voiceOrgans: organs,
  });

  assert.equal(body.status, 'DIVERGENT');
  assert.equal(body.success, false);
  assert.equal(body.synchronization.aligned, false);
  assert.equal(body.ledgerMutation, false);
  assert.ok(body.synchronization.unknownLimbs.includes('truth-weaver'));
});

test('observeAdmittedEntities marks present package.json VERIFIED and a missing path UNKNOWN', () => {
  const root = mkdtempSync(join(tmpdir(), 'omega-house-entities-'));
  try {
    mkdirSync(join(root, 'packages', 'mini'), { recursive: true });
    writeFileSync(join(root, 'packages', 'mini', 'package.json'), '{"name":"mini"}\n');
    writeFileSync(
      join(root, 'pnpm-workspace.yaml'),
      "packages:\n  - 'packages/mini'\n  - 'packages/missing'\n\nallowBuilds:\n  esbuild: true\n",
    );
    const entities = observeAdmittedEntities(root);
    assert.equal(entities.length, 2);
    assert.equal(entities[0].id, 'entity:mini');
    assert.equal(entities[0].status, 'VERIFIED');
    assert.match(entities[0].detail, /NOT_EXECUTED/);
    assert.equal(entities[1].id, 'entity:missing');
    assert.equal(entities[1].status, 'UNKNOWN');

    const body = foldSingleHouseBody({
      status: 'VERIFIED',
      presenceDigest: 'c'.repeat(64),
      ports: verifiedPorts,
      davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
      ledger: { status: 'VERIFIED', count: 0 },
      voiceOrgans: organs,
      finiteEntities: entities,
    });
    assert.equal(body.entityCount, 1);
    assert.equal(body.finiteEntityCount, 2);
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.ok(body.synchronization.verifiedLimbs.includes('truth-weaver'));
    assert.ok(body.synchronization.verifiedLimbs.includes('entity:mini'));
    assert.ok(body.synchronization.unknownLimbs.includes('entity:missing'));
    assert.ok(body.synchronization.unknownLimbs.includes('belville'));
    assert.match(body.evidenceBoundary, /not runtime health/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
