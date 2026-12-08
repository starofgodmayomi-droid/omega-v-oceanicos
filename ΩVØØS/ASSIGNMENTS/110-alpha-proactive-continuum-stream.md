# Assignment 110 — Proactive Continuous House Stream & Finite Builder Run

- **Branch:** `agent/gemini/p10-proactive-continuum-stream`
- **Scope:**
  - `apps/api/src/index.ts`, `apps/api/src/route-contract.ts`, `apps/api/src/presence-bridge-route.ts`, `apps/api/src/reality-browser-route.ts`:
    - Unify `/v1/stream` with live secret-free House events (`PRESENCE_ACTION`, `VOICE_SYNTH`, `CONTINUUM_RUN`, `REALITY_BROWSE`, `REALITY_INTENT`) while preserving existing `TIP` and `BLOCK_MINTED` frames.
    - Add `POST /v1/presence/continuum-run` (+ `/api/v1/presence/continuum-run`) executing a finite 5-stage House continuum verification pass (`5 Ports -> DAV N=4/6/8 -> Ledger -> Voice Bridge -> House Intelligence`) with SHA-256 `runDigest` and optional `useExternalModel: true` Ollama inference.
  - `apps/web/src/components/PresenceBridgeModal.tsx` (+ `.css`), `apps/web/src/VibeOS.tsx`:
    - Connect `PresenceBridgeModal` to `/v1/stream` `EventSource` with a bounded live feed (`12` items), opt-in **10s Continuous Pulse** toggle (auto-stops on toggle-off/unmount), and **Run Continuum Pass** button.
    - Add `⚡ Presence AI` quick-action button alongside `🎙️ Voice Bridge (432Hz)` and continuous/proactive routing phrases in `VibeOS.tsx`.
  - `tests/integration/presence-bridge.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, `pnpm test:web`, integration suites (`presence-bridge`, `reality-browser`, `execute-route`, `api-route-contract`, `max_compress_stack`), `node scripts/smoke-api.cjs`, `pnpm validate:swarm`, CodeQL, and live 5-port checks.
