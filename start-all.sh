#!/usr/bin/env bash
# AVRØ HOUSE x Ω∞v OCEANICOS - Full-Stack Launcher (Bash)

set -e
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"
WITH_COMPANION=0
if [[ "${1:-}" == "--with-companion" ]]; then
  WITH_COMPANION=1
fi

echo "=== AVRØ HOUSE x Ω∞v OCEANICOS ==="
echo "[1/3] Building packages..."
pnpm build

echo "[2/3] Starting Fastify Spine API on port 5000..."
(PORT=5000 OMEGA_AUTH_MODE=local OMEGA_LLM_PROVIDER=ollama OMEGA_LLM_BASE_URL=http://127.0.0.1:11434/v1 node apps/api/dist/index.js) &
PID_API=$!

echo "[3/3] Starting Vite Web UI on port 3000..."
(cd apps/web && npx vite --port 3000 --host 0.0.0.0) &
PID_WEB=$!

PIDS=("$PID_API" "$PID_WEB")
if [[ "$WITH_COMPANION" == "1" ]]; then
  echo "[optional] Starting Python Companion observer on port 8088..."
  (cd companion/python && python main.py) &
  PID_COMPANION=$!
  PIDS+=("$PID_COMPANION")
else
  echo "[optional] Python Companion observer: UNKNOWN (not started; use --with-companion)"
fi

echo ""
echo "=== ALL SERVICES RUNNING ==="
echo "Web UI:    http://localhost:3000"
echo "API Spine: http://localhost:5000/health"
if [[ "$WITH_COMPANION" == "1" ]]; then
  echo "Companion: http://localhost:8088/voice"
else
  echo "Companion: UNKNOWN (optional; not started)"
fi
echo "Ollama:    http://localhost:11434"
echo ""

wait "${PIDS[@]}"
