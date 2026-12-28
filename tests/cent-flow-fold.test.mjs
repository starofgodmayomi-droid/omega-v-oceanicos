import assert from 'node:assert/strict';
import test from 'node:test';
import { foldCentFlow } from '../packages/mini/src/cent-flow.ts';

const quiet = {
  equity: 1000,
  peakEquity: 1000,
  spreadPoints: 10,
  point: 0.01,
  bid: 2300,
  ask: 2300.1,
  deltaPoints: 0,
  buyCount: 0,
  sellCount: 0,
  totalLots: 0,
  netFloatingProfitUsc: 0,
  lastBuyPrice: 0,
  lastSellPrice: 0,
  secondsSinceReset: 30,
};

test('a drawdown at the admitted kill-switch proposes a flatten and sends nothing', () => {
  const fold = foldCentFlow({
    ...quiet,
    equity: 70,
    peakEquity: 100,
    totalLots: 0.02,
    execute: true,
  });
  assert.equal(fold.phase, 'ZERO');
  assert.equal(fold.proposal, 'FLATTEN');
  assert.equal(fold.status, 'UNKNOWN');
  assert.equal(fold.ordersSent, 0);
  assert.equal(fold.execution, 'NOT_EXECUTED');
  assert.equal(fold.brokerMutation, false);
  assert.equal(fold.requestedExecution, true);
  assert.match(fold.reason, /refused/);
});

test('a reached basket target flattens before a new wave entry', () => {
  const fold = foldCentFlow({
    ...quiet,
    totalLots: 0.02,
    netFloatingProfitUsc: 40,
    deltaPoints: 40,
  });
  assert.equal(fold.phase, 'RETURN');
  assert.equal(fold.proposal, 'FLATTEN');
  assert.equal(fold.ordersSent, 0);
});

test('cooldown, wide spread, a close grid, and the lot cap send nothing', () => {
  assert.equal(foldCentFlow({ ...quiet, secondsSinceReset: 2, deltaPoints: 40 }).phase, 'COOLDOWN');
  assert.equal(foldCentFlow({ ...quiet, spreadPoints: 40, deltaPoints: 40 }).phase, 'LIQUIDITY');
  assert.equal(
    foldCentFlow({
      ...quiet,
      deltaPoints: 40,
      buyCount: 1,
      lastBuyPrice: 2300.1,
      ask: 2300.2,
    }).proposal,
    'NONE',
  );
  const capped = foldCentFlow({ ...quiet, equity: 3_000_000, deltaPoints: 40 });
  assert.equal(capped.phase, 'VOLUME_CAP');
  assert.equal(capped.proposal, 'NONE');
  assert.equal(capped.ordersSent, 0);
});

test('a bullish and a bearish delta are proposals only', () => {
  const buy = foldCentFlow({ ...quiet, deltaPoints: 20 });
  assert.equal(buy.phase, 'DELTA_BUY');
  assert.equal(buy.proposal, 'BUY');
  assert.equal(buy.lot, 0.02);
  assert.equal(buy.status, 'UNKNOWN');
  assert.equal(buy.ordersSent, 0);
  const sell = foldCentFlow({ ...quiet, deltaPoints: -20 });
  assert.equal(sell.phase, 'DELTA_SELL');
  assert.equal(sell.proposal, 'SELL');
  assert.equal(sell.ordersSent, 0);
});

test('an unbounded snapshot stays unknown', () => {
  const fold = foldCentFlow({ ...quiet, point: 0 });
  assert.equal(fold.phase, 'INVALID');
  assert.equal(fold.status, 'UNKNOWN');
  assert.equal(fold.digest, null);
  assert.equal(fold.ordersSent, 0);
});
