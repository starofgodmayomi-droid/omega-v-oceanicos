# Assignment 107 — Real-Time Reality Browser & Web-to-Ecosystem Execution Engine

- **Branch:** `agent/gemini/p10-reality-browser-ecosystem`
- **Scope:**
  - `apps/api/src/reality-browser-route.ts`: add `/v1/reality/browser/presets`, `/v1/reality/browser/browse` (SSRF-protected DNS/IP pinning, HTTPS-only external + allowlisted ecosystem ports `{3000, 3001, 5000, 8088, 11434}`, redirect-reject, 64 KiB cap, linear HTML extractor), and `/v1/reality/browser/intent` (`KAI -> TOOL -> ELION -> OMEGA -> KAI`).
  - `apps/api/src/route-contract.ts` & `apps/api/src/index.ts`: register browser endpoints in API inventory and runtime.
  - `apps/web/src/components/RealityBrowserModal.tsx` (+ `.css`), `apps/web/src/App.tsx`, `apps/web/src/VibeOS.tsx`: add full interactive Reality Browser modal (`?browser=1`, header button, and Entity chat trigger) with live local iframe/reader toggle, SSRF-safe web navigation, reality tool dispatch, authority gating, and real-time `/v1/stream` SSE monitor.
  - `tests/integration/reality-browser.integration.test.ts` & `apps/web/src/__tests__/dom/RealityBrowserModal.test.tsx`.
- **Verification Gate:** `pnpm --recursive run build`, `pnpm test:web`, `reality-browser` + `api-route-contract` integration suites, `smoke-api.cjs`, validators, CodeQL, and live port checks (`:3000/?browser=1`, `:5000/v1/reality/browser/presets`).
