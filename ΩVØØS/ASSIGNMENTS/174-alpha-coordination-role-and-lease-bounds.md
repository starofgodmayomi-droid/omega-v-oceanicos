# Order 174 — Alpha: Coordination Role, Lease & Admission Bounds

- **Branch**: `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Domain**: **Alpha** (`packages/coordination/src/index.ts`, `packages/coordination/src/activation.ts`, `tests/integration/coordination-activation.integration.test.ts`)

## Summary of Changes

1. **Bounded Role & Object Validation (`packages/coordination/src/index.ts`)**:
   - `validateTask()` now rejects non-object tasks, non-string IDs/titles, and spoofed roles outside `'worker' | 'builder'` before dispatching into `ParallelExecutor` or `activateWorkersAndBuilders()`.
   - `runCoordinationEvidenceProbe()` now rejects whitespace-only `leaseId` tokens (`.trim().length > 0`), trims the winning lease token before release, and fails closed if `replayEvents()` returns a non-array value.
2. **Activation & Admission Guardrails (`packages/coordination/src/activation.ts`)**:
   - Added explicit non-object / missing `admission` / missing `result.change` guards across `requireAdmission()`, `activateWorkersAndBuilders()`, `activationAdmissionFromOmegaBridge()`, and `activateAdmittedWorkersAndBuilders()`, and computes `roles` only after `executor.execute(request.tasks)` validates every task.
3. **Regression Suite (`tests/integration/coordination-activation.integration.test.ts`)**:
   - Covers `ParallelExecutor`, `activateWorkersAndBuilders`, `activateAdmittedWorkersAndBuilders`, `activationAdmissionFromOmegaBridge`, `activationEvidenceFromExecution`, `demoExecution`, and whitespace lease / non-array replay failure boundaries.
