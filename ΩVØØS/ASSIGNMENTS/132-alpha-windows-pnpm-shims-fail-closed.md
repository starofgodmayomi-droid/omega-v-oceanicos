# Assignment 132-alpha: Windows pnpm Shims Chaining & Fail-Closed Exit Codes

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `IN_PROGRESS`

## Problem Observed
1. Tracked repo-root `pnpm.cmd` invokes `"%APPDATA%\npm\pnpm.cmd" %*` **without `call`**, causing Windows `cmd.exe` to permanently transfer control and exit immediately after the first `pnpm` subcommand in `&&` chains (`pnpm test`, `pnpm test:e2e`, `pnpm typecheck`, `pnpm run totality`). This silently skipped `pnpm test:web`, all 46+ Node integration suites, `compress-repo-equation.ts`, `test:elion-veral`, and `test:swarm-ledger` while exiting `0`.
2. `pnpm.cmd` placed `exit /b %ERRORLEVEL%` inside parenthesized `if (...)` blocks where `%ERRORLEVEL%` is expanded at parse time before the callee executes, masking failures with exit code `0`.
3. Tracked repo-root `pnpm.ps1` lacked `exit $LASTEXITCODE`, returning exit code `0` even when delegated `pnpm.cmd` commands failed, and neither shim guarded its fallback against recursive self-invocation.

## Bounded Scope
1. Update `pnpm.cmd` to resolve the host `pnpm.cmd` outside `%~f0`, invoke it with `call "%PNPM_BIN%" %*`, and return `exit /b %ERRORLEVEL%` outside any parenthesized block (exiting `127` if unresolvable).
2. Update `pnpm.ps1` to guard empty env vars, exclude itself and local `pnpm.cmd` from `Get-Command -All` lookup, exit `127` if unresolvable, and explicitly `exit $LASTEXITCODE`.
3. Add `tests/integration/windows-pnpm-shims.integration.test.ts` verifying cross-platform source invariants plus live `cmd.exe` chaining & non-zero failure propagation on Windows, and wire it into `package.json` `test` and `test:e2e` scripts.
4. Execute `pnpm test` end-to-end on Windows (verifying every chained step actually runs!), run Python/validators/totality, append Receipt `#192`, commit + push, and restart/verify all 5 live House ports.
