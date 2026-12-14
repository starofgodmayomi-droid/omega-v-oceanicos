# Assignment 117 — ΔVRØ HOUSE & Project Belville Brain · Mind · Soul · Water Sync

- **Branch:** `agent/antigravity/p14-avro-house-belville-water-sync`
- **Scope:**
  - `apps/web/src/components/ProjectBelvilleTerminal.tsx`: load and trigger `GET /v1/house/water-sync` & `POST /v1/presence/bridge` (`brain-mind-soul-water-sync`) in the Ecosystem Continuum & KAI Bridge panel (`UNKNOWN` when offline/unprobed).
  - `apps/web/src/__tests__/dom/ProjectBelvilleTerminal.test.tsx`: verify live Water Sync strip and Brain · Mind · Soul · Water action inside `ProjectBelvilleTerminal`.
  - `project-belville/src/app/api/water-sync/route.ts`: local-pinned read-only proxy to `${API_URL}/v1/house/water-sync` failing closed to `UNKNOWN`.
  - `project-belville/src/app/page.tsx`: render **ΔVRØ HOUSE · BRAIN · MIND · SOUL · WATER** card on `:3001` with live Refresh Sync button.
- **Verification Gate:** `pnpm build`, `pnpm --recursive run typecheck`, `pnpm test:web`, `pnpm --filter project-belville build` (and `lint`), `pnpm validate:swarm`, CodeQL, and live 5-port runtime checks.
