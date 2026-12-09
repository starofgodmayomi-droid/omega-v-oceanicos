#!/usr/bin/env bash
# Canonical Ω∞v full-stack launcher.
# The root orchestrator owns build, API, web, signal handling, and process cleanup.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
cd "$ROOT_DIR"

exec pnpm dev "$@"
