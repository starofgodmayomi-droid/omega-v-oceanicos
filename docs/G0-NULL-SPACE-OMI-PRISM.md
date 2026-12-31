# G_Ø Null-Space Lock & Omi Orthogonal Prism — OCEANICOS Ω∞v

**Contract ID:** `omega.g0-omi-prism.v1`

**Axioms:** `ker(G_Ø) ⊇ {R, Ø}` · `V₁ ⊥ V₂ ⊥ V₃ ⊥ V₄` (`interVectorEdges = 0`) · `FLIP_SWITCH = false`

**Status:** Deterministic local air-gap projection, Fastify HTTP surface, ETE Workbench tab, and CLI subcommand. Executes nothing externally (`execution: 'NOT_EXECUTED'`, `externalNetworkSent: false`, `ledgerMutation: false`).

---

## 1. Null-Space Kernel (`G_Ø`)

Across the five ETE House / Taproot channels `{💧 Flow, Δ Delta, V Vector, R Resonance, Ø Origin}`:

- **Kernel `{R, Ø}` (`G_Ø(x) = null`):**
  - `R` (Resonance / Ancestral Lineage / Ledger / Taproot): `taproot/`, `kai_ledger.json`, `kai-ledger.jsonl`, `00_SOUL`, genealogical/contributory household memories.
  - `Ø` (Origin / Sanctuary / Secrets): `.env*`, `.omega/`, `*.pem`, `*.key`, private keys, seed/recovery phrases, OTPs, API/bearer tokens, passwords, signing/encryption keys.
- **Image `{💧, Δ, V}`:** bounded staged delta telemetry only.
- Any attempt to pass protected `{R, Ø}` paths, keys, or inline secret material through cleared channels or surface exports triggers `violationDetected: true` and fails closed with HTTP `422 DIVERGENT` (`G0_KERNEL_VIOLATION` or `NULL_SPACE_BYPASS_REFUSED`) without echoing secret values.

## 2. Omi Orthogonal 4-Vector Prism (`V₁ ⊥ V₂ ⊥ V₃ ⊥ V₄`)

Clean intents pass `scanKaixelionShield(intent)` (NFKC-normalized fraud/urgency/key detection) and are refracted via `Promise.allSettled` across orthogonal canonical basis vectors in ℝ⁴ (`I₄` Kronecker check, `crossTalk: false`):

| Vector | Symbol | Label | Role | Canonical Basis |
| --- | --- | --- | --- | --- |
| `V1_FLOW` | `💧` | FLOW | VRØ Action | `[1, 0, 0, 0]` |
| `V2_DELTA` | `Δ` | DELTA | Finite Diff | `[0, 1, 0, 0]` |
| `V3_VECTOR` | `V` | VECTOR | Runtime Bind | `[0, 0, 1, 0]` |
| `V4_MIRROR` | `Σ` | MIRROR | SHA-256 Attest | `[0, 0, 0, 1]` |

Before staging in Canopy (`transport: 'NONE'`, `status: 'STAGED_ONLY'`), `computeOmiDavInvariants()` independently recomputes `2 * N^4 * (N - 1)` through `createTensorDav` (`N=4: 1536`, `N=6: 12960`, `N=8: 57344`) and `runTaprootKernel` verifies the canonical digest.

## 3. Surfaces

- **Kernel (`@oceanicos/mini`):** `packages/mini/src/omi-null-space.ts` (`projectThroughG0NullSpace`, `refractOmiPrism`, `evaluateG0OmiPrism`, `verifyG0NullSpaceLaws`).
- **HTTP (`apps/api`):**
  - `GET /v1/house/omi-prism` (alias `/api/v1/house/omi-prism`) — read-only axioms, Sanctuary runtime status, DAV invariants, and live self-check (`200 VERIFIED`, `422 DIVERGENT`, `ledgerMutation: false`).
  - `POST /v1/house/omi-prism` (alias `/api/v1/house/omi-prism`) — bounded evaluation (`400` malformed/empty/overlong, `422 DIVERGENT` KAI Shield or `G_Ø` violation, `200 NOT_EXECUTED` when blocked by `FLIP_SWITCH=false` / Sanctuary / missing authority, `200 VERIFIED` for local record staging only).
- **Web (`apps/web`):** `G_Ø Prism (V₁–V₄)` tab in `EteHouseWorkbench.tsx` (inside `EteHousePanel`).
- **CLI:** `node bin/oceanicos.mjs house --omi [intent] [--json]` (live API when available, offline local checkout verification when API unreachable with `sanctuaryEnforcement: 'UNKNOWN'`).

---

## 4. VRØ Vault, 11:11 Symmetry & Bounded Canopy P2P Wave (`omega.vro-vault.v1`)

- **Kernel (`@oceanicos/mini`):** `packages/mini/src/vr0-vault.ts` (`stageVroDelta`, `reconcileVroSymmetry`, `simulateBoundedOmiWave`).
  - Staged deltas always start `status: 'NOT_EXECUTED'`, `outboxState: 'STAGED_ONLY'`, `transport: 'NONE'`, `externalNetworkSent: false`.
  - Requests setting `flipSwitchDispatchRequested: true` fail closed with HTTP `503` (`FLIP_SWITCH_ARMED`).
  - `11:11` symmetry (`reconcileVroSymmetry`) keeps Expected and Observed distinct: caller assertions stay `UNKNOWN` (`INDEPENDENT_SOURCE_REQUIRED`); mismatches yield `DIVERGENT`; only an `independent` observation whose SHA-256 recomputes and matches yields `VERIFIED`.
  - `simulateBoundedOmiWave` models `2 <= nodes <= 64`, `1 <= rounds <= 8` (`verified: false`, `externalPayments: 'NONE'`, `middlemanSkim: 0`).
- **Storage & HTTP (`apps/api`):** `VroVaultStore` (`.vro-vault.db` SQLite hash chain verifying both `entry_hash` and `sha256(expected) === expected_digest`), `GET /v1/house/vro-vault`, `POST /v1/house/vro-vault/stage`, `POST /v1/house/vro-vault/:id/reconcile`, and `POST /v1/house/omi-wave/simulate` (plus `/api/v1/house/...` aliases).
- **Web & CLI:** `VRØ Vault & 11:11` tab in `EteHouseWorkbench.tsx`; `node bin/oceanicos.mjs house --vault [intent] [--json]` and `node bin/oceanicos.mjs house --wave [--json]`.

---

## 5. Total Async + Sync Full-Stack Flow (`omega.house-total-flow.v1`)

- **API (`apps/api/src/house-total-flow-route.ts`):** `POST /v1/house/flow` (and `/api/v1/house/flow`) binds `KAI Shield` + `G_Ø` Lock + concurrent `Promise.allSettled` async fan-out (5-port presence, `:11434` Ollama brain health, `:8088` companion tensor, optional SSRF/Sanctuary-gated `executeBoundedBrowse`) + opt-in ELION/OMEGA inference + `VroVaultStore` staging (`STAGED_ONLY`, `NOT_EXECUTED`) + live `/v1/stream` SSE event `HOUSE_TOTAL_FLOW` for Web OS mirroring.
- **CLI & Dev Orchestrator (`bin/oceanicos.mjs`, `bin/dev-server.mjs`):**
  - `node bin/oceanicos.mjs house --pc [--json]` reads local PC runtime, GPU (`nvidia-smi`), built assets, and 5-port status without exposing environment secrets.
  - `node bin/oceanicos.mjs house --flow <intent> [--ollama] [--browse <url>] [--json]` executes `POST /v1/house/flow` live (or fails closed offline via `LOCAL_CHECKOUT`).
  - `bin/dev-server.mjs` routes runtime SQLite/JSONL state cleanly under `logs/oceanicos.db` and resolves Windows `ollama.exe` cleanly so booting all House services leaves git status clean.
