# Order 175 — Beta: Obsidian Mirror-Water Ultra-Sync/Async GenUI Surface

- **Branch**: `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain**: **Beta** (`apps/web/src/`, `docs/ULTRA_FRONTIER_UI.md`)

## Summary of Changes

1. **Dual-Clock Sync/Async Hook (`apps/web/src/lib/useOceanicosSyncAsync.ts`)**:
   - Polls `/v1/house/body`, `/v1/house/async`, and `/v1/omega/workers` via `requestProbeEnvelope` (`probe-response.ts`) and `fetchHouseAsyncSnapshot` (`house-async-spine.ts`), reading real server `limbs[]` (`api:5000`, `web:3000`, `belville:3001`, `voice:8088`, `ollama:11434`), keeping offline limbs `UNKNOWN`.
   - Subscribes to `/v1/stream` SSE events, verifies DAV `N=4|6|8` tensors via `/tensor/:n`, dispatches queries through `/execute` (`KAI -> ELION -> OMEGA -> KAI`) with opt-in `useExternalModel` (`:11434`), and pauses `@mcp` mutations at the Human Consent Gate (`STAGED_ONLY`) unless `FLIP_SWITCH` veto is locked (`DIVERGENT` / `503`).
2. **Declarative GenUI & Obsidian Surface (`apps/web/src/components/FrontierGenUIRenderer.tsx`, `FrontierObsidianSurface.tsx`, `FrontierObsidianSurface.css`, `main.tsx`)**:
   - Adds `<SovereignVetoBar />`, `<GenUIRenderer />` (`ConsentGateCard`, `DavHypercube4D`, `WorkerSwarmGraph`, `AttestationReceipt` drawer), and `<GloberOmnibox />` (`Cmd+K`, `/dav`, `/house`, `/belville`, `/browser`, `@mcp` pills, `432Hz` voice bridge) at `/?frontier=1` and `/frontier` without altering `App.tsx`, `App.css`, `tokens.css`, or `package.json`.
3. **Architecture Spec & Regression Tests**:
   - Added `docs/ULTRA_FRONTIER_UI.md` (keeping read-only `ECOSYSTEM_BODY.md` untouched) and `apps/web/src/__tests__/dom/FrontierObsidianSurface.test.tsx`.
