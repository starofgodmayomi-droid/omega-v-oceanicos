# Order 089 — Notion ↔ Repo Meaning & Full-Stack Entity Unification Sync

- **Branch:** `agent/gemini/notion-meaning-repo-sync`
- **Status:** `VERIFIED` (in-repo canonical unification & DOM tests); external Notion workspace observations explicitly held `UNOBSERVED` until user plugin sign-in completes.
- **Touched Surfaces:**
  - `apps/web/src/VibeOS.tsx`:
    - Added `NotionRoleItem`, `NotionMeaningInfo`, and `parseNotionUnificationObservation(payload)` pure parser helper.
    - Added `probe()` background check for `GET /api/v1/notion/unification` populating `Notion Meaning · 12` StatusPill (`12 entity surfaces bound`).
    - Reused `parseNotionUnificationObservation` inside `runNotionUnificationCheck()` and wired `liveNotionObserved` from `POST /api/v1/notion/schema-sync`.
    - Added collapsible `#vibe-notion-meaning-panel` rendering the 12 canonical Notion ↔ GitHub ↔ OCEANICOS roles, `axiom`, `evidenceHash` digest, live connector honesty boundary, and inline `Sync Schema` action.
  - `apps/web/src/DivineMirror.tsx`:
    - Added `'notion'` to `MirrorOrganId` and `ORGAN_SPECS` (`GET /v1/notion/unification`) plus `Notion · 12-Surface Meaning` in `.mirror-organs-tray`.
  - `apps/web/src/__tests__/dom/VibeOS.test.tsx`:
    - Added DOM verification for background `/api/v1/notion/unification` probe, toggling `#vibe-notion-meaning-panel`, inline schema sync (`omega.notion.ledger.v1`), `DivineMirror` organ query (`🔒 Verified`), and HTTP 503 fail-closed `UNKNOWN` behavior.
- **Verification:**
  - `pnpm --filter web run build` -> exit 0
  - `pnpm --filter web test:current-dom` -> 6 suites, 112/112 passed
  - `pnpm format:check`, `pnpm validate:docs`, `pnpm validate:skills`, `pnpm validate:ci` -> exit 0
