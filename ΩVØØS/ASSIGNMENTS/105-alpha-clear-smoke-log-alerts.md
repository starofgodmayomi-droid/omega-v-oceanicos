# Assignment 105 — Clear Smoke Log-Injection Alerts & Reconcile Entity Routing Spine

- **Branch:** `agent/gemini/p10-clear-smoke-alerts-and-reconcile`
- **Scope:**
  - `scripts/smoke-api.cjs`: bound SSE stream request/response error codes with `streamErrorCode` before rejecting (`rejectStream(new Error(...))`), eliminating CodeQL `js/log-injection` alerts `#85` (`jest.setup.ts:21`) and `#86` (`scripts/smoke-api.cjs:201`).
  - `skills/omega-entity-full-stack/SKILL.md`: add compressed full-stack intelligence profile routing spine (reconciled from PR #770 onto current `main`).
  - `apps/web/src/VibeOS.tsx` & `apps/web/src/__tests__/dom/VibeOS.test.tsx`: reconcile bounded Ecosystem Composite Status phrasing and mood disclaimer with DOM assertions.
- **Verification Gate:** `pnpm --recursive run build`, `pnpm test:web`, `node scripts/smoke-api.cjs`, `pnpm validate:skills`, `pnpm validate:docs`, `npm run validate:swarm`, `git diff --check`, and GitHub CodeQL + CI workflows.
