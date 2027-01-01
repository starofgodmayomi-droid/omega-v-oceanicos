# ΩVØØS Order 121 — Live Stream Reactivity & Honest Brain Telemetry

- **Branch**: `agent/antigravity/p18-live-stream-reactivity-and-brain-telemetry`
- **Owner**: `Alpha` + `Beta` + `Gamma` (authorized cross-stack slice bridging `/v1/llm/health`, `/v1/stream`, `VibeOS`, and `PresenceBridgeModal`)
- **Scope**:
  1. `apps/api/src/invisible-computer.ts` & `apps/api/src/execute-route.ts` & `apps/api/src/presence-bridge-route.ts`: track bounded `lastModelObservation`, verify Ollama `/api/tags` + `/api/ps` warm runner state in `GET /v1/llm/health`, and fail closed (`503 UNKNOWN`) if `/api/tags` reports the configured model is missing.
  2. `apps/web/src/components/PresenceBridgeModal.tsx` & `apps/web/src/VibeOS.tsx`: subscribe live UI pills (`Real-Time Stream`, `Water Formless`, `KAI Memory`, `House Body Sync`) and Proactive House Stream cards to `EXECUTE_CYCLE` / `PRESENCE_ACTION` events on `/v1/stream` without duplicated parsing logic.
  3. `tests/integration/execute-route.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`, `apps/web/src/__tests__/dom/VibeOS.test.tsx`: verify Ollama `/api/tags` + `/api/ps` + timeout telemetry and live `EXECUTE_CYCLE` SSE reactivity.
- **Verification Gate**: `pnpm build`, `pnpm --recursive run typecheck`, integration + e2e + `pnpm test:web`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm format:check`.
