# ΔVRØ HOUSE × OCEANICOS — 10-Minute Quickstart & Full-Stack Compression

> **Formula:** `(Δ + Ø) = ΔVRØ HOUSE` · **Law:** `Ω∞v ::= VERIFY(ΔREALITY)` · **Doctrine:** `ATTEST, DON'T ASSERT. UNKNOWN PRESERVED.`

---

## 1. Whole-Stack Compressed Meaning (Orders 103–113)

Every interactive organ inside the House is wired around one reversible verification spine:

1. **Identity & Skill Root (`Δ`):** `AVRØ HOUSE` (`avro-house/{MEANING,OCEANIC_OS}.md`), `skills/delta-vro-house/`, and `skills/omega-entity-full-stack/` preserve human authority (`READ_ONLY` vs explicit `AUTONOMOUS`) and Non-Collapse Rules (`MEMORY != PROOF`, `CAPABILITY != AUTHORITY`, `PLAN != EXECUTION`).
2. **KAI Immune Shield & DAV Math (`Σ`):** Scam/injection filters block malicious intents (`DIVERGENT`); 4D hypercube `T[i,j,k,l] = i + j + k + l` verifies exact sums (`N=4 -> 1,536`, `N=6 -> 12,960`, `N=8 -> 57,344`).
3. **Fastify Verification Spine (`Θ` · `:5000`):** Runs `POST /api/execute` (`KAI -> ELION -> OMEGA -> KAI`), **House Intelligence** routing (`invisible-computer.ts` with compact Ollama prompt), **Real-Time Reality Browser** (`/v1/reality/browser/*`, SSRF-pinned HTTPS + allowlisted ecosystem ports), **Presence AI + Voice Bridge + Bounded Actions** (`/v1/presence/{state,voice-synth,bridge,continuum-run}`), **Single House Body** (`GET /v1/house/body`, one entity, offline limbs stay `UNKNOWN`, no ledger write), and unified live **SSE `/v1/stream`**.
4. **DAV Companion & Local Brain (`Ψ` · `:8088` & `:11434`):** Python Companion serves `GET /health` and DAV tensors only (`/voice` is `404`). Harmonic voice stays on the API Web Audio path. Local Ollama (`qwen2.5:0.5b`) is optional on-device synthesis when `useExternalModel: true`.
5. **Lucid Liquid Skin (`Ω` · `:3000` & `:3001`):** VibeOS exposes `⚡ Presence AI` (`?presence=1`), `🌐 Reality Browser` (`?browser=1`), `🎙️ Voice Bridge (432Hz)`, `🔍 DAV Inspector`, and Project Belville (`?terminal=belville` & standalone `:3001`).

---

## 2. Under-10-Minute Startup (One Command)

### Step A — Build Workspace (once after cloning/pulling)

```bash
pnpm install
pnpm build
```

### Step B — Start All Available House Ports Together

```bash
pnpm dev:house
# Or detach all 5 House ports persistently on your PC and exit cleanly:
node bin/dev-server.mjs --all --detach
# Check port health / stop detached background processes:
node bin/dev-server.mjs --status
node bin/dev-server.mjs --stop
```

`pnpm dev:house` starts and monitors the House runtime in one terminal:

| Port | Organ / Surface | Startup Behavior |
| :--- | :--- | :--- |
| `:5000` | Fastify API Spine + SSE `/v1/stream` | Always started (`OMEGA_LLM_PROVIDER=ollama` defaults for local dev) |
| `:3000` | Vite Web OS + Reality Browser + Presence AI | Always started (`/?presence=1`, `/?browser=1`, `/?terminal=belville`) |
| `:8088` | Python DAV companion (`/health`, `/tensor/{4,6,8}`). `/voice` is not this process | Auto-started if `python` / `python3` is installed (else Web Audio fallback) |
| `:3001` | Project Belville (Next.js) | Auto-started if `project-belville/.next` is built (else skipped cleanly) |
| `:11434` | Local Ollama LLM (`qwen2.5:0.5b`) | Probed on boot; deterministic House Intelligence stays active if offline |

---

## 3. Antigravity Terminal & DAV Cockpit (`oceanicos` CLI)

Run instant verification or full-stack House intents straight from the terminal:

```bash
# Verify 4D DAV hypercube math locally (no server required)
node bin/oceanicos.mjs dav 8 --json

# Run 5-phase House Continuum verification against running Spine (:5000)
node bin/oceanicos.mjs house

# Read the repo as one ΔVRØ house body.
# Live :5000 wins. If the spine is down, the checkout folds locally:
# every port stays UNKNOWN, the ledger is not marked verified, and nothing is written.
node bin/oceanicos.mjs house --body --json

# Run House Presence AI + Live Ollama (:11434) from terminal
node bin/oceanicos.mjs house --ollama "Verify House sync status"

# Validate and inspect a public HTTPS URL through the Reality Browser engine
node bin/oceanicos.mjs house --browse https://example.com/ "Summarize safely"

# Watch live SSE events (/v1/stream: TIP, VOICE_SYNTH, PRESENCE_ACTION, CONTINUUM_RUN)
node bin/oceanicos.mjs stream
```

---

## 4. Direct UI Doors (`:3000`)

- **Main Console:** `http://127.0.0.1:3000/`
- **Presence AI, Voice Bridge (432–741 Hz) & Live Stream:** `http://127.0.0.1:3000/?presence=1` (or click `⚡ Presence AI`)
- **Real-Time Reality Browser & Tool Dock:** `http://127.0.0.1:3000/?browser=1` (or click `🌐 Reality Browser`)
- **Project Belville Continuity Terminal:** `http://127.0.0.1:3000/?terminal=belville` (or `http://127.0.0.1:3001/`)
- **Standalone Glober Mirror-Water Horizon:** `http://127.0.0.1:3000/Glober/index.html` — bounded read-only GET probes and allowlisted `/house`, `/dav`, `/sync`, `/async` commands. External `@mcp`/`@github` actions remain `NOT_EXECUTED`; offline or inconclusive limbs remain `UNKNOWN`. A static page response does not establish live House health.

---

## 5. Verification Gates

Before merging any change on an `agent/<platform>/<task>` branch:

```bash
pnpm build && pnpm typecheck && pnpm test:web && pnpm smoke:api && pnpm validate:swarm
```

`POST /v1/house/body/attest` recomputes the current House fold and Taproot verdict. It returns `202 STAGED_ONLY` only when both are verified; unknown evidence returns `503`, divergence returns `422`. The SHA-256 receipt candidate is response-only (`NOT_PERSISTED`), execution remains `NOT_EXECUTED`, and a separate human approval is required before any ledger write. This route adds no approval or commit endpoint, so it cannot write the ledger.
