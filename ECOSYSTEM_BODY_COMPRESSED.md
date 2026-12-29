# ECOSYSTEM_BODY_COMPRESSED — Ω∞v OCEANICOS × AVRØ HOUSE (SAOS v1)

> **Doctrine:** `ATTEST, DON'T ASSERT` | Reality = Final Authority | `Expected ≡ Observed` | `FLIP_SWITCH=false` | Fail-Closed (`503 UNKNOWN` | `422 DIVERGENT` | `NOT_EXECUTED`)
> **Canonical Loop:** `DROP -> DISTINGUISH -> VALIDATE -> AUTHORIZE -> ADMIT -> BOUND -> EXECUTE -> OBSERVE -> RECONCILE -> ATTEST -> REMEMBER -> NEXT Δ`
> **Note:** Reverse-compressed strictly from live workspace AST, manifests, schemas, tests, and runtime contracts. Read-only docs (`ECOSYSTEM_BODY.md`, `CHARTER.md`, `FORMLESS.md`, `ΩVØØS/CORE/ECOSYSTEM_BODY.md`, `ΩVØØS/00_SOUL/human_root.txt`) remain immutable.

---

## 0. EVIDENCE VOCABULARY & SAOS v1 RECONCILIATION

* **Evidence Tags:** `[VERIFIED]` (scoped test/build/probe proof) | `[OBSERVED]` (source/file captured on disk with provenance) | `[STAGED_ONLY]` (config/scaffold/build-residue present != active/deployed) | `[UNKNOWN]` (insufficient runtime/external proof -> fail closed).
* **Terminal Failure/Boundary States:** `UNKNOWN` | `DIVERGENT` (`Expected != Observed` or KAI trap match) | `NOT_EXECUTED` (authority `< required` or dry/compression-only) | `STAGED_ONLY` | `PAPER_ONLY`.
* **Reconciled Claims vs Repo Ground Truth:**
  * `zod` count = `0` across `package.json`, `packages/*`, and `apps/*`; schemas use manual TypeScript guards in `@oceanicos/types` (`packages/types/src/`).
  * `:8088` (`companion/python/main.py`) runs `surface: "tensor-only"` (`/health`, `/tensor`, `/tensor/{size}`, `/audit`, `/echo`, `/chat`, `/okun/*`); `/voice` returns `404` (`skills/voice-bridge/SKILL.md` is a skill doc only).
  * `apps/web` (`:3000`) uses Vite `6` + React `^19.3.0`; `project-belville` (`:3001`) uses Next `16.5.0` + React `19.3.1`.
  * `pnpm verify:full` executes `node scripts/oceanicos-totality.mjs` (`pnpm install --frozen-lockfile -> pnpm build -> pnpm typecheck -> pnpm test:e2e -> pnpm smoke:api`), not `format:check`.
  * `packages/attestation` supports `HMAC-SHA256` (`OCEANICOS_SIGNING_KEY` / `OMEGA_SIGNING_KEY`) and `Ed25519` (`OCEANICOS_ED25519_PRIVATE_KEY` / `OMEGA_ED25519_PRIVATE_KEY`) only.
  * `node bin/oceanicos.mjs dav 8 --json` outputs pure JSON; `node bin/oceanicos.mjs cycle --json` emits header banner lines before JSON.
  * `taproot/`, `ΩVØØS/backend_magic.ts`, and `projects/ancestral-oracle/` belong to **L4 Compute (`Ψ`)** (`ancestral-oracle` = standalone Python Telegram bot `[OBSERVED]`, live connector `[UNKNOWN]`), not L5.

---

## 1. 5-LAYER SAOS TOPOLOGY & PORT MATRIX

| Layer | Symbol | Verified Paths (`[VERIFIED]` / `[OBSERVED]` / `[STAGED_ONLY]`) | Runtime / Port | Boundaries & Role |
|---|---|---|---|---|
| **L1: Root** | `Δ` | `CHARTER.md`, `SECURITY.md`, `AGENTS.md`, `SWARM_PROTOCOL.md`, `ECOSYSTEM_BODY.md`, `FORMLESS.md`, `OMEGA_UPGRADE_MAX_COMPRESS.md`, `bin/oceanicos.mjs`, `bin/dev-server.mjs`, `src/Δ/`, `src/delta/`, `src/flip-switch.ts`, `src/FULL_STACK_SELF.ts`, `shared/manifest.json`, `avro-house/`, `ΩVØØS/00_SOUL/`, `ΩVØØS/CORE/`, `ΩVØØS/ASSIGNMENTS/`, `skills/*` (`29` dirs, `22` validated contracts `[VERIFIED]`), `scripts/*`, `.github/workflows/verify.yml`, `docs/*` | Terminal / Git (`[VERIFIED]`) | Sovereign human root & veto. CLI (`status|cycle|offline|mesh|attest|keys|mood|stream|omega|dav|house|sync|help`). `FLIP_SWITCH=false`. |
| **L2: Immune** | `Σ` | `packages/verification` (`@oceanicos/verification` `[VERIFIED]`), `packages/attestation` (`@oceanicos/attestation` `[VERIFIED]`), `packages/auth` (`@omega-v/auth` `[VERIFIED: Unit]`), `kai_ledger.json`, `kai_ledger.schema.json`, `kai-ledger.jsonl`, `apps/api/kai-ledger.jsonl`, `scripts/validate-*.mjs`, `src/Σ/`, `src/sigma/`, `apps/api/src/invisible-computer.ts`, `companion/python/oceanicos_companion.py`; source-only `[OBSERVED]`: `packages/{dissensus,evidence,governance,governor,policy,security}` | Kernel / JSONL / Append-Only Ledger | KAI Shield, `HMAC-SHA256` & `Ed25519` receipts, DAV Tensor `T[i,j,k,l]=i+j+k+l` (`2*N^4*(N-1)` -> `4:1536, 6:12960, 8:57344`, `t0=0`), append-only `ΩVØØS-SWARM/1` ledger (`checksum: "30013030"`). |
| **L3: Spine** | `Θ` | `apps/api` (`api`, `209` `API_ROUTE_INVENTORY` routes in `apps/api/src/route-contract.ts`, `9` internal deps `[VERIFIED]`), `packages/types` (`@oceanicos/types` `[VERIFIED]`), workspace-only `[VERIFIED: Unit]`: `packages/{worker,gateway,webhook,coordination}`; `prisma/{schema,ete-house}.prisma`, `apps/api/src/composio-gateway.ts` (live `[UNKNOWN]`), `src/Θ/`, `src/theta/`; `[STAGED_ONLY]`: `infra/{README.md,nginx.conf}`, `docker-compose.yml`, `docker-compose.base44.yml`, `packages/authorization`; source-only `[OBSERVED]`: `packages/{bridge,cli,dispute,dht,federation,mesh,registry,relay,sdk,vaas}` | `:5000` Fastify 5 CommonJS / SQLite (`better-sqlite3` \| `node:sqlite`) | Bounded admission, SQLite stores (`oceanicos.db*`), worker leases, rate limits, manual TS contracts (`NO ZOD`), Vite `/api` proxy target. |
| **L4: Compute** | `Ψ` | `companion/python/` (`main.py`, `test_main.py` `[VERIFIED]`), Ollama local runtime (`qwen2.5:0.5b`, `nomic-embed-text` `[OBSERVED]`), `packages/mini` (`@oceanicos/mini` `[VERIFIED]`), `packages/remember` (`@oceanicos/remember` `[VERIFIED]`), `packages/observer` (`@oceanicos/observer` `[VERIFIED]`), `packages/kernel` (`@omega-v/kernel` ESM `[VERIFIED]`), `packages/mood` (`@omega-v/mood` `[VERIFIED]`), `packages/oreade` (`@omega-v/oreade` `[VERIFIED]`), workspace-only `[VERIFIED: Unit]`: `packages/{ir,compiler,evolution,pipeline,paper-trading}`; `taproot/` (`NOT_EXECUTED`), `ΩVØØS/{app.py,backend_magic.ts}`, `src/Ψ/`, `src/psi/`, `ai_os_workspace/os_memory.json`, `projects/ancestral-oracle/` (`[OBSERVED]`, Telegram `[UNKNOWN]`); `[STAGED_ONLY]`: Compose Qdrant `:6333/:6334`, `continuum/packages/`, `packages/{generative,inference,pluralism,vector}`; source-only `[OBSERVED]`: `35` dirs (sec 2) | `:8088` Uvicorn (`tensor-only`, `/voice->404`) / `:11434` Ollama | Local cognition, DAV tensor, Okun oil/water fold, Taproot cent flow (`NOT_EXECUTED`), BPE (`minbpe.ts`), Etete 14D ecology, local embedding vectors. |
| **L5: Skin** | `Ω` | `apps/web` (`web` `[VERIFIED: 22 DOM suites]`), `project-belville` (`[VERIFIED: Integration]`), `ONE_FILE_OS.js` (`6/6` `[VERIFIED]`), `src/Ω/`, `src/omega/`, `apps/web/src/lib/{house-async-spine,stream-events,llm-client}.ts`, `apps/web/src/probe-response.ts`, `public/Glober/` | `:3000` Vite 6 (`React ^19.3.0`) / `:3001` Next `16.5.0` (`React 19.3.1`) | VibeOS 6-face `HouseSurfaceDock`, `InvisibleComputer`, `ProjectBelvilleTerminal`, `TaprootKernelPanel`, `EteHousePanel`, `SingleBodyPanel`, `WaterFlowPanel`, `WholeEcosystemDashboard`. |

---

## 2. WORKSPACE & PACKAGE ACCOUNTING (`75` DIRS IN `packages/` + `2` IN `apps/` = `77`)

`pnpm-workspace.yaml` declares **`21` workspace members**: `19` packages (`9` imported by `apps/api/package.json` + `10` workspace-only) + `2` apps (`apps/api`, `apps/web`). Non-workspace `packages/*` total **`56`** directories: **`51`** source-only `[OBSERVED]` + **`5`** build-residue-only `[STAGED_ONLY]` (`authorization`, `generative`, `inference`, `pluralism`, `vector` containing stale `dist`/`node_modules` without `src`/`package.json`), plus root file `packages/README.md`.

### 2A. Active `apps/api` Dependency Packages (`9`) + `apps/` (`2`)

| Path | Package Name | Layer | Deps (`@...`) | State | Key Exported Surface (`src/index.*`) |
|---|---|---|---|---|---|
| `packages/types` | `@oceanicos/types` | `Θ` | `0` | `[VERIFIED]` | `IObservation`, `IEvidence`, `IMiniBlock`, `VerificationResult`, `Attestation`, `OmegaStatusVector`, `OmegaChangeRecord`, `RealityStatus`, `SceneSimulation` |
| `packages/observer` | `@oceanicos/observer` | `Ψ` | `@oceanicos/types` | `[VERIFIED]` | `ObserverEngine`, `observePlanetaryBase`, `GlobalComputeTelemetry` |
| `packages/verification` | `@oceanicos/verification` | `Σ` | `@oceanicos/types`, `@oceanicos/observer` | `[VERIFIED]` | `VerificationEngine`, `DeclarativeVerificationEngine`, `verifyPlanetarySovereignty`, `createTensorDav`, `verifyTensorDav`, `canonicalTensorDavPayload` |
| `packages/remember` | `@oceanicos/remember` | `Ψ` | `@oceanicos/types`, `@oceanicos/verification` | `[VERIFIED]` | `RememberEngine`, `PluralisticHashChain`, `LocalEmbeddingMemory`, `REMEMBER_GENESIS_INDEX`, `REMEMBER_POW_PREFIX` |
| `packages/mini` | `@oceanicos/mini` | `Ψ` | `@oceanicos/types`, `@oceanicos/observer`, `@oceanicos/verification`, `@oceanicos/remember` | `[VERIFIED]` | `MiniKernel`, `runTaprootKernel`, `compressSingleBody`, `compressRepoEquation`, `compressFullStackWater`, `evaluateOkunCycle`, `evaluateEteTransition`, `runOmegaChangePipeline`, `trainBPE` |
| `packages/attestation` | `@oceanicos/attestation` | `Σ` | `@oceanicos/types` | `[VERIFIED]` | `AttestationService`, `verifyEd25519`, `SIGNING_KEY_ENV`, `ED25519_KEY_ENV`, `SigningAlgorithm` (`HMAC-SHA256 \| Ed25519`) |
| `packages/kernel` | `@omega-v/kernel` | `Ψ` | `0` (ESM) | `[VERIFIED]` | `OceanicosKernel`, `EpistemicClassification`, `OceanicIntentSpec`, `CanonicalStateNode`, `KernelCapabilitySnapshot` |
| `packages/oreade` | `@omega-v/oreade` | `Ψ` | `0` | `[VERIFIED]` | `classifySymbolicIntent`, `buildSymbolicDrop`, `renderPidginBoundary`, `SYMBOLIC_MODES`, `DROP_KINDS` |
| `packages/mood` | `@omega-v/mood` | `Ψ` | `0` | `[VERIFIED]` | `MoodEvaluator`, `createMoodContext`, `normalizeMoodSignal`, `proposeMoodAdaptation`, `proposeMoodCodex` |
| `apps/api` | `api` | `Θ` | `9` internal + `@fastify/cors`, `@fastify/rate-limit` | `[VERIFIED]` | `createApp`, `app`, `parseCorsOrigins`, `operatorIdentityAllowed`, `EteHouseStore`, `evaluateHarmonicPreflight`, `soulHarmonicGate` |
| `apps/web` | `web` | `Ω` | `0` workspace (`react ^19.3.0`) | `[VERIFIED]` | Vite 6 UI shell, `apps/web/src/App.tsx`, `apps/web/src/VibeOS.tsx`, `apps/web/src/InvisibleComputer.tsx`, `apps/web/src/HouseSurfaceDock.tsx`, `apps/web/src/lib/house-async-spine.ts` |

### 2B. Workspace-Only Packages (`10`, NOT imported by `apps/api/package.json`)

| Path | Name | Layer | Deps (`@...`) | State | Key Exported Surface (`packages/*/src/index.ts`) |
|---|---|---|---|---|---|
| `packages/paper-trading` | `@oceanicos/paper-trading` | `Ψ` | `0` | `[VERIFIED: PAPER_ONLY]` | `PaperTradingEngine`, `verifyPaperReceiptChain`, `PAPER_TRADING_MODE` |
| `packages/gateway` | `@omega-v/gateway` | `Θ` | `@oceanicos/types` | `[VERIFIED: Unit]` | `OceanicosGatewayEngine`, `RateLimitTier`, `GatewayDecision`, `SignedRequest` |
| `packages/ir` | `@omega-v/ir` | `Ψ` | `@oceanicos/types` | `[VERIFIED: Unit]` | `OceanicumVM`, `Opcode`, `IRProgram`, `VMExecutionResult` |
| `packages/compiler` | `@omega-v/compiler` | `Ψ` | `@oceanicos/types`, `@omega-v/ir` | `[VERIFIED: Unit]` | `RuleCompiler` |
| `packages/evolution` | `@omega-v/evolution` | `Ψ` | `@oceanicos/types`, `@omega-v/compiler` | `[VERIFIED: Unit]` | `EvolutionEngine`, `VerificationRule`, `DriftAnalysis`, `EvolutionProposal` |
| `packages/coordination` | `@omega-v/coordination` | `Θ` | `0` | `[VERIFIED: Unit]` | `ParallelExecutor`, `runCoordinationEvidenceProbe`, `activateWorkersAndBuilders`, `activateAdmittedWorkersAndBuilders` |
| `packages/auth` | `@omega-v/auth` | `Σ` | `@oceanicos/types` | `[VERIFIED: Unit]` | `OceanicosAuthEngine`, `DIDDocument`, `AuthTokenPayload`, `TokenVerificationResult` |
| `packages/webhook` | `@omega-v/webhook` | `Θ` | `@oceanicos/types` | `[VERIFIED: Unit]` | `OceanicosWebhookEngine`, `WebhookSubscription`, `WebhookDeliveryAttempt` |
| `packages/worker` | `@omega-v/worker` | `Θ` | `0` | `[VERIFIED: Unit]` | `OceanicosWorkerPool`, `WorkerNode`, `BuildJob`, `BuildAttestation` |
| `packages/pipeline` | `@omega-v/pipeline` | `Ψ` | `@omega-v/worker` | `[VERIFIED: Unit]` | `OceanicosPipelineEngine`, `PipelineRun`, `PipelineRunResult` |

### 2C. Off-Workspace `packages/*` (`51` Source-Only `[OBSERVED]` + `5` Stale Build-Residue `[STAGED_ONLY]`)

* **L2 Immune (`6` `[OBSERVED]`):** `dissensus`, `evidence`, `governance`, `governor`, `policy`, `security`.
* **L3 Spine (`10` `[OBSERVED]` + `1` `[STAGED_ONLY]`):** `bridge`, `cli`, `dispute`, `dht`, `federation`, `mesh`, `registry`, `relay`, `sdk`, `vaas` (`[OBSERVED]`); `authorization` (`[STAGED_ONLY]`: `dist`,`node_modules` only).
* **L4 Compute (`35` `[OBSERVED]` + `4` `[STAGED_ONLY]`):** `agents`, `amm`, `analytics`, `attestor`, `benchmark`, `consensus`, `contract`, `da`, `edge`, `enclave`, `evm`, `friction`, `graph`, `green`, `human`, `intent`, `learning`, `lexicon`, `mempool`, `notary`, `oracle`, `orchestrator`, `replay`, `reputation`, `rollup`, `runtime`, `sandbox`, `scheduler`, `sequencer`, `sharding`, `staking`, `store`, `telemetry`, `vault`, `zk` (`[OBSERVED]`); `generative`, `inference`, `pluralism`, `vector` (`[STAGED_ONLY]`: build residue only, plus `continuum/packages/`).

---

## 3. SCHEMAS, INVARIANTS, AND `API_ROUTE_INVENTORY` (`209` ROUTES)

### 3A. Mathematical & Schema Contracts
* **DAV Tensor (`packages/verification/src/tensor-dav.ts`):** `T[i,j,k,l] = i + j + k + l`, `t0 = 0`, `Sum = 2 * N^4 * (N - 1)` -> `N=4 => 1,536` | `N=6 => 12,960` | `N=8 => 57,344`.
* **Single Body 4×4×4×4 (`packages/mini/src/single-body.ts`):** `SINGLE_BODY_SHAPE = [4,4,4,4]`, `SINGLE_BODY_CAPACITY = 256`, axes `layer x organ x form x evidence` (`body.layers.v1`).
* **Drop-Witness Schema (`kai_ledger.schema.json`, JSON Schema 2020-12):** required `["entryId","timestamp","authorizedBy","flipSwitch","n","dimension","t0","sha256"]`, `additionalProperties: false`, `authorizedBy === "AVRO_HOUSE_HUMAN"`, `flipSwitch === false`, `n in {4,6,8}`, `dimension in {1536,12960,57344}`, `t0 === 0`, `sha256: /^[a-f0-9]{64}$/`.
* **Swarm Ledger Contract (`kai_ledger.json` + `scripts/validate-swarm-ledger.mjs`):** `ΩVØØS-SWARM/1`, `checksum: "30013030"`, `agent/<platform>/<task>` branch regex, non-decreasing ISO timestamps, `tests_passed: true` paired with 64-hex `evidence_hash` on `VERIFIED` receipts, append-only LF format.
* **SQLite Runtime DBs (`apps/api/src/sqlite.ts`):** `oceanicos.db`, `oceanicos.db.kai.db` (`KaiMemory`, `OmegaIR_Contracts`), `oceanicos.db.belville.db`, `oceanicos.db.entity-visibility.db`, `oceanicos.db.ete-consent.db`, `oceanicos.db.okun.db`, `omega-commands.db`, plus `project-belville` `prisma/belville.db`.
* **Prisma Schemas (`prisma/`):**
  * `prisma/schema.prisma` (`5` models): `Clue`, `ClueEdge`, `Artifact`, `AnomalyEvent`, `SimulantSession`.
  * `prisma/ete-house.prisma` (`20` models): `FlowState`, `ThresholdDream`, `VisionNode`, `LineageRoot`, `OriginVault`, `LineageRecord`, `EteteLineageRecord`, `PresenceSession`, `Dimension14dRecord`, `EteHouseOutbox`, `EteHouseholdConsent`, `EteConsentAudit`, `EteSanctuaryPolicy`, `EteSanctuaryAudit`, `EteResourceObservation`, `EteActionProposal`, `EteActionAudit`, `EteGenerationalMemory`, `EteMemoryRevision`, `EteCivicBridgeExchange`.

### 3B. `API_ROUTE_INVENTORY` (`209` Routes in `apps/api/src/route-contract.ts`)

| Prefix Group | Count | Primary Handler / Domain |
|---|---|---|
| `/v1/house/ete/*` + `/api/v1/house/ete/*` | `59` (`33 + 26`) | `apps/api/src/ete-house-route.ts` (consent, sanctuary, resources, actions, memories, civic bridge) |
| `/v1/omega` | `24` | `apps/api/src/omega.ts` (commands, admit/approve/execute/lease-execute/observe/verify, workers, connectors) |
| `/v1/reality` | `12` | `apps/api/src/reality-{route,tools-route,browser-route}.ts` (tools, circuit-breaker, failsafe, browser, status) |
| `/v1/ecosystem` | `8` | `apps/api/src/ecosystem-{route,release-route}.ts` (`body`, `equation`, `release`, `century`, `status`) |
| `/v1/belville` | `8` | `apps/api/src/belville-route.ts` (`state`, `clues`, `edges`, `artifacts`, `decode-six`, `reset`, `stream`) |
| `/v1/house` + `/api/v1/house` | `8` (`6 + 2`) | `apps/api/src/single-house-body.ts`, `soul-harmonic-route.ts` (`body`, `sync`, `water-sync`, `async`, `soul/preflight`) |
| `/api/*` | `7` | Aliases: `/api/tensor/:size*`, `/api/execute`, `/api/chat`, `/api/kai/memory*` |
| `/v1/taproot` + `/api/v1/taproot` + `/taproot` | `7` (`3 + 3 + 1`) | `apps/api/src/taproot-route.ts` (`/kernel`, `/cent-flow`) |
| `/v1/brain` + `/api/v1/brain` | `6` (`3 + 3`) | Local embedding RAG (`rag/status`, `rag/index`, `rag/search`) |
| `/jobs` | `6` | `apps/api/src/jobs.ts` (`GET|POST /jobs`, `claim`, `complete`, `fail`) |
| `/v1/okun` + `/api/v1/okun` | `4` (`3 + 1`) | `apps/api/src/okun-os-route.ts` (`/state`, `/compress`, `/execute`) |
| `/v1/presence` | `4` | `apps/api/src/presence-bridge-route.ts` (`state`, `voice-synth`, `bridge`, `continuum-run`) |
| `/v1/value-navigator` | `4` | `apps/api/src/value-navigator-route.ts` (`proposals`, `observe`) |
| `/v1/continuum` + `/api/v1/continuum` | `3` (`2 + 1`) | `apps/api/src/continuum-{audit,activation}-route.ts` |
| `/v1/mood` | `3` | `apps/api/src/index.ts` (`/v1/mood`, `/v1/mood/codex`, `/v1/mood/codex/proposal`) |
| `/kai` | `3` | `apps/api/src/execute-route.ts` (`/kai/memory`, `:id`, `:id/reconcile`) |
| `/v1/block`, `/v1/miner`, `/v1/mesh`, `/persistence`, `/attest` | `15` (`3 x 5`) | `apps/api/src/{index,mesh-route,persistence}.ts` |
| `/tensor`, `/v1/local-actions`, `/v1/studio`, `/v1/notion`, `/v1/kernel`, `/v1/therapeutic` | `12` (`2 x 6`) | `apps/api/src/{tensor-dav,local-actions-status,studio,notion,index}-route.ts` |
| `/health`, `/v1/evals`, `/v1/edge`, `/v1/saos`, `/v1/companion`, `/v1/navigator`, `/v1/dependencies`, `/v1/attest`, `/v1/cycle`, `/v1/pipeline`, `/execute`, `/chat`, `/v1/stream`, `/v1/auth`, `/`, `/assets` | `16` (`1 x 16`) | Core health, stream SSE, execute, chat, attest, cycle, pipeline, evals, edge, saos, static web SPA fallback |

* **Next.js Belville `:3001` API (`project-belville/src/app/api/`):** `/api/board`, `/api/board/clues/[id]`, `/api/telemetry`, `/api/water-sync`.
* **`REPO_OUTWARD_RING` (`40` paths in `packages/mini/src/ecosystem-body-equation.ts`):** `25` outward surfaces (`ECOSYSTEM_BODY.md`, `OMEGA_UPGRADE_MAX_COMPRESS.md`, `CHARTER.md`, `AGENTS.md`, `README.md`, kernel/api/web/skill/cli/doc files) + `7` `EXECUTION_FLOW` + `8` `FULL_STACK_WATER` skill files.

---

## 4. CORE SIGNATURES (`fn(in) -> out`) & 1-LINE ARROW FLOWS

* **Executable Loop (`apps/api/src/execute-route.ts` + `apps/api/src/invisible-computer.ts`):**
  * `scanIntent(intent: string) -> ScamScanResult` | `requiredAuthorityFor(intent: string) -> AuthorityLevel`
  * `executeElion(intent: string, options) -> Promise<ElionResult>` | `verifyOmega(intent: string, text: string, contract) -> OmegaVerifyResult`
  * **Flow:** `POST /api/execute -> KAI_SCAN(scam->DIVERGENT) -> AUTHORITY(low->NOT_EXECUTED) -> ELION(local|opted-in-LLM) -> OMEGA_VERIFY(sha256 & expected==observed -> VERIFIED|UNKNOWN) -> KAI_REMEMBER(verified-only) -> COMPRESS(upgrade.execution=NOT_EXECUTED)`
* **Single Body 4×4×4×4 (`packages/mini/src/single-body.ts`):**
  * `compressSingleBody(layers: readonly SingleBodyLayer[]) -> SingleBodyCompression` | `expandSingleBody(input) -> SingleBodyExpansion` | `verifySingleBodyRoundTrip(layers) -> SingleBodyRoundTrip`
  * **Flow:** `layers -> MAP_256(4x4x4x4) -> SHA256_DIGEST -> COMPRESS -> EXPAND(DIGEST_MISMATCH->400) -> ROUND_TRIP_VERIFIED`
* **Ecosystem Body Equation (`packages/mini/src/ecosystem-body-equation.ts`):**
  * `observeOutwardFiles(root: string, ring?: readonly OutwardSurface[]) -> OutwardObservation` | `compressRepoEquation(surfaces) -> EquationCompression` | `expandRepoEquation(body) -> EquationExpansion` | `compressFullStackWater(root: string) -> FullStackWaterReport`
  * **Flow:** `OUTWARD_RING(40) -> READ_BOUNDED(256KiB) -> K(scam->DIVERGENT) -> EVIDENCE(empty->UNKNOWN) -> AUTHORITY(low->NOT_EXECUTED) -> EQUATION_Y(f) -> COMPRESS(upgrade.execution=NOT_EXECUTED)`
* **Okun Water & Oil (`packages/mini/src/okun-os.ts`):**
  * `evaluateOkunCycle(input: OkunCycleInput, options?) -> OkunCycleResult` | `compressWaterAndOil(...) -> WaterOilCompression` | `compressDeclaredWaterAndOil(root: string) -> WaterOilCompression` | `compressOkunWaterAndOil(...) -> OkunWaterOilCompression`
  * **Flow:** `DROP -> DISTINGUISH -> VALIDATE(redactOkunSecrets) -> AUTHORIZE(verifyOkunApprovalToken) -> ADMIT -> BOUND -> EXECUTE -> OBSERVE -> RECONCILE -> ATTEST -> REMEMBER -> NEXT_DELTA`
* **Taproot Cent Flow (`packages/mini/src/taproot.ts`):**
  * `runTaprootKernel(input) -> TaprootObservation` | `attestCentFlowRecord(record) -> CentFlowAttestation`
  * **Flow:** `DeltaVRO_Cent_Flow.mq5 -> OBSERVE_ONLY(execution=NOT_EXECUTED) -> VERIFY_ANATOMY -> ATTEST_HASH -> TAPROOT_KERNEL`
* **Etete House 14D (`packages/mini/src/ete-house.ts`):**
  * `evaluateEteTransition(input: EteTransitionInput) -> EteTransitionEvaluation` | `summarizeEteHouseContract(input?: EteHouseFoldInput) -> EteHouseContractSummary` | `attestEteHouseThroughTaproot(input: EteTaprootAttestationInput) -> CentFlowAttestation`
* **L5 Async UI Spine (`apps/web/src/probe-response.ts` + `apps/web/src/lib/house-async-spine.ts`):**
  * `postProbeJson<T>(url: string, body: unknown, signal?: AbortSignal) -> Promise<RequestProbeEnvelope<T>>`
  * **Flow:** `UI_TRIGGER -> AbortController -> postProbeJson(non-JSON/502/503->status-preserved) -> Promise.allSettled(preserve UNKNOWN|DIVERGENT) -> RENDER`
* **Verification Gate (`.github/workflows/verify.yml` + `package.json`):**
  * **Flow:** `git diff --check -> pnpm build -> pnpm lint -> pnpm test -> validate:skills -> validate:docs -> validate:ci -> flow:water -> compress:repo -> validate:swarm -> test:swarm-ledger`
