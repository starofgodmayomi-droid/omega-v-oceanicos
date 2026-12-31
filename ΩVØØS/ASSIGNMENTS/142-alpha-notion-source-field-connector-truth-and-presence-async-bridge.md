# Assignment 142-alpha: Notion Source Field & Live Connector Truth Reconciliation + Presence Async Sweep Bridge

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. In `apps/api/src/notion-route.ts`, `NOTION_CRAWL_LEDGER.sourceFieldPageId` referenced a non-existent Notion ID (`3f049ca435a2812d9edff2c56499605a`, returning `object_not_found` against live Notion; actual page is `3f249ca435a2812d9edff2c56499605a`), and `GET /v1/notion/unification` statically returned `externalConnectorAuth: 'CONNECTED_MCP_SESSION'` even when `ConnectorObservationStore` held zero verified Notion observations (contradicting `roles` where `Notion` stayed `OBSERVED`).
2. In `apps/web/src/VibeOS.tsx`, initial mount and manual `/v1/notion/unification` probes left `notionLiveObserved` unsynchronized with `crawlLedger.connectorAuthVerified`, causing the UI to render `UNOBSERVED` right above `Connector: CONNECTED_MCP_SESSION`.
3. In `apps/web/src/components/PresenceBridgeModal.tsx`, `"Refresh 5-Port Pulse"` only refreshed `/v1/presence/state` without refreshing `house/body`, `water-sync`, `llm/health`, `kai/memory`, or Notion truth, async callbacks lacked a mounted guard, and the concurrent 5-task sweep (`GET /v1/house/async`) was missing from Presence AI.

## Bounded Scope
1. Update `apps/api/src/notion-route.ts`: set `sourceFieldPageId` to `'3f249ca435a2812d9edff2c56499605a'`, extract shared `findNotionObservations(observationStore)`, default `NOTION_CRAWL_LEDGER.externalConnectorAuth` to `'UNKNOWN'`, and compute `crawlLedger.externalConnectorAuth` / `connectorAuthVerified` dynamically from verified `ConnectorObservationStore` records.
2. Update `apps/web/src/VibeOS.tsx` to parse `connectorAuthVerified` and synchronize `notionLiveObserved` across both mount and manual `/v1/notion/unification` probes.
3. Update `apps/web/src/components/PresenceBridgeModal.tsx` with `mountedRef` cleanup safety, `refreshAllPresence()`, live `Notion ↔ Repo` truth line (`UNKNOWN` until verified), and an `⚡ Async Sweep (5 Tasks)` control + receipt card backed by `GET /v1/house/async`.
4. Extend `tests/integration/api-route-contract.integration.test.ts`, `apps/web/src/__tests__/dom/VibeOS.test.tsx`, and `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`, run the full verification gates (`pnpm typecheck`, `pnpm test`, `pnpm --filter web test`, `pnpm validate:*`, `pnpm verify:full`, Python `unittest`), append Receipt `#202` to `kai_ledger.json`, push branch updates, and verify the live 5-port House runtime.
