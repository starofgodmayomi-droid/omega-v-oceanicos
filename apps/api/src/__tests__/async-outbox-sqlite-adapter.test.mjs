import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { openDatabase } from '../../dist/sqlite.js';
import { EteConsentStore } from '../../dist/ete-consent-store.js';
import { createEteAsyncOutboxService } from '../../dist/async-outbox-service.js';
import { processPersistentAsyncOutboxBatch } from '../../../../packages/worker/dist/async-outbox-persistence.js';
import { executeDeltaPipeline } from '../../../../packages/types/dist/index.js';

function createEnvelope() {
  return {
    ...executeDeltaPipeline({
      prevHash: '0'.repeat(64),
      pillar: 'ELION_SOUL',
      dimension: 'D13_CIVIC_SOUL',
      currentState: 'IDLE',
      targetState: 'STAGED',
      vector: { privateMarker: 'must-not-be-stored-in-plaintext' },
      reasoningTrace: ['sqlite outbox contract test'],
      synthesize: (vector) => vector,
      humanAuthorized: true,
      soulImpactScore: 0.8,
      timestamp: '2026-12-27T14:00:00.000Z',
      deltaId: 'sqlite-outbox-delta',
    }),
    evidence: 'VERIFIED',
  };
}

function createEntry(id = 'outbox-1') {
  return {
    id,
    envelope: createEnvelope(),
    status: 'PENDING',
    consentVerified: false,
    soulEvidenceVerified: true,
  };
}

function createStoreFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'oceanicos-async-outbox-'));
  const path = join(directory, 'consent.db');
  return { directory, path };
}

function grantConsent(store, {
  participantId = 'participant-1',
  scope = 'outbox-test',
  nowMs = Date.now(),
  expiresAt = new Date(nowMs + 60_000).toISOString(),
} = {}) {
  const result = store.grant({
    participantId,
    role: 'adult',
    scope,
    organIds: ['flow'],
    optIn: true,
    nowIso: new Date(nowMs).toISOString(),
    expiresAt,
  });
  assert.equal(result.ok, true, result.detail);
  return result.data;
}

test('stores encrypted payloads and does not replay finalized batch claims after restart', async () => {
  const fixture = createStoreFixture();
  let store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const adapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    const entry = createEntry();
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });

    const observer = openDatabase(fixture.path);
    try {
      const row = observer.prepare(
        'SELECT payload_ciphertext FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id);
      assert.match(row.payload_ciphertext, /^omega-v1:/);
      assert.equal(row.payload_ciphertext.includes('must-not-be-stored-in-plaintext'), false);
    } finally {
      observer.close?.();
    }

    store.close();
    store = new EteConsentStore(fixture.path);
    const restoredAdapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    let dispatchCount = 0;
    const run = () => processPersistentAsyncOutboxBatch({
      adapter: restoredAdapter,
      batchId: 'batch-1',
      verifyEnvelope: () => true,
      dispatch: () => {
        dispatchCount += 1;
        return true;
      },
    });

    const first = await run();
    assert.deepEqual(first.attempted, [entry.id]);
    assert.deepEqual((await run()).decisions, []);
    assert.equal(dispatchCount, 1);
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('revalidates consent at claim time and blocks an expired grant', async () => {
  const fixture = createStoreFixture();
  const now = Date.now();
  let currentTime = now;
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store, {
      nowMs: now,
      expiresAt: new Date(now + 1_000).toISOString(),
    });
    const adapter = store.createAsyncOutboxAdapter({
      encryptionKey: 'local-outbox-test-key',
      now: () => currentTime,
    });
    const entry = createEntry();
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });
    currentTime += 2_000;
    let dispatchCount = 0;
    let verifierCount = 0;

    const result = await processPersistentAsyncOutboxBatch({
      adapter,
      batchId: 'batch-expired-consent',
      verifyEnvelope: () => {
        verifierCount += 1;
        return true;
      },
      dispatch: () => {
        dispatchCount += 1;
        return true;
      },
    });

    assert.equal(result.decisions[0]?.status, 'BLOCKED_DIVERGENT');
    assert.equal(result.decisions[0]?.reason, 'CONSENT_OR_SOUL_EVIDENCE_REJECTED');
    assert.equal(verifierCount, 0);
    assert.equal(dispatchCount, 0);
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('fences concurrent claims and makes expired ATTEMPTING entries UNKNOWN, never requeued', async () => {
  const fixture = createStoreFixture();
  const now = Date.now();
  let currentTime = now;
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store, { nowMs: now });
    const adapter = store.createAsyncOutboxAdapter({
      encryptionKey: 'local-outbox-test-key',
      now: () => currentTime,
    });
    const entry = createEntry();
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });
    const [claim] = await adapter.claimPendingBatch({
      batchId: 'batch-attempting',
      limit: 1,
      leaseDurationMs: 1_000,
    });

    assert.ok(claim);
    assert.equal(await adapter.markAttempting(claim), true);
    assert.equal(await adapter.markAttempting({ ...claim, fencingToken: 'stale-fence' }), false);
    currentTime += 2_000;

    assert.deepEqual(await adapter.claimPendingBatch({
      batchId: 'batch-attempting',
      limit: 1,
      leaseDurationMs: 1_000,
    }), []);
    assert.deepEqual(await adapter.claimPendingBatch({
      batchId: 'batch-recovery',
      limit: 1,
      leaseDurationMs: 1_000,
    }), []);

    const observer = openDatabase(fixture.path);
    try {
      const row = observer.prepare(
        'SELECT state, decision_reason FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id);
      assert.equal(row.state, 'BLOCKED_UNKNOWN');
      assert.equal(row.decision_reason, 'ATTEMPT_LEASE_EXPIRED');
    } finally {
      observer.close?.();
    }
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('requires encryption key and consent context before persistence', () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    assert.throws(
      () => store.createAsyncOutboxAdapter({}),
      /ASYNC_OUTBOX_ENCRYPTION_KEY_REQUIRED/,
    );
    const adapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    assert.throws(
      () => adapter.enqueue({
        entry: createEntry(),
        participantId: 'participant-1',
        consentId: 'missing-consent',
        purposeScope: 'outbox-test',
      }),
      /ASYNC_OUTBOX_CONSENT_REQUIRED/,
    );
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('rejects damaged ciphertext and rolls back the attempted claim', async () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const adapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    const entry = createEntry();
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });

    const observer = openDatabase(fixture.path);
    try {
      observer.prepare(
        'UPDATE "EteAsyncOutbox" SET payload_ciphertext = ? WHERE id = ?',
      ).run('omega-v1:bad:bad:bad', entry.id);
    } finally {
      observer.close?.();
    }

    await assert.rejects(
      adapter.claimPendingBatch({
        batchId: 'batch-corrupt',
        limit: 1,
        leaseDurationMs: 1_000,
      }),
      /encrypted persistence record has invalid lengths/,
    );

    const inspect = openDatabase(fixture.path);
    try {
      const row = inspect.prepare(
        'SELECT state FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id);
      assert.equal(row.state, 'QUEUED');
    } finally {
      inspect.close?.();
    }
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('authenticates participant, consent, and scope metadata with the encrypted entry', async () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const adapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    const entry = createEntry();
    adapter.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });

    const observer = openDatabase(fixture.path);
    try {
      observer.prepare(
        'UPDATE "EteAsyncOutbox" SET purpose_scope = ? WHERE id = ?',
      ).run('tampered-scope', entry.id);
    } finally {
      observer.close?.();
    }

    await assert.rejects(adapter.claimPendingBatch({
      batchId: 'batch-tampered-metadata',
      limit: 1,
      leaseDurationMs: 1_000,
    }));

    const inspect = openDatabase(fixture.path);
    try {
      const row = inspect.prepare(
        'SELECT state FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id);
      assert.equal(row.state, 'QUEUED');
    } finally {
      inspect.close?.();
    }
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('service requires authority, verifier, and dispatch callbacks', () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    assert.throws(
      () => createEteAsyncOutboxService(store, {
        encryptionKey: 'local-outbox-test-key',
        verifyEnvelope: () => true,
        dispatch: () => true,
      }),
      /ASYNC_OUTBOX_SERVICE_CALLBACKS_REQUIRED/,
    );
    assert.throws(
      () => createEteAsyncOutboxService(store, {
        encryptionKey: 'local-outbox-test-key',
        authorizeBatch: () => true,
        verifyEnvelope: () => true,
      }),
      /ASYNC_OUTBOX_SERVICE_CALLBACKS_REQUIRED/,
    );
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('service checks batch authority before claiming and uses only injected verification and dispatch', async () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const entry = createEntry('service-outbox');
    const authorizedCalls = [];
    const deniedOptions = {
      encryptionKey: 'local-outbox-test-key',
      authorizeBatch: () => false,
      verifyEnvelope: () => {
        throw new Error('denied batch must not be verified');
      },
      dispatch: () => {
        throw new Error('denied batch must not be dispatched');
      },
    };
    const deniedService = createEteAsyncOutboxService(store, deniedOptions);
    deniedOptions.authorizeBatch = () => true;
    deniedService.enqueue({
      entry,
      participantId: consent.participantId,
      consentId: consent.id,
      purposeScope: consent.scope,
    });

    await assert.rejects(
      deniedService.processBatch({ batchId: 'batch-denied' }),
      /ASYNC_OUTBOX_DISPATCH_NOT_AUTHORIZED/,
    );

    const observer = openDatabase(fixture.path);
    try {
      const row = observer.prepare(
        'SELECT state FROM "EteAsyncOutbox" WHERE id = ?',
      ).get(entry.id);
      const batch = observer.prepare(
        'SELECT COUNT(*) AS count FROM "EteAsyncOutboxBatch" WHERE batch_id = ?',
      ).get('batch-denied');
      assert.equal(row.state, 'QUEUED');
      assert.equal(batch.count, 0);
    } finally {
      observer.close?.();
    }

    const service = createEteAsyncOutboxService(store, {
      encryptionKey: 'local-outbox-test-key',
      authorizeBatch: ({ batchId }) => {
        authorizedCalls.push(`authorize:${batchId}`);
        return true;
      },
      verifyEnvelope: () => {
        authorizedCalls.push('verify');
        return true;
      },
      dispatch: () => {
        authorizedCalls.push('dispatch');
        return true;
      },
    });

    const result = await service.processBatch({ batchId: 'batch-authorized' });
    assert.deepEqual(result.attempted, [entry.id]);
    assert.deepEqual(authorizedCalls, [
      'authorize:batch-authorized',
      'verify',
      'dispatch',
    ]);
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('consent erasure redacts outbox payloads and fences queued and in-flight work', async () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const adapter = store.createAsyncOutboxAdapter({ encryptionKey: 'local-outbox-test-key' });
    const attemptingEntry = createEntry('erase-a-attempting');
    const queuedEntry = createEntry('erase-z-queued');
    for (const entry of [attemptingEntry, queuedEntry]) {
      adapter.enqueue({
        entry,
        participantId: consent.participantId,
        consentId: consent.id,
        purposeScope: consent.scope,
      });
    }
    const [claim] = await adapter.claimPendingBatch({
      batchId: 'batch-before-erasure',
      limit: 1,
      leaseDurationMs: 10_000,
    });
    assert.equal(claim?.entry.id, attemptingEntry.id);
    assert.equal(await adapter.markAttempting(claim), true);

    const erased = store.erase(consent.id, { actorId: consent.participantId });
    assert.equal(erased.ok, true, erased.detail);
    assert.equal(await adapter.markAttempting(claim), false);
    assert.equal(await adapter.recordDecision(claim, {
      id: attemptingEntry.id,
      status: 'ATTEMPTED',
    }), false);
    assert.deepEqual(await adapter.claimPendingBatch({
      batchId: 'batch-after-erasure',
      limit: 10,
      leaseDurationMs: 10_000,
    }), []);

    const inspect = openDatabase(fixture.path);
    try {
      const rows = inspect.prepare(`
        SELECT id, participant_id, purpose_scope, payload_ciphertext,
               state, decision_status, decision_reason, batch_id, fencing_token
        FROM "EteAsyncOutbox"
        ORDER BY id
      `).all().map((row) => ({ ...row }));
      assert.deepEqual(rows, [
        {
          id: attemptingEntry.id,
          participant_id: '[ERASED]',
          purpose_scope: '[ERASED]',
          payload_ciphertext: '[ERASED]',
          state: 'BLOCKED_UNKNOWN',
          decision_status: 'BLOCKED_UNKNOWN',
          decision_reason: 'CONSENT_ERASED',
          batch_id: null,
          fencing_token: null,
        },
        {
          id: queuedEntry.id,
          participant_id: '[ERASED]',
          purpose_scope: '[ERASED]',
          payload_ciphertext: '[ERASED]',
          state: 'NOT_EXECUTED',
          decision_status: 'NOT_EXECUTED',
          decision_reason: 'CONSENT_ERASED',
          batch_id: null,
          fencing_token: null,
        },
      ]);
    } finally {
      inspect.close?.();
    }
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test('consent erasure works when the optional outbox tables were never created', () => {
  const fixture = createStoreFixture();
  const store = new EteConsentStore(fixture.path);
  try {
    const consent = grantConsent(store);
    const erased = store.erase(consent.id, { actorId: consent.participantId });
    assert.equal(erased.ok, true, erased.detail);
  } finally {
    store.close();
    rmSync(fixture.directory, { recursive: true, force: true });
  }
});
