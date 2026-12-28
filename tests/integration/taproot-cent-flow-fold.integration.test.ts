import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const snapshot = {
  equity: 1000,
  peakEquity: 1000,
  spreadPoints: 10,
  point: 0.01,
  bid: 2300,
  ask: 2300.1,
  deltaPoints: 20,
  buyCount: 0,
  sellCount: 0,
  totalLots: 0,
  netFloatingProfitUsc: 0,
  lastBuyPrice: 0,
  lastSellPrice: 0,
  secondsSinceReset: 30,
  execute: true,
};

test('POST /v1/taproot/cent-flow proposes a buy and sends no order', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/taproot/cent-flow',
      payload: snapshot,
    });
    const body = response.json();
    assert.equal(response.statusCode, 200);
    assert.equal(body.phase, 'DELTA_BUY');
    assert.equal(body.proposal, 'BUY');
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.ordersSent, 0);
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.brokerMutation, false);
    assert.equal(body.ledgerMutation, false);
    assert.equal(body.requestedExecution, true);
    assert.match(body.digest, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
  }
});
