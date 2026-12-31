import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

test('GET /v1/house/omi-soul-kernel projects the kernel and does not run it', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/house/omi-soul-kernel' });
    const body = response.json();
    assert.equal(response.statusCode, 200);
    assert.equal(body.success, true);
    assert.equal(body.id, 'omi.soul.universal.kernel');
    assert.equal(body.version, '6.0.0');
    assert.deepEqual(body.nodes, ['taproot', 'oceanicos', 'elion', 'kai', 'soul-ai', 'ete']);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
    assert.equal(body.nodeReads.length, 6);
    assert.equal(body.steps.find((step) => step.id === 'ingest')?.status, 'OBSERVED');
    assert.equal(body.steps.filter((step) => step.id !== 'ingest' && step.status === 'UNKNOWN').length, 4);
    assert.match(body.digest, /^[0-9a-f]{64}$/);

    const alias = await app.inject({ method: 'GET', url: '/api/v1/house/omi-soul-kernel' });
    assert.equal(alias.statusCode, 200);
    assert.equal(alias.json().digest, body.digest);
  } finally {
    await app.close();
  }
});
