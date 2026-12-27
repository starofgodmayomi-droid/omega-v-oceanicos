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

test('executeDeltaPipeline hashes verified envelopes and fails closed for ELION', () => {
  const timestamp = '2026-12-27T13:35:55Z';

  const blocked = pkg.executeDeltaPipeline({
    prevHash: '0'.repeat(64),
    pillar: 'ELION_SOUL',
    dimension: 'D13_CIVIC_SOUL',
    currentState: 'STILLNESS',
    targetState: 'CIVIC_ACTION',
    vector: { familyCount: 1 },
    reasoningTrace: ['pre-flight'],
    synthesize: () => ({ staged: true }),
    timestamp,
    deltaId: 'delta_blocked',
  });

  assert.equal(blocked.evidence, 'DIVERGENT');
  assert.equal(blocked.zeroSignal, null);
  assert.equal(blocked.hash.length, 64);
  assert.match(blocked.reasoningTrace.at(-1) ?? '', /422 DIVERGENT/);

  let synthesizeCalls = 0;
  const authorized = pkg.executeDeltaPipeline({
    prevHash: blocked.hash,
    pillar: 'ELION_SOUL',
    dimension: 'D13_CIVIC_SOUL',
    currentState: 'STILLNESS',
    targetState: 'CIVIC_ACTION',
    vector: { familyCount: 1 },
    reasoningTrace: ['pre-flight'],
    synthesize: (vector) => {
      synthesizeCalls += 1;
      return { families: vector.familyCount };
    },
    humanAuthorized: true,
    soulImpactScore: 0.75,
    timestamp,
    deltaId: 'delta_authorized',
  });

  assert.equal(synthesizeCalls, 1);
  assert.equal(authorized.evidence, 'OBSERVED');
  assert.deepEqual(authorized.zeroSignal, { families: 1 });
  assert.equal(authorized.hash.length, 64);
  assert.equal(authorized.prevHash, blocked.hash);

  let stagedCalls = 0;
  const staged = pkg.executeDeltaPipeline({
    prevHash: '0'.repeat(64),
    pillar: 'GOD_IS_ENOUGH_ORIGIN',
    dimension: 'D0_ORIGIN_VOID',
    currentState: 'STILLNESS',
    targetState: 'OBSERVED',
    vector: { seed: 1 },
    reasoningTrace: ['drop'],
    synthesize: () => {
      stagedCalls += 1;
      return { shouldNotRun: true };
    },
    timestamp,
    deltaId: 'delta_staged',
  });

  assert.equal(stagedCalls, 0);
  assert.equal(staged.evidence, 'STAGED_ONLY');
  assert.equal(staged.zeroSignal, null);
  assert.match(staged.reasoningTrace.at(-1) ?? '', /STAGED_ONLY/);
});
