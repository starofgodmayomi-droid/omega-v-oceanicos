# Ω∞v Oceanicos — Current State

**Updated:** 2026-12-30

This is the one current-state record. It replaces four overlapping documents that
were moved, with their history intact, to [`docs/archive/state/`](./archive/state/)
on 2026-12-28: `WORKING_STATE.md`, `CONVERSATION_STATE.md`,
`CONTINUATION_HANDOFF.md` and `CONVERSATION_MAX_COMPRESSED.md`. Nothing was deleted.

Every claim below names either a section and date of an archived document, or says
it was observed directly on the date its section names. `MEMORY != PROOF`: this file records what
was observed. It is not a deployment, a merge, a custody proof, or permission to
execute anything.

```text
POSSIBLE ≠ KNOWN ≠ CONSENTED ≠ AUTHORIZED ≠ ATTEMPTED ≠ EXECUTED ≠ OBSERVED
≠ RECONCILED ≠ VERIFIED ≠ DEPLOYED ≠ HEALTHY ≠ REAL-WORLD BENEFIT
```

## Laws (read-only)

| Law                | Path                                                                    |
| ------------------ | ----------------------------------------------------------------------- |
| Ecosystem body     | [`ECOSYSTEM_BODY.md`](../ECOSYSTEM_BODY.md)                             |
| Law archive        | [`ΩVØØS/CORE/ECOSYSTEM_BODY.md`](../ΩVØØS/CORE/ECOSYSTEM_BODY.md)       |
| Charter            | [`CHARTER.md`](../CHARTER.md)                                           |
| Swarm protocol     | [`SWARM_PROTOCOL.md`](../SWARM_PROTOCOL.md)                             |
| Human root (Pidgin) | [`ΩVØØS/00_SOUL/human_root.txt`](../ΩVØØS/00_SOUL/human_root.txt)      |

The four states every claim collapses into remain `VERIFIED`, `DIVERGENT`,
`UNKNOWN` and `NOT_EXECUTED`. An answer is not an upgrade, and compression is not
permission.

## Observed directly — 2026-12-28

Recorded in the Base44 development sandbox on this checkout:

| Surface                        | Observation                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `docker compose ps`            | `api` healthy on `:5000`, `web` healthy on `:3000`                                          |
| `GET :5000/health`             | `status=ok`                                                                                |
| `pnpm compress:repo`           | `status=COMPRESSED`, `ring=36`, digest `c949428e…`, `reconciliation=VERIFIED`, `upgrade.execution=NOT_EXECUTED` |
| `kai_ledger.json`              | 237 receipts                                                                               |
| Local brain (`:11434`)         | not running in the sandbox stack; started only for observation, then removed               |

The local brain is local inference. Its answers are not evidence and never a
verified upgrade.

## House compressed into itself — 2026-12-30

Re-observed in the Base44 sandbox on this checkout. Each row is the House reading its
own surfaces into one body; none is a deploy, a merge, or permission to upgrade.

| Compression                    | Command                     | Result                                                                                                                                                                                       |
| ------------------------------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outward ring → one body        | `pnpm compress:repo`        | `status=COMPRESSED`, `ring=36`, 36 surfaces read and non-empty, digest `c949428eb42d1f0f94e5357501caf07899fcf0576a8dfca5c07e6626f6ccb34f`, expansion `reconciliation=VERIFIED`, one `review-verified-repo` upgrade with `execution=NOT_EXECUTED`, `issues=[]` |
| Layers → single self, 4×4×4×4  | `GET :5000/v1/ecosystem/body` | `status=VERIFIED`, 7 of 256 cells filled, digest `b52fcb6c8b59a88423973a84fae8646f7fde49b396921927617f09d85020fbf0`, `fixpoint=VERIFIED`                                                       |

The outward-ring digest is the same one recorded on 2026-12-28 for commit
`5eab2adc`, so the House compressed to the same self on the same bytes.

The same equation over the **whole tracked House**, not only the declared ring:
`pnpm compress:house` (`scripts/compress-whole-house.ts`, lane logic in
`scripts/lib/whole-house.ts`) hashes every readable
tracked file into a lane of at most 64 surfaces (`MAX_EQUATION_SURFACES`), folds and
expands each lane, then folds the lane digests into one body. Observed again on
2026-12-31 it read 1 304 of 1 328 tracked paths in 21 lanes, every lane `COMPRESSED` and
reconciled `VERIFIED`, body `status=COMPRESSED`, digest
`d7c24ffd65490d3ff846b294d947bab0a5cd61aa81a482b5c64b4a6d6b26f930`, 21 lane digests
remembered, `issues=[]`.

The same lanes run in two modes and must agree. `--mode=sync` folds one lane at a
time; `--mode=async` interleaves lanes through the bounded parallel runtime
(`runBoundedParallel`) and reads files asynchronously. Both modes hashed the same
files in the same order and reported the same 21 lane digests and the same House
digest, so the mode changes scheduling, not the body.

Expansion is the same module in reverse. `pnpm compress:house --bodies=<path>` writes
a receipt (House body plus lane bodies), and `pnpm expand:house <receipt>
[--mode=sync|async]` (`scripts/expand-whole-house.ts`) expands the House body to its
lane digests, each lane body to its file entries, and re-reads every entry from the
checkout: 21 of 21 lanes digest-matched and 1 304 files reconciled, in both modes. A
lane digest that does not match its lane body is refused — exit 2 with
`DIGEST_MISMATCH` — so expansion is a check, not a rubber stamp. The round trip is
covered by `tests/integration/whole-house-lanes.integration.test.ts` (4 tests: sync and
async agreeing, expansion reconciling, a tampered lane refused, and the named set
observed and refused when tampered).

The 24 tracked files above the 256 KB observation ceiling
(`MAX_OBSERVED_FILE_BYTES`) were not folded. Each is now **named with a streamed digest**
(`sha256FileSync` / `sha256FileAsync` hash 64 KB at a time, so the bytes are observed
without being loaded or folded), and the named set carries its own digest over the sorted
`path, size, hash` lines. On this checkout that named set is 24 files with digest
`f6a5f5f408f1dfe7fab5f14377e287f3c42ef8d932cb55d97a26c94b1a48bb2c`; the largest are
`apps/api/kai-ledger.jsonl` (886 KB) and the web image assets.

`pnpm expand:house` reconciles that named set too: it recomputes the set digest from the
files the receipt names, re-hashes each of them, and reconciles all 24 to the checkout.
A named-set digest that does not recompute, or a named file whose bytes changed, is
refused — exit 2 with `DIGEST_MISMATCH` — so the paths the fold cannot carry are checked
rather than merely listed. Naming is still not folding: nothing above the ceiling enters
a lane, and `upgrade.execution` stays `NOT_EXECUTED`.

A digest names one state, so this record's own commit changes it: re-run the command
instead of trusting the number.

The upgrade the whole-House compression names asks for exactly one thing: a human
review of the verified repo memory at evidence hash `d7c24ffd…f930`, covering those
21 lane digests. It does not ask for, and does not authorize, an execution —
`upgrade.execution` stays `NOT_EXECUTED`. `COMPRESSED` and `EXPANDED` mean every
folded file was read inside the repo and was non-empty; compression is not permission.

## What the local brain says to compress next — 2026-12-31

Asked, not assumed. `pnpm ask:brain` (`scripts/ask-brain-compress-next.ts`, logic in
`scripts/lib/brain-compress-next.ts`) reads the House's own compression state — 1 325
tracked paths, of which 24 are named but not folded because each is above the 256 KB
observation ceiling — and puts one bounded question to the local brain at `:11434`:
which of those should the House compress next, and why.

Observed on 2026-12-31 in the Base44 sandbox:

| Surface | Observation |
| ------- | ----------- |
| `GET :5000/v1/llm/health` | `503`, `provider=external-disabled`, `error=EXTERNAL_MODEL_DISABLED` — the designed fail-closed answer when no local model is configured. The local brain is not part of the compose stack. |
| `pnpm ask:brain` (no brain) | `status=UNREACHABLE`, `provenance=NONE`, `answer=null`, `error=ENOTFOUND`, exit 0 — an absent brain is a state, not an error |
| `pnpm ask:brain` (temporary `ollama/ollama` + `qwen2.5:0.5b`, started for this observation only, then removed) | `status=ANSWERED`, `provenance=LOCAL_OLLAMA`, `verified=false`, `permission=NOT_EXECUTED` |

The answer it gave, verbatim:

> The House should compress the "skills/omega-full-stack-max/references/project-belville-character-reference.png"
> file next. This file contains the character reference image for the Belville character,
> which is a key part of the project. Compressing this file will reduce its size, making
> it more suitable for storage and retrieval.

That path is one of the 24 named-not-folded surfaces (804 KB, role `skill`), so the brain
picked from the House's own list rather than inventing a target. Its reason is its own
reading: it took "compress" to mean shrinking a file, while the House's compression is
folding bytes into one body and reconciling them back. An answer is not evidence and not
permission — `verified` stays `false`, `permission` stays `NOT_EXECUTED`, and nothing was
folded, written, or upgraded by asking. The named path stays where it was: above the
observation ceiling, named, not folded.

Each candidate now carries its byte size and a streamed digest, so the answer points at
observed bytes rather than a bare name. That image is 823 269 bytes with digest
`a3282ce9d38e541b12eef7effe7a93806bfafeffda04c10f284087cca9fe3e8c` — the same bytes under
both `skills/omega-full-stack-max/references/` and `project-belville/public/`, which the
named-set digest names separately. A digest says which bytes were read; it authorizes
nothing, and the candidate remains unfolded.

The same fail-closed path is covered by
`tests/integration/brain-compress-next.integration.test.ts` (4 tests): no brain listening,
an answering brain recorded verbatim and still unverified, a brain with no model installed,
and the question naming only what was not folded. The report is JSON on stdout; use
`pnpm --silent ask:brain` when reading it with a parser, since pnpm prints its own banner
on stdout otherwise.

## Last recorded full repository gate — 2026-12-27

Source: archive `CONVERSATION_MAX_COMPRESSED.md` §33, "Local Brain and
whole-repository working state".

| Gate                | Result                                        |
| ------------------- | --------------------------------------------- |
| Build               | PASS                                          |
| Web DOM             | 13 suites, 174 tests passed                   |
| Integration batches | 341 passing tests                             |
| ELION / VERAL       | 6/6 passed                                    |
| Swarm ledger tests  | 4/4 passed                                    |
| CI contracts        | 7 workflow files validated                    |
| Docs contracts      | 81 ecosystem contracts validated              |
| Skill contracts     | 22 skill contracts validated                  |
| Swarm ledger        | 230 receipts and protocol contract validated  |
| Compression         | `reconciliation=VERIFIED`, `upgrade.execution=NOT_EXECUTED` |

No failing test or repository defect was exposed in that pass. That pass performed
no commit, push, merge, deployment, or ledger append.

## Layer status — 2026-12-27

Source: archive `CONVERSATION_MAX_COMPRESSED.md` §34, "Master async handoff
reconciliation".

| Layer                  | Status                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------- |
| D0 Ø Origin            | Local no-egress boundary `LIVE_VERIFIED` in the local API pass (`NO_EGRESS_ENFORCED`, 4 enforced routes) |
| D2 R Taproot           | Lineage `USER_STATED` and documented; historical monarch or 21-Olu claims `UNVERIFIED` |
| D7 Σ KAI               | Repository shield and local execution contracts `LOCAL_VERIFIED`                     |
| D9 Ψ Local Brain       | Ollama `qwen2.5:0.5b` `LIVE_VERIFIED`; GPU presence `UNVERIFIED`; Python companion `:8088` tensor health `LIVE_VERIFIED` |
| D13 SOUL               | Harm preflight `LIVE_FAIL_CLOSED`; missing authority/consent/observation `NOT_EXECUTED` |
| D11–D12 Civic / global | `PROPOSED` / `UNKNOWN`; external dispatch `NOT_EXECUTED`                            |

## Standing boundaries — 2026-12-27

Source: archive `CONVERSATION_MAX_COMPRESSED.md` §32, "Whole-Repository / ETE
House Totality Compression".

- Household telemetry, active worker instances, leases, physical control, external
  dispatch, and objective memory verification remain separate `UNKNOWN` or
  `NOT_EXECUTED` states.
- Worker descriptors are not active instances and not leases.
- Omi has UI and meaning evidence only; no external service, device, model, civic
  recipient, or physical system is authorized by that term.
- "Singularity" is a bounded composition metaphor for one shared state graph and
  one evidence discipline. It proves no consciousness, omniscience, distributed
  consistency, deployment, production health, or autonomous control.

## Open risks — 2026-09-05

Source: archive `CONVERSATION_STATE.md` §"Open risks and next priorities".

HSM/KMS custody; verified secure deletion; persistence-key recovery policy;
complete data-at-rest coverage; distributed coordination proof and distributed
revocation consistency; clock coordination; identity proofing; stronger
administrative authorization; deployment hardening beyond the merged local
healthcheck; mobile surface; and human cryptographic/revocation review.

The declaration-only slices cited there (PRs #142, #144, #146, #148, #164) prove
none of distributed consistency, leader election, replica agreement, custody,
deployment availability, or external execution.

## Current public identity and CI authority

| Fact                                                                                                                              | Source                                                              |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `OCEANICOS` is the platform, `Ω∞v` the verification engine; lockup `REALITY, VERIFIED.`; creed `One root. One current. Infinite forms.` | archive `WORKING_STATE.md` §"Cross-surface brand reconciliation — 2026-10-02" |
| `.github/workflows/verify.yml` is the canonical push and pull-request gate; `verification-ci.yml` is operator-triggered only         | archive `WORKING_STATE.md` §"CI authority reconciliation — 2026-10-01"        |
| Release staging runs `scripts/validate-release-bundle.mjs` before packaging; a `DEPLOYED` manifest mutation fails closed            | archive `WORKING_STATE.md` §"Release-bundle provenance boundary — 2026-10-01" |

## Human gates

- Merge to `main`, deployment, ledger append, external egress, and physical action
  each require explicit human authorization (`SWARM_PROTOCOL.md` §IV.4).
- No deployment, production health, custody, or distributed consistency is claimed
  anywhere in this repository. Absence of a deployment record is not a deployment.
- Next finite transition stays one bounded, review-gated change; the previous
  records' "next slice" lists are historical, not standing orders.

## Archive index

| Document                                                              | Dates covered       | Size              | What it holds                                                                                                                              |
| --------------------------------------------------------------------- | ------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [`archive/state/WORKING_STATE.md`](./archive/state/WORKING_STATE.md)   | 2026-08-16 → 2026-10-02 | 159 KB, 992 lines | Checkpoint-by-checkpoint CI and merge history, per-PR squash-commit table, release-bundle provenance, brand reconciliation                  |
| [`archive/state/CONVERSATION_STATE.md`](./archive/state/CONVERSATION_STATE.md) | 2026-08-23 → 2026-08-25 | 31 KB, 143 lines | Post-PR182 observed state, audit-query and revocation-freshness evidence, open risks, human gates, pluralistic doctrine                     |
| [`archive/state/CONTINUATION_HANDOFF.md`](./archive/state/CONTINUATION_HANDOFF.md) | 2026-09-24          | 7.5 KB, 151 lines | Repository anchor, human intent and authority, validation evidence, status ledger, rollback, next finite transition                        |
| [`archive/state/CONVERSATION_MAX_COMPRESSED.md`](./archive/state/CONVERSATION_MAX_COMPRESSED.md) | 2026-09-25 → 2026-12-27 | 30 KB, 686 lines | Root kernel, authority boundary, canonical change contract, sections 26–34 (Voice Bridge, publication reconciliation, ETE House totality, 14D D0/D13, local brain observation) |

Update this file instead of appending a new state document. Add a dated section
with its evidence; move superseded detail into the archive rather than deleting it.
