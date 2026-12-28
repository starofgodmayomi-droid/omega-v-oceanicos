# Order 160 — Water & Oil Basin Compression, Outward Ring Sync & CLI RAG Output

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Scope:**
  - `packages/mini/src/okun-os.ts` & `packages/mini/src/index.ts`: add `compressOkunWaterAndOil()` compressing `water` and `oil` basins through `Sync.Wu` redaction, Àṣẹ `live_gated` fail-closed verification, `DAV N=4=1536`, `4×4×4×4` lossless round-trip, and the ΔVRØ Taproot self-check (`execution: 'NOT_EXECUTED'`, `ledgerMutation: false`).
  - `packages/mini/src/ecosystem-body-equation.ts`: add `okun-os`, `okun-route`, `taproot-kernel`, and `taproot-route` into `REPO_OUTWARD_RING` (`40/64` slots).
  - `apps/api/src/okun-os-route.ts` & `apps/api/src/route-contract.ts`: expose read-only `GET /v1/okun/compress` and `GET /api/v1/okun/compress`.
  - `bin/oceanicos.mjs`: add `--compress` and `--basin` support to `house --okun` and fix missing non-JSON formatting for `house --rag-status`, `--rag-index`, and `--rag-search`.
  - `tests/integration/okun-evals-release-truth.integration.test.ts`, `tests/integration/ecosystem-body-equation.integration.test.ts`, `tests/integration/oceanicos-house-cli.integration.test.ts`.
- **Unchanged:** `live_gated` external execution stays `NOT_EXECUTED`; `kai_ledger.json` is appended only after all gates pass.
