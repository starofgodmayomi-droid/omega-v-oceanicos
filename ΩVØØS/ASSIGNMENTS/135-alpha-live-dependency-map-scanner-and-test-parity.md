# Assignment 135-alpha: Live Dependency Map Scanner & Unwired Integration Test Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. `apps/api/src/dependency-route.ts` (`GET /v1/dependencies`) still returns a static 43-package array anchored to commit `61b5fff` (`built: 9`, `workspace: 4`, `sourceOnly: 28`, `stub: 2`, `archiveCandidates: 27`), contradicting `pnpm-workspace.yaml` (`19` workspace packages = `9` API-imported `BUILT` + `10` `WORKSPACE`) and `packages/` on disk (`70` manifest-bearing/source packages + `5` leftover `dist`-only directories).
2. `tests/integration/belville-terminal.integration.test.ts`, `tests/integration/project-belville-nextjs.integration.test.ts`, and `tests/integration/minbpe.integration.test.ts` pass cleanly (`7/7`) yet were omitted from root `package.json` `test` and `test:e2e`.

## Bounded Scope
1. Replace the static `ALL_PACKAGES` list in `apps/api/src/dependency-route.ts` with `inspectWorkspaceDependencyGraph(rootOverride)` reading `pnpm-workspace.yaml`, `apps/api/package.json`, and `packages/*` manifests + source line counts directly from disk (skipping `dist`-only build cache directories without `package.json` or `src/`, and failing closed cleanly if the workspace root cannot be resolved).
2. Wire `belville-terminal.integration.test.ts`, `project-belville-nextjs.integration.test.ts`, and `minbpe.integration.test.ts` into root `package.json` `test` and `test:e2e`.
3. Add live and fail-closed tests for `GET /v1/dependencies` and `inspectWorkspaceDependencyGraph` in `tests/integration/okun-evals-release-truth.integration.test.ts`.
4. Run full verification (`pnpm test`, `pnpm typecheck`, validators, `pnpm format:check`, `pnpm verify:full`), append Receipt `#195` to `kai_ledger.json`, commit + push, reload `:5000` API, and verify all 5 live ports.
