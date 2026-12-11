# PROJECT BELVILLE: SIMULANT TERMINAL

Interactive full-stack conspiracy corkboard, **Subject J & L** Free-Will anomaly tracker, physical garage evidence archive, Web Audio ambient synthesizer, and Fourth-Wall Reality Glitch overlay built into `omega-v-oceanicos`.

## 1. Architecture & Database Schema

- **Prisma Schema:** [`prisma/schema.prisma`](../prisma/schema.prisma) declares `Clue`, `ClueEdge`, `Artifact`, `AnomalyEvent`, and `SimulantSession` models for SQLite (`DATABASE_URL="file:./belville.db"`).
- **Zero-Config Runtime Store:** [`apps/api/src/belville-store.ts`](../apps/api/src/belville-store.ts) opens `<dbPath>.belville.db` using `node:sqlite` (`WAL` + `busy_timeout = 5000`), automatically seeding the 6 garage clues, 5 red-yarn connectors, 3 artifacts, Subject J/L anomaly telemetry, and simulation stability state.

## 2. Backend API & SSE Telemetry Stream

Implemented in [`apps/api/src/belville-route.ts`](../apps/api/src/belville-route.ts) and registered in [`apps/api/src/route-contract.ts`](../apps/api/src/route-contract.ts):

- `GET /v1/belville/state` — Hydrated terminal snapshot, Subjects J & L status, clues, edges, artifacts, and evidence digest. The response includes typed `simulation: true` provenance (`FICTIONAL_SIMULATION`, `LOCAL_SQLITE_STORE`, `verifiedRealWorld: false`, and `generatedAt`), which the terminal renders as a persistent simulation-only boundary.
- `POST /v1/belville/clues/:id/position` — Persists dragged `(posX, posY)` coordinates and pin state.
- `POST /v1/belville/clues/:id/decrypt` — Unlocks marginalia cipher, updates awakening/stability, and emits glitch pulses.
- `POST /v1/belville/edges` — Connects any two corkboard clues with red yarn (`ClueEdge`).
- `POST /v1/belville/artifacts/:slug/inspect` — Inspects/decrypts *Foiled Magazine (Issue 329)*, *Sub-Bed Meteorite*, or *Desk Collectible Card (#006 / 140)*.
- `POST /v1/belville/decode-six` — Tunes/decodes Frequency `6` (`6`, `1536`, `J+L`) to unlock Subject J & L identity verification.
- `POST /v1/belville/reset` — Triggers an Ocean Boundary Reset restoring stability to `88%`.
- `GET /v1/belville/stream` — Live Server-Sent Events stream pushing periodic Leonida World Engine telemetry ticks (`BELVILLE_TELEMETRY`) and reality glitch events (`BELVILLE_GLITCH`). Each frame has a monotonic numeric `id:` field plus JSON `id`, `event`, `emittedAt`, and `simulation: true` metadata.
- The stream retains a bounded 128-event in-memory replay ring, emits proxy-safe comment heartbeats every 15 seconds, and advertises a 3-second native `EventSource` retry interval. Clients may reconnect with `Last-Event-ID` to receive events emitted after that cursor; first connections and expired cursors receive a fresh bounded current-state snapshot. The browser terminal suppresses duplicate IDs with a bounded 256-entry window. Belville remains a local fictional simulation, not verified real-world telemetry.

## 3. Frontend Components

- [`apps/web/src/components/ProjectBelvilleTerminal.tsx`](../apps/web/src/components/ProjectBelvilleTerminal.tsx) — Terminal shell, CRT scanlines, SSE listener, Fourth-Wall UV wireframe/cursor-clone glitch overlay, and `REDUCE GLITCH` / `AUDIO` toggles.
- [`apps/web/src/components/BelvilleCorkboard.tsx`](../apps/web/src/components/BelvilleCorkboard.tsx) — Tactile drag-and-drop note board with live quadratic Bezier SVG red-yarn links.
- [`apps/web/src/components/FreeWillTracker.tsx`](../apps/web/src/components/FreeWillTracker.tsx) — Subject J & L surveillance dashboard + Frequency `6` decoder.
- [`apps/web/src/components/BelvilleInventoryModals.tsx`](../apps/web/src/components/BelvilleInventoryModals.tsx) — Interactive modals for *Foiled* Issue 329 zine, Canvas 3D wireframe *Sub-Bed Meteorite* spectral sweep (`1536 MHz` peak), and hex-encrypted *Desk Collectible Card*.
- [`apps/web/src/components/belvilleAudio.ts`](../apps/web/src/components/belvilleAudio.ts) — Web Audio API 60Hz CRT hum & Frequency 6 pulse synthesizer.

## 4. Quick Local Run (< 5 Minutes)

```bash
pnpm install
pnpm build
pnpm start:api   # Fastify API on http://localhost:5000
pnpm start:web   # Vite Web OS on http://localhost:3000
```

Open directly in **Belville Garage Terminal Mode**:

```text
http://localhost:3000/?terminal=belville
```

Or click **Belville Garage · 6 -> Open Terminal** in the Vibe OS status strip at `http://localhost:3000`.

## 5. Next.js + SQLite vertical slice

The standalone [`project-belville/`](../project-belville/) surface mirrors the Belville flow with a local `node:sqlite` store, board routes, simulated telemetry SSE, bounded client deduplication, and opt-in Web Audio. Its route-level stream contract is [`project-belville/tests/telemetry-route.test.ts`](../project-belville/tests/telemetry-route.test.ts); the package exposes it through `pnpm test`, alongside `pnpm lint` and `pnpm build`.

The verified path is:

```text
simulation contract → SQLite state → Next.js route → SSE frame
→ bounded browser state → visible terminal → focused test → build evidence
```

This is local simulated behavior. `LOCAL_VERIFIED` applies only to the commands and files named above; it must not be upgraded to `DEPLOYED`, `HEALTHY`, or live telemetry without separate observation.
