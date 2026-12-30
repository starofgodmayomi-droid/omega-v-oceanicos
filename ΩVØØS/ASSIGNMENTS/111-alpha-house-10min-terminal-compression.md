# Assignment 111 — Conversation Compression, 10-Minute House Boot & Antigravity DAV CLI

- **Branch:** `agent/gemini/p11-house-10min-terminal-compression`
- **Scope:**
  - `docs/HOUSE-10-MINUTE-QUICKSTART.md`: Compressed full-stack synthesis of Orders 103–110 + single 10-minute startup, DAV terminal usage, Presence AI / Voice Bridge / Reality Browser / Live SSE `/v1/stream` operator workflows, and non-collapse status rules.
  - `bin/dev-server.mjs` & `package.json`: preserve `pnpm dev` (`:5000` + `:3000`) and add `pnpm dev:house` (`node bin/dev-server.mjs --all`) launching API `:5000` (Ollama-wired dev env), Web `:3000`, Python Companion `:8088` (if python available), Project Belville `:3001` (if built), and Ollama `:11434` probe.
  - `bin/oceanicos.mjs`: add `dav [4|6|8]` (local 4D hypercube checksum + SHA-256 verifier) and `house [--ollama] [--browse <url>] [--json] [intent]` Antigravity terminal cockpit command.
  - `tests/integration/oceanicos-house-cli.integration.test.ts` + register in `package.json`.
- **Verification Gate:** `pnpm build`, `pnpm typecheck`, `pnpm test:web`, `oceanicos-house-cli` + `presence-bridge` + `reality-browser` + `execute-route` + `api-route-contract`, `node scripts/smoke-api.cjs`, `pnpm validate:swarm`, `pnpm validate:docs`, `pnpm validate:skills`, `pnpm validate:ci`, CodeQL, and live port checks.
