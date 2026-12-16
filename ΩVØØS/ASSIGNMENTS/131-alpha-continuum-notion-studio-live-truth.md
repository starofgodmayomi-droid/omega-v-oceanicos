# Assignment 131-alpha: Continuum Audit/Activation, Notion & Studio Integrity Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `IN_PROGRESS`

## Problem Observed
1. `apps/api/src/continuum-activation-route.ts` and `apps/api/src/continuum-audit-route.ts` hardcoded `status: 'VERIFIED'` for `:3000` (`Ω`) and offline `:11434`/`:8088` inference/streaming layers even when local endpoints are offline/unprobed, and could not receive injectable `{ probeRuntime, probeUrl, ledgerPath }` test options.
2. `apps/api/src/notion-route.ts` called `observationStore.verifyIntegrity()` (returns `boolean`) but never checked `integrity === false`, returning `status: 'VERIFIED'` and `eventLogVerified: true` even when the local connector journal was tampered/corrupt.
3. `apps/api/src/studio-route.ts` hardcoded `status: 'VERIFIED'` and `settings.authMode: 'local'` on `GET /v1/studio/capabilities`, accepted out-of-bounds `frequencyHz` or KAI-blocked scam prompts on `POST /v1/studio/synthesize`, and `StudioSettingsModal.tsx` silently ignored non-`success` (`DIVERGENT`) synthesis/orchestrate/pipeline responses.

## Bounded Scope
1. Add injectable `{ probeRuntime, probeUrl, ledgerPath }` options to `continuum-activation-route.ts` & `continuum-audit-route.ts`, probe `:3000` alongside `:8088` & `:11434`, report offline layers/organs honestly as `'UNKNOWN'`/`'OBSERVED'`, and surface `verifiedLayers` alongside `activeLayers` without breaking existing SAOS/smoke contracts.
2. Enforce fail-closed `integrity === false` checks in both `GET /v1/notion/unification` and `POST /v1/notion/schema-sync` (`status: 'DIVERGENT'`, `success: false`, `eventLogVerified: false`).
3. Gate `studio-route.ts` capabilities (`portsStatus`, actual `authMode`) and `POST /v1/studio/synthesize` (`110..963 Hz` bounds + `scanIntent` + `DAV N=8`), plus surface `DIVERGENT`/`UNKNOWN` states in `StudioSettingsModal.tsx`.
4. Add unit/integration/DOM tests in `tests/integration/api-route-contract.integration.test.ts` and `apps/web/src/__tests__/dom/StudioSettingsModal.test.tsx`, append Receipt `#190`, push branch, and verify live 5-port runtime.
