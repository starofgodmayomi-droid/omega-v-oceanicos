# Order 177 — Alpha Domain: Gateway HMAC Canonicalization & Webhook SSRF Bounds

- **Domain:** `alpha`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#256` (`kai_ledger.json`)
- **Doctrine:** `ATTEST, DON'T ASSERT` — cryptographic verification and outbound delivery fail closed on non-canonical inputs.

## Problem Fixed
1. In `@omega-v/gateway` (`packages/gateway/src/index.ts`), `verifySignedRequest` passed `signed.signature` directly to `Buffer.from(signed.signature, 'hex')`. Because Node stops hex decoding at the first non-hex character, appending trailing non-hex garbage (`<valid64Hex>ZZZ`) still yielded a 32-byte digest matching `expectedSig` and passed `crypto.timingSafeEqual`. Client IDs and nonces also lacked delimiter (`:`) and emptiness checks, replay nonces were tracked globally rather than per client, and audit buffers grew unbounded.
2. In `@omega-v/webhook` (`packages/webhook/src/index.ts`), `registerSubscription` accepted non-http(s) URLs (`file:`, `javascript:`), embedded credentials, and SSRF targets (`127.0.0.1`, `169.254.169.254`, `::1`, `metadata.google.internal`), silently coerced `maxRetries: 0` to `3` or permitted unbounded retry loops, accepted empty signing secrets, and lacked a `jest.config.cjs` needed to execute its unit suite cleanly.

## Changes Implemented
1. `packages/gateway/src/index.ts` & `packages/gateway/src/__tests__/gateway.test.ts`:
   - Enforced strict 64-hex signature validation (`/^[0-9a-f]{64}$/i`) before `Buffer.from(..., 'hex')`, failing closed as `SIGNATURE_MISMATCH`.
   - Validated `clientId` and `nonce` as bounded non-empty identifiers free of whitespace/delimiter characters (`:`), scoped replay nonces per client (`${clientId}\0${nonce}`), normalized `windowStart` expiry checks (`>=`), and bounded anomaly/decision/nonce buffers while tracking `totalAnomaliesDetected`.
2. `packages/webhook/src/index.ts`, `packages/webhook/jest.config.cjs`, & `packages/webhook/src/__tests__/webhook.test.ts`:
   - Enforced `http:`/`https:` scheme, non-credential URL, and SSRF host blocking in `validateWebhookUrl`, bounded integer `maxRetries` (`1..10`), non-empty subscription names/secrets/events, strict `sha256=<64hex>` verification, bounded delivery history, and runnable Jest config.
3. `tests/integration/gateway-and-webhook-security.integration.test.ts`:
   - Added Node integration regression coverage across both compiled packages.

## Verification Scope
- `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm --filter @omega-v/gateway test`, `pnpm --filter @omega-v/webhook test`, `node --experimental-strip-types --test ./tests/integration/gateway-and-webhook-security.integration.test.ts` plus Orders 171–176 suites, extra DOM suites, `validate-ecosystem-compressed.mjs`, `validate:skills`, `validate:docs`, `validate:ci`, `flow:water`, `compress:repo`, markdown link check, `pnpm validate:swarm`, `pnpm test:swarm-ledger`.
