# ΩVØØS Order 128 — Windows SQLite Teardown Determinism & SAOS Live-Truth Probing

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Scope:**
  1. `apps/api/src/saos-flow-route.ts` & `apps/api/src/index.ts`: replace hardcoded `'VERIFIED'` and `'96 receipts'` in `GET /v1/saos/flow` with live `readLiveLedgerSummary()`, `probeRuntimeEndpoints()`, and `createTensorDav(8)` invariants (`saosOptions` injection on `CreateAppOptions`), preserving `UNKNOWN` when `:11434`/`:8088` are offline and `DIVERGENT` on DAV mismatch.
  2. `apps/web/src/VibeOS.tsx` & `apps/web/src/__tests__/dom/VibeOS.test.tsx`: preserve HTTP 200 `UNKNOWN`/`DIVERGENT` status in `parseSaosFlowObservation` and `runSaosFlowCheck` instead of mapping offline runs to `OBSERVED` or `VERIFIED`.
  3. `tests/integration/api-cors-auth.integration.test.ts`: order teardown hooks so `await app?.close()` releases SQLite handles before `rmSync(directory)` runs (fixing Windows `EPERM` teardown failures), plus add `/v1/saos/flow` live-truth integration assertions.
- **Gate:** `INSPECT_FIRST · ATTEST, DON'T ASSERT · UNKNOWN PRESERVED · 100% Windows test pass`.
