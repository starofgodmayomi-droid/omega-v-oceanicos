# Order 145 (Alpha) — Reconcile `origin/main`, Non-Collapse House Truth, and 5-Port Launcher Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811` (reconciled cleanly onto `origin/main` `57166634`)
- **Domain:** Alpha (`apps/api`, `apps/web`, `bin/`, root launcher, verification suite, `kai_ledger.json`)

## Scope
1. **Clean PR `#811` / `origin/main` Merge Reconciliation**
   - Merged `origin/main` (`57166634`) and resolved conflicts across `apps/web/src/App.css`, `apps/web/src/components/PresenceBridgeModal.tsx`, `apps/web/src/VibeOS.tsx`, `bin/oceanicos.mjs`, and `kai_ledger.json`, retaining Orders `126`–`144` alongside `main` updates (`PR #834`, `#837`, `#844`, `#845`, `#846`, `#847`, `#849`).
2. **Non-Collapse House Truth Hardening**
   - `apps/api/src/single-house-body.ts`: `foldSingleHouseBody` now derives `status` from `davInvariants.verified`, input status, and all limb statuses (`DIVERGENT` wins; `VERIFIED` only when all limbs are verified; otherwise `UNKNOWN`) and sets `synchronization.aligned` strictly when `status === 'VERIFIED'` and all limbs are verified; `foldBrainMindSoulWaterSync` derives `aligned` from `overallStatus === 'VERIFIED' && body.synchronization.aligned`.
   - `apps/web/src/VibeOS.tsx` & `apps/web/src/DivineMirror.tsx`: preserve `DIVERGENT` continuum folds in both live VibeOS state (`ContinuumObservation` / `continuumObservation()`) and `ORGAN_SPECS.continuum.format`, and keep unaligned non-divergent `Whole House Matrix` probes as `UNKNOWN` rather than collapsing them to `OBSERVED`.
   - Updated test assertions and added regression tests in `apps/api/src/__tests__/single-house-body.test.mjs`, `tests/integration/presence-bridge.integration.test.ts`, and `apps/web/src/__tests__/dom/VibeOS.test.tsx`.
3. **5-Port Desktop House Parity**
   - Upgraded `launch-oceanicos-desktop.bat` to orchestrate all 5 House ports (`:11434` Ollama, `:5000` Fastify API Spine, `:8088` Python Companion, `:3001` Project Belville Next.js production server, and `:3000` Vite Web UI).
