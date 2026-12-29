# Order 179 — Alpha Domain: Pipeline DAG / Crypto Bounds & HTTP Route Validation

- **Domain:** `alpha`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#258` (`kai_ledger.json`)
- **Doctrine:** `ATTEST, DON'T ASSERT` — cyclic DAGs, non-canonical run signatures, and malformed pipeline payloads fail closed.

## Problem Fixed
1. In `@omega-v/pipeline` (`packages/pipeline/src/index.ts`), `executePipeline` did not fail closed on cyclic `dependsOn` graphs or unknown dependencies (`topologicalSort` silently appended remaining stages), lacked bounds on `parallelism` (`0`, negative, non-integer, or huge), `timeoutMs`, duplicate `stageId`s, and `[0, 1]` `THRESHOLD` gate fractions, left `this.runs` unbounded, and `verifyRunSignature` compared HMAC strings non-constant-time (`===`) without validating `0x<64hex>` format. Moreover, `packages/pipeline` lacked `jest.config.cjs`, preventing `pnpm --filter @omega-v/pipeline test` from running.
2. In `POST /v1/pipeline` (`apps/api/src/pipeline-route.ts`), array root bodies, array `compile` objects, non-array `workers`, and blank/non-string `workerId` / `changeId` values were silently coerced instead of rejected fail-closed (`400`).

## Changes Implemented
1. `packages/pipeline/src/index.ts`, `packages/pipeline/jest.config.cjs`, & `packages/pipeline/src/__tests__/pipeline.test.ts`:
   - Added `timingSafeSignatureMatch` (`/^0x[0-9a-f]{64}$/i` + `crypto.timingSafeEqual`) in `verifyRunSignature`.
   - Enforced DAG cycle rejection (`Cycle detected in pipeline stage dependencies`), unknown/self-dependency checks, unique `stageId`s, bounded integer `parallelism` (`1..64`), valid `GatePolicy` & `[0, 1]` threshold checks, bounded `this.runs` (`1,000`), and runnable Jest config.
2. `apps/api/src/pipeline-route.ts` & `apps/api/src/__tests__/pipeline-route-bounds.test.mts`:
   - Rejected array root payloads (`INVALID_PIPELINE_BODY`), array `compile` (`MISSING_COMPILE`), non-array `workers` (`INVALID_WORKER_REGISTRY`), and non-string/blank `workerId` & `changeId` (`INVALID_PIPELINE_IDENTIFIERS`).

## Verification Scope
- `pnpm build`, `pnpm lint`, `pnpm --filter @omega-v/pipeline test`, `pnpm --filter @omega-v/auth test`, `pnpm --filter @omega-v/gateway test`, `pnpm --filter @omega-v/webhook test`, `pnpm test`, Order 171–179 Node & DOM regression suites, `validate-ecosystem-compressed.mjs`, `validate:skills`, `validate:docs`, `validate:ci`, `flow:water`, `compress:repo`, markdown link check, `pnpm validate:swarm`, `pnpm test:swarm-ledger`.
