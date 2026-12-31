# `@oceanicos/paper-trading`

Deterministic, paper-only trading simulation. It exists so risk rules and the
receipt chain can be exercised without a broker, an exchange, a market data
feed, or an order that could leave the process.

`PAPER_TRADING_MODE` is `PAPER_ONLY` and `PAPER_TRADING_RULE_VERSION` is
`paper-trading.v1`: a receipt names the rule version that produced it, so a
changed rule cannot be read as the same evidence.

## What it does

`PaperTradingEngine` takes a `PaperTick` (bid, ask, timestamp, `fixture` or
`local-simulation` source, provenance id), an order intent, and a config
(`initialCash`, `maxPositionUnits`, `maxDailyLoss`, `stopLossBps`). Each cycle
returns an `EXECUTED` or `REJECTED` decision with the resulting state and a
`PaperReceipt` whose hash chains to the previous receipt.

`verifyPaperReceiptChain(receipts)` recomputes that chain and answers whether
it is intact. A broken chain is evidence of a gap, not of a trade.

## What it is not

- Not execution: nothing is sent to a broker, exchange, or network.
- Not market data: prices come from fixtures or a local simulation and are
  labelled with their source.
- Not performance evidence: a profitable paper run proves the rules ran, not
  that they would work with real fills, latency, fees, or liquidity.
- Not authority: the engine answers; it does not decide to trade.

## Build and test

```bash
pnpm --filter @oceanicos/paper-trading build
node --experimental-strip-types --test ./tests/integration/paper-trading.integration.test.ts
```

The integration suite is part of `pnpm test:e2e`; `pnpm test:paper-trading`
runs it alone.
