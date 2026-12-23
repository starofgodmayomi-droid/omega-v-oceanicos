# Assignment 126 — Finite entities inside the current ΔVRØ house

- **Branch:** `agent/grok/finite-entities-current-main`
- **Why:** Pull request #794 was opened against an older main. Current main already projects the eight live limbs through the 4×4×4×4 body. That pull request also rewrote `kai_ledger.json` with escaped Unicode. Do not merge it.
- **Scope:** On current main, `GET /v1/house/body` still has `entityCount: 1` and now lists admitted `pnpm-workspace.yaml` paths as finite entities. `VERIFIED` means `package.json` was observed. A missing path stays `UNKNOWN`. Truth Weaver is added only when that observation is supplied. The 360° round trip includes the extra limbs. `pnpm dev:house` builds when `apps/api/dist/index.js` is missing and uses `corepack pnpm` when `pnpm` is not on PATH.
- **Not claimed:** a timed 10-minute clone, deployment, Belville, Ollama, or that a present package.json means the package is healthy. Source-only packages outside the workspace stay outside.
- **Verification:** `node --experimental-strip-types --test apps/api/src/__tests__/single-house-body.test.mjs`, then the presence-bridge and house CLI integration tests after `pnpm --filter api... build`.
