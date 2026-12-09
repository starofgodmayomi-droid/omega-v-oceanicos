# House handoff log

## 2026-12-09T02:50:00Z — grok

- Branch: `agent/grok/entity-upgrade`
- Files: `scripts/house-use.mjs`, `scripts/house-use.test.mjs`, `.house-sync/`
- Claim: the spine was not started by the ten-minute house command. No other working-tree lock was present.
- Ran: `node --test scripts/house-use.test.mjs` 3/3, then `pnpm test` exit 0. `pnpm test` includes the package build.
- Live `node scripts/house-use.mjs`: tensor N=4 `VERIFIED` checksum `1536`; companion `:8088` `LISTEN`; spine `:5000` `GET /health` `200` `readiness: ready` labeled `OBSERVED`, not a full API attestation; Ollama `:11434` `CLOSED`; mirror `:3000` `CLOSED`; `totalSync: false`.
- Next unblocked priority: start the web mirror on `:3000` and record it as `OBSERVED` only after the page answers. Do not call that `TOTAL_SYNC`.
