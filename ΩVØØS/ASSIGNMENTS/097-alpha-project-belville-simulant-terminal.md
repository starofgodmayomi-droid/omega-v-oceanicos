# Assignment 097 — Project Belville: Simulant Terminal

- **Branch:** `agent/gemini/p4-project-belville-terminal`
- **Scope:** Full-stack **PROJECT BELVILLE: SIMULANT TERMINAL** integrated into `omega-v-oceanicos`:
  - `prisma/schema.prisma` (`Clue`, `ClueEdge`, `Artifact`, `AnomalyEvent`, `SimulantSession`)
  - `apps/api/src/belville-store.ts` & `apps/api/src/belville-route.ts` (`/v1/belville/{state,clues/:id/position,clues/:id/decrypt,edges,artifacts/:slug/inspect,decode-six,reset,stream}`)
  - `apps/web/src/components/{ProjectBelvilleTerminal.tsx,ProjectBelvilleTerminal.css,BelvilleCorkboard.tsx,FreeWillTracker.tsx,BelvilleInventoryModals.tsx,belvilleAudio.ts}`
  - `tests/integration/belville-terminal.integration.test.ts` & `apps/web/src/__tests__/dom/ProjectBelvilleTerminal.test.tsx`
  - `docs/PROJECT-BELVILLE.md`
- **Verification Gate:** Monorepo build + typecheck, `ONE_FILE_OS.test.js`, integration tests, all 7 web DOM suites, docs/skills/CI validators, and `validate:swarm` against `origin/main`.
