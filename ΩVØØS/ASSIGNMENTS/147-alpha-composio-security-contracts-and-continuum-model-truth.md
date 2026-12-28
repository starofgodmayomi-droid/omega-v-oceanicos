# Order 147 (Alpha) — Composio Security Contracts, Prototype-Safe Redaction, and Continuum Model Non-Collapse

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811`
- **Domain:** Alpha (`apps/api/src/composio-gateway.ts`, `apps/api/src/presence-bridge-route.ts`, test suites, root `package.json`, `kai_ledger.json`)

## Scope
1. **Composio Gateway Security Hardening (Prototype-Safe Redaction + Per-Tool Argument Contracts)**
   - Updated `redactComposioData` in `apps/api/src/composio-gateway.ts` to allocate null-prototype output records (`Object.create(null)`) so provider-controlled `__proto__` keys stay inert data fields instead of mutating object prototypes.
   - Added `TOOL_ARGUMENT_CONTRACTS` across all 13 allowlisted GitHub and Notion read tools in `validateComposioArguments`, enforcing allowed field keys, per-field types (`string` / `integer` / `boolean` / `array` / `object`), required fields, and `NOTION_FETCH_ALL_BLOCK_CONTENTS` `block_id` XOR `page_url` constraints before any upstream request.
   - Added Node-native integration coverage (`tests/integration/composio-gateway.integration.test.ts`), wired into both `test` and `test:e2e` scripts in `package.json`, and updated `apps/api/src/__tests__/composio-gateway.test.ts`.
2. **Continuum Run External Model Non-Collapse**
   - Updated `POST /v1/presence/continuum-run` in `apps/api/src/presence-bridge-route.ts` so non-empty model text (`useExternalModel: true`) remains `modelStatus = 'UNKNOWN'` with `HOUSE_INTELLIGENCE_SYNC` detail `Model text is not a house observation (<engine>).` instead of `VERIFIED`, preventing unverified model output from marking the continuum run `VERIFIED` or mutating `KaiMemory`.
   - Added regression coverage in `tests/integration/presence-bridge.integration.test.ts`.
