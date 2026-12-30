# ΩVØØS Order 123 — Unified Brain Health Module, Reality Browser Intent Broadcast & Presence LLM Telemetry

- **Branch**: `agent/antigravity/p20-unified-brain-health-and-presence-telemetry`
- **Owner**: `Alpha` + `Beta` + `Gamma` (authorized cross-stack slice unifying Brain telemetry across API routes, Reality Browser intent stream, and PresenceBridge UI)
- **Scope**:
  1. `apps/api/src/llm-health.ts`, `apps/api/src/execute-route.ts`, `apps/api/src/presence-bridge-route.ts`, `apps/api/src/reality-browser-route.ts`: extract shared `inspectLlmHealth()` + `extractOllamaModelNames()` helpers, enrich `:11434` port snapshot telemetry with `warm/cold runner` when live, and emit `EXECUTE_CYCLE` on `/v1/stream` when `/v1/reality/browser/intent` completes.
  2. `apps/web/src/components/PresenceBridgeModal.tsx`: fetch and display live `GET /v1/llm/health` telemetry (`Local Brain LLM telemetry`) beside the Ollama opt-in control and refresh it on `EXECUTE_CYCLE` / `PRESENCE_ACTION` / action completion.
  3. `tests/integration/execute-route.integration.test.ts` & `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`: verify shared `inspectLlmHealth()` behavior and live `Local Brain LLM telemetry` rendering & SSE refresh.
- **Verification Gate**: `pnpm build`, `pnpm --recursive run typecheck`, integration + e2e + `pnpm test:web`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm format:check`.
