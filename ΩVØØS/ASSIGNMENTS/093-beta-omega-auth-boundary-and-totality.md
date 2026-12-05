# Order 093 — `/v1/omega/*` Route-Level Auth Boundary Coverage & Full-Stack Totality Verification

- **Branch:** `agent/gemini/omega-auth-boundary-and-totality`
- **Status:** `VERIFIED`
- **Touched Surfaces:**
  - `tests/integration/api-cors-auth.integration.test.ts`:
    - Closed the P0 security coverage gap tracked in Notion (`OceanicOS — Next Critical Execution Queue`) by testing `OMEGA_AUTH_MODE=required` directly against `/v1/omega/workers`, `/v1/omega/commands`, `/v1/omega/events`, `/v1/omega/connectors/observations`, `/v1/omega/workers/register`, `/v1/omega/commands/:id/admit`, `/approve`, `/execute`, and `/lease-execute` using disposable `:memory:` persistence.
    - Proved anonymous GET -> `401 READ_ACCESS_REQUIRED`, anonymous/read-token mutations -> `401 ADMIN_ACCESS_REQUIRED`, admin command creation -> `201 PROPOSED`, and zero persisted state mutation on denied requests (`activeWorkers: []`, `commands: []`, command status unchanged at `PROPOSED`).
- **Verification (`2026-12-01`):**
  - `node --experimental-strip-types --test ./tests/integration/api-cors-auth.integration.test.ts` -> 2/2 passed
  - `pnpm verify:full` (`pnpm totality`: `pnpm install --frozen-lockfile`, recursive build 20 projects, recursive typecheck, `test:e2e`, `smoke-api.cjs`) -> exit 0 (`TOTALITY STATUS: VERIFIED`)
