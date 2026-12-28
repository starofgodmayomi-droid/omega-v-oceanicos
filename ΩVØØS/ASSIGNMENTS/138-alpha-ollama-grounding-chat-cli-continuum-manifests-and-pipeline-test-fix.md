# Assignment 138-alpha: Grounded Ollama Prompt, Terminal `--chat` Mode, Live Continuum Manifests & Pipeline Test Fix

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. Live `POST /chat` with `useExternalModel: true` (`qwen2.5:0.5b` on `:11434`) hit `MODEL_TIMEOUT_25000MS` on cold load and hallucinated port names because `LOCAL_OLLAMA_SYSTEM_PROMPT` in `apps/api/src/invisible-computer.ts` lacked grounded 5-port and DAV invariant facts.
2. Submitting `"hypercube"` / `"inspect tensor"` in `apps/web/src/VibeOS.tsx` invoked `runHypercubeInspection()` after `setVerifying(true)` without calling `setVerifying(false)`, leaving the composer disabled.
3. `apps/api/src/continuum-audit-route.ts` hardcoded Layer 9 `Automated Evals & Continuous Flywheel` target text instead of reading `readWorkspaceEvalManifestCounts()`.
4. `bin/oceanicos.mjs` lacked a `house --chat` mode for direct `POST /chat` KAI->ELION->OMEGA messaging from the terminal.
5. `tests/integration/reality-pipeline-stream.test.ts` imported `apps/api/src/reality-tools-route.ts` instead of `apps/api/dist/reality-tools-route.js`, failing under `node --experimental-strip-types --test`, and both it and `navigator_contract.integration.test.ts` were unwired from root `package.json`.

## Bounded Scope
1. Ground `LOCAL_OLLAMA_SYSTEM_PROMPT` with exact House ports/invariants and raise default `OLLAMA_TIMEOUT_MS` to `40_000` in `apps/api/src/invisible-computer.ts`.
2. Add `house --chat` (`--ollama`, `--json`) support to `bin/oceanicos.mjs`.
3. Wire `readWorkspaceEvalManifestCounts()` into Layer 9 of `apps/api/src/continuum-audit-route.ts`.
4. Fix `setVerifying(false)` in `runHypercubeInspection()` in `apps/web/src/VibeOS.tsx`.
5. Fix `tests/integration/reality-pipeline-stream.test.ts` dist import, wire it + `navigator_contract.integration.test.ts` into `package.json` `test`/`test:e2e`, and add regression tests across `api.chat-route.test.ts`, `okun-evals-release-truth.integration.test.ts`, `oceanicos-house-cli.integration.test.ts`, and `VibeOS.test.tsx`.
6. Verify full test suites + totality gate, append Receipt `#198` to `kai_ledger.json`, commit + push, reload `:5000` API, and verify live OS messaging across all 5 ports.
