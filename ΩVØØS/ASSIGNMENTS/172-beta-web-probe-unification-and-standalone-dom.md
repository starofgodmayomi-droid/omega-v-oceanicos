# Order 172 — Beta: Complete Probe-Response Unification & Standalone Panel DOM Coverage

- **Branch**: `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain**: **Beta** (`apps/web/src/`)

## Summary of Changes

1. **Unified HTTP/Probe Client Compression (`apps/web/src/probe-response.ts`)**:
   - Migrated all remaining non-open-PR web clients off raw `fetch(...)` / `.json().catch(() => null)` onto `requestProbeEnvelope` and `fetchProbeJson`:
     - `apps/web/src/lib/llm-client.ts` (`probeLlmHealth` now propagates malformed `200` JSON instead of swallowing parse errors alongside non-JSON gateway HTML `502`/`503`).
     - `apps/web/src/ContinuumActivationPanel.tsx` (`fetchContinuumActivation`).
     - `apps/web/src/DivergenceAlertsPanel.tsx` (`fetchCommands`).
     - `apps/web/src/WorkerCoordinationPanel.tsx` (`refresh`).
     - `apps/web/src/SingleBodyPanel.tsx` (`expand`).
     - `apps/web/src/components/RealityBrowserModal.tsx` (`navigate`, presets load, `executeIntent`).
     - `apps/web/src/components/StudioSettingsModal.tsx` (`requestStudioJson`, `probePorts`).
2. **Standalone & Safety Panel DOM Coverage (`apps/web/src/__tests__/dom/StandaloneAndSafetyPanels.test.tsx`)**:
   - Added fail-closed DOM tests covering `probeLlmHealth`, `ExperienceSwitcher`, `AgentSafetyBoundaryPanel`, `StandaloneVerifier` (shape/algorithm/PEM checks + WebCrypto `Ed25519` verify path), and `LifecycleFlow` / `deriveStageStates`.
