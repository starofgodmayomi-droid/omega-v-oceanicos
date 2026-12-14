# Assignment 120 — Full-Stack Execute SSE Stream, Model Reason Surfacing & VibeOS Water Sync Action

- **Branch:** `agent/antigravity/p17-execute-stream-diagnostics-and-water-pill`
- **Scope:**
  - `apps/api/src/invisible-computer.ts`: route `brain|mind|soul|water|formless|avro` local queries cleanly across `/v1/house/water-sync`, `/v1/house/body`, `/v1/house/sync`, `:3001 /api/water-sync`, and `node bin/oceanicos.mjs house --water`.
  - `apps/api/src/presence-bridge-route.ts` & `bin/oceanicos.mjs`: return `reason: verified.reason` from `bridgeHandler` and surface `b.reason ?? b.modelError` in `oceanicos house` when inference yields empty output or timeout.
  - `apps/api/src/execute-route.ts` & `apps/api/src/index.ts`: add optional `onEvent` callback on `registerExecuteRoute` wired to `broadcastHouseEvent` so `POST /api/execute` streams `EXECUTE_CYCLE` events live on `/v1/stream`.
  - `apps/web/src/VibeOS.tsx`: add interactive `Open Sync` button on the `Water Formless` `<StatusPill>` opening `PresenceBridgeModal`.
  - Tests: `tests/integration/execute-route.integration.test.ts`, `tests/integration/presence-bridge.integration.test.ts`.
- **Verification Gate:** `pnpm build`, `pnpm --recursive run typecheck`, integration & DOM suites, `pnpm validate:swarm`, CodeQL, and live 5-port runtime checks.
