# Assignment 099 — Bidirectional Ecosystem Continuum & Belville Flow Integration

- **Branch:** `agent/gemini/p6-ecosystem-full-integration-flow`
- **Scope:**
  - `apps/api/src/index.ts` & `apps/api/src/continuum-audit-route.ts`: wire live `BelvilleStore` into `GET /v1/continuum/audit`, expose `belvilleTerminalHref` + `belvilleSummary`, add `apps/web/src/WebGLWaterBlanket.tsx` (`37/37` surfaces), and register 10th integrated organ `belville-simulant`.
  - `apps/web/src/DivineMirror.tsx`: add `'belville'` organ reflection querying `/v1/belville/state`.
  - `apps/web/src/components/ProjectBelvilleTerminal.tsx`: add live Continuum Bridge panel, `Attest Discovery -> KAI Memory` (`POST /api/execute`) flow, and navigation links to `/` & `/Glober/index.html`.
  - `public/{index.html,Glober/index.html}` & `apps/web/public/{index.html,Glober/index.html}`: add interactive entry links across Vibe OS (`/`), Belville (`/?terminal=belville`), and `/api/v1/continuum/audit`.
  - `tests/integration/api-route-contract.integration.test.ts` & `apps/web/src/__tests__/dom/ProjectBelvilleTerminal.test.tsx`: assert all integration contracts.
- **Verification Gate:** Full monorepo build + typecheck, `ONE_FILE_OS.test.js`, integration tests, all 8 DOM test suites (`test:current-dom`), `validate:docs`, `validate:skills`, `validate:ci`, `format:check`, `validate:swarm`.
