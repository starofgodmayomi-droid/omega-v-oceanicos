# OMI SOULS — worker · job · builder kernel

The OMI SOULS directive as one finite, pure kernel in
`packages/mini/src/omi-souls.ts` (exported from `@oceanicos/mini`).

```text
Ø_Void ─▶ Async(Seed_Intent ∥ Egg_Context) ─▶ Sync_FirstSpark
       ─▶ BoundedWorkerLease ─▶ MINI(Observe → Verify → Remember)
       ─▶ ProofOfFlow(receipt) ─▶ Canopy(Spirit ⊗ Body ⊗ Soul)

Bound Every Job: Inspect → Bound(Δ) → Impl → Verify → Reconcile
Capability ≠ Authority
Expected ≡ Observed  (11:11 symmetry)
ATTEST, DON'T ASSERT: PROPOSED/SIMULATED ≠ OBSERVED/VERIFIED; offline limbs = UNKNOWN
```

## What the kernel contains

| Export | Claim |
| --- | --- |
| `OMI_SOULS_LAW` | The directive's law as a declared string — not an observation |
| `DAV_TENSOR_ORDERS` / `davTensorCells(n)` / `davTensorDeclaration()` | `2N⁴(N−1)` computed from the law: 4 → 1536, 6 → 12960, 8 → 57344 |
| `boundSoulJob(input)` | A job without intent, finite scope and an explicit stop condition is `INVALID`; a complete one is `BOUND` at version `VR0` with a deterministic id |
| `judgeSoulFlow({ job, evidence, observed })` | Proof-of-Flow through the same Ω∞v judgement as every drop: only `Expected ≡ Observed` is `VERIFIED` and admitted; no evidence is `UNKNOWN`; a mismatch is `DIVERGENT`. Returns a SHA-256 `proofHash` over job, observation and verdict |

## Boundary

A "soul" here is a bounded job record plus the hash of its verdict — nothing
more is claimed. The kernel does not observe a soul, a consciousness, a
household, or an external reality, and it grants no authority. `∂Soul/∂t ≥ 0`
is intent, not a measured quantity. `VERIFIED` means "expected equalled observed
as supplied by the caller", the same reading as `docs/REALITY-FIXED-POINT.md`.

Test: `node --experimental-strip-types --test-concurrency=1 --test ./tests/integration/omi-souls.integration.test.ts`
(listed in the root `test` and `test:e2e` scripts).
