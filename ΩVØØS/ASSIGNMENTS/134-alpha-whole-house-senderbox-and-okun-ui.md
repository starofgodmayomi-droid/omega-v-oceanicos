# Assignment 134-alpha: Whole House Senderbox Responder, Òkun.OS UI Surface & Live Synchronization

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Scope
1. Upgrade `composeLocalElionResponse` in `apps/api/src/invisible-computer.ts` so messages sent to `/chat`, `/api/chat`, `/execute`, or `/api/execute` asking what the whole House can do (`whole house`, `what ... house ... do`, `capabilities`, `senderbox`) or querying `okun` / `basin` / `olokun` / `x-approval-token` return a complete, truth-locked multi-port capability & verification matrix instead of a generic fallback.
2. Add `runOkunKernelCheck` (`🌊 Òkun.OS v14`) and `runWholeHouseMatrixCheck` (`🏠 Whole House Matrix`) quick actions in `apps/web/src/VibeOS.tsx` (backed by `/v1/okun/state`, `/v1/okun/execute`, `/v1/house/body`, `/v1/continuum/audit`, and `/v1/evals/status`) plus clean default mocks in `apps/web/src/__tests__/dom/harness.tsx`.
3. Add DOM tests in `apps/web/src/__tests__/dom/VibeOS.test.tsx` and API integration tests in `tests/integration/okun-evals-release-truth.integration.test.ts` covering whole-house `/chat` senderbox messages, `Òkun.OS v14` UI execution, and fail-closed `UNKNOWN`/`DIVERGENT` states.
4. Run full verification (`pnpm test`, `pnpm validate:swarm`, `pnpm verify:full`, `pnpm format:check`), append Receipt `#194`, commit + push, hot-restart `:5000`/`:3000` with the updated build, and run a live API/CLI senderbox verification check.
