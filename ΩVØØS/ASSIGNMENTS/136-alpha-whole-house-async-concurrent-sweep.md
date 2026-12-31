# Assignment 136-alpha: Whole House Async Concurrent Sweep (`GET /v1/house/async` & `Promise.allSettled` UI Mesh)

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. `apps/web/src/VibeOS.tsx` ran 16 independent health and organ fetches sequentially (`await` after `await`) inside `useEffect`'s `probe()`, creating a serial startup/polling waterfall.
2. `POST /v1/presence/continuum-run` in `apps/api/src/presence-bridge-route.ts` awaited `collectHousePresenceSnapshot` before `fetchVerifiedCompanionVoice`, and no dedicated concurrent Whole House Async sweep endpoint existed across ports, companion voice, evals, dependency scanner, and `Òkun.OS v14`.

## Bounded Scope
1. Add `GET /v1/house/async` (and `/api/v1/house/async` alias in `apps/api/src/route-contract.ts` and `apps/api/src/presence-bridge-route.ts`) running all subsystems concurrently with `Promise.allSettled`, measuring per-task `elapsedMs` and overall `wallClockMs`, folding `SingleHouseBody` + `BrainMindSoulWaterSync`, emitting `HOUSE_ASYNC_SWEEP` over `/v1/stream`, and failing closed on offline/rejected probes; parallelize `continuumRunHandler` port + companion probes.
2. Refactor `VibeOS.tsx`'s `probe()` loop from 16 serial awaits into `Promise.allSettled` parallel execution, add `⚡ Whole House Async` quick action + `"whole house async"` senderbox routing, register `'HOUSE_ASYNC_SWEEP'` in `apps/web/src/lib/stream-events.ts`, and wire mock/tests in `apps/web/src/__tests__/dom/harness.tsx` and `VibeOS.test.tsx`.
3. Add online, offline, and rejected-probe async integration tests in `tests/integration/okun-evals-release-truth.integration.test.ts`.
4. Run full verification (`pnpm test`, `pnpm typecheck`, `pnpm validate:swarm`, `pnpm format:check`, `pnpm verify:full`), append Receipt `#196`, commit + push, restart `:5000` API, and verify live ports & endpoints.
