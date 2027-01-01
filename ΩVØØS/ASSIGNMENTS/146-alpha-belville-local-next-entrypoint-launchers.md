# Order 146 (Alpha) — Project Belville `:3001` Local Next.js Entrypoint Hardening

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811`
- **Domain:** Alpha (`bin/dev-server.mjs`, root `launch-oceanicos-desktop.bat`, `tests/integration/project-belville-nextjs.integration.test.ts`, `kai_ledger.json`)

## Scope
- `project-belville` is an isolated Next.js package (`package-lock.json`) excluded from `pnpm-workspace.yaml`. Running `pnpm exec next start` inside `project-belville` triggers `pnpm` network package resolution/download instead of launching the installed Next binary.
- Updated both `launch-oceanicos-desktop.bat` and `bin/dev-server.mjs` (`pnpm dev:house`) to invoke `project-belville/node_modules/next/dist/bin/next` directly (with `node_modules/.bin/next[.cmd]` fallback and `pnpm exec` final fallback) so `:3001` starts immediately offline when installed.
- Added launcher entrypoint contract verification in `tests/integration/project-belville-nextjs.integration.test.ts`.
