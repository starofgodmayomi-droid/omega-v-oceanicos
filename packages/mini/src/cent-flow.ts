import { createHash } from 'node:crypto';

/**
 * Δ + V + R + Ø as arithmetic over a caller-supplied snapshot.
 * The admitted expert constants are the law. This function does not read a
 * broker, and it never returns a sent order.
 */

export const CENT_FLOW_DEFAULTS = Object.freeze({
  maxSpreadPoints: 35,
  minDeltaPoints: 15,
  gridStepPoints: 50,
  maxOrdersPerSide: 10,
  compoundStepUsc: 500,
  baseLotUnit: 0.01,
  maxTotalLotsCap: 50,
  baseBasketTargetUsc: 15,
  maxDrawdownPercent: 25,
  cooldownSeconds: 5,
  minLot: 0.01,
  lotStep: 0.01,
});

export type CentFlowPhase =
  | 'ZERO'
  | 'RETURN'
  | 'COOLDOWN'
  | 'LIQUIDITY'
  | 'VOLUME_CAP'
  | 'DELTA_BUY'
  | 'DELTA_SELL'
  | 'HOLD'
  | 'INVALID';

export type CentFlowProposal = 'NONE' | 'FLATTEN' | 'BUY' | 'SELL';

export type CentFlowFold = {
  status: 'UNKNOWN';
  phase: CentFlowPhase;
  proposal: CentFlowProposal;
  lot: number | null;
  reason: string;
  requestedExecution: boolean;
  execution: 'NOT_EXECUTED';
  ordersSent: 0;
  brokerMutation: false;
  ledgerMutation: false;
  digest: string | null;
};

const idle = {
  status: 'UNKNOWN' as const,
  proposal: 'NONE' as const,
  lot: null,
  execution: 'NOT_EXECUTED' as const,
  ordersSent: 0 as const,
  brokerMutation: false as const,
  ledgerMutation: false as const,
};

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) ? value : null;

function digestOf(record: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(record), 'utf8').digest('hex');
}

/** Fold one snapshot. A request to send an order is recorded and refused. */
export function foldCentFlow(input: unknown): CentFlowFold {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ...idle,
      phase: 'INVALID',
      reason: 'A snapshot object is required. No broker was read.',
      requestedExecution: false,
      digest: null,
    };
  }
  const body = input as Record<string, unknown>;
  const requestedExecution = body.execute === true || body.sendOrder === true;
  const equity = finite(body.equity);
  const peakEquity = finite(body.peakEquity);
  const spreadPoints = finite(body.spreadPoints);
  const point = finite(body.point);
  const bid = finite(body.bid);
  const ask = finite(body.ask);
  const deltaPoints = finite(body.deltaPoints);
  const buyCount = whole(body.buyCount);
  const sellCount = whole(body.sellCount);
  const totalLots = finite(body.totalLots);
  const profit = finite(body.netFloatingProfitUsc);
  const lastBuy = finite(body.lastBuyPrice);
  const lastSell = finite(body.lastSellPrice);
  const sinceReset = finite(body.secondsSinceReset);
  const numbers = [
    equity,
    peakEquity,
    spreadPoints,
    point,
    bid,
    ask,
    deltaPoints,
    buyCount,
    sellCount,
    totalLots,
    profit,
    lastBuy,
    lastSell,
    sinceReset,
  ];
  if (
    numbers.some((value) => value === null) ||
    equity! < 0 ||
    peakEquity! < 0 ||
    point! <= 0 ||
    spreadPoints! < 0 ||
    totalLots! < 0 ||
    buyCount! < 0 ||
    sellCount! < 0 ||
    sinceReset! < 0
  ) {
    return {
      ...idle,
      phase: 'INVALID',
      reason: 'The snapshot is not a bounded record. No order was sent.',
      requestedExecution,
      digest: null,
    };
  }

  const law = CENT_FLOW_DEFAULTS;
  const drawdownPct = peakEquity! > 0 ? ((peakEquity! - equity!) / peakEquity!) * 100 : 0;
  let phase: CentFlowPhase = 'HOLD';
  let proposal: CentFlowProposal = 'NONE';
  let lot: number | null = null;
  let reason = 'No wave entry. This arithmetic is not a broker observation.';

  if (totalLots! > 0 && drawdownPct >= law.maxDrawdownPercent) {
    phase = 'ZERO';
    proposal = 'FLATTEN';
    reason = 'Drawdown from peak reached the admitted kill-switch. Flatten was not sent.';
  } else {
    const target = law.baseBasketTargetUsc * Math.max(1, totalLots! / law.baseLotUnit);
    if (totalLots! > 0 && profit! >= target) {
      phase = 'RETURN';
      proposal = 'FLATTEN';
      reason = 'Floating profit reached the admitted basket target. Flatten was not sent.';
    } else if (sinceReset! < law.cooldownSeconds) {
      phase = 'COOLDOWN';
      reason = 'Cooldown is still open. No new entry was sent.';
    } else if (spreadPoints! > law.maxSpreadPoints) {
      phase = 'LIQUIDITY';
      reason = 'Spread is wider than the admitted maximum. No new entry was sent.';
    } else {
      const raw = (equity! / law.compoundStepUsc) * law.baseLotUnit;
      const stepped = Math.floor(raw / law.lotStep) * law.lotStep;
      const nextLot = Math.max(law.minLot, Number(stepped.toFixed(8)));
      lot = nextLot;
      if (totalLots! + nextLot > law.maxTotalLotsCap) {
        phase = 'VOLUME_CAP';
        reason = 'The next lot would pass the admitted cap. No new entry was sent.';
      } else if (
        deltaPoints! >= law.minDeltaPoints &&
        buyCount! < law.maxOrdersPerSide &&
        (buyCount === 0 || Math.abs(ask! - lastBuy!) >= law.gridStepPoints * point!)
      ) {
        phase = 'DELTA_BUY';
        proposal = 'BUY';
        reason = 'Delta met the admitted minimum. The buy was not sent.';
      } else if (
        deltaPoints! <= -law.minDeltaPoints &&
        sellCount! < law.maxOrdersPerSide &&
        (sellCount === 0 || Math.abs(bid! - lastSell!) >= law.gridStepPoints * point!)
      ) {
        phase = 'DELTA_SELL';
        proposal = 'SELL';
        reason = 'Delta met the admitted minimum. The sell was not sent.';
      }
    }
  }

  const digest = digestOf({
    phase,
    proposal,
    lot,
    equity,
    peakEquity,
    spreadPoints,
    point,
    bid,
    ask,
    deltaPoints,
    buyCount,
    sellCount,
    totalLots,
    profit,
    lastBuy,
    lastSell,
    sinceReset,
  });
  return {
    status: 'UNKNOWN',
    phase,
    proposal,
    lot,
    reason: requestedExecution ? `${reason} The request to send an order was refused.` : reason,
    requestedExecution,
    execution: 'NOT_EXECUTED',
    ordersSent: 0,
    brokerMutation: false,
    ledgerMutation: false,
    digest,
  };
}
