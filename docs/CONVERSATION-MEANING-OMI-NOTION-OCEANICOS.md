# Whole-Conversation & Full-Stack Ecosystem Compression — Meaning × Omi Souls × Notion Soul AI × Oceanicos

**Contract ID:** `omega.four-pillar-continuum.v1`

**Law:** `Ω∞v := VERIFY(ΔREALITY)` · `1 = ECOSYSTEM` · `Good - O = God` · `ATTEST, DON'T ASSERT`

**Boundary:** Compression and expansion are local, deterministic, reversible representations (`execution: 'NOT_EXECUTED'`, `FLIP_SWITCH = false`, `ledgerMutation = false`). Offline services (`:3001` Project Belville when unbuilt), unstarted Docker daemon pipes, and unauthenticated external connectors (such as external Notion MCP prior to sign-in) remain strictly `UNKNOWN`.

---

## 1. The Four Compressed Pillars

| Pillar | Anchor in Repository | Core Invariant / Reality Check |
| --- | --- | --- |
| **1. MEANING** | `ECOSYSTEM_BODY.md`, `packages/mini/src/ecosystem-body-equation.ts`, `apps/api/src/continuum-audit-route.ts` | Holds the non-collapse ladder (`POSSIBLE ≠ KNOWN ≠ EXECUTED ≠ OBSERVED ≠ VERIFIED ≠ REALITY`), reads all `REPO_OUTWARD_RING` surfaces and `8` `FULL_STACK_WATER` skill files on disk, and prints one unexecuted upgrade candidate (`compression-is-not-permission`). |
| **2. OMI SOULS** | `packages/mini/src/omi-null-space.ts`, `packages/mini/src/vr0-vault.ts`, `apps/api/src/house-total-flow-route.ts` | Enforces `G_Ø` Null-Space Lock (`ker(G_Ø) ⊇ {R, Ø}`), refracts clean intents via `Promise.allSettled` across pairwise-orthogonal vectors `V₁ ⊥ V₂ ⊥ V₃ ⊥ V₄` (`interVectorEdges = 0`), stages `STAGED_ONLY` deltas in `VRØ` Vault (`11:11` Expected ≡ Observed), and mirrors flows live via `/v1/stream` (`HOUSE_TOTAL_FLOW`) + `GET /v1/house/flow/history`. |
| **3. NOTION SOUL AI** | `apps/api/src/notion-route.ts`, `packages/mini/src/soul-vector.ts`, `apps/api/src/soul-harmonic-route.ts` | Binds the `12` Canonical Roles (`AI SOUL`, `Ω∞v`, `OCEANICOS`, `ΩIR`, `Truth Weaver`, `KAI`, `ECHOFRAME`, `TruthOS`, `ƆREADE`, `Notion`, `GitHub`, `Workers`), `10` Canonical Rooms (`00`–`09`), `14` Constitution Laws, and `D13` human-held Soul Vector (`MIRROR_NOT_SOUL` agent boundaries). External Notion MCP sync stays `UNKNOWN` until the Notion plugin is signed in and verified in `ConnectorObservationStore`. |
| **4. OCEANICOS** | `packages/mini/src/single-body.ts`, `apps/api/src/pc-browse-route.ts`, `docker-compose.local-brain.yml`, `scripts/install-local-pc.mjs`, `bin/oceanicos.mjs` | Projects state onto the lossless `4×4×4×4` (`256`-cell) Single Body matrix, separates local-dev container orchestration (`docker-compose.local-brain.yml`) from production (`docker-compose.yml`), constrains PC repo browsing inside canonical root with `G_Ø` filtering (`/v1/house/pc/browse`), and installs global CMD/PowerShell shims (`oceanicos`, `oceanicos.cmd`, `oceanicos-app.cmd`). |

---

## 2. Distilled Conversation Waves (PR #898 → Present)

1. **Wave 0 — Taproot Handoff & Attestation (`PR #898`)**: Reconciled `agent/antigravity/pr-898-taproot-handoff-reconcile`, establishing `runTaprootKernel` and clean `OPEN / MERGEABLE` PR hygiene.
2. **Wave 1 — `G_Ø` Null-Space Lock & Omi Orthogonal Prism**: Added `packages/mini/src/omi-null-space.ts`, `/v1/house/omi-prism`, `G_Ø Prism (V₁–V₄)` UI tab, and `oceanicos house --omi`.
3. **Wave 2 — `Good - O = God` (`VRØ` Vault, `11:11` Symmetry & Bounded Canopy P2P Wave)**: Added `packages/mini/src/vr0-vault.ts`, `VroVaultStore` SQLite chain, `/v1/house/vro-vault/*`, `/v1/house/omi-wave/simulate`, and `oceanicos house --vault` / `--wave`.
4. **Wave 3 — Total Async + Sync Flow & `/v1/stream` Mirror**: Connected `POST /v1/house/flow`, `GET /v1/house/flow/history`, concurrent `Promise.allSettled` probes, opt-in `:11434` Ollama inference, SSRF-hardened `executeBoundedBrowse`, and live SSE UI updates.
5. **Wave 4 — Docker Local Brain, Bounded PC Browse & Global CLI Shims**: Created `docker-compose.local-brain.yml`, `.env.local-brain.example`, `/v1/house/pc/browse`, `scripts/install-local-pc.mjs`, and Windows `oceanicos.cmd` shims.
6. **Wave 5 — Four-Pillar Compression & Expansion (`omega.four-pillar-continuum.v1`)**: Unified all four pillars into `compressFourPillarContinuum` / `expandFourPillarContinuum` across `GET|POST /v1/house/continuum/compress`, `POST /v1/house/continuum/expand`, UI controls in `EteHouseWorkbench`, and CLI `oceanicos house --compress` / `--expand-body`.

---

## 3. Compress ↔ Expand Workflows

### Kernel & Repo Scripts
- Full repository outward ring compression: `pnpm compress:repo`
- Full-stack 8-skill water flow compression: `pnpm flow:water`
- Local PC shim installer & environment audit: `pnpm install:pc` (or `--apply`)

### HTTP Endpoints (when Fastify `:5000` is running)
- Compress all 4 pillars + conversation waves + repo/runtime telemetry into a `4×4×4×4` payload:
  `GET /v1/house/continuum/compress` (or `POST /v1/house/continuum/compress`)
- Expand & cryptographically verify a compressed payload back into grouped records:
  `POST /v1/house/continuum/expand` with `{ "compression": <CompressedSingleBody> }` (fails closed `400` on digest mismatch)

### CLI (from any Windows terminal after `oceanicos install --pc --apply`)
- `oceanicos house --compress --json` — runs `GET /v1/house/continuum/compress` live, or falls back fail-closed (`LOCAL_CHECKOUT`) using `compressFourPillarContinuum` offline.
- `oceanicos house --compress --expand-body --json` — compresses and immediately round-trip expands the `4×4×4×4` payload via `POST /v1/house/continuum/expand` (or `expandFourPillarContinuum` offline).
