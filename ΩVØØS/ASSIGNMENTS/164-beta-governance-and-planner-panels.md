# Order 164 (Beta) — DependencyMap, TransitionProvenance & MoodCodex Probe Hardening + DOM Coverage

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, shared `apps/web/package.json`, `kai_ledger.json`)
- **Scope:**
  - Add shared `fetchProbeJson` helper in [`apps/web/src/probe-response.ts`](../../apps/web/src/probe-response.ts) to unify HTTP status error extraction and safe JSON parsing across dashboard panels without duplicating response boilerplate.
  - Wire [`apps/web/src/DependencyMapPanel.tsx`](../../apps/web/src/DependencyMapPanel.tsx), [`apps/web/src/TransitionProvenancePanel.tsx`](../../apps/web/src/TransitionProvenancePanel.tsx), and [`apps/web/src/MoodCodexPanel.tsx`](../../apps/web/src/MoodCodexPanel.tsx) through `fetchProbeJson`, `AbortController` / unmount guards, and `encodeURIComponent(commandId)` URL encoding so non-JSON proxy failures surface clean HTTP statuses instead of raw `JSON.parse` crashes.
  - Add [`apps/web/src/__tests__/dom/GovernanceAndPlannerPanels.test.tsx`](../../apps/web/src/__tests__/dom/GovernanceAndPlannerPanels.test.tsx) covering [`AmbientBar`](../../apps/web/src/AmbientBar.tsx), [`DependencyMapPanel`](../../apps/web/src/DependencyMapPanel.tsx), [`TransitionProvenancePanel`](../../apps/web/src/TransitionProvenancePanel.tsx), and [`MoodCodexPanel`](../../apps/web/src/MoodCodexPanel.tsx), and register it in `test:current-dom` inside [`apps/web/package.json`](../../apps/web/package.json).
- **Non-goals:** Does not edit `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge or push.
