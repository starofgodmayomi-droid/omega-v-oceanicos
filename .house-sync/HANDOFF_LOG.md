# House handoff

| When | Agent | Scope | Status | Ports | Next |
| --- | --- | --- | --- | --- | --- |
| 2026-12-09T02:45:00Z | grok | `bin/dev-server.mjs` | VERIFIED for the boot plan only | none started by this pass | Do not edit files already in open PRs #785, #787, #762, #770, or #714. `kai_ledger.json` was left untouched because those PRs already append it. |

`pnpm dev` and `pnpm dev:house` now build `apps/api` when `apps/api/dist/index.js` is missing, then start the spine. `--dry-run` prints the plan and does not launch processes. `execution` on that plan stays `NOT_EXECUTED`.

Observed: `node --test bin/dev-server.test.mjs` — 3 passed. Full `pnpm test` and `pnpm lint` were not run. Belville `:3001`, voice `:8088`, and Ollama `:11434` were not started. This entry is not a deployment.
