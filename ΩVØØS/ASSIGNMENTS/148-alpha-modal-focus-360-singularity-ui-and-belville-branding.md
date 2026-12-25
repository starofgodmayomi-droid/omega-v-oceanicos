# Order 148 (Alpha) — Modal Keyboard Focus Trap, 360° Singular Body Expansion UI, and Belville Metadata/Prune

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811`
- **Domain:** Alpha (`apps/api`, `apps/web`, `project-belville`, tests, `kai_ledger.json`)

## Scope
1. **Modal Focus Trap & House Surface Dock Focus Continuity (`#826` + `#829`):**
   - Added `apps/web/src/components/useModalFocusTrap.ts` trapping `Tab`/`Shift+Tab` inside open modals (`PresenceBridgeModal` and `RealityBrowserModal`), exposing native `<summary>` disclosures while skipping collapsed `<details:not([open])>` body controls, and restoring focus on unmount.
   - Added `#house-face-<surface>` IDs to `apps/web/src/HouseSurfaceDock.tsx` and updated `apps/web/src/App.tsx` to preserve surface-switcher focus continuity across all 5 House faces without breaking `LegacyDashboard` / `ExperienceSwitcher` focus restoration.
2. **360° 4⁴ Singular Body API & Visual Ring UI (`#828` + `#829`):**
   - Extended `projectSingleHouse360` in `apps/api/src/single-house-body.ts` so `projection360.roundTrip` exposes lossless `expandedEntries`.
   - Upgraded `apps/web/src/components/PresenceBridgeModal.tsx` and `PresenceBridgeModal.css` to render the orbital 360° 4⁴ Singular Body proof card, 256-cell matrix grid, keyboard-accessible `<details>` reverse-expanded records list, live `refreshHouseBody()` updates on actions/continuum runs, and the on-demand `Reverse-Expand 4⁴` button (`POST /v1/house/body/expand`).
3. **Project Belville Metadata & Dependency Prune (`#827` + `#830`):**
   - Updated `project-belville/src/app/layout.tsx` metadata (`Project Belville | ΔVRØ HOUSE`) and removed unused `@prisma/client`, `prisma`, and `tsx` dependencies from `project-belville/package.json` (`belvilleDb.ts` runs on built-in `node:sqlite`).
4. **Tests:**
   - Updated `tests/integration/presence-bridge.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`, and `apps/web/src/__tests__/dom/RealityBrowserModal.test.tsx`.
