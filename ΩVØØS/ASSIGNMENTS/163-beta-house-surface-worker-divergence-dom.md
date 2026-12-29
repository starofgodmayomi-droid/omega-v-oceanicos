# Order 163 (Beta) — House Surface Dock, Worker Coordination & Divergence Alerts Resilience + DOM Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Extract [`apps/web/src/probe-response.ts`](../../apps/web/src/probe-response.ts) so non-JSON proxy error responses (e.g., HTTP 502/503 HTML) and `AbortError` unmount cleanup are handled uniformly without duplicating parsing logic.
  - Wire [`apps/web/src/WorkerCoordinationPanel.tsx`](../../apps/web/src/WorkerCoordinationPanel.tsx) and [`apps/web/src/DivergenceAlertsPanel.tsx`](../../apps/web/src/DivergenceAlertsPanel.tsx) to abort in-flight polling requests on unmount/refresh and preserve `UNKNOWN` / HTTP error status on proxy HTML errors.
  - Add [`apps/web/src/__tests__/dom/HouseSurfaceWorkerDivergence.test.tsx`](../../apps/web/src/__tests__/dom/HouseSurfaceWorkerDivergence.test.tsx) covering [`HouseSurfaceDock`](../../apps/web/src/HouseSurfaceDock.tsx), [`WorkerCoordinationPanel`](../../apps/web/src/WorkerCoordinationPanel.tsx), and [`DivergenceAlertsPanel`](../../apps/web/src/DivergenceAlertsPanel.tsx), and register it in `test:current-dom` inside [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not modify `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge to `main` or push.
