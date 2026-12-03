# Order 085 — Live Outward Ring Role/Path Filter & KAI Memory Preimage Reconcile Inspector

**Agent**: `agent/gemini/ring-filter-and-kai-reconcile`  
**Branch**: `agent/gemini/ring-filter-and-kai-reconcile`  
**Status**: VERIFIED  
**Receipt**: #132  

## Objective

Complete interactive self-audit tooling directly inside Vibe OS's live panels (`#vibe-equation-ring-panel` and `#vibe-kai-memory-panel`):
1. Filter declared outward ring surfaces by role chip (`contract`, `kernel`, `api`, `web`, `cli`, `docs`, `skill`, `test`) and path/id substring search.
2. Inspect individual KAI memory records (`GET /api/kai/memory/:id`) alongside their linked `OmegaIR_Contracts` row and run fail-closed SHA-256 preimage verification (`POST /api/kai/memory/:id/reconcile`).

## Implementation

### 1. `apps/web/src/VibeOS.tsx`
- Added `KaiMemoryDetailState` and `KaiReconcileResult` types plus `inspectKaiMemoryEntry()` and `reconcileKaiMemoryEntry()` handlers (fail closed to `UNKNOWN` on HTTP error or invalid payload).
- Added per-entry `Inspect` buttons inside `#vibe-kai-memory-panel` and the `.vibe-kai-reconcile-box` inspector showing `authority_level`, `expected_outcome`, preimage input, `Reconcile` button, and verdict banner.
- Converted role chips inside `#vibe-equation-ring-panel` into toggleable filter buttons (`aria-pressed`) paired with `<input type="search" aria-label="Filter outward ring paths" />`.

### 2. `apps/web/src/VibeOS.css`
- Updated `.vibe-kai-memory-item` grid tracks to accommodate the `Inspect` button cleanly and styled `.vibe-equation-filter-bar`, `.vibe-equation-role-chip.is-active`, `.vibe-equation-filter`, and `.vibe-kai-reconcile-box`.

### 3. `apps/web/src/__tests__/dom/VibeOS.test.tsx`
- Added DOM tests verifying role-chip + text search filtering in `#vibe-equation-ring-panel` and `GET /api/kai/memory/:id` + `POST /api/kai/memory/:id/reconcile` preimage verification in `#vibe-kai-memory-panel`.

## Verification

| Gate | Result |
|------|--------|
| `pnpm --filter web run build` | ✅ PASS (68 modules, 366ms, 0 errors) |
| `pnpm --filter web test:current-dom` | ✅ PASS (6/6 suites, **106/106 tests**) |
| `pnpm format:check` | ✅ PASS |
| `pnpm validate:docs` | ✅ 80 contracts validated |
| `pnpm validate:skills` | ✅ 20 skill contracts validated |
| `pnpm validate:ci` | ✅ 6 workflow files validated |
| `pnpm validate:swarm` | ✅ 132 receipts validated |
