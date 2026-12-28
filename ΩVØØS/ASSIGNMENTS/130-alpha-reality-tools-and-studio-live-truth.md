# Assignment 130-alpha: Reality Tools & Studio Modal Live Truth Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `IN_PROGRESS`

## Problem Observed
1. `apps/api/src/reality-tools-route.ts` hardcodes `status: 'VERIFIED'` for all 8 sovereign reality tools on both `GET /v1/reality/tools` and `GET /v1/reality/tools/status` without probing `:11434`, `:8088`, `kai_ledger.json`, `createTensorDav(8)`, or active circuit-breakers/quarantines, and triplicated `REGISTERED_REALITY_TOOLS`.
2. Tripped circuit breakers and failsafe quarantines on `/v1/reality/tools/circuit-breaker` and `/v1/reality/tools/failsafe` did not block `/v1/reality/dispatch`, `/v1/reality/orchestrate`, or `/v1/reality/pipeline/execute`.
3. `apps/web/src/components/StudioSettingsModal.tsx` displayed static `VERIFIED` badges on Local Ports Topology, Voice Calibration (`432/528/888 Hz`), and initial un-executed Image Synthesis (`asset-7a42b109c8e1`) before live probing or execution.

## Bounded Scope
1. Add shared `observeRealityToolStates(...)` and `findToolBlockReason(...)` in `apps/api/src/reality-tools-route.ts`, deduplicating `REGISTERED_REALITY_TOOLS`, probing runtime endpoints/`:8088`/`:11434`/ledger/DAV, and failing closed to `UNKNOWN`/`DIVERGENT`.
2. Wire `{ companionFetch, probeRuntime, ledgerPath }` into `registerRealityToolsRoutes` from `apps/api/src/index.ts`.
3. Wire `StudioSettingsModal.tsx` to probe `/api/v1/presence/state`, initialize pre-action states honestly as `NOT_EXECUTED`, display `VERIFIED`/`UNKNOWN`/`DIVERGENT` for Voice & Image synthesis, and forward selected `frequencyHz` & `organ` into pipeline/orchestrate calls.
4. Add DOM (`StudioSettingsModal.test.tsx`) + integration assertions, append Receipt `#189`, push branch, and verify live 5-port runtime.
