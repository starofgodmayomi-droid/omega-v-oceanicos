# Order 165 (Beta) — Ecosystem, Reality, ƆREADE & ValueNavigator Probe Hardening + DOM Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Compress HTTP probe & mutation error/abort handling in [`apps/web/src/EcosystemPanel.tsx`](../../apps/web/src/EcosystemPanel.tsx), [`apps/web/src/RealityPanel.tsx`](../../apps/web/src/RealityPanel.tsx), [`apps/web/src/OreadConsole.tsx`](../../apps/web/src/OreadConsole.tsx), and [`apps/web/src/ValueNavigatorPanel.tsx`](../../apps/web/src/ValueNavigatorPanel.tsx) onto [`fetchProbeJson`](../../apps/web/src/probe-response.ts) with `AbortController` unmount cleanup and `encodeURIComponent(commandId)` URL encoding.
  - Fix redundant `GET /v1/value-navigator/proposals` re-fetching on dropdown selection changes in [`ValueNavigatorPanel.tsx`](../../apps/web/src/ValueNavigatorPanel.tsx) by removing `selectedProposalId` from `refresh` dependencies and using a functional state fallback.
  - Add [`apps/web/src/__tests__/dom/EcosystemOreadValuePanels.test.tsx`](../../apps/web/src/__tests__/dom/EcosystemOreadValuePanels.test.tsx) and register it in `test:current-dom` inside [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not edit `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge or push.
