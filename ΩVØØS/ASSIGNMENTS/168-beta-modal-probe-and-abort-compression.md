# Order 168 (Beta) — StudioSettingsModal & RealityBrowserModal Probe/Focus/Abort Compression

- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain:** Beta (`apps/web/src/components/`, `apps/web/src/__tests__/dom/`, `kai_ledger.json`)
- **Scope:**
  - Compress [`apps/web/src/components/RealityBrowserModal.tsx`](../../apps/web/src/components/RealityBrowserModal.tsx) (3 inline `fetch` flows) and [`apps/web/src/components/StudioSettingsModal.tsx`](../../apps/web/src/components/StudioSettingsModal.tsx) (10 inline `fetch` calls via shared `requestStudioJson`) onto [`readProbeJsonPayload`](../../apps/web/src/probe-response.ts), `isAbortError`, and [`useModalFocusTrap`](../../apps/web/src/components/useModalFocusTrap.ts) (`onEscape`), aborting pending fetches on unmount/re-navigation and handling non-JSON `502`/`503` proxy HTML cleanly while preserving `VITE_API_URL || '/api'`.
  - Extend [`apps/web/src/__tests__/dom/RealityBrowserModal.test.tsx`](../../apps/web/src/__tests__/dom/RealityBrowserModal.test.tsx) and [`apps/web/src/__tests__/dom/StudioSettingsModal.test.tsx`](../../apps/web/src/__tests__/dom/StudioSettingsModal.test.tsx) to verify `Escape` close, non-JSON `502`/`503` HTTP status errors, and unmount `AbortController` cancellation.
- **Non-goals:** Does not edit `VibeOS.tsx`, `LegacyDashboard.tsx`, `okun-os.ts`, `presence-bridge-route.ts`, or open PR files from `#853..#896`; does not self-merge or push.
