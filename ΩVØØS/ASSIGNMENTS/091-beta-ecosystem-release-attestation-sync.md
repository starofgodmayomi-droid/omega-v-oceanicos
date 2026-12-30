# Order 091 — Ecosystem Release Attestation Seal (`GET /v1/ecosystem/release`) & DivineMirror Organ Sync

- **Branch:** `agent/gemini/ecosystem-release-attestation-sync`
- **Status:** `VERIFIED`
- **Touched Surfaces:**
  - `apps/web/src/VibeOS.tsx`:
    - Added `EcosystemReleaseInfo` and `parseEcosystemReleaseObservation(payload)` pure parser helper.
    - Added `probe()` background check for `GET /api/v1/ecosystem/release` populating `Release Seal` `StatusPill` (`Ω∞v-1.0.0-CONTINUUM · ΔVRØ-KAI-OMEGA-SEAL · <hash>…`, fail-closed `UNKNOWN` on HTTP error).
    - Synced `runEcosystemReleaseAttestationCheck()` onto `parseEcosystemReleaseObservation` while preserving exact interactive chat output.
    - Added collapsible `#vibe-release-attestation-panel` rendering `rootAxiom`, `finOpsFormula`, `tenLayers`, `singleBodyCoordinates`, `outwardRingCompressed`, `swarmLedgerReceipts`, `testSuitesPassed`, HMAC seal digest, and `evidenceBoundary`.
  - `apps/web/src/DivineMirror.tsx`:
    - Added `'release'` to `MirrorOrganId` and `ORGAN_SPECS` (`GET /v1/ecosystem/release`) plus `Release Attestation Seal` button in `.mirror-organs-tray`.
  - `apps/web/src/__tests__/dom/VibeOS.test.tsx`:
    - Added DOM verification for background `/api/v1/ecosystem/release` probing into `Release Seal`, toggling `#vibe-release-attestation-panel`, querying `Release Attestation Seal` inside `DivineMirror` (`🔒 Verified`), and fail-closed `UNKNOWN` behavior on HTTP `503`.
- **Verification:**
  - `pnpm --filter web run build` -> exit 0 (`✓ built in 1.20s`)
  - `pnpm --filter web test:current-dom` -> 6 suites, 114/114 tests passed
  - `pnpm validate:docs`, `pnpm validate:skills`, `pnpm validate:ci`, `pnpm format:check` -> exit 0
