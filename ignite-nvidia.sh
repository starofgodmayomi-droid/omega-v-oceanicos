#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "AVRØ HOUSE × OCEANICOS — NVIDIA local ignition"

export OLLAMA_FLASH_ATTENTION="${OLLAMA_FLASH_ATTENTION:-1}"
export OLLAMA_KV_CACHE_TYPE="${OLLAMA_KV_CACHE_TYPE:-q8_0}"
export OLLAMA_KEEP_ALIVE="${OLLAMA_KEEP_ALIVE:-30m}"
export OLLAMA_MAX_LOADED_MODELS=1
export OLLAMA_HOST="${OLLAMA_HOST:-127.0.0.1:11434}"
export OMEGA_LLM_PROVIDER="${OMEGA_LLM_PROVIDER:-ollama}"
export OMEGA_LLM_BASE_URL="${OMEGA_LLM_BASE_URL:-http://127.0.0.1:11434/v1}"
export OMEGA_LLM_MODEL="${OMEGA_LLM_MODEL:-qwen2.5-coder:7b}"
export OMEGA_EMBEDDING_MODEL="${OMEGA_EMBEDDING_MODEL:-nomic-embed-text}"
export FLIP_SWITCH=false

if command -v nvidia-smi >/dev/null 2>&1; then
  nvidia-smi --query-gpu=name,memory.total,memory.free,driver_version --format=csv,noheader
  export CUDA_VISIBLE_DEVICES=0
  export NVIDIA_VISIBLE_DEVICES=all
else
  unset CUDA_VISIBLE_DEVICES NVIDIA_VISIBLE_DEVICES
fi

node scripts/ollama-gpu-preflight.mjs

command -v ollama >/dev/null 2>&1 || {
  echo "UNKNOWN: Ollama unavailable"
  exit 1
}

OLLAMA_PID=
HOUSE_READY=false
cleanup_ollama() {
  if [[ -n "$OLLAMA_PID" && "$HOUSE_READY" != true ]]; then
    kill "$OLLAMA_PID" 2>/dev/null || true
  fi
}
trap cleanup_ollama EXIT

if curl -fsS --max-time 3 "http://127.0.0.1:11434/api/tags" >/dev/null 2>&1; then
  echo "WARNING: Reusing Ollama; launcher environment settings are not applied to an existing daemon."
else
  nohup ollama serve >/tmp/oceanicos-ollama.log 2>&1 &
  OLLAMA_PID=$!
fi

for _ in $(seq 1 30); do
  curl -fsS --max-time 2 "http://127.0.0.1:11434/api/tags" >/dev/null 2>&1 && break
  sleep 1
done
curl -fsS --max-time 3 "http://127.0.0.1:11434/api/tags" >/dev/null 2>&1 || {
  echo "UNKNOWN: Ollama did not become ready"
  exit 1
}

pnpm dev:house --detach

for _ in $(seq 1 30); do
  if curl -fsS --max-time 3 "http://127.0.0.1:5000/v1/house/body" >/dev/null 2>&1; then
    HOUSE_READY=true
    echo "LOCAL HOUSE BODY ENDPOINT RESPONDED"
    exit 0
  fi
  sleep 1
done

echo "UNKNOWN: /v1/house/body did not become ready"
exit 1
