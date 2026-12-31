# ΔVRØ Taproot Kernel — OCEANICOS Ω∞v

**Doctrine:** reality is final authority; attest, don't assert.
**Loop:** `OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER`.
**Status:** a deterministic local kernel. It records; it does not act.

The taproot is the root that feeds everything above it. Nothing grows on this
kernel that is not fed by evidence, and no verdict it returns is final — it is a
verdict about one record, carrying its own boundary.

## Where it lives

| Piece | Path |
| --- | --- |
| Kernel law + `runTaprootKernel` | `packages/mini/src/taproot.ts` |
| HTTP surface | `apps/api/src/taproot-route.ts` |
| Panel | `apps/web/src/TaprootKernelPanel.tsx` (drawer in `VibeOS`) |
| Tests | `tests/integration/taproot-kernel.integration.test.ts` |

## The four anchors, as mechanical checks

| Anchor | Gloss | What the kernel actually does |
| --- | --- | --- |
| **Ọríṣẹ́ Tó** | God is enough | Returns a record verdict and its boundary. Never `TRUE`, never "proven". |
| **Omi** | clean-water clarity | An observation with no source or no detail cannot pass; evidence with no digest cannot pass. |
| **Ìwà** | daily discipline over momentary choice | Authority is declared per run. Absent authority is `NOT_EXECUTED`, not assumed. |
| **Garri-in-Rice** | discernment | Symbols sit beside evidence as creative meaning. A symbol offered as observation or evidence is `DIVERGENT`. |

Dreams and symbols are carried in `meaning` with `authority: "CREATIVE_MEANING"`.
They never enter `steps` and never raise a verdict.

## The five layers (soul → hands)

| Step | Layer | Role |
| --- | --- | --- |
| `OBSERVE` | `mind` — Immune System | KAI observes; a claim alone is not an observation. |
| `VERIFY` | `spine` — Fastify `:5000` | Recomputes SHA-256 and compares `Expected ≡ Observed`. |
| `AUTHORIZE` | `soul` — Human Root | Compares granted authority to the required level. |
| `EXECUTE` | `voice` — Muscle & Voice | Records the declared action. The kernel performs none. |
| `REMEMBER` | `hands` — React Surface | Returns the anchor digest for this record only. |

The layer map is a declared projection (`taproot.layers.v1`), not inferred truth.
The loop order is fixed; the layer a step is bound to does not reorder it.

## Verdicts

- `VERIFIED` — the digest recomputes, the expectation was met, authority was
  sufficient. A statement about this payload only.
- `DIVERGENT` — evidence contradicts the record (digest mismatch, expectation
  mismatch, or a symbol offered as evidence). Nothing is remembered.
- `UNKNOWN` — the record cannot be checked (no claim, no observation, no digest).
- `NOT_EXECUTED` — authority is missing or below the required level, or the loop
  halted before that step. Nothing is executed.

`execution` on every response is `NOT_EXECUTED` and `ledgerMutation` is `false`:
compression is not permission, and remembering is not doing.

## HTTP

```bash
# the law + a live self-check over five fixtures
curl -s http://localhost:5000/v1/taproot/kernel

# run one surface through the loop
curl -s -X POST http://localhost:5000/v1/taproot/kernel \
  -H 'content-type: application/json' \
  -d '{
    "claim": "The gate recomputed the digest",
    "observation": { "source": "curl", "detail": "typed by hand", "epistemic": "FACT" },
    "observed": "the gate recomputed the digest",
    "evidence": { "kind": "digest", "digest": "<sha256 of observed>" },
    "authority": { "granted": "READ_ONLY", "required": "READ_ONLY" },
    "action": { "declared": "attest this record" },
    "symbols": ["omi"]
  }'
```

Aliases: `/api/v1/taproot/kernel` (what the Vite dev server proxies) and
`/taproot/kernel`.

## Cent flow

`GET /v1/taproot/cent-flow` reads `taproot/DeltaVRO_Cent_Flow.mq5` and attests
that the file digest matches `taproot/delta-vro-cent-flow.observation.json`.
`VERIFIED` on that record means the sentence recomputes. `orderExecution` and
`mt5Compile` stay `NOT_EXECUTED`. The route does not attach a broker.

## ETE Generational House sync

`attestEteHouseThroughTaproot()` in `packages/mini/src/ete-house.ts` runs one ETE
fold through the same five steps, and `GET /v1/house/ete` returns the result as
its `taproot` block. The attested projection is the fold's own report — version,
house status, verified/unknown limbs, consent registry status, Sanctuary
enforcement, and the Slice 4-7 summary statuses — and the digest is recomputed
over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that the house is healthy, deployed, or safe.
- A fold without a known house status or a 64-hex `eteDigest` halts at `VERIFY`
  as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Whole-house body sync

`attestSingleHouseBodyThroughTaproot()` in `packages/mini/src/single-body.ts` runs
the single-house fold through the same five steps, and `GET /v1/house/body`
returns the result as its `taproot` block. The attested projection is the fold's
own report — house status, entity count, aligned flag, verified/unknown limbs,
`bodyDigest`, presence digest, the 4×4×4×4 filled/capacity and reverse round
trip, the DAV invariant, and the fold's own `ledgerMutation` / `execution`
claims — and the digest is recomputed over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that the house is healthy, deployed, or safe, and a
  `DIVERGENT` fold is still reported faithfully: the record attests the read,
  not the house's condition.
- A fold without a known house status or a 64-hex `bodyDigest` halts at `VERIFY`
  as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## House sync block

`attestHouseSyncThroughTaproot()` in `packages/mini/src/single-body.ts` runs the
lossless `GET /v1/house/sync` block through the same five steps, and the route
returns the result as its `taproot` block. The attested projection is the
block's own report — house status, phase, target, the declared 1% strike, the
`syncDigest` and `bodyDigest`, the verified/unknown limbs, the 4×4×4×4
filled/capacity and reverse round trip, and the block's own `ledgerMutation` /
`execution` — and the digest is recomputed over exactly that text.

- `VERIFIED` means the sync block's projection recomputes to the digest carried
  with it. It is not a claim that the house is healthy, deployed, or safe.
- A block without a known house status or a 64-hex `syncDigest` halts at
  `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing block halts at
  `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Whole-house fold

`GET /v1/house/fold` (alias `/api/v1/house/fold`) runs the whole-house async
sweep and folds it into one body: the five-port presence sweep, the Companion
voice bridge, evals and ledger evidence, the workspace dependency scan, the
`Òkun.OS v14` kernel, the single house body, the Brain·Mind·Soul·Water sync, and
the ETE house. `foldWholeHouseBody()` in `apps/api/src/single-house-body.ts`
projects the eight limbs through the same 4×4×4×4 (256-cell) matrix and
reverse-expands them to prove the round trip.

- A limb is `VERIFIED`, `UNKNOWN`, or `DIVERGENT`; the dependency scan is an
  `OBSERVATION` limb and never gates the verdict. A rejected task keeps the fold
  `UNKNOWN`, and any `DIVERGENT` limb makes the fold `DIVERGENT`.
- `attestWholeHouseFoldThroughTaproot()` in `packages/mini/src/single-body.ts`
  runs the fold through the same five steps, and the response carries the result
  as its `taproot` block. A fold without a known status or a 64-hex
  `wholeHouseDigest` halts at `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a
  missing fold halts at `OBSERVE`.
- `POST /v1/house/fold/expand` (alias `/api/v1/house/fold/expand`) restores the
  folded entries and refuses a tampered digest with `400 INVALID`.
- `VERIFIED` attests this fold's digest and projection only, not house health.
  `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Whole-house water sync

`attestWaterSyncThroughTaproot()` in `packages/mini/src/single-body.ts` runs the
whole-house Brain·Mind·Soul·Water sync fold through the same five steps, and
`GET /v1/house/water-sync` returns the result as its `taproot` block. The
attested projection is the fold's own report — sync status, `aligned`, the three
organ verdicts, the bounded water current (stage count, incompressibility, flow
length and how many stages carry verified provenance), `bodyDigest`,
`waterSyncDigest`, the verified/unknown limbs, the 4×4×4×4 projection and round
trip, and the fold's own `ledgerMutation` / `execution` — and the digest is
recomputed over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that an organ is online, and an `UNKNOWN` fold is still
  attested faithfully: the record attests the read, not the house's condition.
- A fold without a known sync status or a 64-hex `waterSyncDigest` halts at
  `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Ecosystem body sync

`attestEcosystemBodyThroughTaproot()` in `packages/mini/src/single-body.ts` runs
the fullstack body fold through the same five steps, and `GET /v1/ecosystem/body`
returns the result as its `taproot` block. The attested projection is the fold's
own report — body status, the fixpoint read (status, halt, reason), the
4×4×4×4 filled/count and digest, the local round trip, the read-only claims, and
the fold's own `ledgerMutation` / `execution` — and the digest is recomputed over
exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that the stack is healthy, deployed, or safe, and a
  `DIVERGENT` fold is still reported faithfully: the record attests the read,
  not the body's condition.
- A fold without a known body status or a 64-hex compression digest halts at
  `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Ecosystem equation sync

`attestEcosystemEquationThroughTaproot()` in
`packages/mini/src/ecosystem-equation.ts` runs the equation fold through the same
five steps, and both `GET` and `POST /v1/ecosystem/equation` return the result as
their `taproot` block. The attested projection is the fold's own report —
compression status, evidence class, the surface ids with their role and
authority/required pair, the halt, and the compression `digest` — and the digest
is recomputed over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that the law holds in the world, that `ECOSYSTEM_BODY.md`
  was read from disk, or that anything was upgraded.
- The evidence class travels inside the record. `GET` attests
  `IN_PROCESS_CONSTANT`; `POST` attests `CALLER_SUPPLIED`, and that class appears
  in the observation detail and in the anchor digest, so a caller-supplied fold
  can never be read as an independent observation of the repository.
- A fold without a known compression status or a 64-hex digest halts at `VERIFY`
  as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Expansion round trips

Compressing is only half of a round trip, so both expansion endpoints carry a
record of their own:

- `attestEcosystemEquationExpansionThroughTaproot()` in
  `packages/mini/src/ecosystem-equation.ts` attests
  `POST /v1/ecosystem/equation/expand`. The projection is the restored record
  count, the expansion status, its evidence class, the halt, the recomputed
  `digest`, and whether that digest matched the carried one.
- `attestEcosystemBodyExpansionThroughTaproot()` in
  `packages/mini/src/single-body.ts` attests `POST /v1/ecosystem/body/expand` and
  `POST /v1/house/body/expand` the same way.

A restored round trip attests as `VERIFIED`. A digest that recomputed to a
different value attests as `DIVERGENT` (`EXPECTATION_MISMATCH`), so a broken
round trip can never ride a `VERIFIED` record. Both routes refuse a tampered body
with `400` before a record is produced, and a refusal returns no `taproot` block
— nothing is attested that did not expand.

## Whole-house async sweep

`attestHouseAsyncThroughTaproot()` in `packages/mini/src/single-body.ts` attests
`GET /v1/house/async`, so the asynchronous half of the house reads carries the
same record its synchronous counterpart does. The projection is the sweep's own
report — status, mode, how each concurrent task settled (id, settled, status),
the task count and rejections, the body/water-sync/presence/ETE digests, the
sanctuary enforcement, the Òkun verdict, and the fold's own `ledgerMutation` /
`execution`. Wall-clock timing is deliberately outside the projection: it is a
property of the machine, not evidence about the house.

- A divergent sweep still attests: the record reports the sweep's own verdict
  rather than being promoted to `VERIFIED`.
- A sweep without a known status or a 64-hex `asyncDigest` halts at `VERIFY` as
  `UNKNOWN` (`EVIDENCE_REQUIRED`).

## Repo / ecosystem fold

`GET /v1/repo/fold` (alias `/api/v1/repo/fold`) folds the declared outward ring
of this checkout into one body, and `attestRepoFoldThroughTaproot()` in
`packages/mini/src/single-body.ts` runs that fold through the same five steps,
returning the result as its `taproot` block. Three statements are kept apart:

- **The equation.** `compressRepoEquation()` reads each declared ring path once
  and remembers its SHA-256. A missing, empty, escaping, or oversized file halts
  the fold, so the fold reports `UNKNOWN` rather than inventing evidence.
- **The souls.** The ring is partitioned by role into `brain` (kernel,
  contract), `mind` (api, cli, test), and `soul` (web, skill, docs). A soul is
  `VERIFIED` only when every surface in its group was actually read; otherwise it
  stays `UNKNOWN`.
- **The projection.** The same ring is projected through the 4×4×4×4 (256-cell)
  matrix under `body.souls.v1` and reverse-expanded to prove the round trip.

`GET` also reports `reconciliation`, which re-expands the equation's own memory
and compares it to the bytes on disk (`Expected ≡ Observed`).

- `POST /v1/repo/fold/expand` (alias `/api/v1/repo/fold/expand`) restores the
  folded entries and refuses a tampered digest with `400 INVALID`.
- The root is deployment configuration (`OMEGA_REPO_ROOT`, defaulting to the API
  process's working directory), never a request parameter: a caller cannot point
  the ring at an arbitrary directory.
- `VERIFIED` attests this fold's digest, souls, and projection only — not a
  deploy, a merge, or permission to upgrade. `execution` stays `NOT_EXECUTED` and
  the ledger is untouched.

## Spirit ⊗ Body ⊗ Soul triad (8B Omi wave)

`foldSoulTriad()` and `attestSoulTriadThroughTaproot()` in
`packages/mini/src/soul-triad.ts` read the three evidence legs the soul
pre-flight already carries. `POST /v1/house/soul/preflight` returns the fold as
its `triad` block with a `taproot` record inside it; the gate's own verdict and
status code are unchanged by the record.

- **Eight positions, not one choice.** Three legs with two declared states each
  give exactly eight positions, indexed `spirit·4 + body·2 + soul·1`
  (`SOUL_TRIAD_STATES`). The fold names the position the evidence actually
  occupies (`state.bits`, `state.name`) instead of promoting one.
- **The soul leg is human-held.** `1|1|1` carries `reachableByAgent: false`: a
  caller may declare the soul leg, and a declared soul is not an observed one.
  A fully declared triad therefore reports `UNKNOWN` with
  `SOUL_DECLARED_NOT_OBSERVED` and `SOUL_HELD_BY_HUMAN`, never `VERIFIED`.
- **Fail-closed.** A leg the caller reports absent makes the fold
  `NOT_EXECUTED` (`REQUIRED_OBSERVATION_MISSING`); an undeclared leg leaves it
  `UNKNOWN` (`TRIAD_EVIDENCE_INCOMPLETE`). The record carries
  `evidence: CALLER_SUPPLIED`, a SHA-256 over its own projection,
  `execution: NOT_EXECUTED` and `ledgerMutation: false`.
- `VERIFIED` on the taproot block means that projection recomputes. It is not a
  claim about a spirit, a soul, or a human outcome, and no position of the
  tensor authorizes or executes anything.

## Proof boundary

`VERIFIED` from this kernel means the payload is internally consistent. It is not
a signature, a deployment, a physical outcome, a human impact, or a claim that
the kernel is true. The GET's `status` is the self-check's verdict, computed at
request time over in-process fixtures — not a statement about the running system.
