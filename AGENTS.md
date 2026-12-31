# Base44 Dev Environment — Ω∞v Oceanicos

## Stack
- **pnpm monorepo** (Node 22, pnpm 10). Workspace packages in `packages/*`, apps in `apps/api` and `apps/web`.
- **API** (`apps/api`): Fastify, CommonJS, port 5000. Depends on built workspace packages (`@oceanicos/*`, `@omega-v/kernel`).
- **Web** (`apps/web`): Vite 6 + React 18, port 3000. No workspace package dependencies; Vite transpiles TSX on the fly.
- **No external DB required.** Persistence is file-based SQLite (`node:sqlite` fallback when `better-sqlite3` isn't installed for the api package). Qdrant/Ollama are referenced in the original `docker-compose.yml` but are NOT used by the API code.

## Running
```bash
docker compose -f docker-compose.base44.yml up -d
```
- `setup` (one-shot): `pnpm install --frozen-lockfile` + `pnpm --filter api... run build` (builds the API and its workspace dependency tree; skips web).
- `api`: runs `tsc --watch` (rebuilds `apps/api/dist` on source change) + `node --watch apps/api/dist/index.js` (restarts on dist change). Live reload for API source edits.
- `web`: `npx vite --host 0.0.0.0` from `apps/web`. Vite HMR for frontend edits.

## Key config
- **Node 22 required** — the `@omega-v/kernel` package is ESM (`"type": "module"`) and the API (CommonJS) uses `require()` of it, which only works in Node 22+.
- **Auth**: `OMEGA_AUTH_MODE=local` (no bearer tokens needed for dev). Set to `required` + provide `OMEGA_READ_TOKEN`/`OMEGA_ADMIN_TOKEN` for auth-protected deployments.
- **Signing key**: `OMEGA_SIGNING_KEY` is a dev placeholder in `.env.base44-defaults` (listed first in `env_file`). Only needed for `/v1/attest`; the API boots without it (attester = degraded). Replace via dashboard secret for real attestations.
- **Secret precedence**: `.env.base44-defaults` (placeholders) → `/run/base44/app.env` (dashboard, always wins).
- **Local brain (Ollama)**: `OMEGA_LLM_BASE_URL=http://ollama:11434/v1`, `OMEGA_LLM_MODEL=llama3.1:8b` and a placeholder `OMEGA_LLM_API_KEY` live in `.env.base44-defaults`, so `executeElion` answers from the `ollama` compose service instead of a hosted provider. The service publishes no host port, so model calls stay inside the compose network. `ollama-pull` fetches the model on boot (idempotent); the API waits only for the server to be healthy, so a failed pull degrades the pass to `UNKNOWN` instead of blocking startup.
  - Measured on this sandbox (4 cores, no GPU): `qwen2.5:0.5b` ~30+ tok/s but shallow; `qwen2.5:1.5b` 17.6 s for a short answer; `qwen2.5:3b` 5.9 tok/s; `llama3.1:8b` (4.9 GB, Q4) 3.4 tok/s with a 21 s cold load — ~1.5 GB of RAM left while resident, so a large build running alongside it can evict the model.
  - `MODEL_TIMEOUT_MS` is therefore 120 s, not 20 s: at 3.4 tok/s an eight-billion-parameter answer needs it. The first call after a cold start also pays the model load (a 3B load once took over 290 s), so an early `UNKNOWN` right after boot is a timeout, not a broken brain.
  - **Latency = tokens**, so three things bound it: `OMEGA_LLM_MAX_TOKENS` (default 200, in `.env.base44-defaults`), a fixed "at most 120 words, no preamble" line in ELION's user message, and `OLLAMA_KEEP_ALIVE=-1` on the `ollama` service so the 5.6 GB model is loaded once instead of on every question. Measured warm: 23–34 s and 365–474 chars per answer, a full `POST /v1/omnios/intent` pass in 25 s. The same pass was 80 s with a 700-token cap and no brevity instruction, and 105 s when the model had to load first. Raising the cap past ~300 tokens re-approaches the 120 s timeout.
  - Short answers also made the brain more honest: told to answer in 120 words, it answered `UNKNOWN` about which subsystem to compress rather than inventing one.
  - `qwen2.5:3b` and `qwen2.5:0.5b` stay in the volume as faster fallbacks: change `OMEGA_LLM_MODEL` and recreate the API.
  - A dashboard value for any of the three names overrides the file.
- **CORS**: API has `origin: '*'` (already in code). Web talks to the API via `VITE_API_URL=https://5000-${BASE44_PUBLIC_HOST_SUFFIX}` (separate origins).
- **SSE CORS**: `/v1/stream` writes straight to `reply.raw` and calls `flushHeaders()`, which commits the response before Fastify applies its own header map — so the `access-control-allow-origin` that `@fastify/cors` resolved in `onRequest` was dropped and the browser EventSource was blocked (ambient bar stuck on "REST mode"). The handler now copies the resolved CORS headers onto the raw response before flushing; `max_compress_stack.e2e.test.ts` test 20 asserts an `Origin` request keeps that header.
- **Browser-relative `/api/*` calls**: most panels read `VITE_API_URL`, but `WorkerCoordinationPanel` calls `/api/v1/omega/workers`, which the Vite dev server proxies. Inside the `web` container the API is the `api` service — not localhost — so compose sets `VITE_API_PROXY_TARGET=http://api:5000` (the config's own default, `http://localhost:5000`, is only right when both run on one host). Without it every `/api/*` call fails `ECONNREFUSED 127.0.0.1:5000` and the panel logs a proxy error every 10 s.
- **Restart and health**: `api` and `web` carry `restart: on-failure` plus healthchecks (api `GET /health`, web `GET /` on 3000) so a crashed process or a stuck cold boot is visible and recoverable. The one-shot `setup` service deliberately has no restart policy.
- **Editor labels**: `web` (`base44.kind: web`, port 3000) and `api` (`base44.kind: worker`) — the labels the sandbox editor reads to map services to projects.
- **Vite hosts**: `apps/web/vite.config.ts` sets `server.host: true` + `server.allowedHosts: true` so the preview proxy is accepted.

## Quirks
- The API uses `.js` extension imports (`import { X } from './jobs.js'`) — an ESM-style pattern compiled to CommonJS. ts-node cannot resolve these from source, so the API runs from `dist` (built by tsc) rather than via ts-node.
- `apps/api/src/runtime-globals.d.ts` declares a global `persistenceEncryptionKey` var; only `tsc` picks it up, not ts-node's type-checker.
- `apps/api/tsconfig.json` `include` lists only `src/index.ts` + the `.d.ts`, but tsc follows imports so all src files compile.
- **Transient `[vite] http proxy error: /v1/... ECONNREFUSED 172.18.0.x:5000` lines in the `web` log are expected while the API is restarting.** `tsc --watch` + `node --watch` in the `api` service leave a few seconds (longer if a compile errors mid-edit) where nothing listens on 5000, and the WORKERS panel polls every 10 s. The target is still correct: once the rebuild finishes the same lines stop and `curl http://localhost:3000/api/v1/omega/workers` returns 200. Only a *persistent* stream of them means a real misconfiguration (wrong `VITE_API_PROXY_TARGET`, or an API that never turns healthy).
- **`getaddrinfo ENOTFOUND api` in the same poll is the same class of transient.** Recreating the `api` container (`up -d api` after an env or image change) removes its DNS name for the moment between delete and register, so the WORKERS panel's 10 s poll can log one or two of these. They stop as soon as the new container is on `app_default`; a request through the proxy answers 200 again. Persistent ENOTFOUND means the two services are on different networks.
- **Workspace packages must be built** before the API can start — their `main` points to `dist/index.js`. The setup service builds them in dependency order.
- **SSE through the preview proxy**: with the CORS header fix described above, `/v1/stream` does connect from the browser through the preview proxy (status bar reads "Connected", runtime stream marked VERIFIED). If the proxy drops a long-lived connection the UI shows "Reconnecting…" and retries; REST endpoints are unaffected either way.

## Ecosystem body packages (KAI / ELION / OMEGA)
The loop's three actors each have their own workspace package, so the repository layout matches `ECOSYSTEM_BODY.md`:

- `packages/kai` (`@oceanicos/kai`) — `scanIntent` + `KAI_SHIELD_PATTERNS`, `KAI_SYSTEM_PROMPT`, `deriveAuthorityLevel`, `expectedOutcomeFor`, `AuthorityLevel`.
- `packages/elion` (`@oceanicos/elion`) — `executeElion`, `composeLocalElionResponse`; depends on `@oceanicos/kai`.
- `packages/omega` (`@oceanicos/omega`) — `verifyOmega`, `sha256Hex`, `OmegaVerdict`; depends on `@oceanicos/kai`.

`apps/api/src/invisible-computer.ts` is now a barrel re-exporting all three, so `execute-route.ts`, `kai-memory.ts` and the integration tests keep their existing import paths. Adding packages means the lockfile and `apps/api/package.json` must change together; after editing the workspace list run `pnpm install` before `pnpm --filter api... run build`, or the setup service's `--frozen-lockfile` install fails. These packages are CommonJS (`module: Node16`, no `"type": "module"`), matching the API's `require()` boundary.

## Invisible Online Computer (KAI → ELION → OMEGA → KAI)
- `POST /api/execute` (alias `POST /execute`, which is the Vite proxy's rewritten target) runs the four-step loop from `apps/api/src/execute-route.ts`:
  1. **KAI observe** — `scanIntent` matches known scam patterns; a match halts with `status: "DIVERGENT"`, `reason: "KAI Shield blocked this intent."` and writes nothing.
  2. **ELION execute** — `executeElion` calls an OpenAI-compatible `chat/completions` endpoint when `OMEGA_LLM_API_KEY` is set (`OMEGA_LLM_BASE_URL`, `OMEGA_LLM_MODEL` optional). Without a key it returns the clearly labelled `local-deterministic` composer. A failed model call returns empty text, not an invented answer.
  3. **OMEGA verify** — `verifyOmega` recomputes the SHA-256 evidence hash and checks the text against the `OmegaIR_Contracts` row; empty text, a broken digest, or a fabricated completion collapses to `UNKNOWN`.
  4. **KAI remember** — only `VERIFIED` outcomes are appended to `KaiMemory`.
- `GET /api/kai/memory?limit=n` (alias `GET /kai/memory`) returns the most recent memory rows.
- Storage is the same SQLite file family as the other API stores: `<dbPath>.kai.db`, tables `KaiMemory` (id, timestamp, intent, evidence_hash, status) and `OmegaIR_Contracts` (id, intent, authority_level, expected_outcome). `openDatabase` lives in `apps/api/src/sqlite.ts` and is shared with `omega-persistence.ts`.
- UI: `apps/web/src/InvisibleComputer.tsx` is the hero surface in `App.tsx` — one input ("WHAT SHALL WE MAKE REAL?"), a terminal that reveals the API's recorded steps, and the `VERIFIED` / `DIVERGENT` / `UNKNOWN` / `NOT_EXECUTED` badge.
- `authorityLevel` in the request body may be `AUTONOMOUS`; the endpoint still only answers (CAPABILITY != AUTHORITY), and the contract records a bounded plan.
- Tests: `node --experimental-strip-types --test ./tests/integration/execute-route.integration.test.ts` (needs `apps/api/dist` built, like the route-contract test).

## THE OMNICOS (singularity eye)
`packages/omnios` (`@oceanicos/omnios`) composes the three actors into one bounded pass. Doc: `SINGULARITY_EYE.md`.

- `runOmnicosPass({ intent, authorityLevel? })` returns `{ receipt, verification }`. The receipt is exactly eight fields: `entity`, `tool_used`, `status`, `game_detected`, `phase_t`, `evidence_hash`, `action`, `next_delta` — the zero-filler output contract, also returned verbatim by the route.
- `phase_t` is `Ease(completed / 4)` with `Ease(t) = (1 - cos(tπ)) / 2`: `0.1464` on a Shield halt, `0.8536` when OMEGA cannot verify, `1` on a verified pass.
- `classifyTool` picks `BROWSER | API | DB | COMMS | CODE` by first matching declared pattern and defaults to `LLM`. It is a **routing projection of the words, not proof a tool ran** (except `BROWSER`, below); `action` states only what happened, and `evidence_hash` is `null` when no output existed.
- **BROWSER limb** (`packages/omnios/src/browser-limb.ts`, exported from the package): a `BROWSER` intent is the one pass that reaches the network. `extractUrl` takes the first explicit `http(s)` URL from the intent; `observePage` then admits only port 80/443 with no URL credentials, refuses `localhost`/`*.local`/`*.internal`/`*.home.arpa` and any hostname that resolves to a loopback/private/link-local/multicast address, follows at most 3 redirects (each hop re-checked), caps at 8 s and 512 KiB, accepts only text/JSON/XML, and strips scripts, styles, `<title>` and markup into at most 6000 characters. The composed `Observed page: <url>` + HTTP line + text is what OMEGA hashes. No URL, a refused host, a failed fetch, an oversized or empty page each answer `UNKNOWN` with `evidence_hash: null` and write nothing. `runOmnicosPass({ browser })` and `observePage(url, { fetchImpl, resolveHost })` are test seams, so tests never touch the network. The limb reads only: it never clicks, submits or runs page script. Residual risk: the private-host check is a pre-flight DNS lookup, not an IP-pinned socket, so DNS rebinding is not fully defeated.
- HTTP (`apps/api/src/omnios-route.ts`): `POST /v1/omnios/intent` (aliases `/api/omnios/intent`, `/omnios/intent`), read access, body `{ intent, authorityLevel? }`, unknown body fields `400 UNSUPPORTED_FIELDS`, blank intent `400 INTENT_REQUIRED`, over 2000 chars `INTENT_TOO_LONG`. A `DIVERGENT` answer is HTTP 200 — a verdict, not a failure.
- **Ledger**: only a `VERIFIED` receipt with an evidence hash is appended via `KaiMemoryStore.remember`, so `GET /api/kai/memory` shows verified passes only; `DIVERGENT` and `UNKNOWN` write nothing. The route never executes a repository operation; its only network contact is the BROWSER limb's one read of a URL named in the intent.
- UI: `apps/web/src/OmnicosPanel.tsx` — three panes (intent + limbs, the four-phase FSM with the Ease bar, the JSON receipt). It confirms `EVOLVE & REMEMBER` honestly by re-reading `/kai/memory` and matching the receipt's `evidence_hash`; a mismatch renders `UNRECORDED`.
- Tests: `node --experimental-strip-types --test ./tests/integration/omnios.integration.test.ts` (needs `packages/omnios/dist` + `apps/api/dist`). It forces the fail-closed path by pointing `OMEGA_LLM_BASE_URL` at a closed port, so no provider is reached.
- `pnpm-workspace.yaml` lists packages **explicitly**; a new package must be added there and to `apps/api/package.json`, then `pnpm install` (the setup service's `--frozen-lockfile` fails otherwise).

## Single body compression (4×4×4×4)
`GET /v1/ecosystem/body` carries a `compression` block: the seven runtime layers projected onto four axes of four coordinates (256 cells) with a local compress→expand proof. `POST /v1/ecosystem/body/expand` takes `{ compression }` and returns the records; a tampered digest is `400 DIGEST_MISMATCH`. Contract: `packages/mini/src/single-body.ts`; doc: `docs/SINGLE-BODY-4X4X4X4.md`; UI: `apps/web/src/SingleBodyPanel.tsx`. Coordinates are a declared projection (`body.layers.v1`), not inferred truth.

## Reality gate (Ω∞v fixed point)
`packages/omega/src/reality-gate.ts` (exported from `@oceanicos/omega`, and therefore from the `apps/api/src/invisible-computer.ts` barrel) is the loop as a finite step:

```
Ω∞v := Y(λf. M_{t+1} = M_t ∪ Δ | V(Δ) = ⊤)
V(Δ) ≡ (Expected ≡ Observed)
```

- **Branches**, checked in this order: `K(x) ∈ SCAM` → `HALT ⊢ DIVERGENT` (`scanIntent`); `Evidence(x) = ∅` → `HALT ⊢ UNKNOWN` (missing/blank `observed`); `Authority(x) < Required` → `HALT ⊢ NOT_EXECUTED` (`AUTHORITY_RANK`, READ_ONLY < AUTONOMOUS); then `V(Δ) = ⊥` → `HALT ⊢ DIVERGENT` (both states kept) or `V(Δ) = ⊤` → commit `Σ ∪ Hash(x)`.
- The supplied formula lists the commit branch first. The implementation makes the three halt guards **fail-closed ahead of it**, so a fraud intent is never committed even when an observation matches, and an unobserved delta is UNKNOWN rather than DIVERGENT. The branch set is unchanged; only the guard order is declared.
- **Memory** (`createRealityMemory`) is append-only and SHA-256 hash-chained from `omega-reality-memory-genesis-v1`; `verifyChain()` recomputes every link. It is a **set**: committing the same delta twice answers `VERIFIED` with `entry: null` and does not grow memory (`M ∪ Δ = M`).
- **`runRealityLoop`** is one finite pass: each committed delta feeds the next, and the first halt ends the pass (`haltedAt`). An empty pass is `NOT_EXECUTED` — nothing runs unattended.
- Nothing here mutates reality or executes a repository operation; it decides what may be remembered.
- **HTTP surface** (`apps/api/src/reality-gate-route.ts`, contract `omega-reality-gate.v1`): `GET /v1/reality/gate/memory?limit=` (read) returns the entries, `tip`, `size`, chain `integrity` and the invariants; `POST /v1/reality/gate/step` (admin) takes `{ intent, expected, observed?, authorityLevel, requiredAuthority }`, unknown body fields are `400 UNSUPPORTED_FIELDS`, and the answer carries the `step`, `memoryWritten`, and `executed: false`. The route never executes a repository operation — the only effect is one appended hash.
- **Memory scope**: memory is durable. `apps/api/src/reality-gate-store.ts` appends every committed link to `<dbPath>.reality-memory.jsonl` (override with `OMEGA_REALITY_MEMORY_PATH`) and reloads it on boot, so a restart continues the chain instead of returning it to genesis; reads declare `memoryScope: 'append-only-journal'` (`'process'` only when `dbPath` is `:memory:`). The journal is re-proved link by link on load; a tampered, reordered or unparsable line restores nothing and answers `503 REALITY_MEMORY_INTEGRITY_DEGRADED`, blocking further steps. Durable memory survives a restart, and it is still not proof of the world.
- **UI**: `apps/web/src/RealityGatePanel.tsx` (mounted after `RepoAccessPanel`) steps the gate and reads the chain.
- Tests: `node --experimental-strip-types --test ./tests/integration/reality-gate.integration.test.ts` (needs `packages/omega/dist` and `apps/api/dist`; the nine package tests cover the gate, the four route tests cover the HTTP contract, and the two journal tests cover restart durability and fail-closed tampering). After editing `packages/omega` rebuild it (`tsc -p packages/omega`) before the API's `dist` will see new exports.

## Repository access control (capability ≠ authority)
`apps/api/src/repo-access.ts` is the repository access boundary. An operation is admitted only when every independent predicate holds — registered operation, available key, capability present, valid signature, not expired, and exact subject/operation/scope match. The first failing predicate is the recorded reason.

- **Operations** (declared, no implied hierarchy): `repo:metadata:read`, `repo:file:read`, `repo:file:write`, `repo:merge`. An unknown operation is denied `OPERATION_NOT_REGISTERED`.
- **Capability**: HMAC-SHA256 over `omega-repo-access.v1\n<subject>\n<operation>\n<scope>\n<expiresAt>`. Key = `OMEGA_REPO_ACCESS_KEY`, falling back to `OMEGA_SIGNING_KEY`; shorter than 32 chars counts as unavailable, so grant answers `503 CAPABILITY_KEY_UNAVAILABLE` and evaluation denies instead of admitting.
- **Routes**: `POST /v1/repo/access/grant` (admin), `POST /v1/repo/access/evaluate` (admin), `GET /v1/repo/access/policy` (read), `GET /v1/repo/access/audit?limit=` (read). Unknown body fields are rejected, so a caller cannot supply its own authority claims.
- **Scope** defaults to `OMEGA_SOURCE_REPOSITORY` (fallback `starofgodmayomi-droid/omega-v-oceanicos`) and can be overridden per request.
- **Audit**: append-only JSONL at `<dbPath>.repo-access.jsonl`, SHA-256 hash-chained from `omega-repo-access-genesis-v1`. Every decision is recorded with `executed: false`; a tampered or reordered line makes every audit read answer `503 REPO_ACCESS_AUDIT_INTEGRITY_DEGRADED` and blocks further appends.
- **Evaluation never executes a repository operation.** It answers `ALLOW`/`DENY` with a reason and an audit id, so a decision is evidence, not a mutation.
- **UI**: `apps/web/src/RepoAccessPanel.tsx` on the main surface — issue a capability, evaluate access, and read the audit chain.
- **Tests**: `node --experimental-strip-types --test ./tests/integration/repo-access-control.integration.test.ts` (needs `apps/api/dist` built, like the other route tests).

## Fixed bug
`apps/api/src/index.ts` line 204: `persistenceEncryptionKey` was undefined → changed to `encryptionEnabled(persistenceKey)` to match the pattern used at lines 163/165.

## Bearer token comparison (constant time)
`constantTimeTokenMatch(expected, presented)` in `apps/api/src/index.ts` compares a configured bearer secret with the presented one via `crypto.timingSafeEqual` after a length check; an absent value never matches. All four guards use it — read access, admin access, the local job ledger token, and the global `onRequest` gate — instead of `!==`, so a rejected request does not leak matching-prefix length through timing. Covered by `tests/integration/api-cors-auth.integration.test.ts` (pure matcher + wrong read/admin token returning 401).

## Legacy jest suite (`pnpm test:legacy`)
The Max Compress refactor removed jest from `package.json` but left `jest.config.js` and `jest.setup.ts` behind, so nothing under `apps/api/src/__tests__/` ran and the directory was false coverage. The runner is restored: `jest@30` + `ts-jest@29` + `@types/jest` are root devDependencies, `pnpm test:legacy` runs the directory, and `tsconfig.jest.json` compiles it to CommonJS (the repo root is `"type": "module"`, which made jest load the setup file as ESM and fail before any test). Tests are transpiled, not type-checked — `pnpm typecheck` owns type errors.

Four suites run and pass: `jobs`, `scene`, `persistence`, `persistence.crossrealm-errors`.

The other 21 are in `apps/api/src/__tests__/retired/` and ignored by jest, because they drive the pre-Fastify entry point (`import app from '../index'`, `createServer(app)`, `express` types). Loading the current entry point from jest fails in **both** module modes: CommonJS cannot parse the `import.meta.url` run-if-main guard in `apps/api/src/index.ts`, and ESM cannot run the `require('node:sqlite')` fallback in `apps/api/src/sqlite.ts`. That makes reviving them a migration, not a config change; `retired/README.md` records each reason and the live test that covers the same intent. Port on the runner that works — `node --test` + `createApp(...)` + `app.inject(...)`, as `tests/integration/mesh-validation.integration.test.ts` does for `/v1/mesh/validate`.

Finding worth keeping: running the suite exposed a real defect in `apps/api/src/scene.ts` — it imported `validateSceneInput` with `import type` (so the call threw `ReferenceError`) and imported the unused `@omega-v/*` alias rather than `@oceanicos/types`. Nothing imports `scene.ts` from the route layer, so `tsc` never compiled it and the API build stayed green with a module that could not run. Suite fixed, four tests pass.

The runnable coverage of the current API remains the `node --test` files under `tests/integration/`.

## No external credentials needed
All secrets (signing key, tokens) are local dev values in `.env.base44-defaults`. No external service credentials are required for the app to run.

## Verify
- API health: `curl http://localhost:5000/health` → `{"status":"ok",...}`
- Web: `curl http://localhost:3000` → Vite-served HTML with `/@vite/client` and `/src/main.tsx`.
- Proxy through the web dev server: `curl http://localhost:3000/api/v1/omega/workers` → `{"success":true,...}` (this is the path the WORKERS panel uses).
- `docker compose -f docker-compose.base44.yml ps` → api healthy, web healthy.
- Full build: `docker compose -f docker-compose.base44.yml exec -T api sh -c 'corepack enable && pnpm build'` → every workspace package builds.
- Relevant tests: `docker compose -f docker-compose.base44.yml exec -T api sh -c 'node --experimental-strip-types --test-concurrency=1 --test ./tests/integration/web-api-proxy.integration.test.ts'`.

## Start-failure investigation (2026-10-28)
`main` was at `1dc8e69b` (PR #536, "do not verify reality from a caller-supplied echo", all CI checks green) when a preview start was reported as failing; this branch already contains that commit, so nothing had to be brought in. A clean `docker compose -f docker-compose.base44.yml down` + `up -d` starts the stack here — `setup` exits 0, `api` turns healthy, `web` serves port 3000 — and the container event history shows no failed attempt, so the reported start failure could not be reproduced in this sandbox. What the running logs did show was the `/api` proxy defect documented above (the WORKERS panel's request returned 502 through Vite); that is fixed, and both the monorepo build and the proxy contract test pass.
