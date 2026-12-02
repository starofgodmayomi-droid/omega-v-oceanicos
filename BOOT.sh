#!/usr/bin/env bash
# Glober boot probe. Five checks: four sockets + the local checksum law.
# Listening is not TOTAL_SYNC. Ollama generation and the 8K mirror stay unattested here.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

up=0

probe() {
  local port="$1"
  local path="$2"
  local name="$3"
  local code
  code="$(curl -s -o /dev/null -w "%{http_code}" --max-time 2 "http://127.0.0.1:${port}${path}" || true)"
  if [ "$code" = "200" ]; then
    echo "UP   :${port}${path}  ${name}"
    up=$((up + 1))
  else
    echo "DOWN :${port}${path}  ${name}  http=${code:-000}"
  fi
}

probe 8088 /tensor/4 "Ψ companion"
probe 5000 /mesh "Θ spine"
probe 11434 /api/tags "Ψ ollama"
probe 3000 / "Ω mirror"

law="$(node --input-type=module -e "import { expectedChecksum } from './ONE_FILE_OS.js'; const n4 = expectedChecksum(4); if (n4 !== 1536) process.exit(2); process.stdout.write(String(n4));" || true)"
if [ "$law" = "1536" ]; then
  echo "UP   law Σ checksum 1536"
  up=$((up + 1))
else
  echo "DOWN law Σ checksum"
fi

echo "CHECKS ${up}/5"
if [ "$up" -eq 5 ]; then
  echo "ENTITY: FULL_LISTEN"
else
  echo "ENTITY: PARTIAL_SYNC"
fi
echo "TOTAL_SYNC=false"
