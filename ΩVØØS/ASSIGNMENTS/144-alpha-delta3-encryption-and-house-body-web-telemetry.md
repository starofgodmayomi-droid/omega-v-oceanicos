# Assignment 144-alpha: Wire Δ3 Persistence Encryption & Multi-Limb `/v1/house/body` Telemetry into `apps/web`

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Context & Observed Gaps
1. Live `GET /health` exposes `checks.persistence.coverage.surfaces` (encryption state and `keySource` per storage surface) and `policy.persistenceEncryption` / `checks.memory.encryption`, while `GET /v1/house/body` exposes `entityCount`, `synchronization` (`aligned`, `verifiedLimbs`, `unknownLimbs`), `limbs`, and `projection360` (`4×4×4×4` round-trip).
2. Prior to Order `144`:
   - `apps/web/src/SystemHealthPanel.tsx` omitted `checks.persistence.coverage.surfaces` per-surface encryption details and had no `House Body (/v1/house/body)` telemetry card.
   - `apps/web/src/VibeOS.tsx` (`observeSpineHealth`) checked `response.ok` on `GET /health` without surfacing encryption policy or encrypted surface counts in the `Fastify Spine` status badge detail.
   - `apps/web/src/components/PresenceBridgeModal.tsx` fetched `/v1/house/body` without rendering individual `limbs` status or fetching `/health` persistence encryption status (`Persistence Encryption`), and `refreshWaterSync` / `refreshHouseBody` / `refreshKaiMemory` lacked `mountedRef` guards against unmounted state updates.

## Bounded Scope
1. Update `apps/web/src/SystemHealthPanel.tsx` with `mountedRef` lifecycle protection, `surfaces` persistence coverage readout, and a fail-closed `House Body (/v1/house/body)` card displaying live `status`, `entityCount`, `aligned`, `ledgerMutation`, `4×4×4×4` projection status, and multi-limb breakdown (`limbs`), staying `UNKNOWN` on error.
2. Update `apps/web/src/VibeOS.tsx` (`observeSpineHealth`) to read `policy.persistenceEncryption` / `checks.memory.encryption`, `checks.persistence.keySource`, and encrypted surface ratio from `GET /health` when present.
3. Update `apps/web/src/components/PresenceBridgeModal.tsx` with `refreshHealthEncryption()`, `mountedRef` guards across `refreshWaterSync` / `refreshHouseBody` / `refreshKaiMemory`, and `Persistence Encryption` + `House Limbs` lines inside the Single House Body panel.
4. Add DOM test assertions in `apps/web/src/__tests__/dom/runtime-health-panel.test.tsx`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`, and `apps/web/src/__tests__/dom/VibeOS.test.tsx`.
5. Verify with `pnpm --filter web test` (`16/16` suites, `164/164`), `CI=true pnpm verify:full` (`total build`, `typecheck`, `12/12` `current-dom`, `312/312` integration, `smoke-api.cjs`), `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm validate:docs`, `pnpm validate:skills`, `pnpm format:check`, and `python -m unittest discover -s companion/python -p "test_*.py" -v`; record Receipt `#205`, push branch, and verify all 5 live House daemons.
