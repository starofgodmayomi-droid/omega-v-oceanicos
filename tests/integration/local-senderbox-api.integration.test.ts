import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

test('local senderbox API is bounded, idempotent, and never executes delivery', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-local-senderbox-api-'));
  const app = createApp(join(dir, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();

    const draft = {
      draftId: 'api-draft-1',
      recipientLabel: 'Local review only',
      subject: 'Bounded slice',
      body: 'This remains in the local senderbox.',
      createdAt: '2026-12-15T17:00:00.000Z',
    };
    const created = await app.inject({ method: 'POST', url: '/v1/senderbox/drafts', payload: draft });
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().draft.transport, 'LOCAL_ONLY');
    assert.equal(created.json().draft.delivery, 'NOT_EXECUTED');

    const repeated = await app.inject({ method: 'POST', url: '/v1/senderbox/drafts', payload: draft });
    assert.equal(repeated.statusCode, 200);
    assert.equal(repeated.json().status, 'IDEMPOTENT');
    assert.equal(repeated.json().draft.digest, created.json().draft.digest);

    const generatedTimestampDraft = {
      draftId: 'api-generated-time',
      recipientLabel: 'Local review only',
      body: 'The API preserves replay identity without a caller timestamp.',
    };
    const generatedFirst = await app.inject({
      method: 'POST',
      url: '/v1/senderbox/drafts',
      payload: generatedTimestampDraft,
    });
    const generatedRetry = await app.inject({
      method: 'POST',
      url: '/v1/senderbox/drafts',
      payload: generatedTimestampDraft,
    });
    assert.equal(generatedFirst.statusCode, 201);
    assert.equal(generatedRetry.statusCode, 200);
    assert.equal(generatedRetry.json().status, 'IDEMPOTENT');
    assert.equal(generatedRetry.json().draft.createdAt, generatedFirst.json().draft.createdAt);
    assert.equal(generatedRetry.json().draft.digest, generatedFirst.json().draft.digest);

    const conflict = await app.inject({
      method: 'POST',
      url: '/v1/senderbox/drafts',
      payload: { ...draft, body: 'A conflicting local body.' },
    });
    assert.equal(conflict.statusCode, 409);
    assert.equal(conflict.json().error, 'DRAFT_ID_CONFLICT');

    const read = await app.inject({ method: 'GET', url: '/v1/senderbox/drafts/api-draft-1' });
    assert.equal(read.statusCode, 200);
    assert.equal(read.json().draft.draftId, 'api-draft-1');

    const delivery = await app.inject({ method: 'GET', url: '/v1/senderbox/drafts/api-draft-1/delivery' });
    assert.equal(delivery.statusCode, 200);
    assert.deepEqual(delivery.json().delivery, {
      status: 'NOT_EXECUTED',
      transport: 'LOCAL_ONLY',
      draftId: 'api-draft-1',
      reason: 'NO_TRANSPORT_IMPLEMENTED',
    });

    const unknownDelivery = await app.inject({ method: 'GET', url: '/v1/senderbox/drafts/missing/delivery' });
    assert.equal(unknownDelivery.statusCode, 404);
    assert.equal(unknownDelivery.json().error, 'LOCAL_SENDERBOX_DRAFT_NOT_FOUND');

    const invalid = await app.inject({
      method: 'POST',
      url: '/v1/senderbox/drafts',
      payload: { draftId: 'Bad ID', recipientLabel: 'x', body: 'x', unexpected: true },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalid.json().error, 'INVALID_LOCAL_SENDERBOX_DRAFT_FIELDS');

    const list = await app.inject({ method: 'GET', url: '/v1/senderbox/drafts' });
    assert.equal(list.statusCode, 200);
    assert.equal(list.json().total, 2);
    assert.equal(list.json().persistence, 'IN_MEMORY_ONLY');
    assert.equal(list.json().drafts[0].transport, 'LOCAL_ONLY');

    for (let index = 3; index <= 64; index += 1) {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/senderbox/drafts',
        payload: { draftId: `api-draft-${index}`, recipientLabel: 'capacity', body: `body-${index}` },
      });
      assert.equal(response.statusCode, 201);
    }
    const capacity = await app.inject({
      method: 'POST',
      url: '/v1/senderbox/drafts',
      payload: { draftId: 'api-draft-65', recipientLabel: 'capacity', body: 'overflow' },
    });
    assert.equal(capacity.statusCode, 409);
    assert.equal(capacity.json().error, 'DRAFT_CAPACITY_REACHED');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
