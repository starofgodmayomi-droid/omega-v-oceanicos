# Order 166 (Beta) — Connector, ContinuumActivation & SingleBody Probe Hardening + DOM Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Compress [`apps/web/src/ConnectorPanel.tsx`](../../apps/web/src/ConnectorPanel.tsx), [`apps/web/src/ContinuumActivationPanel.tsx`](../../apps/web/src/ContinuumActivationPanel.tsx), and [`apps/web/src/SingleBodyPanel.tsx`](../../apps/web/src/SingleBodyPanel.tsx) onto [`apps/web/src/probe-response.ts`](../../apps/web/src/probe-response.ts) (`fetchProbeJson` / `readProbeJsonPayload` / `isAbortError`) with `AbortController` unmount cleanup so non-JSON 502/503 proxy failures surface clean HTTP refusal statuses rather than `SyntaxError` crashes.
  - Expand [`apps/web/src/__tests__/dom/ConnectorPanel.test.tsx`](../../apps/web/src/__tests__/dom/ConnectorPanel.test.tsx) (`ADMIT ONLY`, `LIVE GITHUB OBSERVE`, corrupt journal integrity fail-closed, 502 HTML handling, unmount abort) and [`apps/web/src/__tests__/dom/SingleBodyPanel.test.tsx`](../../apps/web/src/__tests__/dom/SingleBodyPanel.test.tsx) (`502` refusal & unmount abort).
  - Add standalone [`apps/web/src/__tests__/dom/ContinuumActivationPanel.test.tsx`](../../apps/web/src/__tests__/dom/ContinuumActivationPanel.test.tsx) and wire it into `test:current-dom` in [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not edit `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge or push.
