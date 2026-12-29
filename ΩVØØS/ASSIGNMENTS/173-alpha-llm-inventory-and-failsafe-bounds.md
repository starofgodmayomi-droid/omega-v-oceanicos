# Order 173 — Alpha: Fail-Closed LLM Inventory & Reality-Tool Control Bounds

- **Branch**: `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain**: **Alpha** (`apps/api/src/llm-health.ts`, `apps/api/src/reality-tools-route.ts`, `apps/api/src/__tests__/llm-health-and-reality-tools.test.mts`)

## Summary of Changes

1. **Fail-Closed Ollama Model Inventory (`apps/api/src/llm-health.ts`)**:
   - Fixed a fail-open bug where `inspectLlmHealth()` promoted `/v1/llm/health` to `200 VERIFIED` if Ollama root `/` responded `200` while `/api/tags` failed, timed out, or returned malformed JSON (`modelPresent === null`, only `modelPresent === false` was checked).
   - Now rejects `modelPresent === null` with `503 UNKNOWN` (`error: "MODEL_INVENTORY_UNAVAILABLE"`) and preserves `provider: 'ollama'`, `baseUrl`, and `model` metadata across root-probe failure responses.
2. **Circuit-Breaker & Failsafe Bounds (`apps/api/src/reality-tools-route.ts`)**:
   - `/v1/reality/tools/circuit-breaker` (`action: 'trip'`) and `/v1/reality/tools/failsafe` (`action: 'quarantine'`) previously returned `200 VERIFIED` as silent no-ops when `toolId` was missing/unregistered or when `action` was invalid.
   - Both endpoints now fail closed with `400 NOT_EXECUTED` (`INVALID_CIRCUIT_BREAKER_ACTION`, `INVALID_CIRCUIT_BREAKER_TOOL_ID`, `INVALID_FAILSAFE_ACTION`, `INVALID_FAILSAFE_TOOL_ID`).
3. **Unit & Route Regression Suite (`apps/api/src/__tests__/llm-health-and-reality-tools.test.mts`)**:
   - Tests `resolveConfiguredLlm`, `matchesOllamaModel`, `/api/tags` 500/bad-JSON/root-502 fail-closed paths, and invalid `circuit-breaker`/`failsafe` payloads.
