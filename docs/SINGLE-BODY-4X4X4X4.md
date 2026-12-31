# Ω∞v Single Body — 4×4×4×4 Compression / Expansion

**Status:** `SUPPORTED` as a bounded local representation contract. Not a claim of
unlimited compression, deployment, or external availability.

## Space

The single body is addressed by four axes with four coordinates each:

| Axis | Coordinates | Question it answers |
| --- | --- | --- |
| `layer` | `reality · system · evidence · authority` | Where the record sits in the body |
| `organ` | `sense · verify · remember · express` | Which organ produced or holds it |
| `form` | `runtime · contract · intent · boundary` | What kind of thing it is |
| `evidence` | `VERIFIED · SUPPORTED · UNVERIFIED · UNKNOWN` | How strong the evidence is |

`4 × 4 × 4 × 4 = 256` addressable cells. A cell can hold more than one record, so
the space bounds addressing, not the number of records alone; the contract still
refuses a body of more than 256 records (`BODY_OVER_CAPACITY`) rather than
dropping any.

Compression is **bounded addressing with lossless expansion**, not size reduction:
the point is one inspectable body with a fixed address space and a verifiable
round trip. Byte-level compression is out of scope and not claimed.

## Contract

`packages/mini/src/single-body.ts`

- `compressSingleBody(entries)` → `{ status, body, issues }`
  - validates every record (id, text fields, coordinates, unique ids)
  - groups records into cells by address, preserving original index
  - returns a sparse cell list with a SHA-256 digest per cell and per body
- `expandSingleBody(compressed)` → `{ status, entries, digestMatches, issues }`
  - fails closed on unknown space, out-of-range address, duplicate ids,
    non-contiguous indexes, or any digest mismatch
  - restores records in their original order with their raw `status`
- `verifySingleBodyRoundTrip(entries)` → `VERIFIED | DIVERGENT | INVALID`

`VERIFIED` here means only that this local compress → expand round trip returned
the same records and digest. It is evidence about the representation, not about
reality.

## API

`GET /v1/ecosystem/body` carries a `compression` block:

```json
{
  "space": { "notation": "4×4×4×4", "rank": 4, "shape": [4, 4, 4, 4], "capacity": 256 },
  "projection": "body.layers.v1",
  "count": 7,
  "filled": 7,
  "empty": 249,
  "digest": "…",
  "cells": [{
    "address": [0, 0, 0, 1],
    "key": "reality/sense/runtime/SUPPORTED",
    "digest": "…",
    "entries": [{ "index": 0, "id": "sensory", "name": "Sensory runtime", "source": "observer-runtime", "status": "OBSERVED" }]
  }],
  "expansion": { "status": "VERIFIED", "entries": 7, "digestMatches": true, "lossless": true }
}
```

`POST /v1/ecosystem/body/expand` takes `{ "compression": <that block> }` and returns
the expanded records. A tampered digest returns `400` with `DIGEST_MISMATCH`; the
endpoint never re-derives a body it cannot verify.

## Body-layer projection (`body.layers.v1`)

Coordinates are a **declared projection** of each runtime layer, not inferred
truth. The uncompressed body keeps the raw layer statuses; the compressed cell
keeps them verbatim.

| Layer | layer | organ | form | evidence |
| --- | --- | --- | --- | --- |
| sensory | reality | sense | runtime | SUPPORTED |
| verification | evidence | verify | runtime | receipt status |
| memory | evidence | remember | runtime | ledger integrity |
| mesh | system | verify | runtime | quorum reached |
| kernel | authority | express | contract | SUPPORTED |
| governance | authority | verify | boundary | SUPPORTED |
| interface | system | express | runtime | SUPPORTED |

## House → self (`house.entities.v1`)

`GET /v1/ecosystem/entities` carries the whole house folded into the same
4×4×4×4 self as a `self` block: all six environments and seven runtime layers
(13 records), their addresses, a body digest, and the local round trip. The
`compression` field is the exact shape `POST /v1/ecosystem/body/expand` accepts,
so the fold can be re-expanded by a caller; a tampered digest returns `400`.

Coordinates are a declared projection of each entity, not inferred truth. The
evidence axis never claims `VERIFIED` from the declaration: `INTEGRATED` and
`LOCAL` are `SUPPORTED`, `OPTIONAL` is `UNKNOWN`, `NOT_INTEGRATED` is
`UNVERIFIED`.

| Entity | layer | organ | form | evidence |
| --- | --- | --- | --- | --- |
| environment.web | reality | express | runtime | SUPPORTED |
| environment.llm | system | sense | intent | UNKNOWN |
| environment.plan | authority | verify | boundary | SUPPORTED |
| environment.deploy | reality | express | intent | UNVERIFIED |
| environment.db | evidence | remember | runtime | SUPPORTED |
| environment.api | system | express | boundary | UNVERIFIED |
| runtime-layer.sensory | reality | sense | runtime | SUPPORTED |
| runtime-layer.verification | evidence | verify | runtime | SUPPORTED |
| runtime-layer.memory | evidence | remember | runtime | SUPPORTED |
| runtime-layer.mesh | system | verify | runtime | SUPPORTED |
| runtime-layer.kernel | authority | express | contract | SUPPORTED |
| runtime-layer.governance | authority | verify | boundary | SUPPORTED |
| runtime-layer.interface | system | express | runtime | SUPPORTED |

The same fold is served where the house itself is read, so sync and async
handoffs carry the whole house rather than only its limbs:

- `GET /v1/house/body` → `houseSelf` (the 13 records, digest, round trip, and
  the five-step Taproot verdict `attestHouseEntitySelfThroughTaproot`), beside
  the live-limb `projection360` and its own taproot;
- `GET /v1/house/sync` → the same `houseSelf` on the lossless sync block;
- `GET /v1/house/async` → the same `houseSelf`, and its digest enters the
  sweep's `asyncDigest`;
- `POST /v1/house/body/expand` restores `houseSelf.compression` exactly like
  `POST /v1/ecosystem/body/expand`, and refuses a tampered digest with `400`.

The ecosystem meaning (`omega.ecosystem.meaning.v1`) folds its four beats into
the same self and is served as `meaning` on `GET /v1/ecosystem/body` — see
[`ECOSYSTEM_MEANING.md`](./ECOSYSTEM_MEANING.md).

Visibility overrides change what the app renders, never the fold: the self is
the body, the settings are the view.

## Verification

`tests/integration/one-body-ecosystem.integration.test.ts` covers both levels:

- module contract — round trip, multi-record cells and order, capacity refusal,
  invalid coordinates/ids, digest tampering;
- running API — the compressed body, its expansion endpoint, and digest refusal.

`tests/integration/entity-visibility.integration.test.ts` covers the house → self
fold on `GET /v1/ecosystem/entities`, its re-expansion through the shared expand
endpoint, and the tampered-digest refusal — plus the same fold served by the
house read, the sync handoff, and the async sweep.

## Boundary

The 4×4×4×4 body does not prove deployment, external service availability, or any
real-world outcome. `UNKNOWN` stays `UNKNOWN`, `DIVERGENT` stays `DIVERGENT`, and
a digest is evidence about stored bytes, not authority to act.
