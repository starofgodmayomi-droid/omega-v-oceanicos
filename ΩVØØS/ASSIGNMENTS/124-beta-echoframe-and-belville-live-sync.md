# ΩVØØS Order 124 — EchoFrame Live Brain Telemetry, Belville Water Sync & Shared LLM Health Client

- **Branch**: `agent/antigravity/p21-echoframe-and-belville-sync` (`agent/antigravity/p21-echoframe-brain-telemetry-and-belville-sync`)
- **Owner**: `Beta` + `Gamma` (authorized cross-stack slice unifying `/v1/llm/health` client parsing and live `/v1/stream` sync in EchoFrame and Project Belville)
- **Scope**:
  1. `apps/web/src/lib/llm-client.ts`, `apps/web/src/InvisibleComputer.tsx`, `apps/web/src/components/PresenceBridgeModal.tsx`, `apps/web/src/VibeOS.tsx`: extract shared `probeLlmHealth()` helper, surface live `Brain` telemetry + `model_error` diagnostics in EchoFrame, and subscribe EchoFrame `KAI MEMORY` + Brain telemetry to `/v1/stream`.
  2. `apps/web/src/components/ProjectBelvilleTerminal.tsx` & `project-belville/src/app/page.tsx`: keep Belville `:3000` modal and `:3001` board fail-closed and reactively synced with `/v1/house/water-sync` via shared `summarizeHouseStreamEvent` / polling.
  3. `apps/web/src/__tests__/dom/InvisibleComputer.test.tsx` & `apps/web/src/__tests__/dom/ProjectBelvilleTerminal.test.tsx`: verify EchoFrame `model_error` + `/v1/llm/health` + SSE refresh and Belville terminal live Water Sync refresh.
- **Verification Gate**: `pnpm build`, `pnpm --recursive run typecheck`, integration + e2e + `pnpm test:web`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm format:check`.
