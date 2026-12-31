# Order 171 — Gamma: Compressed Ecosystem Body Manifest & Drift Validator

- **Branch**: `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain**: **Gamma** (`ECOSYSTEM_BODY_COMPRESSED.md`, `scripts/validate-ecosystem-compressed.mjs`, `tests/integration/ecosystem-body-compressed.integration.test.ts`)
- **Upstream Prompt**: Reverse-compress the AVRØ HOUSE × OCEANICOS (`Ω∞v`) repository into a single ultra-dense, evidence-first `ECOSYSTEM_BODY_COMPRESSED.md` manifest mapped across all 5 SAOS layers (`L1 Δ`, `L2 Σ`, `L3 Θ`, `L4 Ψ`, `L5 Ω`).

## Summary of Changes

1. **`ECOSYSTEM_BODY_COMPRESSED.md`**:
   - Reverse-compressed directly from live manifests (`pnpm-workspace.yaml`, `apps/api/package.json`, `apps/web/package.json`, `project-belville/package.json`, `kai_ledger.schema.json`, `prisma/*.prisma`), runtime contracts (`apps/api/src/route-contract.ts`, `packages/mini/src/ecosystem-body-equation.ts`), and `omega-raw-dump.txt` (generated cleanly via `repomix`).
   - Reconciles 7 observed SAOS v1 claims against repository ground truth (zero `zod` dependencies, `:8088` `tensor-only` `/voice->404`, React `^19.3.0`/`19.3.1`, `pnpm verify:full -> oceanicos-totality.mjs`, `HMAC-SHA256 | Ed25519` only, `dav 8 --json` vs `cycle --json`, L4 placement for `taproot/`, `ΩVØØS/backend_magic.ts`, and `projects/ancestral-oracle/`).
   - Accounts for all `75` directories in `packages/` (`19` workspace members split `9` API-declared + `10` workspace-only, `51` source-only `[OBSERVED]`, `5` build-residue-only `[STAGED_ONLY]`), `2` apps, `209` `API_ROUTE_INVENTORY` routes, `40` `REPO_OUTWARD_RING` surfaces, `25` Prisma models (`5` core + `20` Ete), and core `fn(in) -> out` signatures + 1-line arrow flows.
2. **`scripts/validate-ecosystem-compressed.mjs`**:
   - Automated parity check verifying live counts, workspace members, internal deps, `packages/*` classification, `API_ROUTE_INVENTORY` routes, `REPO_OUTWARD_RING` count, `kai_ledger.schema.json` required fields, Prisma models, existence of referenced paths on disk, LF line endings, and anti-hallucination negative assertions.
3. **`tests/integration/ecosystem-body-compressed.integration.test.ts`**:
   - Node `--experimental-strip-types` integration test enforcing structural parity and negative drift guards.
