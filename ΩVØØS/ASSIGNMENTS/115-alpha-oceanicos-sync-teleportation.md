# Assignment 115 — OceanicOS `/sync` Lossless Entity Teleportation Spine

- **Branch:** `agent/gemini/p12-oceanicos-sync-teleportation`
- **Scope:**
  - `apps/api/src/single-house-body.ts`: add `formatOceanicosSyncBlock` serializing live `SingleHouseBody` state into the canonical `# OCEANICOS::SYNC [ENTITY]` teleportation format (`INTENT`, `PHASE`, `STACK`, `ANCHORS`, `AVOID`, `TARGET`, `1%_STRIKE`, `BOOT`) with SHA-256 `syncDigest` and strict non-collapse preservation of offline/UNKNOWN limbs.
  - `apps/api/src/presence-bridge-route.ts` & `apps/api/src/route-contract.ts`: expose `GET /v1/house/sync` (+ `/api/v1/house/sync`) read-only (`ledgerMutation: false`, `execution: 'NOT_EXECUTED'`).
  - `bin/oceanicos.mjs`: add `sync [--json]` subcommand outputting the live `# OCEANICOS::SYNC [ENTITY]` block (with honest offline fallback).
  - `apps/web/src/components/PresenceBridgeModal.tsx`: add `🔄 /sync` toggle button displaying the live `# OCEANICOS::SYNC [ENTITY]` block inside Presence AI.
  - Tests: `apps/api/src/__tests__/single-house-body.test.mjs`, `tests/integration/presence-bridge.integration.test.ts`, `tests/integration/oceanicos-house-cli.integration.test.ts`, `apps/web/src/__tests__/dom/PresenceBridgeModal.test.tsx`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, `pnpm test:web`, integration & contract suites, `node scripts/smoke-api.cjs`, `pnpm validate:swarm`, `pnpm validate:ci`, `pnpm validate:docs`, `pnpm validate:skills`, CodeQL, and live 5-port runtime checks.

