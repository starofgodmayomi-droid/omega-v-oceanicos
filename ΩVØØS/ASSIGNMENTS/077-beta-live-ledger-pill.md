# Order 077 — Live Ledger Count StatusPill

**Agent**: `agent/gemini/live-ledger-pill`  
**Branch**: `agent/gemini/live-ledger-pill`  
**Status**: VERIFIED  
**Receipt**: #125  
**Evidence Hash**: `a9a6b586ccb353f42ae63ad466d11955fc780c124174e01cc9368a6ce65e4a13`

## Objective

Update the hardcoded `StatusPill label="Ledger Receipts"` in `VibeOS.tsx` from the stale static string
`"Layer 5: Immutable append-only kai_ledger.json (95 receipts)."` to reflect the **live ledger count**
fetched dynamically from the continuum activation API probe (`/v1/continuum/activation`).

## Implementation

### 1. `apps/web/src/VibeOS.tsx`
- Added `const [ledgerCount, setLedgerCount] = useState<number>(0)` state.
- Injected a `fetch('/api/v1/continuum/activation')` call into the existing 15 s health probe `useEffect`,
  extracting `payload.ledger?.count` and storing it in `ledgerCount`.
- Updated the `StatusPill` detail to:
  ```tsx
  detail={`Layer 5: Immutable append-only kai_ledger.json (${ledgerCount > 0 ? ledgerCount : '…'} receipts).`}
  ```
  — shows `…` while probing (before first successful fetch), then the live count.

### 2. `apps/web/src/__tests__/dom/harness.tsx`
- Added `/api/v1/continuum/activation` route default returning `{ ledger: { count: 126 }, … }`
  so all tests that call `installFetch()` can resolve the new probe without 404.

### 3. `apps/web/src/__tests__/dom/VibeOS.test.tsx`
- Added new test: **"updates Ledger Receipts StatusPill with live count from continuum activation probe"**
  — renders `<VibeOS />`, waits for the pill to show `VERIFIED`, then asserts `findByText(/126 receipts/i)`
  confirms the live count flows through.

## Verification

| Gate | Result |
|------|--------|
| `pnpm --filter web run build` | ✅ PASS (67 modules, 0 errors) |
| `pnpm --filter web test:current-dom` | ✅ PASS (6/6 suites, **95/95 tests**) |
| `pnpm validate:docs` | ✅ 80 contracts validated |
| `pnpm validate:skills` | ✅ 20 skill contracts validated |
| `pnpm validate:ci` | ✅ 6 workflow files validated |
| `pnpm compress:repo` | ✅ VERIFIED |
| `pnpm flow:water` | ✅ VERIFIED |

## Next Delta

Close stale CONFLICTING PRs (#599–#660) superseded by Orders 067–077.
