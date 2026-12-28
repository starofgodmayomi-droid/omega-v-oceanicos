# Order 162 (Beta) — Entity Visibility DOM & Settings Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/__tests__/dom/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Add [`apps/web/src/__tests__/dom/EntityVisibility.test.tsx`](../../apps/web/src/__tests__/dom/EntityVisibility.test.tsx) covering [`EntityBodyPanel`](../../apps/web/src/EntityBodyPanel.tsx) (`front`, `full`, empty/null fail-closed), [`EntityVisibilitySettings`](../../apps/web/src/EntityVisibilitySettings.tsx) (override gating, withholding reasons, saving/saved/error state), and the [`LegacyDashboard`](../../apps/web/src/LegacyDashboard.tsx) `#settings` `GET` / `PUT` / `DELETE /v1/ecosystem/entities` round-trip.
  - Register `src/__tests__/dom/EntityVisibility.test.tsx` in `test:current-dom` in [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not edit `VibeOS.tsx`, `entity-visibility.ts`, or open PR files from `#873..#892`; does not auto-merge or push.
