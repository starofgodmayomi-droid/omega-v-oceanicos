import { createHash } from 'node:crypto';

export const PAPER_TRADING_MODE = 'PAPER_ONLY' as const;
export const PAPER_TRADING_RULE_VERSION = 'paper-trading.v1' as const;
const ZERO_HASH = '0'.repeat(64);

export type PaperSide = 'BUY' | 'SELL';
export type PaperDecision = 'EXECUTED' | 'REJECTED';
export type PaperInputSource = 'fixture' | 'local-simulation';

export interface PaperTick {
  readonly id: string;
  readonly symbol: string;
  readonly bid: number;
  readonly ask: number;
  readonly timestamp: string;
  readonly source: PaperInputSource;
  readonly provenanceId: string;
}

export interface PaperOrderIntent {
  readonly id: string;
  readonly symbol: string;
  readonly side: PaperSide;
  readonly quantity: number;
  readonly stopLossPrice: number;
}

export interface PaperTradingConfig {
  readonly initialCash: number;
  readonly maxPositionUnits: number;
  readonly maxDailyLoss: number;
  readonly stopLossBps: number;
}

export interface PaperTradingState {
  readonly cash: number;
  readonly positionUnits: number;
  readonly averageEntryPrice: number;
  readonly realizedPnl: number;
  readonly mode: typeof PAPER_TRADING_MODE;
}

export interface PaperExecution {
  readonly orderId: string;
  readonly symbol: string;
  readonly side: PaperSide;
  readonly quantity: number;
  readonly fillPrice: number;
  readonly timestamp: string;
  readonly mode: typeof PAPER_TRADING_MODE;
}

export interface PaperReceipt {
  readonly sequence: number;
  readonly ruleVersion: typeof PAPER_TRADING_RULE_VERSION;
  readonly mode: typeof PAPER_TRADING_MODE;
  readonly decision: PaperDecision;
  readonly reason: string;
  readonly orderId: string;
  readonly tickId: string;
  readonly timestamp: string;
  readonly previousHash: string;
  readonly hash: string;
}

export interface PaperCycleResult {
  readonly decision: PaperDecision;
  readonly state: PaperTradingState;
  readonly execution?: PaperExecution;
  readonly receipt: PaperReceipt;
}

function assertFinitePositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a finite positive number`);
  }
}

function hashReceipt(payload: Omit<PaperReceipt, 'hash'>): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function validateConfig(config: PaperTradingConfig): void {
  assertFinitePositive('initialCash', config.initialCash);
  assertFinitePositive('maxPositionUnits', config.maxPositionUnits);
  assertFinitePositive('maxDailyLoss', config.maxDailyLoss);
  assertFinitePositive('stopLossBps', config.stopLossBps);
  if (config.stopLossBps >= 10_000) {
    throw new Error('stopLossBps must be below 10000');
  }
}

function validateTick(tick: PaperTick): void {
  if (!tick.id.trim() || !tick.symbol.trim() || !tick.provenanceId.trim()) {
    throw new Error('tick id, symbol, and provenanceId are required');
  }
  if (!['fixture', 'local-simulation'].includes(tick.source)) {
    throw new Error('tick source must be fixture or local-simulation');
  }
  if (Number.isNaN(Date.parse(tick.timestamp))) {
    throw new Error('tick timestamp must be ISO-parseable');
  }
  assertFinitePositive('tick.bid', tick.bid);
  assertFinitePositive('tick.ask', tick.ask);
  if (tick.ask < tick.bid) {
    throw new Error('tick ask must be greater than or equal to bid');
  }
}

function validateIntent(intent: PaperOrderIntent): void {
  if (!intent.id.trim() || !intent.symbol.trim()) {
    throw new Error('order id and symbol are required');
  }
  assertFinitePositive('order quantity', intent.quantity);
  assertFinitePositive('stopLossPrice', intent.stopLossPrice);
}

export function verifyPaperReceiptChain(receipts: readonly PaperReceipt[]): boolean {
  let previousHash = ZERO_HASH;
  for (let index = 0; index < receipts.length; index += 1) {
    const receipt = receipts[index];
    if (
      receipt.sequence !== index ||
      receipt.previousHash !== previousHash ||
      receipt.mode !== PAPER_TRADING_MODE ||
      receipt.ruleVersion !== PAPER_TRADING_RULE_VERSION
    ) {
      return false;
    }
    const { hash, ...payload } = receipt;
    if (hashReceipt(payload) !== hash) return false;
    previousHash = receipt.hash;
  }
  return true;
}

export class PaperTradingEngine {
  private readonly config: PaperTradingConfig;
  private state: PaperTradingState;
  private receipts: PaperReceipt[] = [];

  public constructor(config: PaperTradingConfig) {
    validateConfig(config);
    this.config = { ...config };
    this.state = {
      cash: config.initialCash,
      positionUnits: 0,
      averageEntryPrice: 0,
      realizedPnl: 0,
      mode: PAPER_TRADING_MODE,
    };
  }

  public getState(): PaperTradingState {
    return { ...this.state };
  }

  public getReceipts(): readonly PaperReceipt[] {
    return this.receipts.map((receipt) => ({ ...receipt }));
  }

  public process(tick: PaperTick, intent: PaperOrderIntent): PaperCycleResult {
    validateTick(tick);
    validateIntent(intent);
    const fillPrice = intent.side === 'BUY' ? tick.ask : tick.bid;
    let rejection: string | null = null;

    if (tick.symbol !== intent.symbol) rejection = 'SYMBOL_MISMATCH';
    if (!rejection && this.state.realizedPnl <= -this.config.maxDailyLoss) {
      rejection = 'DAILY_LOSS_LIMIT_REACHED';
    }
    if (!rejection && intent.side === 'BUY' && this.state.positionUnits + intent.quantity > this.config.maxPositionUnits) {
      rejection = 'MAX_POSITION_LIMIT_REACHED';
    }
    if (!rejection && intent.side === 'BUY' && intent.quantity * fillPrice > this.state.cash) {
      rejection = 'INSUFFICIENT_PAPER_CASH';
    }
    if (!rejection && intent.side === 'SELL' && intent.quantity > this.state.positionUnits) {
      rejection = 'SELL_EXCEEDS_PAPER_POSITION';
    }
    if (!rejection && intent.side === 'BUY' && intent.stopLossPrice > fillPrice * (1 - this.config.stopLossBps / 10_000)) {
      rejection = 'STOP_LOSS_BELOW_REQUIRED_DISTANCE';
    }
    if (!rejection && intent.side === 'SELL' && intent.stopLossPrice < fillPrice * (1 + this.config.stopLossBps / 10_000)) {
      rejection = 'STOP_LOSS_ABOVE_REQUIRED_DISTANCE';
    }

    if (!rejection) {
      const nextRealizedPnl =
        intent.side === 'SELL'
          ? this.state.realizedPnl + (fillPrice - this.state.averageEntryPrice) * intent.quantity
          : this.state.realizedPnl;
      if (nextRealizedPnl < -this.config.maxDailyLoss) rejection = 'DAILY_LOSS_LIMIT_WOULD_BE_BREACHED';
    }

    let execution: PaperExecution | undefined;
    if (!rejection) {
      if (intent.side === 'BUY') {
        const nextUnits = this.state.positionUnits + intent.quantity;
        const nextAverage =
          (this.state.averageEntryPrice * this.state.positionUnits + fillPrice * intent.quantity) / nextUnits;
        this.state = {
          ...this.state,
          cash: this.state.cash - fillPrice * intent.quantity,
          positionUnits: nextUnits,
          averageEntryPrice: nextAverage,
        };
      } else {
        const nextUnits = this.state.positionUnits - intent.quantity;
        this.state = {
          ...this.state,
          cash: this.state.cash + fillPrice * intent.quantity,
          positionUnits: nextUnits,
          averageEntryPrice: nextUnits === 0 ? 0 : this.state.averageEntryPrice,
          realizedPnl: this.state.realizedPnl + (fillPrice - this.state.averageEntryPrice) * intent.quantity,
        };
      }
      execution = {
        orderId: intent.id,
        symbol: intent.symbol,
        side: intent.side,
        quantity: intent.quantity,
        fillPrice,
        timestamp: tick.timestamp,
        mode: PAPER_TRADING_MODE,
      };
    }

    const receiptPayload: Omit<PaperReceipt, 'hash'> = {
      sequence: this.receipts.length,
      ruleVersion: PAPER_TRADING_RULE_VERSION,
      mode: PAPER_TRADING_MODE,
      decision: rejection ? 'REJECTED' : 'EXECUTED',
      reason: rejection ?? 'PAPER_FILL_ADMITTED',
      orderId: intent.id,
      tickId: tick.id,
      timestamp: tick.timestamp,
      previousHash: this.receipts.at(-1)?.hash ?? ZERO_HASH,
    };
    const receipt: PaperReceipt = { ...receiptPayload, hash: hashReceipt(receiptPayload) };
    this.receipts.push(receipt);

    return {
      decision: receipt.decision,
      state: this.getState(),
      ...(execution ? { execution } : {}),
      receipt,
    };
  }
}
