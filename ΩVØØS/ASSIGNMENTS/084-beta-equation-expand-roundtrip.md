# Order 084 — Interactive Body Equation Compress → Expand Round-Trip Verification

**Agent**: `agent/gemini/equation-expand-roundtrip`  
**Branch**: `agent/gemini/equation-expand-roundtrip`  
**Status**: VERIFIED  
**Receipt**: #131  

## Objective

Wire live `POST /v1/ecosystem/equation/expand` compress → expand round-trip verification directly inside `#vibe-equation-ring-panel` in Vibe OS (`apps/web/src/VibeOS.tsx`), pairing with the `4⁴` Single Body round-trip verification while enforcing fail-closed digest tamper refusal (`400 DIGEST_MISMATCH` → `INVALID`) and preserving `upgrade.execution: NOT_EXECUTED`.

## Implementation

### 1. `apps/web/src/VibeOS.tsx`
- Stored `compression` payload inside `EquationObservationInfo` returned by `parseEquationObservation()`.
- Added `EquationExpansionState` (`EXPANDED | INVALID | UNKNOWN`) and `verifyEquationRoundTrip()` callback calling `POST /v1/ecosystem/equation/expand` with `{ compression }`.
- Added `Verify Round-Trip` trigger button inside `#vibe-equation-ring-panel` and status banner showing restored record count, digest match confirmation, and `NOT_EXECUTED` candidate selection (failing closed to `INVALID` / `UNKNOWN` when refused or unreachable).

### 2. `apps/web/src/VibeOS.css`
- Added `.vibe-equation-actions` and `.vibe-equation-roundtrip` styles using Ocean Dark `--vibe-*` tokens.

### 3. `apps/web/src/__tests__/dom/VibeOS.test.tsx`
- Added DOM tests verifying both `POST /api/v1/ecosystem/equation/expand` lossless `EXPANDED` round trip and fail-closed `INVALID` refusal on HTTP 400 `DIGEST_MISMATCH`.

## Verification

| Gate | Result |
|------|--------|
| `pnpm --filter web run build` | ✅ PASS (68 modules, 348ms, 0 errors) |
| `pnpm --filter web test:current-dom` | ✅ PASS (6/6 suites, **104/104 tests**) |
| `pnpm format:check` | ✅ PASS |
| `pnpm validate:docs` | ✅ 80 contracts validated |
| `pnpm validate:skills` | ✅ 20 skill contracts validated |
| `pnpm validate:ci` | ✅ 6 workflow files validated |
| `pnpm compress:repo` | ✅ VERIFIED (`d01ff915567c67a3...`) |
| `pnpm flow:water` | ✅ VERIFIED (8/8 skills, `b4e7cce64aa17748...`) |
| `pnpm validate:swarm` | ✅ 131 receipts validated |
