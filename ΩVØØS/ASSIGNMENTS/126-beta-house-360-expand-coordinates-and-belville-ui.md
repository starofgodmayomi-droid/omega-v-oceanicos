# ΩVØØS Order 126 — Live 4×4×4×4 Coordinate Expand Endpoint, `/sync` Projection Binding & Belville UI

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Scope:**
  1. `apps/api/src/single-house-body.ts`, `apps/api/src/index.ts`, `apps/api/src/presence-bridge-route.ts`, `apps/api/src/route-contract.ts`: expose `coordinates` + `compression` on `projection360`, add shared `expandCompressedSingleBodyPayload` helper and `POST /v1/house/body/expand` (+ `/api/v1/house/body/expand`), and carry `4x4x4x4` + `projection360` inside `GET /v1/house/sync`.
  2. `bin/oceanicos.mjs`: print 4D limb coordinates and support `--expand` round-trip proof on `house --body --expand`.
  3. `apps/web/src/components/PresenceBridgeModal.tsx` & `project-belville/src/app/page.tsx`: keep `refreshHouseBody` / `refreshPresenceState` live on SSE + autoPulse, add interactive **Reverse-Expand 4⁴** verification in Presence Bridge, and surface `360° 4⁴` status on Belville `:3001`.
  4. Tests across `presence-bridge.integration.test.ts`, `oceanicos-house-cli.integration.test.ts`, `PresenceBridgeModal.test.tsx`.
- **Gate:** `ATTEST, DON'T ASSERT · UNKNOWN PRESERVED · DIGEST_MISMATCH 400 fail-closed`.
