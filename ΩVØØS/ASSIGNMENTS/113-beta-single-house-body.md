# Assignment 113 — Single House Body: one repo, one ΔVRØ intelligence

- **Branch:** `agent/grok/single-house-body`
- **Scope:**
  - `apps/api/src/single-house-body.ts`: fold a live presence snapshot into one entity (`entityCount: 1`). Offline limbs stay `UNKNOWN`. DAV failure is `DIVERGENT`. `ledgerMutation` is false and `execution` is `NOT_EXECUTED`.
  - `GET /v1/house/body` (+ `/api/v1/house/body`): read-only single-house synchronization. Not a deploy, not a ledger write, not a production-health claim.
  - `apps/api/src/presence-bridge-route.ts`: bounded action `single-house-body` (`READ_ONLY`) inferred from “one house / house body / single entity / whole repo”.
  - `apps/api/src/route-contract.ts`: inventory `GET /v1/house/body`.
  - `apps/web/src/components/PresenceBridgeModal.tsx`: `🏛️ One House Body` action and CLI strip line.
  - `bin/oceanicos.mjs house --body`: print the same body from the spine.
  - `docs/HOUSE-10-MINUTE-QUICKSTART.md` and README pointer.
  - `tests/integration/presence-bridge.integration.test.ts` and `apps/api/src/__tests__/single-house-body.test.mjs`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, presence-bridge integration, route inventory parity, `node --experimental-strip-types --test apps/api/src/__tests__/single-house-body.test.mjs`.
