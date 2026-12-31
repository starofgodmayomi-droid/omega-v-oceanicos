# Order 181 — Alpha Domain: Paper Trading Side Bypass, Replay & Receipt Chain Bounds

- **Domain:** `alpha`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#260` (`kai_ledger.json`)
- **Doctrine:** `ATTEST, DON'T ASSERT` — risk gates, order sides, timestamps, and receipt chains fail closed without unvalidated fallbacks.

## Problem Fixed
In `@oceanicos/paper-trading` (`packages/paper-trading/src/index.ts`):
1. `validateIntent` omitted runtime validation of `intent.side` (`'BUY' | 'SELL'`). Passing any other side value bypassed all `BUY` and `SELL` risk checks (`SELL_EXCEEDS_PAPER_POSITION`, `STOP_LOSS_ABOVE_REQUIRED_DISTANCE`, `DAILY_LOSS_LIMIT_WOULD_BE_BREACHED`) and entered the `else` execution branch, minting unbacked paper cash and driving `positionUnits` negative.
2. `process()` allowed duplicate `intent.id` replay and backwards `tick.timestamp` regression, and lacked plain-object / string-type guards in `validateConfig`, `validateTick`, and `validateIntent`.
3. `verifyPaperReceiptChain` lacked array/object/field validation and timing-safe exact hash/previousHash comparisons.

## Changes Implemented
1. `packages/paper-trading/src/index.ts`:
   - Enforced strict `'BUY' | 'SELL'` side validation in both `validateIntent` and `process()`, finite notional bounds, duplicate `orderId` rejection, and monotonic tick timestamp enforcement (`tickMs >= lastTickMs`).
   - Added plain-object and non-empty string validation in `validateConfig`, `validateTick`, and `validateIntent`.
   - Hardened `verifyPaperReceiptChain` with exact key-set checking, ISO timestamp validation, 64-hex digest checks, and `crypto.timingSafeEqual` hash/chain verification.
2. `tests/integration/paper-trading.integration.test.ts`:
   - Added regression tests covering invalid `side`, duplicate order replay, backwards tick timestamps, and tampered/extra-field receipt chains.

## Verification Scope
- Scoped `node --experimental-strip-types --test ./tests/integration/paper-trading.integration.test.ts`, `pnpm build`, `pnpm lint`, `pnpm test`, `@omega-v/pipeline`, `@omega-v/auth`, `@omega-v/gateway`, `@omega-v/webhook`, Order 171–180 suites, `validate-ecosystem-compressed.mjs`, `validate:skills`, `validate:docs`, `validate:ci`, `flow:water`, `compress:repo`, markdown link check, `pnpm validate:swarm`, `pnpm test:swarm-ledger`.
