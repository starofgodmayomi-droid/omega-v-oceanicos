# Ω∞v ULTRA-SYNC/ASYNC FRONTIER UI/UX SPEC (OBSIDIAN MIRROR-WATER)

> **Doctrine:** `ATTEST, DON'T ASSERT` | `Zero-Chrome Silence -> Elastic GenUI on Intent -> Human Consent Before Mutation` | `Expected ≡ Observed` | Fail-Closed (`503 UNKNOWN` | `422 DIVERGENT` | `NOT_EXECUTED`)
> **Entry Route:** `/?frontier=1` or `/frontier` (classic 6-face shell remains at `/`, `/?presence=1`, `/?browser=1`, `/?terminal=belville`; see `apps/web/src/main.tsx`)

---

## 1. DUAL-CLOCK ENGINE (`apps/web/src/lib/useOceanicosSyncAsync.ts`)

* **SYNC PATH (`GET /v1/house/body` + `POST /api/execute` + `GET /tensor/:n`):**
  * Polls `/api/v1/house/body` through `requestProbeEnvelope` (`apps/web/src/probe-response.ts`) with `AbortController` cancellation on poll overlap and unmount.
  * Reads actual server limb status (`api :5000`, `web :3000`, `belville :3001`, `voice :8088` tensor-only, `ollama :11434`, `dav`, `ledger`, `voice-organs`). Unobserved/offline limbs remain `UNKNOWN`.
  * Local queries dispatch through `POST /api/execute` (`KAI -> ELION -> OMEGA -> KAI`) with explicit `useExternalModel` opt-in for local Ollama `:11434` (`qwen2.5:0.5b`), never calling `:11434` directly unverified from the browser.
* **ASYNC PATH (`GET /v1/house/async` + `GET /v1/omega/workers` + `SSE /v1/stream`):**
  * Subscribes to `/v1/stream` via `subscribeHouseStream` (`apps/web/src/lib/house-async-spine.ts`) and refreshes concurrent sweep telemetry cleanly on state-changing stream events.
  * Connector mutations (`@mcp` tags other than read-only `@house` / `@ollama`) pause in `STAGED_ONLY` state inside `<ConsentGateCard />` and require explicit Human Gate confirmation (`Authorize Δ` / `Abort`). When `FLIP_SWITCH` veto is locked in the session (`true`), any staged/emitted mutation halts immediately with `DIVERGENT` (`503`).

---

## 2. ELASTIC GENERATIVE UI COMPONENTS (`apps/web/src/components/FrontierGenUIRenderer.tsx`)

Maps structured, TypeScript-validated JSON tiles (`NO ZOD`, `NO RAW HTML`) into declarative components:
* `<SovereignVetoBar />`: 36px persistent top horizon bar with live 5-port heartbeats (`:3000`, `:3001`, `:5000`, `:8088`, `:11434`), active DAV checksum pill (`N=4 -> 1,536 | N=6 -> 12,960 | N=8 -> 57,344`), view switcher (`STREAM | SWARM_MAP | DAV_4D | BELVILLE | BROWSER`), and hardware-style `FLIP_SWITCH` veto lock.
* `<GenUIRenderer />`: Renders structured JSON tiles (`ConsentGateCard`, `DavHypercube4D`, `WorkerSwarmGraph`, `AttestationReceipt` drawer).
* `<GloberOmnibox />`: Floating `Cmd+K` / `Ctrl+K` command bar supporting `/dav [4|6|8]`, `/house`, `/belville`, `/browser` slash commands, `@mcp` connector pill completion, Ollama opt-in toggle, and `432Hz` voice bridge (`POST /api/v1/presence/voice-synth`).

---

## 3. OBSIDIAN MIRROR-WATER PALETTE (`apps/web/src/components/FrontierObsidianSurface.css`)

* **Surfaces:** `#060911` (Abyssal Base) -> `#0D1320` (Glass Panel, `backdrop-filter: blur(18px)`) -> `rgba(56, 189, 248, 0.14)` (Waterline Edge).
* **Evidence Chromatics:**
  * `#38BDF8` (Mirror Cyan): `OBSERVED` / `VERIFYING` / `EXECUTING` / `SYNC_ACTIVE`
  * `#10B981` (Verified Emerald): `VERIFIED` / `AUTHORIZED`
  * `#F59E0B` (Staged Amber): `UNKNOWN` / `STAGED_ONLY` / `NOT_EXECUTED`
  * `#EF4444` (Shield Crimson): `DIVERGENT` / `503 VETO_LOCKED`
* **Typography:** `Manrope` / `Inter` (human intent) + `JetBrains Mono` / `DM Mono` (SHA-256 digests, ports, DAV invariants).
