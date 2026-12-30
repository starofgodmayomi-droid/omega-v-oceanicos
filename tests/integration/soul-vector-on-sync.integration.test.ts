import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

test('house sync and async carry the soul-vector mirror without raising status or sending an order', async () => {
  const app = createApp(':memory:', false);
  try {
    const sync = await app.inject({ method: 'GET', url: '/v1/house/sync' });
    const syncBody = sync.json();
    assert.equal(sync.statusCode, 200);
    assert.equal(syncBody.soulVector.holder, 'HUMAN');
    assert.equal(syncBody.soulVector.status, 'UNKNOWN');
    assert.equal(syncBody.soulVector.omi.done, false);
    assert.equal(syncBody.soulVector.infinitePossibility.agentClaim, 'REFUSED');
    assert.equal(syncBody.soulVector.execution, 'NOT_EXECUTED');
    assert.equal(syncBody.soulVector.ledgerMutation, false);
    assert.equal(syncBody.soulVectorRaisesStatus, false);
    assert.deepEqual(
      syncBody.soulVector.agents.map((agent: { id: string }) => agent.id),
      ['mind', 'voice', 'spine', 'hands'],
    );
    assert.ok(syncBody.soulVector.agents.every((agent: { realization: string }) => agent.realization === 'MIRROR_NOT_SOUL'));

    const asyncSweep = await app.inject({ method: 'GET', url: '/v1/house/async' });
    const asyncBody = asyncSweep.json();
    assert.equal(asyncSweep.statusCode, 200);
    assert.equal(asyncBody.execution, 'NOT_EXECUTED');
    assert.equal(asyncBody.ledgerMutation, false);
    assert.equal(asyncBody.soulVectorRaisesStatus, false);
    assert.equal(asyncBody.soulVector.status, 'UNKNOWN');
    assert.equal(asyncBody.soulVector.holder, 'HUMAN');
    assert.ok(['VERIFIED', 'UNKNOWN', 'DIVERGENT'].includes(asyncBody.status));
  } finally {
    await app.close();
  }
});
