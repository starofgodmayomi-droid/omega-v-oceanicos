import { createHash, timingSafeEqual } from 'node:crypto';

export const PAPER_TRADING_MODE = 'PAPER_ONLY' as const;
export const PAPER_TRADING_RULE_VERSION = 'paper-trading.v1' as const;
const ZERO_HASH = '0'.repeat(64);
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const RECEIPT_FIELDS = new Set([
  'sequence',
  'ruleVersion',
  'mode',
  'decision',
  'reason',
  'orderId',
  'tickId',
  'timestamp',
  'previousHash',
  'hash',
]);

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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function timingSafeStringEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

function assertFinitePositive(name: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a finite positive number`);
  }
}

function hashReceipt(payload: Omit<PaperReceipt, 'hash'>): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function validateConfig(config: PaperTradingConfig): void {
  if (!isPlainObject(config)) {
    throw new Error('paper trading config must be an object');
  }
  assertFinitePositive('initialCash', config.initialCash);
  assertFinitePositive('maxPositionUnits', config.maxPositionUnits);
  assertFinitePositive('maxDailyLoss', config.maxDailyLoss);
  assertFinitePositive('stopLossBps', config.stopLossBps);
  if (config.stopLossBps >= 10_000) {
    throw new Error('stopLossBps must be below 10000');
  }
}

function validateTick(tick: PaperTick): number {
  if (!isPlainObject(tick)) {
    throw new Error('paper tick must be an object');
  }
  if (!isNonEmptyString(tick.id) || !isNonEmptyString(tick.symbol) || !isNonEmptyString(tick.provenanceId)) {
    throw new Error('tick id, symbol, and provenanceId are required');
  }
  if (!['fixture', 'local-simulation'].includes(tick.source)) {
    throw new Error('tick source must be fixture or local-simulation');
  }
  const tickMs = typeof tick.timestamp === 'string' ? Date.parse(tick.timestamp) : Number.NaN;
  if (!Number.isFinite(tickMs)) {
    throw new Error('tick timestamp must be ISO-parseable');
  }
  assertFinitePositive('tick.bid', tick.bid);
  assertFinitePositive('tick.ask', tick.ask);
  if (tick.ask < tick.bid) {
    throw new Error('tick ask must be greater than or equal to bid');
  }
  return tickMs;
}

function validateIntent(intent: PaperOrderIntent): void {
  if (!isPlainObject(intent)) {
    throw new Error('paper order intent must be an object');
  }
  if (!isNonEmptyString(intent.id) || !isNonEmptyString(intent.symbol)) {
    throw new Error('order id and symbol are required');
  }
  if (intent.side !== 'BUY' && intent.side !== 'SELL') {
    throw new Error('order side must be BUY or SELL');
  }
  assertFinitePositive('order quantity', intent.quantity);
  assertFinitePositive('stopLossPrice', intent.stopLossPrice);
}

export function verifyPaperReceiptChain(receipts: readonly PaperReceipt[]): boolean {
  if (!Array.isArray(receipts)) return false;
  let previousHash = ZERO_HASH;
  for (let index = 0; index < receipts.length; index += 1) {
    const receipt = receipts[index];
    if (!isPlainObject(receipt)) return false;
    const keys = Object.keys(receipt);
    if (keys.length !== RECEIPT_FIELDS.size || keys.some((key) => !RECEIPT_FIELDS.has(key))) {
      return false;
    }
    if (
      receipt.sequence !== index ||
      receipt.mode !== PAPER_TRADING_MODE ||
      receipt.ruleVersion !== PAPER_TRADING_RULE_VERSION ||
      (receipt.decision !== 'EXECUTED' && receipt.decision !== 'REJECTED') ||
      !isNonEmptyString(receipt.reason) ||
      !isNonEmptyString(receipt.orderId) ||
      !isNonEmptyString(receipt.tickId) ||
      typeof receipt.timestamp !== 'string' ||
      !Number.isFinite(Date.parse(receipt.timestamp)) ||
      typeof receipt.previousHash !== 'string' ||
      typeof receipt.hash !== 'string' ||
      !SHA256_HEX_PATTERN.test(receipt.previousHash) ||
      !SHA256_HEX_PATTERN.test(receipt.hash)
    ) {
      return false;
    }
    if (!timingSafeStringEqual(receipt.previousHash, previousHash)) {
      return false;
    }
    const payload: Omit<PaperReceipt, 'hash'> = {
      sequence: receipt.sequence,
      ruleVersion: receipt.ruleVersion,
      mode: receipt.mode,
      decision: receipt.decision,
      reason: receipt.reason,
      orderId: receipt.orderId,
      tickId: receipt.tickId,
      timestamp: receipt.timestamp,
      previousHash: receipt.previousHash,
    };
    if (!timingSafeStringEqual(hashReceipt(payload), receipt.hash)) return false;
    previousHash = receipt.hash;
  }
  return true;
}

export class PaperTradingEngine {
  private readonly config: PaperTradingConfig;
  private state: PaperTradingState;
  private receipts: PaperReceipt[] = [];
  private readonly seenOrderIds = new Set<string>();
  private lastTickMs: number | null = null;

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
    const tickMs = validateTick(tick);
    validateIntent(intent);
    if (this.lastTickMs !== null && tickMs < this.lastTickMs) {
      throw new Error('tick timestamp must not move backwards');
    }
    const normalizedOrderId = intent.id.trim();
    if (this.seenOrderIds.has(normalizedOrderId)) {
      throw new Error('duplicate paper order id');
    }

    const fillPrice = intent.side === 'BUY' ? tick.ask : tick.bid;
    const notional = fillPrice * intent.quantity;
    if (!Number.isFinite(notional)) {
      throw new Error('order notional must be finite');
    }
    this.lastTickMs = tickMs;
    this.seenOrderIds.add(normalizedOrderId);

    let rejection: string | null = null;

    if (tick.symbol !== intent.symbol) rejection = 'SYMBOL_MISMATCH';
    if (!rejection && this.state.realizedPnl <= -this.config.maxDailyLoss) {
      rejection = 'DAILY_LOSS_LIMIT_REACHED';
    }
    if (!rejection && intent.side === 'BUY' && this.state.positionUnits + intent.quantity > this.config.maxPositionUnits) {
      rejection = 'MAX_POSITION_LIMIT_REACHED';
    }
    if (!rejection && intent.side === 'BUY' && notional > this.state.cash) {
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
      if (!Number.isFinite(nextRealizedPnl) || nextRealizedPnl < -this.config.maxDailyLoss) {
        rejection = 'DAILY_LOSS_LIMIT_WOULD_BE_BREACHED';
      }
    }

    let execution: PaperExecution | undefined;
    if (!rejection) {
      if (intent.side === 'BUY') {
        const nextUnits = this.state.positionUnits + intent.quantity;
        const nextCash = this.state.cash - notional;
        const nextAverage =
          (this.state.averageEntryPrice * this.state.positionUnits + notional) / nextUnits;
        this.state = {
          ...this.state,
          cash: nextCash,
          positionUnits: nextUnits,
          averageEntryPrice: nextAverage,
        };
      } else if (intent.side === 'SELL') {
        const nextUnits = this.state.positionUnits - intent.quantity;
        this.state = {
          ...this.state,
          cash: this.state.cash + notional,
          positionUnits: nextUnits,
          averageEntryPrice: nextUnits === 0 ? 0 : this.state.averageEntryPrice,
          realizedPnl: this.state.realizedPnl + (fillPrice - this.state.averageEntryPrice) * intent.quantity,
        };
      } else {
        throw new Error('order side must be BUY or SELL');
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
