# Order 167 (Beta) — Modal Focus/Escape Compression & Uncovered Modal/Panel DOM Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Extend [`apps/web/src/components/useModalFocusTrap.ts`](../../apps/web/src/components/useModalFocusTrap.ts) with an optional ref-stabilized `onEscape` callback so modal components share keyboard Escape dismissal and focus restoration without duplicating `window.addEventListener('keydown', ...)` boilerplate.
  - Wire `useModalFocusTrap` + Escape + backdrop click dismissal uniformly into [`apps/web/src/components/BelvilleInventoryModals.tsx`](../../apps/web/src/components/BelvilleInventoryModals.tsx), [`apps/web/src/components/EntityCodexModal.tsx`](../../apps/web/src/components/EntityCodexModal.tsx), and [`apps/web/src/components/HypercubeInspectionModal.tsx`](../../apps/web/src/components/HypercubeInspectionModal.tsx).
  - Add standalone DOM coverage in [`apps/web/src/__tests__/dom/ModalsAndBelvilleInventory.test.tsx`](../../apps/web/src/__tests__/dom/ModalsAndBelvilleInventory.test.tsx) and [`apps/web/src/__tests__/dom/ObservationAndControlsPanels.test.tsx`](../../apps/web/src/__tests__/dom/ObservationAndControlsPanels.test.tsx), and register both in `test:current-dom` inside [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not edit `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge or push.
