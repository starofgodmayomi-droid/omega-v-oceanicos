# Assignment 139-alpha: Unwired Web Model Tests, Composer Single-Bubble Routing & Notion Observed Truth Alignment

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. `./apps/web/src/__tests__/globe-shell.test.ts` (9 tests) and `./apps/web/src/__tests__/whole-ecosystem-dashboard.test.ts` (5 tests) were passing under `node --experimental-strip-types --test`, yet excluded from `apps/web/jest.config.js` (`testMatch`) and root `package.json` `"test"` / `"test:e2e"`.
2. In `apps/web/src/VibeOS.tsx`, `send()` appended the user's typed intent and called `setVerifying(true)`, then routed to quick-action handlers (`runWholeHouseAsyncCheck`, `runOkunKernelCheck`, `runRealityCircuitBreakerCheck`, etc.) that invoked `beginQuickAction(...)`, appending a second duplicate `'user'` message bubble.
3. In `apps/api/src/notion-route.ts`, `NOTION_CANONICAL_ROLES` marked the external `Notion` workspace surface as `'VERIFIED'` statically even when `observationStore` held zero verified live Notion observations.

## Bounded Scope
1. Wire `./apps/web/src/__tests__/globe-shell.test.ts` and `./apps/web/src/__tests__/whole-ecosystem-dashboard.test.ts` into `package.json` `"test"` and `"test:e2e"`.
2. Update `beginQuickAction` and the composer-routed quick actions in `apps/web/src/VibeOS.tsx` (`fromComposer = false`) so button clicks keep their quick-action label while typed composer prompts never duplicate the user bubble or trip a stale `verifying` guard.
3. Update `apps/api/src/notion-route.ts` so `Notion` reports `'OBSERVED'` by default until `observationStore` records a verified live Notion observation.
4. Add regression tests in `apps/web/src/__tests__/dom/VibeOS.test.tsx` and `tests/integration/okun-evals-release-truth.integration.test.ts`, run full verification + `pnpm verify:full`, append Receipt `#199` to `kai_ledger.json`, commit + push, reload `:5000`, and verify live ports.
