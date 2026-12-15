# ΩVØØS Order 125 — 360° 4×4×4×4 Live House Projection & Reverse-Engineering Round Trip

- **Branch**: `agent/antigravity/p22-house-360-projection-reverse-roundtrip`
- **Owner**: `Alpha` + `Beta` + `Gamma` (authorized cross-stack slice unifying `@oceanicos/mini`'s `compressSingleBody` / `expandSingleBody` with `single-house-body.ts`, Presence Bridge, VibeOS, CLI, and integration/DOM tests)
- **Scope**:
  1. `apps/api/src/single-house-body.ts` & `apps/api/src/presence-bridge-route.ts`: project all 8 live House limbs (`web`, `belville`, `api`, `voice`, `ollama`, `dav`, `ledger`, `voice-organs`) into the 4×4×4×4 (256-cell) `compressSingleBody` -> `expandSingleBody` lossless reverse-engineering round trip (`projection360`), preserving offline limbs as `UNKNOWN`, surfacing on `GET /v1/house/body`, `GET /v1/house/water-sync`, `single-house-body`, and `brain-mind-soul-water-sync`.
  2. `apps/web/src/components/PresenceBridgeModal.tsx`, `apps/web/src/VibeOS.tsx`, `bin/oceanicos.mjs`: surface `projection360` (`filled/256 cells · reverse VERIFIED · digest`) across the UI pills, modal strip, and `house --body` / `house --water` CLI output.
  3. `tests/integration/presence-bridge.integration.test.ts`, `tests/integration/oceanicos-house-cli.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`, `apps/web/src/__tests__/dom/VibeOS.test.tsx`: verify 256-cell compression + lossless reverse-expansion round trip across API, CLI, and UI.
- **Verification Gate**: `pnpm build`, `next build` (`project-belville`), `pnpm --recursive run typecheck`, integration + e2e + `pnpm test:web`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm validate:docs`, `pnpm validate:skills`, `pnpm format:check`.
