# Order 081 — Live KAI Memory StatusPill & Collapsible Digest Panel

**Agent**: `agent/gemini/kai-memory-live-panel`  
**Branch**: `agent/gemini/kai-memory-live-panel`  
**Status**: VERIFIED  
**Receipt**: #128  

## Objective

Surface live digest-only KAI memory observations from `GET /api/kai/memory?limit=5` inside the VibeOS `.vibe-status-grid` (`KAI Memory` StatusPill) with a collapsible `#vibe-kai-memory-panel` drawer displaying recent entries (status, intent, and truncated SHA-256 evidence digest) while preserving the `MEMORY ≠ PROOF` fail-closed epistemic boundary.

## Implementation

### 1. `apps/web/src/VibeOS.tsx`
- Added `KaiMemoryEntry` type and shared `parseKaiMemoryObservation()` helper (reused by both the 15 s background probe and `runKaiMemoryCheck`).
- Probed `GET /api/kai/memory?limit=5` on mount/interval alongside existing health probes; fails closed to `UNKNOWN` when unavailable or invalid.
- Added `<StatusPill label="KAI Memory" ... />` to `.vibe-status-grid` with a toggle button (`Entries (N)` / `Hide`) for `#vibe-kai-memory-panel`.
- Added collapsible `#vibe-kai-memory-panel` region rendering the recent memory records (status, intent, truncated SHA-256 digest).

### 2. `apps/web/src/VibeOS.css`
- Styled `.vibe-kai-memory-panel`, `.vibe-kai-memory-head`, `.vibe-kai-memory-list`, `.vibe-kai-memory-item`, `.vibe-kai-memory-intent`, `.vibe-kai-memory-hash`, and `.vibe-kai-memory-empty` using the Ocean Dark `--vibe-*` tokens.

### 3. `apps/web/src/__tests__/dom/harness.tsx` & `apps/web/src/__tests__/dom/VibeOS.test.tsx`
- Added default `/api/kai/memory?limit=5` route fixture in `harness.tsx`.
- Added DOM tests verifying live KAI Memory probe, collapsible panel toggle showing intent + truncated evidence digest, and fail-closed `UNKNOWN` behavior on HTTP 503.

## Verification

| Gate | Result |
|------|--------|
| `pnpm --filter web run build` | ✅ PASS (67 modules, 0 errors) |
| `pnpm --filter web test:current-dom` | ✅ PASS (6/6 suites, **98/98 tests**) |
| `pnpm validate:docs` | ✅ 80 contracts validated |
| `pnpm validate:skills` | ✅ 20 skill contracts validated |
| `pnpm validate:ci` | ✅ 6 workflow files validated |
| `pnpm compress:repo` | ✅ VERIFIED (33/33 paths) |
| `pnpm flow:water` | ✅ VERIFIED (8/8 skills) |
| `pnpm validate:swarm` | ✅ 128 receipts validated |
