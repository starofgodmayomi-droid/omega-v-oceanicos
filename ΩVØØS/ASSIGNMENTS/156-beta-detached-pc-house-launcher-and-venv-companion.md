# Order 156 (Beta + Gamma) — Detached Local PC House Launcher & `.venv` NumPy Companion

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811`
- **Domain:** Beta / Gamma (`bin`, `docs`, `tests`, `kai_ledger.json`)

## Scope
1. **Added Persistent Detached PC Support & `.venv` NumPy Resolution to [`bin/dev-server.mjs`](../../bin/dev-server.mjs) & [`launch-oceanicos-desktop.bat`](../../launch-oceanicos-desktop.bat):**
   - `detectPythonExecutable()` now prefers `.venv/Scripts/python.exe` (Windows) or `.venv/bin/python` before global `python`/`python3` so Companion `:8088` runs with NumPy (`engine: "python-numpy"`) when the local virtual environment is installed.
   - Added `--detach`, `--status`, and `--stop` modes to [`bin/dev-server.mjs`](../../bin/dev-server.mjs) spawning independent OS background processes (`:5000` Fastify API, `:3000` Vite Web OS, `:8088` Python Companion, `:3001` Project Belville Next.js) logged to gitignored `logs/house-*.log` with PID tracking in `logs/house-pids.json` so all 5 House ports survive agent/terminal exit alongside Ollama `:11434`.
   - Updated [`docs/HOUSE-10-MINUTE-QUICKSTART.md`](../../docs/HOUSE-10-MINUTE-QUICKSTART.md) with `--detach`, `--status`, and `--stop` usage and verified [`tests/integration/oceanicos-house-cli.integration.test.ts`](../../tests/integration/oceanicos-house-cli.integration.test.ts) (`dev-server --status`), [`tests/integration/apps-index-contract.integration.test.ts`](../../tests/integration/apps-index-contract.integration.test.ts), and [`tests/integration/project-belville-nextjs.integration.test.ts`](../../tests/integration/project-belville-nextjs.integration.test.ts).
