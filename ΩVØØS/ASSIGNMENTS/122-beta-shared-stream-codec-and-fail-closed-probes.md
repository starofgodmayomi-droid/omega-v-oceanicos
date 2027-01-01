# ΩVØØS Order 122 — Shared SSE Stream Codec, Fail-Closed Probes & CLI LLM Inspection

- **Branch**: `agent/antigravity/p19-shared-stream-codec-and-fail-closed-probes`
- **Owner**: `Beta` + `Alpha` + `Gamma` (authorized cross-stack slice unifying web SSE parsing, VibeOS fail-closed probes, and CLI LLM health inspection)
- **Scope**:
  1. `apps/web/src/lib/stream-events.ts`, `apps/web/src/VibeOS.tsx`, `apps/web/src/components/PresenceBridgeModal.tsx`, `apps/web/src/components/RealityBrowserModal.tsx`: deduplicate `/v1/stream` SSE frame parsing across all three surfaces via one shared `summarizeHouseStreamEvent` module, and fail closed (`UNKNOWN`) cleanly when `VibeOS` probes for `/v1/llm/health`, `/v1/companion/voice`, or `/v1/mood` return non-OK or throw.
  2. `bin/oceanicos.mjs`: add non-mutating `house --llm [--json]` telemetry flag against `GET /v1/llm/health`.
  3. `apps/web/src/__tests__/dom/VibeOS.test.tsx`, `apps/web/src/__tests__/dom/RealityBrowserModal.test.tsx`, `tests/integration/oceanicos-house-cli.integration.test.ts`: cover fail-closed LLM probe reset, formatted Reality Browser SSE feed, and CLI `house --llm --json`.
- **Verification Gate**: `pnpm build`, `pnpm --recursive run typecheck`, integration + e2e + `pnpm test:web`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm format:check`.
