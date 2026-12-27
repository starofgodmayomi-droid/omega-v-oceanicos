import assert from 'node:assert/strict';
import test from 'node:test';
import { executeDeltaPipeline } from '../../../types/dist/index.js';
import { processAsyncOutboxBatch } from '../../dist/async-outbox.js';
import { processPersistentAsyncOutboxBatch } from '../../dist/async-outbox-persistence.js';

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

const createClaim = (entry = createEntry(), overrides = {}) => ({
  batchId: 'batch-1',
  fencingToken: `fence-${entry.id}`,
  leaseExpiresAt: new Date(Date.now() + 30_000).toISOString(),
  state: 'CLAIMED',
  entry,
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

test('persists a fenced ATTEMPTING state before dispatch and records only acceptance', async () => {
  const events = [];
  const claim = createClaim();
  const adapter = {
    claimPendingBatch: async ({ batchId, limit, leaseDurationMs }) => {
      events.push(`claim:${batchId}:${limit}:${leaseDurationMs}`);
      return [claim];
    },
    markAttempting: async ({ entry }) => {
      events.push(`attempting:${entry.id}`);
      return true;
    },
    recordDecision: async ({ entry }, decision) => {
      events.push(`record:${entry.id}:${decision.status}`);
      return true;
    },
  };

  const result = await processPersistentAsyncOutboxBatch({
    adapter,
    batchId: 'batch-1',
    verifyEnvelope: () => {
      events.push('verify');
      return true;
    },
    dispatch: () => {
      events.push('dispatch');
      return true;
    },
  });

  assert.deepEqual(events, [
    'claim:batch-1:50:30000',
    'verify',
    'attempting:outbox-1',
    'dispatch',
    'record:outbox-1:ATTEMPTED',
  ]);
  assert.deepEqual(result.attempted, ['outbox-1']);
});

test('persists preflight denials without entering the dispatch state', async () => {
  const events = [];
  const entry = createEntry({ consentVerified: false });
  const adapter = {
    claimPendingBatch: async () => [createClaim(entry)],
    markAttempting: async () => {
      events.push('attempting');
      return true;
    },
    recordDecision: async (_claim, decision) => {
      events.push(`record:${decision.status}`);
      return true;
    },
  };

  const result = await processPersistentAsyncOutboxBatch({
    adapter,
    batchId: 'batch-1',
    verifyEnvelope: () => true,
    dispatch: () => {
      events.push('dispatch');
      return true;
    },
  });

  assert.deepEqual(events, ['record:BLOCKED_DIVERGENT']);
  assert.equal(result.decisions[0]?.status, 'BLOCKED_DIVERGENT');
});

test('does not begin ATTEMPTING after its lease expires during envelope verification', async () => {
  const claim = createClaim();
  let attemptingCalls = 0;
  let dispatchCalls = 0;
  const result = await processPersistentAsyncOutboxBatch({
    adapter: {
      claimPendingBatch: async () => [claim],
      markAttempting: async () => {
        attemptingCalls += 1;
        return true;
      },
      recordDecision: async () => true,
    },
    batchId: 'batch-1',
    verifyEnvelope: () => {
      claim.leaseExpiresAt = new Date(0).toISOString();
      return true;
    },
    dispatch: () => {
      dispatchCalls += 1;
      return true;
    },
  });

  assert.equal(attemptingCalls, 0);
  assert.equal(dispatchCalls, 0);
  assert.equal(result.unknown[0], 'outbox-1');
  assert.equal(result.decisions[0]?.reason, 'OUTBOX_CLAIM_EXPIRED');
});

test('does not dispatch when fencing or final decision persistence is inconclusive', async () => {
  const fencedEvents = [];
  const claim = createClaim();
  const fencedResult = await processPersistentAsyncOutboxBatch({
    adapter: {
      claimPendingBatch: async () => [claim],
      markAttempting: async () => false,
      recordDecision: async () => true,
    },
    batchId: 'batch-1',
    verifyEnvelope: () => true,
    dispatch: () => {
      fencedEvents.push('dispatch');
      return true;
    },
  });
  assert.deepEqual(fencedEvents, []);
  assert.equal(fencedResult.unknown[0], 'outbox-1');
  assert.equal(fencedResult.decisions[0]?.reason, 'OUTBOX_CLAIM_FENCED');

  const persistenceEvents = [];
  const persistenceResult = await processPersistentAsyncOutboxBatch({
    adapter: {
      claimPendingBatch: async () => [claim],
      markAttempting: async () => true,
      recordDecision: async (_claim, decision) => {
        persistenceEvents.push(decision.status);
        return false;
      },
    },
    batchId: 'batch-1',
    verifyEnvelope: () => true,
    dispatch: () => {
      persistenceEvents.push('DISPATCH');
      return true;
    },
  });
  assert.deepEqual(persistenceEvents, ['DISPATCH', 'ATTEMPTED']);
  assert.deepEqual(persistenceResult.attempted, []);
  assert.equal(persistenceResult.unknown[0], 'outbox-1');
  assert.equal(persistenceResult.decisions[0]?.reason, 'OUTBOX_PERSISTENCE_OUTCOME_UNKNOWN');
});

test('validates callbacks before claiming and persists ambiguous dispatch outcomes', async () => {
  let claimCalls = 0;
  const adapter = {
    claimPendingBatch: async () => {
      claimCalls += 1;
      return [createClaim()];
    },
    markAttempting: async () => true,
    recordDecision: async () => true,
  };

  await assert.rejects(
    processPersistentAsyncOutboxBatch({
      adapter,
      batchId: 'batch-1',
      verifyEnvelope: undefined,
      dispatch: () => true,
    }),
    /verifyEnvelope and dispatch callbacks are required/,
  );
  assert.equal(claimCalls, 0);

  await assert.rejects(
    processPersistentAsyncOutboxBatch({
      adapter,
      batchId: 'batch-1',
      maxBatchSize: 101,
      verifyEnvelope: () => true,
      dispatch: () => true,
    }),
    /maxBatchSize must be an integer/,
  );
  await assert.rejects(
    processPersistentAsyncOutboxBatch({
      adapter,
      batchId: 'batch-1',
      leaseDurationMs: 0,
      verifyEnvelope: () => true,
      dispatch: () => true,
    }),
    /leaseDurationMs must be an integer/,
  );
  assert.equal(claimCalls, 0);

  const persisted = [];
  const result = await processPersistentAsyncOutboxBatch({
    adapter: {
      ...adapter,
      recordDecision: async (_claim, decision) => {
        persisted.push(decision.status);
        return true;
      },
    },
    batchId: 'batch-1',
    verifyEnvelope: () => true,
    dispatch: () => {
      throw new Error('dispatch outcome unavailable');
    },
  });
  assert.deepEqual(persisted, ['BLOCKED_UNKNOWN']);
  assert.deepEqual(result.unknown, ['outbox-1']);
});
