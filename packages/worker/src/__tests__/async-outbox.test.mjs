import assert from 'node:assert/strict';
import test from 'node:test';
import { executeDeltaPipeline } from '../../../types/dist/index.js';
import { processAsyncOutboxBatch } from '../../dist/async-outbox.js';

const createEnvelope = (dimension = 'D13_CIVIC_SOUL') => ({
  ...executeDeltaPipeline({
    prevHash: '0'.repeat(64),
    pillar: dimension === 'D0_ORIGIN_VOID' ? 'GOD_IS_ENOUGH_ORIGIN' : 'ELION_SOUL',
    dimension,
    currentState: 'IDLE',
    targetState: 'STAGED',
    vector: { surplusKw: 12 },
    reasoningTrace: ['bounded outbox test'],
    synthesize: (vector) => vector,
    humanAuthorized: true,
    soulImpactScore: 0.8,
    timestamp: '2026-12-27T13:59:55.000Z',
    deltaId: 'test-delta',
  }),
  evidence: 'VERIFIED',
});

const createEntry = (overrides = {}) => ({
  id: 'outbox-1',
  envelope: createEnvelope(),
  status: 'PENDING',
  consentVerified: true,
  soulEvidenceVerified: true,
  ...overrides,
});

test('never sends a D0 origin envelope, even when the entry claims verified consent', async () => {
  let verifierCalls = 0;
  let dispatchCalls = 0;
  const result = await processAsyncOutboxBatch(
    [createEntry({ envelope: createEnvelope('D0_ORIGIN_VOID') })],
    {
      verifyEnvelope: () => {
        verifierCalls += 1;
        return true;
      },
      dispatch: () => {
        dispatchCalls += 1;
        return true;
      },
    },
  );

  assert.deepEqual(result.attempted, []);
  assert.equal(result.blocked[0]?.reason, 'ORIGIN_EGRESS_PROHIBITED');
  assert.equal(verifierCalls, 0);
  assert.equal(dispatchCalls, 0);
});

test('requires consent, positive SOUL evidence, and a matching envelope digest', async () => {
  let dispatchCalls = 0;
  const options = {
    verifyEnvelope: () => true,
    dispatch: () => {
      dispatchCalls += 1;
      return true;
    },
  };

  const missingConsent = await processAsyncOutboxBatch(
    [createEntry({ consentVerified: null })],
    options,
  );
  assert.equal(missingConsent.unknown[0], 'outbox-1');

  const missingSoulEvidence = await processAsyncOutboxBatch(
    [createEntry({ soulEvidenceVerified: null })],
    options,
  );
  assert.equal(missingSoulEvidence.unknown[0], 'outbox-1');

  const rejectedSoulEvidence = await processAsyncOutboxBatch(
    [createEntry({ soulEvidenceVerified: false })],
    options,
  );
  assert.equal(rejectedSoulEvidence.blocked[0]?.status, 'BLOCKED_DIVERGENT');

  const tampered = createEnvelope();
  tampered.vector.surplusKw = 99;
  const hashMismatch = await processAsyncOutboxBatch(
    [createEntry({ envelope: tampered })],
    options,
  );
  assert.equal(hashMismatch.blocked[0]?.reason, 'ENVELOPE_HASH_MISMATCH');

  const noSoulImpact = createEnvelope();
  noSoulImpact.soulImpactScore = 0;
  const blockedSoul = await processAsyncOutboxBatch(
    [createEntry({ envelope: noSoulImpact })],
    options,
  );
  assert.equal(blockedSoul.blocked[0]?.reason, 'SOUL_IMPACT_NOT_POSITIVE');
  assert.equal(dispatchCalls, 0);
});

test('calls the injected verifier before dispatch and reports only an attempt', async () => {
  const events = [];
  const result = await processAsyncOutboxBatch(
    [createEntry()],
    {
      verifyEnvelope: () => {
        events.push('verify');
        return true;
      },
      dispatch: () => {
        events.push('dispatch');
        return true;
      },
    },
  );

  assert.deepEqual(events, ['verify', 'dispatch']);
  assert.deepEqual(result.attempted, ['outbox-1']);
  assert.equal(result.decisions[0]?.status, 'ATTEMPTED');
});

test('preserves uncertainty when the verifier or dispatch outcome is inconclusive', async () => {
  const verifierFailure = await processAsyncOutboxBatch(
    [createEntry()],
    {
      verifyEnvelope: () => {
        throw new Error('verification unavailable');
      },
      dispatch: () => true,
    },
  );
  assert.equal(verifierFailure.unknown[0], 'outbox-1');
  assert.equal(verifierFailure.blocked[0]?.reason, 'ENVELOPE_VERIFIER_FAILED');

  const dispatchFailure = await processAsyncOutboxBatch(
    [createEntry()],
    {
      verifyEnvelope: () => true,
      dispatch: () => {
        throw new Error('transport outcome unavailable');
      },
    },
  );
  assert.equal(dispatchFailure.unknown[0], 'outbox-1');
  assert.equal(dispatchFailure.blocked[0]?.reason, 'DISPATCH_OUTCOME_UNKNOWN');
});

test('does not verify envelopes lacking VERIFIED evidence or process oversized batches', async () => {
  let verifierCalls = 0;
  const options = {
    verifyEnvelope: () => {
      verifierCalls += 1;
      return true;
    },
    dispatch: () => true,
  };
  const observed = createEnvelope();
  observed.evidence = 'OBSERVED';
  const result = await processAsyncOutboxBatch(
    [createEntry({ envelope: observed })],
    options,
  );

  assert.equal(result.unknown[0], 'outbox-1');
  assert.equal(result.blocked[0]?.reason, 'ENVELOPE_NOT_VERIFIED');
  assert.equal(verifierCalls, 0);
  await assert.rejects(
    processAsyncOutboxBatch([createEntry(), createEntry({ id: 'outbox-2' })], {
      ...options,
      maxBatchSize: 1,
    }),
    /batch exceeds maxBatchSize/,
  );
});
