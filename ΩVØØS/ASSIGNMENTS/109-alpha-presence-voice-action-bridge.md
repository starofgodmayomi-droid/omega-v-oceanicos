# Assignment 109 — Unified House Presence AI, Voice Bridge & Bounded Action Engine

- **Branch:** `agent/gemini/p10-presence-voice-action-bridge`
- **Scope:**
  - `apps/api/src/presence-bridge-route.ts`: add unified Presence AI, Voice Bridge acoustic organ synthesis, and bounded House Action execution routes:
    - `GET /v1/presence/state` (+ `/api/v1/presence/state`): live 5-port runtime observation (`:3000`, `:3001`, `:5000`, `:8088`, `:11434`), DAV `N=4/6/8` invariant checks, ledger summary, Voice Bridge organs (`432 Hz`, `528 Hz`, `639 Hz`, `741 Hz`), and bounded action catalogue.
    - `POST /v1/presence/voice-synth` (+ `/api/v1/presence/voice-synth`): organ harmonic voice synthesis via `:8088/voice/synthesize` with honest Web Audio fallback metadata when offline and SHA-256 receipt.
    - `POST /v1/presence/bridge` (+ `/api/v1/presence/bridge`): unified Presence AI + Voice Bridge + bounded House Action dispatcher (`observe-all-ports`, `dav-tensor-verify`, `voice-resonance-sync`, `continuum-convergence`, `create-mood-proposal`, `reality-browser-handoff`, `autonomous-house-dispatch`, `presence-converse`) through `KAI -> ELION -> OMEGA -> KAI`.
  - `apps/api/src/route-contract.ts` & `apps/api/src/index.ts`: register Presence AI routes in `API_ROUTE_INVENTORY` and runtime app.
  - `apps/web/src/components/PresenceBridgeModal.tsx` (+ `.css`), `apps/web/src/App.tsx`, `apps/web/src/VibeOS.tsx`: add interactive Presence AI & Voice Bridge panel (`?presence=1`, `⚡ Presence AI` header button, Entity chat routing) with live 5-port pulse, Web Speech mic/read-aloud controls, organ harmonic synth (`432-741 Hz`), bounded action execution, and one-click `🌐 Reality Browser` handoff.
  - `tests/integration/presence-bridge.integration.test.ts` & `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`.
- **Verification Gate:** `pnpm --recursive run build`, `pnpm test:web`, `presence-bridge`, `execute-route`, `reality-browser`, `api-route-contract`, `smoke-api.cjs`, `pnpm validate:swarm`, CodeQL scan, and live verification across all 5 running ports.
