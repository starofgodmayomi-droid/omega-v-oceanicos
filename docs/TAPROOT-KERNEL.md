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

The surface mirrors that record: the House Body telemetry block in
`apps/web/src/SystemHealthPanel.tsx` draws the same five steps, the halt and
reason, `execution`, `ledgerMutation`, the anchor digest and the boundary, and
states the house body is unattested when a read arrives without a `taproot`
block. The panel renders the API's verdict; it does not compute one, and it
keeps no anchor history of its own.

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

The surface mirrors that record: `apps/web/src/SingleBodyPanel.tsx` draws the
same five steps, the halt, `execution`, `ledgerMutation`, and the anchor digest
inside the 4×4×4×4 compression panel, and states the compression is unattested
when a read arrives without a `taproot` block. The panel renders the API's
verdict; it does not compute one.

Beneath that record the panel lists the anchor digests it has observed while it
stayed open — newest first, capped at eight, a repeat of the same anchor
recorded once. That list is the surface's own memory of successive reads: it is
not persisted, it is not a chain, and it proves nothing. The API stores no
anchor history, so a fresh page begins with the single digest it just read.

## Bounded worker lease sync

`attestWorkerLeaseThroughTaproot()` in `packages/mini/src/worker-lease.ts` runs
the coordination read through the same five steps, and `GET /v1/omega/workers`
returns the result as its `taproot` block. The attested projection is what the
read actually carries — instance count, leased count, each worker's
`workerId`/`status`/`leaseCount`, the read's own limitations, and the liveness
the read declares — and the digest is recomputed over exactly that text.

- The one check this record makes is legibility and the heartbeat window: a
  worker whose status is not `OFFLINE` and whose `lastHeartbeatAt` is older than
  `WORKER_LEASE_HEARTBEAT_WINDOW_MS` (five minutes) is `DIVERGENT` — the declared
  liveness and the observed clock disagree, so the lease is not evidence of a
  live worker. An `OFFLINE` worker may keep an old heartbeat without diverging.
- An instance with no legible id, status, lease count, or heartbeat halts the
  record at `VERIFY` as `UNKNOWN` (`EVIDENCE_REQUIRED`) instead of attesting a
  partial projection; a read with no `activeWorkers` array halts there too, and
  a missing read halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched: a lease is
  coordination state, not authority to run work, and a `VERIFIED` record says
  nothing about whether any worker produced anything.

The surface mirrors that record: `apps/web/src/WorkerCoordinationPanel.tsx`
draws the same five steps, the halt and reason, `execution`, `ledgerMutation`,
the anchor digest and the boundary, and states the read is unattested when a
read arrives without a `taproot` block. The panel renders the API's verdict; it
does not compute one and keeps no anchor history.

## 8B omi wave — spirit ⊗ body ⊗ soul

`compressOmiWave()` and `attestOmiWaveThroughTaproot()` in
`packages/mini/src/omi-wave.ts` project one bounded read onto three axes —
`spirit` (the meaning the fold carries, expected ≡ observed), `body` (the
runtime that actually runs), `soul` (dignity that does not decrease,
∂Soul/∂t ≥ 0) — and eight bands, the stages of the water of reality
(`REALITY → … → RETURN`). 8 bands × 3 axes = 24 cells, and the wave digest is
recomputed over exactly those cells and the axis states.

`GET /v1/ecosystem/body` carries the result as its `wave` block, with its own
`taproot` record. The axes are a declared projection (`omi.wave.v1`) of reads
that route already performs: `spirit` from the ecosystem fixpoint, `body` from
the 4×4×4×4 compression, `soul` from the kernel's governance boundary and the
ledger integrity. No axis is read from disk for this block.

- An axis is `OBSERVED` only when its read carries a known status and a 64-hex
  digest (Omi: evidence with no digest cannot pass). A missing or digestless
  axis is `UNKNOWN`, not assumed.
- `DIVERGENT` comes from a `DIVERGENT` status or a negative soul delta. The
  wave's own record declares dignity non-decreasing, so an observed soul delta
  below zero halts at `VERIFY` as `DIVERGENT` (`EXPECTATION_MISMATCH`).
- `FLOWING` means all three axes were legible and none contradicted itself. It
  is not a claim that the house is healthy, that work circulated, or that
  anything was deployed.
- The soul axis carries `delta: null` on this read because the route observes no
  time series, so the panel states ∂Soul/∂t as **not observed** rather than
  inventing a derivative.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

The surface mirrors the wave in `apps/web/src/SingleBodyPanel.tsx`: the badge,
the eight band rows of three pips each, each axis's state and detail, the soul
derivative line, the wave's own record, and the wave boundary. It states the
wave is unattested when a read arrives without a `wave` block, and it renders
the API's verdict without computing one.

## Proof boundary

`VERIFIED` from this kernel means the payload is internally consistent. It is not
a signature, a deployment, a physical outcome, a human impact, or a claim that
the kernel is true. The GET's `status` is the self-check's verdict, computed at
request time over in-process fixtures — not a statement about the running system.
