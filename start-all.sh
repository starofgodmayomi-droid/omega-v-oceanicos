#!/usr/bin/env bash
# AVRØ HOUSE x Ω∞v OCEANICOS - Full-Stack Launcher (Bash)

set -e
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"
WITH_COMPANION=0
WITH_OLLAMA=0
for arg in "$@"; do
  case "$arg" in
    --with-companion) WITH_COMPANION=1 ;;
    --with-ollama) WITH_OLLAMA=1 ;;
    *) echo "Unknown option: $arg (use --with-companion or --with-ollama)"; exit 2 ;;
  esac
done

echo "=== AVRØ HOUSE x Ω∞v OCEANICOS ==="
echo "[1/3] Building packages..."
pnpm build

echo "[2/3] Starting Fastify Spine API on port 5000..."
API_ENV=("PORT=5000" "OMEGA_AUTH_MODE=local")
if [[ "$WITH_OLLAMA" == "1" ]]; then
  API_ENV+=("OMEGA_LLM_PROVIDER=ollama" "OMEGA_LLM_BASE_URL=http://127.0.0.1:11434/v1")
fi
(env "${API_ENV[@]}" node apps/api/dist/index.js) &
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
if [[ "$WITH_OLLAMA" == "1" ]]; then
  echo "Ollama:    http://localhost:11434 (optional; explicitly enabled)"
else
  echo "Ollama:    UNKNOWN (optional; not enabled)"
fi
echo ""

wait "${PIDS[@]}"
