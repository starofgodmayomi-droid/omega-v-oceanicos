# Assignment 098 — Continuum Belville Audit Sync, WAL Gitignore & Live SSE Verification

- **Branch:** `agent/gemini/p5-belville-sse-gitignore-sync`
- **Scope:**
  - `.gitignore`: ignore SQLite runtime WAL/SHM sidecars (`*.db-shm`, `*.db-wal`, `*.sqlite-shm`, `*.sqlite-wal`).
  - `apps/api/src/continuum-audit-route.ts` & `tests/integration/api-route-contract.integration.test.ts`: include the 8 Project Belville deliverables in `UNIFIED_DROP_SURFACES` (`36/36` verified).
  - `tests/integration/belville-terminal.integration.test.ts`: add live `/v1/belville/stream` SSE + CORS verification test.
- **Verification Gate:** `pnpm --filter api run build`, API/Belville/Route-contract integration tests, `validate:docs`, `format:check`, `validate:swarm`.
