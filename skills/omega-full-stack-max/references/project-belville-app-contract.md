# Project Belville Application Contract

Use this reference when building the canonical Project Belville dashboard. It synchronizes the Full-Stack MAX, elite TypeScript, and Webdev workflows into one implementation target.

## Product boundary

Build an original fictional/simulated application named **Project Belville: Interactive Conspiracy & Fluid Telemetry Dashboard**. It is a hydro-informed narrative interface inspired by the user's Belleville/Leonida premise. It is not an official GTA product, does not verify leak material, and must label synthetic telemetry, clues, artifacts, and NPC behavior as simulated.

## Required stack

Use Next.js 14+ App Router with strict TypeScript and Tailwind CSS. Use SQLite through Prisma for durable local state. Use route handlers for board and telemetry APIs. Use Server-Sent Events for the live stream. Use the Web Audio API only after an explicit user gesture, with mute and non-audio fallback controls.

## Required vertical slice

The primary journey is: open the dashboard → inspect the simulated status → drag clue cards → see red/cyan relationship lines update → persist coordinates/decryption state → open an artifact modal → inspect one of the zine, spectral, or tuner views → watch telemetry events arrive through SSE → optionally hear a synthesized blip.

Every touched feature must connect UI, typed boundary, persistence or event source, state feedback, and verification. Do not create visually convincing disconnected mock components.

## Persistence contract

The minimum Prisma domain includes:

- `Clue`: stable ID, title, summary, category, x/y coordinates, decrypted boolean, display order, and created/updated timestamps.
- `Connection`: stable ID, source clue, target clue, edge kind (`YARN` or `FLOW`), and optional label.
- `Artifact`: stable ID, title, type (`ZINE`, `SPECTRUM`, or `TUNER`), description, simulated payload, and timestamps.
- `TelemetryEvent`: stable ID, event type, message, severity, payload JSON, simulated flag, and emitted timestamp.

Add uniqueness and foreign-key constraints. Add indexes for clue ordering and telemetry time. Seed a small graph with meaningful simulated data, not lorem ipsum. Keep migrations and seed deterministic.

## API contract

`GET /api/board` returns clues, connections, artifacts, simulation metadata, and a clear `simulated: true` marker. `PATCH /api/board/clues/:id` validates finite numeric coordinates and a boolean decryption state, then updates only allowed fields and returns the updated clue. If the implementation uses a single route handler instead of a dynamic segment, preserve the same typed semantics.

`GET /api/telemetry` returns `text/event-stream`, sends a heartbeat, and emits simulated events at a configurable default cadence of 3.5 seconds. Event types include `pathfinding_anomaly`, `boundary_reset`, and `frequency_tick`. Include event IDs, UTC timestamps, severity, human-readable message, payload, and `simulated: true`. Close cleanly on abort and avoid an unbounded in-memory queue.

## Frontend contract

`app/page.tsx` composes the dashboard. `components/ConspiracyBoard.tsx` renders draggable clue cards and dynamic SVG lines. Use pointer events with accessible keyboard alternatives or a relationship inspector. Persist drag end and decryption changes through the board API with optimistic feedback and rollback on failure.

`components/ArtifactModal.tsx` manages focus, Escape close, backdrop behavior, and three artifact modes. The zine view provides readable pages and page controls. The spectral view renders a labeled simulated bar chart with units/status. The tuner view has a labeled frequency slider with a numeric readout and an audio-disabled fallback.

The telemetry panel subscribes to SSE with cleanup, reconnect/backoff, event-ID deduplication, bounded log length, connection status, and a visible simulation label. The UI must show loading, empty, error, offline, and reconnecting states.

## Visual/audio contract

Use original CRT-inspired styling: dark graphite/water surfaces, scanlines, monospaced signal text, cyan `#06b6d4` flow vectors, red `#dc2626` yarn edges, and optional green signal accents. The wireframe mode is a user-controlled CSS state and must not reduce contrast or keyboard access. Respect reduced-motion preferences.

The sound engine creates short synthesized blips or sonar-like tones from `AudioContext` oscillators/gain nodes. Initialize only after interaction, keep volume conservative, expose mute, handle unavailable AudioContext, and never make sound necessary to understand telemetry or safety-relevant information.

## Verification gates

Run the repository's package-manager scripts first. At minimum verify TypeScript, lint, production build, Prisma schema validation, migration/seed behavior, and the board/SSE boundary. Manually inspect the rendered dashboard at desktop and narrow widths. Test drag persistence, decrypt persistence, modal keyboard behavior, SSE reconnect/deduplication, wireframe toggle, mute, and audio fallback.

Report exact commands and results. Distinguish code failures from missing dependencies or environment limitations. Never claim the dashboard is live, connected to real hydro sensors, or official GTA content unless independently verified.

## Managed project workflow

For a new managed Webdev project, initialize once with the flexible Web template and only the infrastructure the requested product needs. After initialization, use the returned project directory and project-scoped runtime/config guidance. Do not reinitialize when a project already exists. Keep project files in the managed project workspace and use the platform's declared dev command/runtime flow rather than inventing a second hosting path.
