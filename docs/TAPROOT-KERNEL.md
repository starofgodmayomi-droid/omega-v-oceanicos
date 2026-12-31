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
| CLI | `bin/oceanicos.mjs` — `house --taproot`, `house --taproot-run JSON` |
| Live evidence | `public/Glober/index.html` and `apps/web/public/Glober/index.html` (mirrored, "Taproot Kernel" cell) |
| Tests | `tests/integration/taproot-kernel.integration.test.ts`, `tests/integration/oceanicos-house-cli.integration.test.ts` |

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

CLI parity:

```bash
node bin/oceanicos.mjs house --taproot --json
node bin/oceanicos.mjs house --taproot-run '{"claim":"…","observation":{…},"observed":"…","evidence":{…},"authority":{…}}' --json
```

`--taproot` reads the law and its self-check; `--taproot-run` sends one surface
through the loop. Both print `UNKNOWN` with `execution: NOT_EXECUTED` when the
Spine is unreachable, and exit `1` only on a transport error or `DIVERGENT`.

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

## Whole-house async sync

`attestWholeHouseAsyncThroughTaproot()` in `packages/mini/src/house-async.ts` runs
the concurrent sweep through the same five steps, and `GET /v1/house/async`
returns the result as its `taproot` block. The attested projection is the
sweep's own report — status, mode, task settlements, port count, the
`asyncDigest` / body / water / presence / ETE digests, Sanctuary enforcement,
Okun status, and the sweep's own `ledgerMutation` / `execution` claims — and the
digest is recomputed over exactly that text.

- `VERIFIED` means the sweep's projection recomputes to the digest carried with
  it. A `UNKNOWN` or `DIVERGENT` sweep is reported faithfully: the record attests
  the read, not the house's condition.
- A sweep without a known status or a 64-hex `asyncDigest` halts at `VERIFY` as
  `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing sweep halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Whole-house water sync

`attestWholeHouseWaterSyncThroughTaproot()` in
`packages/mini/src/house-water-sync.ts` runs the Brain–Mind–Soul–Water fold
through the same five steps, and `GET /v1/house/water-sync` returns the result as
its `taproot` block. The attested projection is the fold's own report — status,
mode, intent, aligned flag, organ statuses, the water flow's stage names and
symbolic provenance, the `waterSyncDigest` / body / presence digests, the DAV
invariants, the 4×4×4×4 filled/capacity and round trip, verified/unknown limbs,
and the fold's own `ledgerMutation` / `execution` claims — and the digest is
recomputed over exactly that text.

- `VERIFIED` means the fold's projection recomputes to the digest carried with
  it. A `UNKNOWN` or `DIVERGENT` fold is reported faithfully: the record attests
  the read, not the house's condition.
- The water stages keep `provenance.verified = false`: they are creative meaning
  beside the record, never evidence, and they never raise a verdict.
- A fold without a known status or a 64-hex `waterSyncDigest` halts at `VERIFY`
  as `UNKNOWN` (`EVIDENCE_REQUIRED`); a missing fold halts at `OBSERVE`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched.

## Ecosystem body compression and expansion

`attestEcosystemBodyCompressionThroughTaproot()` and
`attestEcosystemBodyExpansionThroughTaproot()` in
`packages/mini/src/ecosystem-body-compression.ts` run both directions of the
4×4×4×4 ecosystem body through the same five steps.

- `GET /v1/ecosystem/body` returns a `taproot` block over the compression and its
  own expand round trip: status, body version, projection, space, record counts,
  the compression digest, the round trip's status/entries/digest-match/lossless
  claims, and the fixpoint. A body that says `COMPRESSED` must expand back to the
  records it compressed; if it does not, the record halts `DIVERGENT` at `VERIFY`
  (`EXPECTATION_MISMATCH`). Without a 64-hex digest or a recorded expansion it
  halts `UNKNOWN` (`EVIDENCE_REQUIRED`).
- `POST /v1/ecosystem/body/expand` returns a `taproot` block over the expansion
  itself: a restored body with matching digest is `VERIFIED`; a refusal
  (`INVALID`, e.g. a tampered digest) is `DIVERGENT` at `VERIFY`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched in both
  directions. `VERIFIED` means the compressed body expands back to itself; it is
  not a claim about the ecosystem's health or deployment.

## Ecosystem equation compression and expansion

`attestEcosystemEquationCompressionThroughTaproot()` and
`attestEcosystemEquationExpansionThroughTaproot()` in
`packages/mini/src/ecosystem-equation-compression.ts` run both directions of the
`ECOSYSTEM_BODY.md` outward-ring equation through the same five steps.

- `GET /v1/ecosystem/equation` returns a `taproot` block over the in-process law
  fold: its status, evidence label (`IN_PROCESS_CONSTANT`), law, memory count,
  body digest, any halt, and the round trip's own status/entries/digest-match
  claims. The round trip is recomputed at attestation time by expanding the
  returned body. A body that says `COMPRESSED` or `HALTED` but does not expand
  back to the memory it carries halts `DIVERGENT` at `VERIFY`
  (`EXPECTATION_MISMATCH`); without a 64-hex digest or a memory list it halts
  `UNKNOWN` (`EVIDENCE_REQUIRED`).
- `POST /v1/ecosystem/equation` returns the same block for caller-supplied
  surfaces (evidence label `CALLER_SUPPLIED`). A fold that halts on a surface is
  reported faithfully — the halt verdict sits inside the attested projection and
  the record is still `VERIFIED` — while a refused input (`INVALID`, HTTP 400)
  has no body to recompute and stays `UNKNOWN` at `VERIFY`.
- `POST /v1/ecosystem/equation/expand` returns a `taproot` block over the
  expansion itself: a restored body with matching digest is `VERIFIED`; a refusal
  (`INVALID`, e.g. a tampered digest or memory entry) is `DIVERGENT` at `VERIFY`.
- `execution` stays `NOT_EXECUTED` and the ledger is untouched in both
  directions. `VERIFIED` means the compressed ring expands back to itself; it is
  not a claim about the repository's health, the outward ring's admission, or
  deployment.

## Proof boundary

`VERIFIED` from this kernel means the payload is internally consistent. It is not
a signature, a deployment, a physical outcome, a human impact, or a claim that
the kernel is true. The GET's `status` is the self-check's verdict, computed at
request time over in-process fixtures — not a statement about the running system.
