# Order 157 (Beta + Docs) — Interactive ETE Generational House Slices 2–7 & D13 SOUL Workbench UI

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **PR:** `#811`
- **Domain:** Beta + Docs (`apps/web/src/`, `apps/web/src/__tests__/dom/`, `docs/spec/ETE-GENERATIONAL-HOUSE.md`, `apps/web/README.md`, `kai_ledger.json`)

## Scope
1. **Interactive Full-Stack ETE Generational House Workbench (`apps/web/src/`):**
   - Extract [`apps/web/src/ete-house-client.ts`](../../apps/web/src/ete-house-client.ts) and [`apps/web/src/components/EteHouseWorkbench.tsx`](../../apps/web/src/components/EteHouseWorkbench.tsx) mounted inside [`apps/web/src/EteHousePanel.tsx`](../../apps/web/src/EteHousePanel.tsx), styled in [`apps/web/src/App.css`](../../apps/web/src/App.css).
   - Connect all implemented backend routes cleanly over the Vite `/api` proxy / `VITE_API_URL` without inventing unexecuted authority or fabricated truth:
     - **Slice 3 Sanctuary (`Ø Origin`):** Inspect runtime no-egress status and recent audit log (`GET /v1/house/ete/sanctuary`), toggle enforcement (`POST /v1/house/ete/sanctuary`), and surface blocked attempts.
     - **Slice 2 Consent Registry:** Grant opt-in self-consent or guardian-authorized youth consent (`POST /v1/house/ete/consents`), list participant-scoped grants (`GET /v1/house/ete/consents`), revoke (`POST .../revoke`), and erase with tombstone audit (`POST .../delete`), surfacing server rejections cleanly (`SELF_CONSENT_REQUIRED`, `YOUTH_SAFEGUARD_REQUIRED`, `PROHIBITED_HOUSEHOLD_PRACTICE`).
     - **Slice 4 Resource Visibility & D13 SOUL Gate (`💧 Flow` / `V Vitality`):** List authorized observations (`GET /v1/house/ete/resources`), record a read-only named-source observation (`POST /v1/house/ete/resources/observe`), and run D13 SOUL pre-flight checks (`POST /v1/house/soul/preflight`) with fail-closed `422 DIVERGENT` / `503 UNKNOWN` feedback.
     - **Slice 5 Human-Approved Actions (`∆ Delta`):** Propose bounded actions with explicit separate proposer (`POST /v1/house/ete/actions`), approve as human root (`POST .../approve`), test `dry-run` or fail-closed `physical` boundaries (`POST .../run`, strictly `physicalControl: NOT_EXECUTED`), manually override (`POST .../override`), and recover (`POST .../recover`).
     - **Slice 6 Generational Memory (`R Resonance`):** Record opt-in contributor-attributed stories (`POST /v1/house/ete/memories`), add attributed corrections (`POST .../correct`), withdraw (`POST .../withdraw`), and tombstone-delete (`POST .../delete`) while preserving `CONTRIBUTOR_ATTRIBUTED_UNVERIFIED` / `CORRECTED_ATTRIBUTED` and `verifiedFact: false`.
     - **Slice 7 Macro–Micro Civic Bridge:** Stage minimized bridge exchanges (`POST /v1/house/ete/bridge`), observe reconciliation (`POST .../observe`), and disconnect (`POST .../disconnect`) while preserving `transport: 'NONE'`, `externalSendsExecuted: 0`, and Sanctuary blocking feedback (`403 SANCTUARY_NO_EGRESS_BLOCK`).
   - Preserve all existing [`EteHousePanel.tsx`](../../apps/web/src/EteHousePanel.tsx) contracts (`Origin` stillness default, `Probe Live ETE House`, and `ETE live Slice 3-7 status`).
2. **Test Coverage & Resilience (`apps/web/src/__tests__/dom/`):**
   - Expand [`apps/web/src/__tests__/dom/EteHousePanel.test.tsx`](../../apps/web/src/__tests__/dom/EteHousePanel.test.tsx) with full Slices 2–7 and D13 SOUL interactive workflow assertions.
   - Stabilize the lazy `<Suspense>` dynamic-import `waitFor` window in [`apps/web/src/__tests__/dom/VibeOS.test.tsx`](../../apps/web/src/__tests__/dom/VibeOS.test.tsx) so parallel full-suite runs do not hit spurious 1000ms chunk-load timeouts.
3. **Documentation Sync:**
   - Update [`docs/spec/ETE-GENERATIONAL-HOUSE.md`](../../docs/spec/ETE-GENERATIONAL-HOUSE.md) and [`apps/web/README.md`](../../apps/web/README.md).
