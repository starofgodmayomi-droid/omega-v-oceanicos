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

`attestEcosystemEquationThroughTaproot()` in `packages/mini/src/single-body.ts`
runs the ecosystem equation law read through the same five steps, and
`GET /v1/ecosystem/equation` returns the result as its `taproot` block. The
attested projection is the fold's own report — law identity, reality, the
compression status and digest, how many surfaces were folded, the halt it
reports, its `IN_PROCESS_CONSTANT` evidence marker, how many of the declared
outward paths it admitted, and `upgrade.execution` — and the digest is
recomputed over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. It is not a claim that the repository was read from disk, that the law is
  true, or that the stack is healthy, and a `HALTED` fold is still reported
  faithfully: the record attests the read, not the law's condition.
- A read without a known compression status or a 64-hex equation digest halts at
  `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing read halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## House sync block

`attestHouseSyncThroughTaproot()` in `packages/mini/src/single-body.ts` runs the
`/sync` teleportation block through the same five steps, and
`GET /v1/house/sync` returns the result as its `taproot` block. The attested
projection is the serialized block's own report — house status, phase, target,
next strike, the sync and body digests, the verified/unknown limb census, the
4×4×4×4 filled/capacity and round trip, and the block's own
`ledgerMutation` / `execution` — and the digest is recomputed over exactly that
text. The presence bridge `/sync` panel prints the verdict under `SYNC_DIGEST`.

- `VERIFIED` means the block's projection recomputes to the digest carried with
  it. It is not a claim that the house is healthy or deployed, and a `UNKNOWN` or
  `DIVERGENT` fold is still reported faithfully: the record attests the read,
  not the house's condition.
- A read without a known house status or a 64-hex sync digest halts at `VERIFY`
  as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing read halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## House async sweep

`attestHouseAsyncThroughTaproot()` in `packages/mini/src/single-body.ts` runs the
whole-house concurrent sweep through the same five steps, and
`GET /v1/house/async` returns the result as its `taproot` block. The attested
projection is the sweep's own report — overall status, mode, the concurrent task
census with each task's settled state and status, the wall clock, the async
digest, the body/water-sync/presence digests it folded, and the sweep's own
`ledgerMutation` / `execution` — and the digest is recomputed over exactly that
text. The presence bridge async sweep receipt prints the verdict under its
digest line.

- `VERIFIED` means the sweep's projection recomputes to the digest carried with
  it. It is not a claim that the house is healthy or deployed, and a `UNKNOWN` or
  `DIVERGENT` sweep is still reported faithfully: the record attests the sweep,
  not the house's condition.
- A sweep without a known status or a 64-hex async digest halts at `VERIFY` as
  `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing sweep halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.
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

## House presence read (Spirit ⊗ Body ⊗ Soul)

`attestHousePresenceThroughTaproot()` in `packages/mini/src/single-body.ts` runs
the live presence read through the same five steps, and `GET /v1/presence/state`
returns the result as its `taproot` block. The attested projection is one
declared `presence.spirit_body_soul.v1` read of a single probe — spirit (the
ledger status and count, the DAV N=4/6/8 spine), body (the five-port census with
each port's status), soul (the voice organs and their frequencies), the presence
digest, and the read's own read-only claims — and the digest is recomputed over
exactly that text. The presence bridge's Live 5-Port House Presence panel prints
the verdict under its digest line.

- `VERIFIED` means the read's projection recomputes to the digest carried with
  it. It is not a claim that a port is online or that the house is healthy, and a
  `UNKNOWN` or `DIVERGENT` read is still reported faithfully: the record attests
  the read, not the house's condition.
- A read without a known house status or a 64-hex presence digest halts at
  `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing read halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## D13 soul vector mirror

`attestSoulVectorThroughTaproot()` in `packages/mini/src/single-body.ts` runs the
D13 soul vector read through the same five steps, and
`GET /v1/house/soul/vector` returns the result as its `taproot` block. The
mirror (`packages/mini/src/soul-vector.ts`) now carries a `mirrorDigest`: the
SHA-256 of its own canonical declaration — dimension, axis, holder, the
deliberately `UNKNOWN` soul status, the absent evidence digest, the refused
infinite-creation claim, and the instruction each agent repeats. That digest is
the record's evidence, so the kernel recomputes it from the canonical bytes
rather than trusting the number carried beside them.

- `VERIFIED` means the mirror's declaration recomputes to the digest it carries.
  It is not evidence of a soul: the status stays `UNKNOWN`, the holder stays
  `HUMAN`, `done` stays `false`, and no agent becomes the soul.
- Drifted bytes halt `DIVERGENT` at `VERIFY` (`DIGEST_MISMATCH`): a changed
  instruction, a changed holder, or a replaced digest cannot ride on a clean
  record.
- A read without a known status or a 64-hex mirror digest halts `UNKNOWN` at
  `VERIFY` (`EVIDENCE_REQUIRED`); a missing mirror halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched. The presence
  bridge's Live 5-Port House Presence panel prints the verdict under its own
  `D13 SOUL VECTOR` line.

## Proof boundary

`VERIFIED` from this kernel means the payload is internally consistent. It is not
a signature, a deployment, a physical outcome, a human impact, or a claim that
the kernel is true. The GET's `status` is the self-check's verdict, computed at
request time over in-process fixtures — not a statement about the running system.
