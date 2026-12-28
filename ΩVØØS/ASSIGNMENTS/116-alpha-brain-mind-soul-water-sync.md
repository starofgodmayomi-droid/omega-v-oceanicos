# Assignment 116 — Brain × Mind × Soul × Water Formless Intelligence Unified Sync

- **Branch:** `agent/antigravity/p13-brain-mind-soul-water-sync`
- **Scope:**
  - `apps/api/src/single-house-body.ts`: add `foldBrainMindSoulWaterSync` folding live `SingleHouseBody` into Brain (`:11434`), Mind (`DAV + KAI/OMEGA :5000 + ledger`), Soul (`:8088 + 432-741 Hz + :3000/:3001`), and Water Formless Intelligence (`buildOmegaWaterFlow` 8-stage trace + incompressible non-collapse laws) with `ledgerMutation: false` and `execution: 'NOT_EXECUTED'`.
  - `apps/api/src/presence-bridge-route.ts` & `apps/api/src/route-contract.ts`: add `brain-mind-soul-water-sync` bounded action and `GET /v1/house/water-sync` (+ `/api/v1/house/water-sync`).
  - `bin/oceanicos.mjs`: add `house --water [--json]` command displaying Brain × Mind × Soul × Water sync with honest offline `UNKNOWN` fallback.
  - `apps/web/src/components/PresenceBridgeModal.tsx`: add Brain · Mind · Soul · Water sync action button and read-only status strip.
  - Tests: `apps/api/src/__tests__/single-house-body.test.mjs`, `tests/integration/presence-bridge.integration.test.ts`, `tests/integration/oceanicos-house-cli.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, `pnpm test:web`, integration & contract suites, `node scripts/smoke-api.cjs`, `pnpm validate:swarm`, and live 5-port runtime verification.
