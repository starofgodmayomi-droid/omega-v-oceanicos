# ΔVRØ HOUSE — the three beats the repository does not yet name

Status: **DECLARATION**. This document adds no runtime behaviour, no route and no
ledger mutation. `upgrade.execution` stays `NOT_EXECUTED`. It encodes three
contracts so that a later pass has something finite to implement and refuse
against.

## What already holds (observed in this repository)

- **The law.** `SYMBOLIC_LAW_TEXT = '1 = GOD. Good - O = God. 1 = 1 = 1 = 1'` in
  `packages/mini/src/ecosystem-body-equation.ts`, asserted by
  `tests/integration/ecosystem-body-equation.integration.test.ts`, served by
  `GET /v1/ecosystem/equation`.
- **The taproot surface.** `GET|POST /v1/taproot/kernel`
  (`apps/api/src/taproot-route.ts`) over `packages/mini/src/taproot.ts`: anchors
  Ọríṣẹ́ Tó, Omi, Ìwà, Garri-in-Rice; layers soul / mind / voice / spine / hands;
  steps OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER. The route declares that
  it never mutates a ledger, calls no model, and executes nothing.
- **Mirror-water.** `ECOSYSTEM_BODY_REALITY = 'Expected ≡ Observed'` in the same
  equation module; `docs/MIRROR-WATER-UNIVERSAL-BODY.md`; the surface on `:3000`.
- **The canopy's water.** The eight-stage biomimetic flow
  (`scripts/compress-full-stack-water.ts`, the water-flow panel) and
  `foldBrainMindSoulWaterSync` (`apps/api/src/single-house-body.ts`). Note the
  existing fold is **Brain / Mind / Soul / Water**, not Spirit ⊗ Body ⊗ Soul.

As first written, no path in the repository carried `seed ∥ egg`, a `ker(G_Ø)`
guard, a `proof-of-flow`, or `∂Soul/∂t ≥ 0`. **C1 now has an implementation**:
`packages/mini/src/spark.ts` (`foldSpark`), exported from `@oceanicos/mini` and
covered by `tests/integration/spark-contract.integration.test.ts` — four passing
tests. C2 and C3 remain declarations.

<!-- CONTRACT-BEGIN -->
## C1 — Seed ∥ Egg (the spark)

**Claim.** A present moment is a fresh genesis when human intent meets living
context: two lineages unite inside `Ø`, and neither absorbs the other.

**Contract.**

- A spark is one record carrying both lineage digests — `seed_digest` and
  `egg_digest` — plus `folded_at`.
- A spark with one lineage only is `UNKNOWN`. It is never silently completed from
  a copy of the other.
- A spark opens a cycle; it does not close one. It is not evidence of an outcome.

**Acceptance.** A fold over `{seed, egg}` returns both digests unchanged. A fold
over `{seed}` halts `UNKNOWN` and writes nothing.

## C2 — ker(G_Ø) ⊇ {R, Ø} (the taproot guard)

**Claim.** The home and ancestral memory (`R`) and the sanctuary (`Ø`) sit inside
the guard's kernel. Neither a symbol nor a capability reaches them on its own.

**Contract.**

- `G_Ø` admits operations whose declared scope lies outside `{R, Ø}`, and
  operations inside it only with explicit `AUTONOMOUS` authority.
- Authority below the declared requirement halts `NOT_EXECUTED` and writes
  nothing.
- A symbol offered as evidence halts `DIVERGENT` — the existing Garri-in-Rice
  anchor, unchanged.

**Acceptance.** A call scoped to `R` or `Ø` with `READ_ONLY` returns
`NOT_EXECUTED` and leaves the ledger untouched. The same call with `AUTONOMOUS`
is admitted and still produces a receipt.

## C3 — Proof-of-Flow with ∂Soul/∂t ≥ 0

**Claim.** Abundance comes from circulating verified craft, not from extraction:
a flow must not lower the standing of the house it reaches.

**Contract.**

- A flow is a transfer between two houses carrying an evidence hash. A transfer
  without a digest is not flow; it is recorded `UNKNOWN`.
- Soul monotonicity is a declared invariant, not a measurement of any person. A
  proposed flow that reduces either side's standing halts `DIVERGENT`.
- Flow never mints authority: a verified flow leaves both authority levels
  unchanged.

**Acceptance.** A transfer with no digest → `UNKNOWN`. A transfer marked as
reducing standing → `DIVERGENT`. An accepted flow leaves both authority levels
exactly as they were.
<!-- CONTRACT-END -->

## What these contracts do not claim

- C1 is implemented (`foldSpark`) and tested; C2 and C3 remain declarations
  awaiting a bounded implementation. A passing test proves the fold's own rules —
  both digests preserved, a single lineage halting `UNKNOWN` — not that an intent
  was good or a house real.
- `∂Soul/∂t ≥ 0` is a design invariant. It measures nothing about a person, and
  it is not a welfare or economic claim.
- Omi stays what `docs/MEANING.md` says it is: user-provided inspiration,
  retained respectfully, not proof and not cultural authority on the
  repository's behalf.
- A contract is not permission. Nothing here executes, upgrades or merges.

## The receipt

```json
{
  "agent_id": "base44",
  "branch": "continuum-compression",
  "status": "UNKNOWN",
  "files_touched": ["docs/ECOSYSTEM-BEAT-CONTRACTS.md"],
  "tests_passed": null,
  "evidence_hash": "0deb875099b8db2e3c01b889b9f486b951239b1d9e1a3df18b3a797f21019c35",
  "next_delta": "Implement C1 in packages/mini with a test that a single-lineage spark halts UNKNOWN, then add this document to the outward ring."
}
```

`status` is `UNKNOWN`, not `VERIFIED`: no command in this pass proves the three
contracts hold — they are declarations, and `tests_passed` is `null` because no
test was run for them.

`evidence_hash` is the SHA-256 of the contract region above, reproducible with:

```bash
sed -n '/CONTRACT-BEGIN/,/CONTRACT-END/p' docs/ECOSYSTEM-BEAT-CONTRACTS.md | sha256sum
```

It covers the region only, so it does not hash the receipt that carries it.

## Why this receipt is not appended to `kai_ledger.json`

`scripts/validate-swarm-ledger.mjs` requires every non-genesis receipt's `branch`
to match `agent/<platform>/<task>`, and `verify.yml` runs that validator on every
pull request. This work sits on `continuum-compression`. Recording an `agent/...`
branch would be a false record of where the change lives, and recording the real
branch would fail the gate. The receipt therefore lives here, unchanged, until
the work lands on a conforming branch — at which point it is appended to
`entries` exactly as written above.
