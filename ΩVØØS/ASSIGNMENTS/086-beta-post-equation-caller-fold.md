# Order 086 — Caller-Surface Equation Fold (`POST /v1/ecosystem/equation`) in VibeOS

**Agent**: `agent/gemini/post-equation-caller-fold`  
**Branch**: `agent/gemini/post-equation-caller-fold`  
**Status**: VERIFIED  
**Receipt**: #133  

## Objective

Complete the interactive Ecosystem Body Equation cycle inside `#vibe-equation-ring-panel` in Vibe OS (`apps/web/src/VibeOS.tsx`) by wiring `POST /v1/ecosystem/equation` caller-surface folding alongside `GET /v1/ecosystem/equation` and `POST /v1/ecosystem/equation/expand`, preserving the `CALLER_SUPPLIED` epistemic boundary and failing closed on reality mismatch (`HALTED · DIVERGENT`) or refusal (`400 INVALID`).

## Implementation

### 1. `apps/web/src/VibeOS.tsx`
- Added `CallerFoldResult` type and `foldSelectedSurface()` handler calling `POST /v1/ecosystem/equation` with the selected outward ring surface, bounded `evidence: 'caller-observation'`, `expected`, and `observed`.
- Rendered `.vibe-kai-reconcile-box` (`aria-label="Caller surface equation fold"`) inside `#vibe-equation-ring-panel` with a surface selector, `expected` / `observed` inputs, `Fold Surface` button, and verdict banner (`COMPRESSED` / `HALTED` / `INVALID` / `UNKNOWN`).

### 2. `apps/web/src/__tests__/dom/VibeOS.test.tsx`
- Added DOM test verifying both `COMPRESSED` (`CALLER_SUPPLIED`, `NOT_EXECUTED` candidate) and fail-closed `HALTED` (`HALT DIVERGENT`) behavior on `expected !== observed`.

## Verification

| Gate | Result |
|------|--------|
| `pnpm --filter web run build` | ✅ PASS (68 modules, 397ms, 0 errors) |
| `pnpm --filter web test:current-dom` | ✅ PASS (6/6 suites, **107/107 tests**) |
| `pnpm format:check` | ✅ PASS |
| `pnpm validate:docs` | ✅ 80 contracts validated |
| `pnpm validate:skills` | ✅ 20 skill contracts validated |
| `pnpm validate:ci` | ✅ 6 workflow files validated |
| `pnpm validate:swarm` | ✅ 133 receipts validated |
