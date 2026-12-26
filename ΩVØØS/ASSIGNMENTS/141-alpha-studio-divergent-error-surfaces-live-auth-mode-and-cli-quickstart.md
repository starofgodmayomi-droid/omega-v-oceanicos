# Assignment 141-alpha: Studio DIVERGENT/UNKNOWN Surface Propagation, Live Auth Mode & Presence CLI Quickstart Sync

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. In `apps/web/src/components/StudioSettingsModal.tsx`:
   - `handleFetchRealityStatus()` checked `if (data?.success && data?.dashboard)`, silently discarding `GET /v1/reality/tools/status` dashboards whenever `status === 'DIVERGENT'` (e.g., tripped circuit breaker or quarantined failsafe tool sets `success: false`), and swallowed HTTP/fetch errors.
   - `handleOrchestratePipeline()` and `handleExecuteLivePipeline()` discarded `data?.error` on `UNKNOWN` / `DIVERGENT` halts, hiding why a stage failed (offline port, tripped breaker, or diverged DAV checksum).
   - `Platform Settings` hardcoded `Auth Mode: local (Local-First Sovereign)` instead of reading live `studio.settings.authMode` from `GET /v1/studio/capabilities` (failing closed as `UNKNOWN (unprobed)` until observed).
2. `PresenceBridgeModal.tsx`'s `10-Minute Antigravity CLI Quickstart` omitted the live `--chat`, `--async`, `--okun`, and `sync` CLI commands added in Orders 137–138.

## Bounded Scope
1. Update `apps/web/src/components/StudioSettingsModal.tsx` to probe `GET /v1/studio/capabilities` alongside `/v1/presence/state` for live `authMode`, preserve `data.dashboard` on `DIVERGENT` tool status responses, and surface `error` / `UNKNOWN` states across Reality Status, Orchestration, Pipeline Execution, Circuit Breaker, and Failsafe handlers.
2. Sync the `10-Minute Antigravity CLI Quickstart` block in `apps/web/src/components/PresenceBridgeModal.tsx` with `--chat`, `--async`, `--okun`, and `sync`.
3. Add DOM regression tests in `apps/web/src/__tests__/dom/StudioSettingsModal.test.tsx` (covering `DIVERGENT` reality status dashboard rendering, orchestration/pipeline error preservation, and live `authMode` from `/v1/studio/capabilities`).
4. Run full verification (`pnpm typecheck`, `pnpm --filter api test`, `pnpm test`, `pnpm --filter web test`, `pnpm validate:*`, `pnpm format:check`), append Receipt `#201` to `kai_ledger.json`, run `pnpm verify:full`, commit + push, and verify live 5-port House runtime.
