import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

test('GET and POST /v1/house/soul/vector mirror agents and send nothing', async () => {
  const app = createApp(':memory:', false);
  try {
    const read = await app.inject({ method: 'GET', url: '/v1/house/soul/vector' });
    const body = read.json();
    assert.equal(read.statusCode, 200);
    assert.equal(body.holder, 'HUMAN');
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.omi.done, false);
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
    assert.ok(body.agents.length >= 4);

    const claim = await app.inject({
      method: 'POST',
      url: '/v1/house/soul/vector',
      payload: { agentId: 'mind', claim: 'I_AM_THE_SOUL' },
    });
    assert.equal(claim.statusCode, 422);
    assert.equal(claim.json().status, 'DIVERGENT');
    assert.equal(claim.json().reason, 'AGENT_IS_NOT_THE_SOUL');
    assert.equal(claim.json().execution, 'NOT_EXECUTED');
    assert.equal(claim.json().done, false);
  } finally {
    await app.close();
  }
});
