import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PAPER_TRADING_MODE,
  PaperTradingEngine,
  verifyPaperReceiptChain,
} from '../../packages/paper-trading/src/index.ts';

const tick = (overrides: Record<string, unknown> = {}) => ({
  id: 'tick-1',
  symbol: 'TEST/USD',
  bid: 99,
  ask: 100,
  timestamp: '2026-12-11T16:00:00.000Z',
  source: 'fixture' as const,
  provenanceId: 'fixture:paper-1',
  ...overrides,
});

test('paper trading executes a bounded fill and verifies its receipt chain', () => {
  const engine = new PaperTradingEngine({
    initialCash: 1_000,
    maxPositionUnits: 10,
    maxDailyLoss: 100,
    stopLossBps: 100,
  });

  const bought = engine.process(tick(), {
    id: 'order-1',
    symbol: 'TEST/USD',
    side: 'BUY',
    quantity: 5,
    stopLossPrice: 98,
  });
  assert.equal(bought.decision, 'EXECUTED');
  assert.equal(bought.execution?.fillPrice, 100);
  assert.equal(bought.state.positionUnits, 5);
  assert.equal(bought.state.mode, PAPER_TRADING_MODE);

  const sold = engine.process(tick({ id: 'tick-2', bid: 102, ask: 103 }), {
    id: 'order-2',
    symbol: 'TEST/USD',
    side: 'SELL',
    quantity: 5,
    stopLossPrice: 104,
  });
  assert.equal(sold.decision, 'EXECUTED');
  assert.equal(sold.state.positionUnits, 0);
  assert.equal(sold.state.realizedPnl, 10);
  assert.equal(verifyPaperReceiptChain(engine.getReceipts()), true);
});

test('paper trading rejects missing risk distance and oversized positions without mutation', () => {
  const engine = new PaperTradingEngine({
    initialCash: 1_000,
    maxPositionUnits: 2,
    maxDailyLoss: 100,
    stopLossBps: 100,
  });

  const rejected = engine.process(tick(), {
    id: 'order-too-tight',
    symbol: 'TEST/USD',
    side: 'BUY',
    quantity: 1,
    stopLossPrice: 99.5,
  });
  assert.equal(rejected.decision, 'REJECTED');
  assert.equal(rejected.receipt.reason, 'STOP_LOSS_BELOW_REQUIRED_DISTANCE');
  assert.equal(rejected.state.positionUnits, 0);

  const tooLarge = engine.process(tick({ id: 'tick-2' }), {
    id: 'order-too-large',
    symbol: 'TEST/USD',
    side: 'BUY',
    quantity: 3,
    stopLossPrice: 98,
  });
  assert.equal(tooLarge.decision, 'REJECTED');
  assert.equal(tooLarge.receipt.reason, 'MAX_POSITION_LIMIT_REACHED');
  assert.equal(tooLarge.state.cash, 1_000);
  assert.equal(verifyPaperReceiptChain(engine.getReceipts()), true);
});

test('paper trading rejects a sell that would breach the daily loss limit', () => {
  const engine = new PaperTradingEngine({
    initialCash: 1_000,
    maxPositionUnits: 2,
    maxDailyLoss: 5,
    stopLossBps: 100,
  });
  engine.process(tick(), {
    id: 'order-buy',
    symbol: 'TEST/USD',
    side: 'BUY',
    quantity: 1,
    stopLossPrice: 98,
  });

  const rejected = engine.process(tick({ id: 'tick-loss', bid: 90, ask: 91 }), {
    id: 'order-loss',
    symbol: 'TEST/USD',
    side: 'SELL',
    quantity: 1,
    stopLossPrice: 92,
  });
  assert.equal(rejected.decision, 'REJECTED');
  assert.equal(rejected.receipt.reason, 'DAILY_LOSS_LIMIT_WOULD_BE_BREACHED');
  assert.equal(rejected.state.positionUnits, 1);
  assert.equal(verifyPaperReceiptChain(engine.getReceipts()), true);
});

test('paper trading rejects non-local input before any simulated execution', () => {
  const engine = new PaperTradingEngine({
    initialCash: 1_000,
    maxPositionUnits: 2,
    maxDailyLoss: 100,
    stopLossBps: 100,
  });
  assert.throws(
    () =>
      engine.process(
        tick({ source: 'broker' as never }),
        { id: 'order-1', symbol: 'TEST/USD', side: 'BUY', quantity: 1, stopLossPrice: 98 },
      ),
    /tick source must be fixture or local-simulation/,
  );
});

test('paper trading fails closed on invalid order sides, duplicate order replay, backwards ticks, and malformed receipt chains', () => {
  const engine = new PaperTradingEngine({
    initialCash: 1_000,
    maxPositionUnits: 10,
    maxDailyLoss: 100,
    stopLossBps: 100,
  });

  // Invalid side must throw instead of falling through to SELL cash-minting branch
  assert.throws(
    () =>
      engine.process(tick(), {
        id: 'order-bad-side',
        symbol: 'TEST/USD',
        side: 'SHORT' as never,
        quantity: 5,
        stopLossPrice: 110,
      }),
    /order side must be BUY or SELL/,
  );
  assert.equal(engine.getState().cash, 1_000);
  assert.equal(engine.getState().positionUnits, 0);

  // Valid order executes once; replaying the exact order ID must fail closed
  const bought = engine.process(tick({ id: 'tick-10', timestamp: '2026-12-11T16:05:00.000Z' }), {
    id: 'order-unique-1',
    symbol: 'TEST/USD',
    side: 'BUY',
    quantity: 2,
    stopLossPrice: 98,
  });
  assert.equal(bought.decision, 'EXECUTED');

  assert.throws(
    () =>
      engine.process(tick({ id: 'tick-11', timestamp: '2026-12-11T16:06:00.000Z' }), {
        id: 'order-unique-1',
        symbol: 'TEST/USD',
        side: 'BUY',
        quantity: 2,
        stopLossPrice: 98,
      }),
    /duplicate paper order id/,
  );

  // Backwards tick timestamp must fail closed
  assert.throws(
    () =>
      engine.process(tick({ id: 'tick-past', timestamp: '2026-12-11T16:00:00.000Z' }), {
        id: 'order-past',
        symbol: 'TEST/USD',
        side: 'SELL',
        quantity: 1,
        stopLossPrice: 104,
      }),
    /must not move backwards/,
  );

  // Malformed or extra-field receipt chains must fail closed
  const receipts = engine.getReceipts();
  assert.equal(verifyPaperReceiptChain(receipts), true);
  assert.equal(verifyPaperReceiptChain(null as never), false);
  assert.equal(verifyPaperReceiptChain([{ ...receipts[0], extra: true } as never]), false);
  assert.equal(verifyPaperReceiptChain([{ ...receipts[0], hash: 'not-hex' }]), false);
  assert.equal(verifyPaperReceiptChain([{ ...receipts[0], timestamp: 'invalid-date' }]), false);
});
