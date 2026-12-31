# Assignment 108 — House Intelligence DeepSeek-Style Intent Routing & Ollama Latency Fix

- **Branch:** `agent/gemini/p10-house-intelligence-deepseek-flow`
- **Scope:**
  - `apps/api/src/invisible-computer.ts`: upgrade `composeLocalElionResponse` with intent-routed concise DeepSeek-style House Intelligence across greetings, mood/flow, DAV tensor math, Reality Browser web targets, AVRØ House / Belville continuity, tool dispatch, and general queries; add compact `LOCAL_OLLAMA_SYSTEM_PROMPT`, `180` token budget, and `45s` timeout for local Ollama CPU inference so `useExternalModel: true` completes reliably without aborting.
  - `tests/integration/execute-route.integration.test.ts`: test all House Intelligence routing branches and verified digests.
- **Verification Gate:** Recursive workspace build, `execute-route`, `reality-browser`, `mood_codex_api`, `full-stack-water`, `smoke-api.cjs`, validators, CodeQL, live `/v1/mood`, `/api/chat`, and live `:11434` Ollama + Reality Browser end-to-end execution.
