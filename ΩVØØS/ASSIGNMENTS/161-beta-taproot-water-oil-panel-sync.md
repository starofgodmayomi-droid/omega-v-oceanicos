# Order 161 (Beta) — Taproot Kernel Panel Concurrent Cent-Flow & Water/Oil Compression Sync

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Upgrade [`apps/web/src/TaprootKernelPanel.tsx`](../../apps/web/src/TaprootKernelPanel.tsx) & [`apps/web/src/TaprootKernelPanel.css`](../../apps/web/src/TaprootKernelPanel.css) to probe `/v1/taproot/kernel`, `/v1/taproot/cent-flow`, and `/v1/okun/compress` concurrently via `Promise.allSettled` with `AbortController` unmount cleanup and manual `REFRESH PROBES`.
  - Keep `UNKNOWN` and `DIVERGENT` explicit when any probe fails or diverges, and keep `orderExecution: NOT_EXECUTED`, `mt5Compile: NOT_EXECUTED`, `execution: NOT_EXECUTED`, and `ledgerMutation: false` visible.
  - Add [`apps/web/src/__tests__/dom/TaprootKernelPanel.test.tsx`](../../apps/web/src/__tests__/dom/TaprootKernelPanel.test.tsx) and wire it into `test:current-dom` in [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not modify `VibeOS.tsx` or open PR files from `#876..#892`; does not auto-merge or push.
