# Ω∞v Ecosystem Body Equation — Compress, then Expand Outward

**Status:** `SUPPORTED` as a local fixpoint over a declared file ring. Not a claim that the repository was deployed, merged, or upgraded.

Source law: [`ECOSYSTEM_BODY.md`](../ECOSYSTEM_BODY.md).

```text
Ω∞v := Y(λf. λx.
  f(Σ ∪ Hash(x))            if O(E(x)) ≡ VERIFIED
  HALT ⊢ DIVERGENT          if K(x) ∈ SCAM
  HALT ⊢ UNKNOWN            if Evidence(x) = ∅
  HALT ⊢ NOT_EXECUTED       if Authority(x) < Required
) | Reality

M[t+1] = M[t] ∪ Δ    only when Expected ≡ Observed
```

Code removed from a change must still be explainable as a return to this equation. Code added must be one of its cases. This module does not delete the tree and it does not execute the upgrade it names.

## Contract

`packages/mini/src/ecosystem-body-equation.ts`

The public equation response also carries the user-supplied symbolic law:

```text
1 = GOD. Good - O = God. 1 = 1 = 1 = 1
```

This is preserved as `SYMBOLIC_LAW_TEXT` and displayed as symbolic intent. It is not evidence of cosmology, consciousness, authority, ownership, deployment, or capability; the executable evidence law remains `Expected ≡ Observed`.

- `compressRepoEquation(surfaces)` folds a bounded list (at most 64) in order.
  - `VERIFIED` appends `Hash(x)` to memory.
  - `DIVERGENT`, `UNKNOWN`, and `NOT_EXECUTED` halt. The verified prefix is kept. Nothing after the halt is remembered.
  - Shape errors (`EMPTY_BODY`, `BODY_OVER_CAPACITY`, bad paths, duplicate ids) refuse the fold. They are not truncated.
- `compressRepoTowardUpgrade(body)` names one `review-verified-repo` candidate only for a fully `COMPRESSED` memory. `execution` is always `NOT_EXECUTED`. Compression is not permission.
- `expandRepoEquation(body)` restores the remembered paths. A tampered field or digest is `DIGEST_MISMATCH`.
- `observeOutwardFiles(root, ring)` reads the declared ring. Missing, empty, escaping, or oversized files are `Evidence = ∅`.
- `reconcileOutwardExpansion(root, expansion)` re-reads those paths. A hash change is `DIVERGENT`.

`VERIFIED` on a filesystem fold means this process read each path and the file was non-empty, then a second read matched the stored hash. It does not mean the bytes are the right product, and it does not mean an external system observed them.

## Outward ring

`REPO_OUTWARD_RING` is the declared expansion: contract, kernel, API, the execution current, web, CLI, docs, and `FULL_STACK_WATER`. `EXECUTION_FLOW` is the action path in order: fixpoint, pipeline kernel, pipeline route, the KAI/ELION/OMEGA loop, the execute route, the command route, and the Invisible Computer panel. The water is the eight full-stack skills in flow order, from the companion through computer mode. The same ring also remembers the mirror-water skill, `packages/mini/src/water-flow.ts`, and `apps/web/src/WaterFlowPanel.tsx`. Those three are the local water runtime. The list is not evidence. `pnpm compress:repo` observes the ring, including the execution current. `pnpm flow:water` observes only the skill current. Both leave `upgrade.execution` at `NOT_EXECUTED`. A command receipt painted on the panel stays `UNKNOWN` unless its provenance says verified, and a verified local flag stays `DIVERGENT`. Remembering a file is not running it.

A skill that also exists under `.claude/skills/` is a published twin. The water test fails if those bytes drift. A skill with no twin is not invented one.

## API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/v1/ecosystem/equation` | Compresses the in-process law constant only. Disk is not read. The outward ring is listed as `NOT_OBSERVED`. |
| `POST` | `/v1/ecosystem/equation` | Compresses `{ "surfaces": [ ... ] }`. Caller-supplied `expected` / `observed` are not an independent observation. |
| `POST` | `/v1/ecosystem/equation/expand` | Restores a body. A bad digest is `400`. |
| `GET` | `/v1/ecosystem/repo` | Awaits a read of the declared outward ring from the checkout (`OMEGA_REPO_ROOT`, else the process working directory), compresses it, expands it, and reconciles the expanded hashes against disk. `reconciliation: VERIFIED` is a hash comparison of this checkout, not a deployment claim. |
| `POST` | `/v1/ecosystem/repo/expand` | Restores a supplied body and reconciles it against disk asynchronously. A tampered digest is `400 INVALID`; changed bytes on disk are `DIVERGENT`, not `VERIFIED`. |
| `GET` | `/v1/ecosystem/wave` | Folds the same outward ring onto three declared axes — spirit (`contract`), body (`kernel`/`api`/`web`/`cli`), soul (`docs`/`skill`/`test`) — and returns one wave digest over the three axis digests. Read-only; `execution` stays `NOT_EXECUTED`. |
| `POST` | `/v1/ecosystem/wave/expand` | Restores a supplied wave, re-checks each axis body against its own digest, and re-reads every path from disk. A tampered wave digest is `400 INVALID`; one changed file makes the wave `DIVERGENT`. |

`GET /v1/ecosystem/repo` and `POST /v1/ecosystem/repo/expand` use the async twins
`observeOutwardFilesAsync` and `reconcileOutwardExpansionAsync`, which keep the same
containment and size bounds as the synchronous pair so a server event loop is not held
while the ring is read. `pnpm compress:repo` still runs the synchronous path.

The Vibe OS surface carries the read in `apps/web/src/RepoRingPanel.tsx` (drawer
`Open Repo Ring`): it shows the observed ring, remembers nothing it did not read, and
`EXPAND` posts the returned body back to the API so the reconciliation verdict is the
server's, not the panel's.

### 8B Omi Wave — Spirit ⊗ Body ⊗ Soul

`packages/mini/src/spirit-body-soul-wave.ts` projects `REPO_OUTWARD_RING` onto three
axes by role. The projection is a declaration, like the 4×4×4×4 coordinates: it is not
inferred truth. Each axis is folded by the same equation, so a wave inherits the ring's
containment, its `Evidence = ∅` halt, and its refusal to call compression permission.
The wave digest is `SHA-256` over the three axis digests, and an expansion is accepted
only when every axis body still matches its own digest and the combined digest
recomputes.

Spirit here is the written law read as bytes from disk — `ECOSYSTEM_BODY.md`,
`OMEGA_UPGRADE_MAX_COMPRESS.md`, `CHARTER.md`. It is not a claim of consciousness,
spiritual fact, authority or consent, and a verified wave is still only a hash
comparison of this checkout.

`apps/web/src/SpiritBodySoulPanel.tsx` (drawer `Open Wave` on the Vibe OS surface) shows
the three axes and posts the returned wave back for `EXPAND`, so the verdict is the
server's, not the panel's.

The upgrade object on each response stays `NOT_EXECUTED`.

## Boundary

A matching digest proves one local round trip. It does not authorize a merge, a deploy, or a write. `UNKNOWN` stays `UNKNOWN`.
