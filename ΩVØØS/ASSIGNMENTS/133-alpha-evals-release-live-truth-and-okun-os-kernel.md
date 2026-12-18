# Assignment 133-alpha: Live Evals/Release/Edge Truth & Òkun.OS v14.0 Execution Kernel

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `VERIFIED`

## Problems Observed
1. `apps/api/src/evals-status-route.ts` (`/v1/evals/status`) serves stale hardcoded counts (`domSuites: 6`, `domTests: 69`, `integrationSuites: 49`, `swarmReceipts: 92`, `swarmProtocol: 'VERIFIED'`) rather than reading `kai_ledger.json` and inspecting current workspace test manifests (`apps/web/package.json` & root `package.json`).
2. `apps/api/src/ecosystem-release-route.ts` (`/v1/ecosystem/release` and `/v1/ecosystem/century`) serves hardcoded `'VERIFIED'`, stale `96`/`100` receipt strings, stale `33/33` outward ring files, stale `73`/`77` DOM tests, and an unlinked static `evidenceHash` instead of evaluating live `createTensorDav(8)`, `readLiveLedgerSummary`, `compressFullStackWater`, `REPO_OUTWARD_RING`, and workspace eval manifests; `apps/web/src/VibeOS.tsx` also trusts HTTP 200 on `/v1/ecosystem/century` without verifying payload `status`/`seal.verdict`.
3. `apps/api/src/edge-finops-route.ts` (`/v1/edge/status`) hardcodes `provider: 'local-memory-fallback'` regardless of `OMEGA_REDIS_URL` and omits live runtime `authMode` / `persistenceMode` config flags.
4. No executable module currently implements the **Òkun.OS v14.0** execution loop (`Sync.Wu → Sync/Kai → Sync/Compress → Sync/Drop`) across the 3 basins (`water | oil | money`), 6 domains (`communication | commerce | software | knowledge | media | civic_admin`), secret redaction, idempotency replay, minor-unit ledger balancing (`debit_minor == credit_minor`), and timing-safe `X-Approval-Token` (`OCEANIC_APPROVAL_TOKEN`) reality gate backed by `OlokunMemory` SQLite persistence.

## Bounded Scope
1. Export `resolveCheckoutRoot` from `apps/api/src/continuum-audit-route.ts`, rewrite `apps/api/src/evals-status-route.ts`, `apps/api/src/ecosystem-release-route.ts` (accepting `{ ledgerPath }` in `apps/api/src/index.ts`), `apps/api/src/edge-finops-route.ts`, and update `apps/web/src/VibeOS.tsx` so release/century checks fail closed when unverified.
2. Add pure `packages/mini/src/okun-os.ts` (compiled via `packages/mini/tsconfig.json` and exported from `packages/mini/src/index.ts`) and SQLite-backed `apps/api/src/okun-os-route.ts` (`GET /v1/okun/state`, `POST /v1/okun/execute`) registered in `apps/api/src/route-contract.ts` and `apps/api/src/index.ts`.
3. Add comprehensive integration tests covering corrupt/under-100/verified ledgers for `/v1/evals/status`, `/v1/ecosystem/release`, `/v1/ecosystem/century`, `/v1/edge/status`, plus `Sync.Wu -> Sync/Kai -> Sync/Compress -> Sync/Drop` secret redaction, idempotency replay/conflict, unbalanced ledger rejection (`DIVERGENT`), and missing/invalid vs valid `X-Approval-Token` gating (`NOT_EXECUTED` -> `VERIFIED`).
4. Run full verification (`pnpm test`, Python companion tests, `pnpm typecheck`, validators, `pnpm format:check`, `pnpm verify:full`), append Receipt `#193` to `kai_ledger.json`, commit + push, and boot/probe all 5 live House ports (`:3000`, `:3001`, `:5000`, `:8088`, `:11434`).
