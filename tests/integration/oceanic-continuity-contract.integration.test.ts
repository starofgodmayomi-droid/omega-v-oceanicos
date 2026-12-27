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

test('iterateDelta preserves evidence and authority boundaries', () => {
  const base = {
    intent: 'stage one finite Oceanic delta',
    source: 'repository-contract',
    observedAt: '2026-12-27T13:18:35Z',
  };

  assert.equal(pkg.iterateDelta({
    ...base,
    evidenceObserved: false,
    evidenceDigest: null,
    humanAuthorized: false,
    conflictingEvidence: false,
  }).status, 'UNKNOWN');

  assert.equal(pkg.iterateDelta({
    ...base,
    evidenceObserved: true,
    evidenceDigest: null,
    humanAuthorized: false,
    conflictingEvidence: false,
  }).status, 'OBSERVED');

  assert.equal(pkg.iterateDelta({
    ...base,
    evidenceObserved: true,
    evidenceDigest: '97d4f7f6b2be51c1674c76f5ae910b60c151d61b89124515254eb7b5099e40fd',
    humanAuthorized: false,
    conflictingEvidence: false,
  }).status, 'STAGED_ONLY');

  assert.equal(pkg.iterateDelta({
    ...base,
    evidenceObserved: true,
    evidenceDigest: '97d4f7f6b2be51c1674c76f5ae910b60c151d61b89124515254eb7b5099e40fd',
    humanAuthorized: true,
    conflictingEvidence: true,
  }).status, 'DIVERGENT');

  assert.equal(pkg.iterateDelta({
    ...base,
    evidenceObserved: true,
    evidenceDigest: '97d4f7f6b2be51c1674c76f5ae910b60c151d61b89124515254eb7b5099e40fd',
    humanAuthorized: true,
    conflictingEvidence: false,
  }).status, 'VERIFIED');
});
