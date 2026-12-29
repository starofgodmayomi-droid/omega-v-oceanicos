# Order 180 — Beta Domain: Preserve Structured DIVERGENT on `/v1/okun/compress` 503

- **Domain:** `beta`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#259` (`kai_ledger.json`)
- **Resolves:** PR `#897` review thread `PRRT_kwDOTwkyYc7KBdMH` (`TaprootKernelPanel.tsx:148`).

## Problem Fixed
When `GET /v1/okun/compress` returns HTTP `503` with a structured JSON payload carrying `status: 'DIVERGENT'` (along with `water`, `oil`, and `davChecksumN4`), calling `fetchProbeJson` rejected on `!ok` before parsing the compression envelope, flattening a confirmed invariant divergence into `UNKNOWN`.

## Changes Implemented
1. `apps/web/src/TaprootKernelPanel.tsx`:
   - Replaced the `/v1/okun/compress` `fetchProbeJson` call with `requestProbeEnvelope` so structured `water` + `oil` + `status` payloads on HTTP `503` preserve `DIVERGENT` (while clamping non-2xx `VERIFIED` claims to `UNKNOWN`, preserving `OKUN_UNAVAILABLE` errors, and rejecting non-JSON `502` HTML payloads).
2. `apps/web/src/__tests__/dom/TaprootKernelPanel.test.tsx`:
   - Added DOM regression coverage asserting HTTP `503` structured `DIVERGENT` responses render `DIVERGENT` with `water=DIVERGENT · oil=DIVERGENT · DAV N=4=999`.

## Verification Scope
- Scoped Jest DOM test `src/__tests__/dom/TaprootKernelPanel.test.tsx`, `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm --filter @omega-v/pipeline test`, `pnpm --filter @omega-v/auth test`, `pnpm --filter @omega-v/gateway test`, `pnpm --filter @omega-v/webhook test`, Order 171–179 Node suites, extra DOM suites, `validate-ecosystem-compressed.mjs`, `validate:skills`, `validate:docs`, `validate:ci`, `flow:water`, `compress:repo`, markdown link check, `pnpm validate:swarm`, `pnpm test:swarm-ledger`.
