# Order 090 — Notion Canonical Room Map (00–09), One-Body Spine & Partial Crawl Ledger Sync

- **Branch:** `agent/gemini/notion-canonical-rooms-sync`
- **Status:** `VERIFIED` (in-repo API, web UI, architecture docs, and integration/DOM tests); external Notion connector authentication explicitly preserved as `SIGN_IN_REQUIRED` and crawl status as `PARTIAL` (`238` search-discovered IDs, `224` initial seed pass, total `UNKNOWN`).
- **Touched Surfaces:**
  - `apps/api/src/notion-route.ts`:
    - Added `NOTION_CANONICAL_ROOMS` (`00`–`09` Canonical Room Map with verified Notion page IDs from user-supplied capsule), `NOTION_ONE_BODY_SPINE` (14 nodes from `🌌 Universal (Source Field)` to `🌎 REALITY`), `NOTION_WATER_COMPRESSION` (`DROP → CURRENT → POOL → WATERSHED → OCEAN → RETURN → NEXT Δ`), `NOTION_NON_COLLAPSE_LAWS`, and `NOTION_CRAWL_LEDGER` (`PARTIAL`, `224` seed pass, `238` latest pass, `totalKnown: false`, `externalConnectorAuth: 'SIGN_IN_REQUIRED'`).
    - Extended `GET /v1/notion/unification` payload & SHA-256 `evidenceHash` deterministically while keeping `rolesCount: 12` backward-compatible.
  - `apps/web/src/VibeOS.tsx`:
    - Extended `parseNotionUnificationObservation` and `#vibe-notion-meaning-panel` to surface the Crawl Ledger checkpoint, Water Scale, 14-node One-Body Spine, and `00–09 CANONICAL ROOM MAP (ONE BODY)` grid alongside the 12 canonical entity roles.
  - `docs/architecture/NOTION-REPO-TOTAL-FULL-STACK-UNIFICATION.md`:
    - Added the unified architecture bridge document capturing the `00–09` rooms, One-Body Spine, Partial Crawl Ledger (`224 → 238`), Non-Collapse Distinctions, and open GitHub PR boundaries (`#443`, `#516`, `#609`).
  - `tests/integration/api-route-contract.integration.test.ts` & `apps/web/src/__tests__/dom/VibeOS.test.tsx`:
    - Added API route-contract assertions and DOM assertions covering `roomsCount: 10` (`00–09`), `oneBodySpine.length: 14`, `waterCompression.length: 7`, `crawlLedger.status: 'PARTIAL'`, `seedPassCount: 224`, and `latestPassCount: 238`.
- **Verification:**
  - `pnpm --filter api... run build` -> exit 0
  - `node --experimental-strip-types --test ./tests/integration/api-route-contract.integration.test.ts` -> 7/7 passed
  - `pnpm --filter web run build` -> exit 0
  - `pnpm --filter web test:current-dom` -> 6 suites, 112/112 passed
  - `pnpm validate:docs`, `pnpm validate:skills`, `pnpm validate:ci`, `pnpm format:check` -> exit 0
