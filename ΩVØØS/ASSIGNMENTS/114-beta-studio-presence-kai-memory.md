# Assignment 114 — Unified Studio ↔ Presence AI ↔ Reality Browser & KAI Memory Continuity Strip

- **Branch:** `agent/gemini/p11-studio-presence-kai-memory`
- **Scope:**
  - `apps/web/src/components/StudioSettingsModal.tsx`: add optional `onOpenPresence` and `onOpenBrowser` header actions bridging Multimodal Studio directly to `⚡ Presence AI` and `🌐 Reality Browser`.
  - `apps/web/src/components/PresenceBridgeModal.tsx` (+ `.css`): add optional `onOpenStudio` header action and live KAI Continuity Memory strip (`GET /kai/memory?limit=5`) refreshing automatically after verified Presence actions and Continuum runs.
  - `apps/web/src/VibeOS.tsx` & `apps/web/src/App.tsx`: pass `onOpenPresence` / `onOpenBrowser` to `StudioSettingsModal` and `onOpenStudio` (`omega:open-studio` event listener on `VibeOS`) to `PresenceBridgeModal`.
  - `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, `pnpm test:web`, integration suites, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm validate:docs`, `pnpm validate:skills`, CodeQL, and live 5-port runtime verification.
