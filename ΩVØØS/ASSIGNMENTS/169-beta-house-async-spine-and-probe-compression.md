# Order 169 (Beta) — Shared House Async Spine & Belville / Taproot / EchoFrame Compression

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/`, `apps/web/src/lib/`, `apps/web/src/components/`, `apps/web/src/__tests__/dom/`, `kai_ledger.json`)
- **Scope:**
  - Extend [`apps/web/src/probe-response.ts`](../../apps/web/src/probe-response.ts) with `requestProbeEnvelope` and `postProbeJson` for uniform non-JSON `502`/`503` gateway resilience and error extraction.
  - Create [`apps/web/src/lib/house-async-spine.ts`](../../apps/web/src/lib/house-async-spine.ts) (`resolveApiBaseUrl`, `apiUrl`, `toHouseVerdict`, `parseWaterSyncSummary`, `parseHouseAsyncSnapshot`, `fetchHouseAsyncSnapshot`, `subscribeHouseStream`, `useHouseAsyncSnapshot`) unifying `/v1/house/async`, `/v1/house/water-sync`, and `/v1/stream` consumption fail-closed.
  - Compress all `11` inline `fetch` flows in [`apps/web/src/components/ProjectBelvilleTerminal.tsx`](../../apps/web/src/components/ProjectBelvilleTerminal.tsx), all `4` calls in [`apps/web/src/TaprootKernelPanel.tsx`](../../apps/web/src/TaprootKernelPanel.tsx), and all `5` calls in [`apps/web/src/InvisibleComputer.tsx`](../../apps/web/src/InvisibleComputer.tsx) onto `probe-response.ts` and `house-async-spine.ts` with `AbortController` unmount cancellation and `Promise.allSettled` concurrent loading.
  - Add [`apps/web/src/__tests__/dom/HouseAsyncSpine.test.tsx`](../../apps/web/src/__tests__/dom/HouseAsyncSpine.test.tsx) (registered in [`apps/web/package.json`](../../apps/web/package.json) `test:current-dom`) and extend DOM specs for `ProjectBelvilleTerminal`, `TaprootKernelPanel`, and `InvisibleComputer` to cover non-JSON `502` responses and unmount aborts.
- **Non-goals:** Does not edit `VibeOS.tsx`, `PresenceBridgeModal.tsx`, `SystemHealthPanel.tsx`, or `presence-bridge-route.ts` while open PRs (`#853..#896`) target them; does not self-merge or push.
