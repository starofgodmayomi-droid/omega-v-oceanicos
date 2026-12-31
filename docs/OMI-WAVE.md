# OMI WAVE — 8B, Spirit ⊗ Body ⊗ Soul

The OMI WAVE directive as one finite, pure kernel in
`packages/mini/src/omi-wave.ts` (exported from `@oceanicos/mini`). It is the
canopy stage of the OMI SOULS flow.

```text
8B — eight coordinates per factor, three factors composed
Spirit ⊗ Body ⊗ Soul
Expected ≡ Observed  (11:11 symmetry)
ATTEST, DON'T ASSERT: a missing limb is UNKNOWN, never VERIFIED
```

## What the kernel contains

| Export | Claim |
| --- | --- |
| `OMI_WAVE_LAW` | The directive's law as a declared string — not an observation |
| `OMI_WAVE_FACTORS` / `OMI_WAVE_ORDER` / `omiWaveCells(order)` | The three declared factors (`Spirit`, `Body`, `Soul`), order 8, and the tensor-product cell count computed from the law (`order³`, 8 → 512) |
| `judgeOmiWave({ limbs, evidence, expected, observed })` | Coherence through the same Ω∞v judgement as every drop: a missing or blank limb is `UNKNOWN` with the missing factors listed; only `Expected ≡ Observed` with evidence is `VERIFIED` and coherent. Returns a SHA-256 `waveHash` over the limbs, observation and verdict |

## Boundary

The limbs are caller-supplied declarations — meaning, the observed body, and
the Proof-of-Flow receipt. The kernel does not observe a spirit, a soul, a
body, a consciousness or an external reality, and it grants no authority.
`VERIFIED` means "expected equalled observed as supplied by the caller", the
same reading as `docs/REALITY-FIXED-POINT.md`. `omiWaveCells(8) = 512` is a
declared projection, not a measurement.

Test: `node --experimental-strip-types --test-concurrency=1 --test ./tests/integration/omi-wave.integration.test.ts`
(listed in the root `test` and `test:e2e` scripts).
