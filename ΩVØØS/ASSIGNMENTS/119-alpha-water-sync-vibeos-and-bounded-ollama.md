# Assignment 119 — Hard Deadlines on Local Ollama / CLI & Live Water Formless Pill in VibeOS

- **Branch:** `agent/antigravity/p16-water-sync-vibeos-and-bounded-ollama`
- **Scope:**
  - `apps/api/src/invisible-computer.ts`: enforce hard `AbortController` + deadline race across `fetch()` and `response.json()` in `executeElion` (`OMEGA_LLM_TIMEOUT_MS` bounded 100..45000ms, default 25s local Ollama / 20s external).
  - `bin/oceanicos.mjs`: enforce bounded `AbortSignal.timeout` on `omegaRequest` (`40s` when `--ollama`, `20s` default) so CLI never stalls indefinitely.
  - `apps/web/src/VibeOS.tsx` & `apps/web/src/__tests__/dom/harness.tsx`: add read-only `waterSyncState` (`GET /v1/house/water-sync`) and `<StatusPill label="Water Formless" />` beside `House Body Sync` (preserving `UNKNOWN` offline/unprobed).
  - `tests/integration/execute-route.integration.test.ts`: verify stalled `fetch()` collapses to `UNKNOWN` within deadline without hanging.
- **Verification Gate:** `pnpm build`, `pnpm --recursive run typecheck`, `execute-route`, `presence-bridge`, `oceanicos-house-cli`, `pnpm test:web`, `pnpm validate:swarm`, CodeQL, and live 5-port runtime checks.
