# Assignment 115 — Finite entities inside one ΔVRØ house

- **Branch:** `agent/grok/finite-entities-one-house`
- **Scope:**
  - `apps/api/src/single-house-body.ts`: keep `entityCount = 1`. Add `finiteEntityCount` from literal `pnpm-workspace.yaml` paths. `VERIFIED` means `package.json` was observed. A missing path stays `UNKNOWN`. Truth Weaver is `UNKNOWN` until that observation is supplied, then `VERIFIED` as a lens only. File presence is not runtime health. No ledger write.
  - `apps/api/src/presence-bridge-route.ts`: `GET /v1/house/body` and the `single-house-body` action pass the observed entities.
  - `bin/dev-server.mjs`: `pnpm dev` and `pnpm dev:house` build the workspace once when `apps/api/dist/index.js` is missing. If `pnpm` is not on PATH, the orchestrator uses `corepack pnpm`.
  - `bin/oceanicos.mjs`: `house --body` prints the finite count.
  - Docs: README install block and `docs/HOUSE-10-MINUTE-QUICKSTART.md` copy-paste is `pnpm install --frozen-lockfile` then `pnpm dev:house`.
- **Not claimed:** a timed 10-minute boot, a running five-port house, deployment, or that every package's tests passed.
- **Verification:** `node --experimental-strip-types --test apps/api/src/__tests__/single-house-body.test.mjs`
