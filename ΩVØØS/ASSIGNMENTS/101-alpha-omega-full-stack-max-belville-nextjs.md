# Assignment 101 — Sync `omega-full-stack-max` Skill & Complete Project Belville Next.js Vertical Slice

- **Branch:** `agent/gemini/p8-belville-nextjs-skill-flow`
- **Scope:**
  - `skills/omega-full-stack-max/{SKILL.md,references/project-belville-app-contract.md,references/project-belville-character-reference.png}`: preserve uploaded `omega-full-stack-max` operating contract & Belville reference artifacts cleanly inside repo.
  - `project-belville/prisma/schema.prisma`, `project-belville/src/lib/belvilleDb.ts`: SQLite (`node:sqlite` + WAL) schema mirroring `Clue`, `Connection` (`YARN`/`FLOW`), `Artifact` (`ZINE`/`SPECTRUM`/`TUNER`), `TelemetryEvent`, `SimulationState` with transactional idempotent decrypt (`stability - 7`, `awakening + 10`).
  - `project-belville/src/app/api/{board/route.ts,board/clues/[id]/route.ts,telemetry/route.ts}`: `GET`/`PATCH` board API + SSE telemetry (`3.5s` cadence, heartbeat, clean abort).
  - `project-belville/src/components/{ConspiracyBoard.tsx,ArtifactModal.tsx,belvilleSound.ts}` & `project-belville/src/app/page.tsx`: interactive conspiracy board, artifact inspection modal (Zine/Spectrum/Tuner), wireframe toggle, Web Audio synth, and SSE client (`simulated: true`).
- **Verification Gate:** `project-belville` TypeScript/ESLint/Next build, root monorepo build/validators (`validate:docs`, `validate:skills`, `validate:ci`, `validate:swarm`), live HTTP & SSE probes across all 5 ports (`:11434`, `:8088`, `:5000`, `:3000`, `:3001`).
