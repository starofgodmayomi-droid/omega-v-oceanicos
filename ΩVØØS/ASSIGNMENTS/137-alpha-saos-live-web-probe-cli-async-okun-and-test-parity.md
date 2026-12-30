# Assignment 137-alpha: SAOS Live Web Probe, Terminal `--async`/`--okun` Modes & Verified Test Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. `apps/api/src/saos-flow-route.ts` hardcoded `web` star-topology environment and Layer 1 `Crown` (`Ω:3000`) to `'VERIFIED'` without probing `:3000`, hardcoded Layer 9 `Mirror` (`Automated Evals Flywheel`) to `'VERIFIED'` instead of reading live workspace eval manifests (`readWorkspaceEvalManifestCounts()`), set literal `davInvariantN8: 57344`, and `apps/api/src/index.ts` omitted `probeUrl` from `registerSaosFlowRoutes`.
2. `bin/oceanicos.mjs` (`handleHouse` + `handleHelp`) lacked `--async` (`GET /v1/house/async`) and `--okun` (`GET /v1/okun/state` or `POST /v1/okun/execute`) terminal flows for the new Whole House Async and `Òkun.OS v14` routes.
3. Four self-contained verified integration suites (`codeql-security-hardening.integration.test.ts`, `drop-flip-switch.integration.test.ts`, `full-stack-self.integration.test.ts`, `tensor-companion.integration.test.ts`) were present in `tests/integration/` and passing cleanly on Windows, yet omitted from root `package.json` `test` and `test:e2e`.

## Bounded Scope
1. Update `apps/api/src/saos-flow-route.ts` to accept `ContinuumRouteOptions` (`probeRuntime`, `probeUrl`, `ledgerPath`), probe `:3000` via `probeWebEndpoint`, read live eval manifests via `readWorkspaceEvalManifestCounts()` (`OBSERVED` / `UNKNOWN`, honest count label rather than hardcoded `'VERIFIED'`), compute live `davInvariantN8`, and wire `continuumOptions` from `apps/api/src/index.ts` (keeping `api-cors-auth.integration.test.ts` online-probe contract intact).
2. Add `--async` and `--okun` modes to `bin/oceanicos.mjs` (`handleHouse` + `handleHelp`).
3. Extend `tests/integration/okun-evals-release-truth.integration.test.ts` (offline/online `:3000` + Layer 9 `OBSERVED` assertions on `/v1/saos/flow`), extend `tests/integration/oceanicos-house-cli.integration.test.ts` (`house --async --json` & `house --okun --json`), and wire the 4 passing integration suites into `package.json` `test` and `test:e2e`.
4. Run full verification (`pnpm test`, `pnpm typecheck`, `pnpm validate:ci`, `pnpm validate:docs`, `pnpm validate:skills`, `pnpm format:check`, `pnpm validate:swarm`, `pnpm verify:full`), append Receipt `#197` to `kai_ledger.json`, commit + push, restart live `:5000` API daemon, and verify all 5 live House ports and terminal commands.
