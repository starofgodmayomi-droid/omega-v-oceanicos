import assert from 'node:assert/strict';
import test from 'node:test';
import pkg from '../../packages/types/dist/index.js';

test('Oceanic continuity exports fail-closed pillar contracts and status labels', () => {
  assert.equal(pkg.DIMENSIONS_14D.length, 14);
  assert.equal(pkg.DIMENSIONS_14D[0]?.axis, 'D0_ORIGIN');
  assert.equal(pkg.DIMENSIONS_14D[13]?.axis, 'D13_SOUL');

  const staged: pkg.OceanicEvidenceStatus = 'STAGED_ONLY';
  const envelope: pkg.OceanicContinuityEnvelope = {
    source: 'repository-contract',
    observedAt: '2026-12-27T12:44:28Z',
    status: staged,
    evidenceDigest: null,
    humanAuthorized: false,
  };

  assert.equal(envelope.status, 'STAGED_ONLY');
  assert.equal(envelope.evidenceDigest, null);
  assert.equal(envelope.humanAuthorized, false);
});
