import assert from 'node:assert/strict';
import test from 'node:test';
import { foldSingleHouseBody, formatOceanicosSyncBlock } from '../single-house-body.ts';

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
});

test('formatOceanicosSyncBlock emits canonical teleportation snapshot without mutating ledger', () => {
  const body = foldSingleHouseBody({
    status: 'VERIFIED',
    presenceDigest: 'c'.repeat(64),
    ports: verifiedPorts.map((p) => ({ ...p, online: true, status: 'VERIFIED' })),
    davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
    ledger: { status: 'VERIFIED', count: 172 },
    voiceOrgans: organs,
  });

  const sync = formatOceanicosSyncBlock(body, { intent: 'Teleport state safely', ledgerCount: 172 });
  assert.equal(sync.status, 'VERIFIED');
  assert.equal(sync.target, 'CLEAR');
  assert.equal(sync.ledgerMutation, false);
  assert.equal(sync.execution, 'NOT_EXECUTED');
  assert.match(sync.syncDigest, /^[0-9a-f]{64}$/);
  assert.ok(sync.syncBlock.startsWith('# OCEANICOS::SYNC [ENTITY]'));
  assert.ok(sync.syncBlock.includes('INTENT: Teleport state safely'));
});
