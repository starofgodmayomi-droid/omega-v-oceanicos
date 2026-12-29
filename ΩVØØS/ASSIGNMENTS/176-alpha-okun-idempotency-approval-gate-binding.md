# Order 176 — Alpha Domain: Okun Execution Idempotency & Approval Gate Binding

- **Domain:** `alpha`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#255` (`kai_ledger.json`)
- **Doctrine:** `ATTEST, DON'T ASSERT` — failure to prove fails closed (`DIVERGENT` / `NOT_EXECUTED`).

## Problem Fixed
In `POST /v1/okun/execute` (`apps/api/src/okun-os-route.ts`), idempotency hashing previously bound only `approvalProvided: Boolean(providedApprovalToken?.trim())` instead of a cryptographic digest of the presented approval credential. Any caller who knew or guessed an existing `Idempotency-Key` from an authorized `VERIFIED` execution and supplied any dummy `x-approval-token` obtained the cached `VERIFIED` replay without holding the approval token. In addition, stale server tokens were replayed without re-verifying current `OCEANIC_APPROVAL_TOKEN` alignment, duplicate header arrays were silently coerced away, and non-boolean `externalMutation` values coerced silently to `false`.

## Changes Implemented
1. `apps/api/src/okun-os-route.ts`:
   - Bound `requestHash` to `approvalTokenDigest` (SHA-256 of the trimmed token, `null` when absent), so mismatched or missing credentials return `409 IDEMPOTENCY_CONFLICT` (`DIVERGENT`).
   - Re-verified current approval token alignment via constant-time `timingSafeEqual` on `approvalRequired && status === 'VERIFIED'` idempotency replays, returning `403 APPROVAL_TOKEN_STALE` (`NOT_EXECUTED`) if rotated or unset.
   - Added fail-closed guards for corrupt stored idempotency rows (`500 IDEMPOTENCY_CORRUPT`), duplicate `idempotency-key` / `x-approval-token` header arrays (`400`), non-boolean `externalMutation` (`400 INVALID_EXTERNAL_MUTATION`), array `query.intent` on `/v1/okun/compress` (`400 INVALID_OKUN_QUERY`), and `503` status when `compressOkunWaterAndOil` yields `DIVERGENT`.
2. `apps/api/src/__tests__/okun-idempotency-gate.test.mts`:
   - Added focused HTTP regression coverage for forged-token replay prevention, token rotation staleness, header-array rejection, boolean type enforcement, and `/v1/okun/compress` query/status boundaries.

## Verification Scope
- `pnpm build` (rebuilds `apps/api/dist` and workspace packages)
- `pnpm lint`
- `pnpm test` + explicit Order 171–176 suites (`node --experimental-strip-types --test apps/api/src/__tests__/okun-idempotency-gate.test.mts`, `apps/api/src/__tests__/llm-health-and-reality-tools.test.mts`, `tests/integration/okun-evals-release-truth.integration.test.ts`, `tests/integration/ecosystem-body-compressed.integration.test.ts`, `tests/integration/coordination-activation.integration.test.ts`, Vitest DOM extra suites)
- `node scripts/validate-ecosystem-compressed.mjs`, `pnpm validate:skills`, `pnpm validate:docs`, `pnpm validate:ci`, `pnpm flow:water`, `pnpm compress:repo`, repo-wide markdown link validation, `pnpm validate:swarm`, `pnpm test:swarm-ledger`, `git diff --check`.
