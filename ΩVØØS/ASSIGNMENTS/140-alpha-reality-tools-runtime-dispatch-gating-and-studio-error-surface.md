# Assignment 140-alpha: Fail-Closed Runtime Gating for Reality Dispatch/Orchestrate/Pipeline & Studio UI Error Surface

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. In `apps/api/src/reality-tools-route.ts`, `GET /v1/reality/tools` and `/v1/reality/tools/status` probed `:11434` and `:8088` via `probeRuntime()`, whereas `POST /v1/reality/dispatch`, `POST /v1/reality/orchestrate`, and `POST /v1/reality/pipeline/execute` never checked `probeRuntime()` (allowing `tool-ollama-neural` or `tool-voice-acoustic` to claim `VERIFIED` while offline), and `/v1/reality/dispatch` & `/v1/reality/orchestrate` skipped `tool-dav-tensor-validator` checksum validation (`N=8`, `57344`).
2. In `apps/web/src/components/StudioSettingsModal.tsx`, `handleDispatchTool()` discarded failure payloads (`setDispatchState({ loading: false })`), hiding `UNKNOWN` / `DIVERGENT` dispatch errors in the Tools tab.

## Bounded Scope
1. Extract shared `probeStageRuntimeFailure(toolId, params, probes)` helper in `apps/api/src/reality-tools-route.ts` and enforce it across `POST /v1/reality/dispatch`, `POST /v1/reality/orchestrate`, and `POST /v1/reality/pipeline/execute`.
2. Preserve failed dispatch status, error reason, and partial evidence hash in `StudioSettingsModal.tsx` (`handleDispatchTool` + `.canvas-meta` status display).
3. Add backend fail-closed offline/divergent-DAV assertions in `tests/integration/presence-bridge.integration.test.ts` and DOM test in `apps/web/src/__tests__/dom/StudioSettingsModal.test.tsx`.
4. Verify full test suite (`pnpm typecheck`, `pnpm test`, `pnpm --filter web test`, validators, `pnpm verify:full`), append Milestone Receipt `#200` to `kai_ledger.json`, commit + push, reload `:5000`, and verify live 5-port runtime.
