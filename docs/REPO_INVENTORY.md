# Repository Inventory — workspace vs disk

> Per the OCEANICOS spec: **DO NOT PRE-BUILD NODES THAT HAVE NOT EARNED THEMSELVES.**
>
> This inventory classifies package directories by workspace configuration and declared API dependencies. It does **not** claim that a package is built, imported at runtime, verified, deployed, or healthy merely because it appears in a manifest.

## Audit date and evidence

**2026-10-02** — inspected current `main` at `fd4417e73c4aa10cec678d1f09eb6f09a0cffec2`.

Evidence sources:

- `pnpm-workspace.yaml` — authoritative explicit workspace paths.
- Each workspace package's `package.json` — package directory and declared name.
- `apps/api/package.json` — direct API workspace dependency declarations.
- `docs/REPO_INVENTORY.md` contract test — compares this inventory with those manifests.
- [Verification Pipeline run 37074868414](https://github.com/starofgodmayomi-droid/omega-v-oceanicos/actions/runs/37074868414) — succeeded on `main` at the audited commit. This is CI evidence for that revision; it does not prove deployment or current production health.

An earlier 2026-09-27 snapshot at `61b5fff` classified `worker` and `pipeline` as source-only. The current workspace configuration includes both. Historical classifications remain in Git history; the manifest is the source of truth for the inventory below.

## Non-collapse

```text
PRESENT ON DISK
  ≠ WORKSPACE MEMBER
  ≠ DECLARED API DEPENDENCY
  ≠ IMPORTED OR USED AT RUNTIME
  ≠ BUILT BY A PARTICULAR COMMAND
  ≠ TESTED
  ≠ VERIFIED
  ≠ DEPLOYED
```

## Classification

| State | Meaning |
|---|---|
| **API-DECLARED** | Workspace member named as a direct `workspace:` dependency in `apps/api/package.json`; this does not prove runtime use. |
| **WORKSPACE-ONLY** | Workspace member not declared as a direct API workspace dependency. |
| **SOURCE-ONLY** | Package directory exists under `packages/`, but is not listed in `pnpm-workspace.yaml`. |
| **STUB** | A source-only directory with a thin implementation; not an active workspace capability. |

## API-DECLARED — workspace + direct API dependency (9 packages)

| Package | Name | Declared role |
|---|---|---|
| `types` | `@oceanicos/types` | Shared contracts |
| `observer` | `@oceanicos/observer` | Observe |
| `verification` | `@oceanicos/verification` | Verify |
| `remember` | `@oceanicos/remember` | Remember |
| `mini` | `@oceanicos/mini` | MINI kernel |
| `attestation` | `@oceanicos/attestation` | Attest |
| `kernel` | `@omega-v/kernel` | Finite-state kernel |
| `oreade` | `@omega-v/oreade` | ƆREADE layer, not authority |
| `mood` | `@omega-v/mood` | Planning context, not evidence |

The API manifest declares these workspace dependencies. The list alone does not prove each is imported, executed, or exposed as an API capability.

## WORKSPACE-ONLY — workspace member, no direct API dependency (10 packages)

| Package | Name | Declared role |
|---|---|---|
| `gateway` | `@omega-v/gateway` | Gateway |
| `ir` | `@omega-v/ir` | Intermediate-representation bytecode and execution engine |
| `compiler` | `@omega-v/compiler` | Rule DSL to IR bytecode compiler |
| `evolution` | `@omega-v/evolution` | Rule recompilation and drift detection |
| `coordination` | `@omega-v/coordination` | Bounded coordination |
| `auth` | `@omega-v/auth` | Authentication |
| `webhook` | `@omega-v/webhook` | Webhooks |
| `worker` | `@omega-v/worker` | Fail-closed local worker pool |
| `pipeline` | `@omega-v/pipeline` | Stage graph over the worker pool |
| `paper-trading` | `@oceanicos/paper-trading` | Deterministic paper-only risk and fill simulation; no broker connectivity |

These packages are explicit workspace members, but are not direct API workspace dependencies. That does not prove whether another package uses them or whether a specific build/test ran.

This includes `@omega-v/ir`, `@omega-v/compiler`, and `@omega-v/evolution`: all three are workspace members on the audited tip, not source-only directories, and not direct API dependencies in the current API manifest.

The workspace also includes the `apps/api` and `apps/web` applications. They are applications, not entries in either package table.

## SOURCE-ONLY / STUB — on disk, off workspace

The following are examples, not an exhaustive package list: `policy`, `registry`, `sdk`, `cli`, `evidence`, `intent`, `contract`, and the distributed/speculative set (`agents`, `amm`, `consensus`, `zk`, …). Confirm membership from `pnpm-workspace.yaml` before treating any directory as an active workspace package.

## Naming split (observed)

- `@oceanicos/*` — types, observer, verification, remember, mini, attestation.
- `@omega-v/*` — kernel, oreade, mood, gateway, ir, compiler, evolution, coordination, auth, webhook, worker, pipeline, plus source-only packages.
- `@oceanicos/paper-trading` — local paper-only simulation; it is not a live trading capability.

Unresolved naming edge. Do not silently rename packages.

## Summary (audited tip)

| Category | Count | Action |
|---|---:|---|
| Workspace members | 21 (19 packages + 2 apps) | Membership only; do not infer capability |
| API-declared | 9 packages | Direct manifest dependencies; verify actual use separately |
| Workspace-only | 10 packages | Not direct API dependencies |
| On-disk, off-workspace | Non-exhaustive | Promote only when earned |

## Test and CI evidence

The root `package.json` maintains explicit file lists for `pnpm test` and `pnpm test:e2e`; do not assume those commands discover arbitrary tests or accept path-filter semantics. `pnpm test:worker` is the focused worker lifecycle command.

At audited main commit `fd4417e73c4aa10cec678d1f09eb6f09a0cffec2`, Verification Pipeline run [37074868414](https://github.com/starofgodmayomi-droid/omega-v-oceanicos/actions/runs/37074868414) completed successfully. Its Node 22.x and 24.x verification jobs, Compose configuration, Windows compatibility, and package/smoke jobs succeeded; artifact publication was skipped. This records CI for that commit only, not deployment or runtime health.

## Root ledgers — two files, not one memory

Observed 2026-11-23 by reading both root files on `main` at `dca47fcc2f3b66d6231ea7183fcb5a5514ffa237`. This records file shape only. It is not a hash-chain verification, not a runtime proof, and not permission to merge or rewrite either file.

| File | What was observed | Do not |
|---|---|---|
| `kai_ledger.json` | Swarm receipt array named by `AGENTS.md`. Entry fields include `agent_id`, `branch`, `status`, `files_touched`, and `evidence_hash`. | Treat it as the JSONL hash chain. |
| `kai-ledger.jsonl` | Separate records with `id`, `index`, `distinction`, `hash`, and `previousHash`. | Merge it into `kai_ledger.json` or delete either history. |

`packages/remember` keeps an in-memory `PluralisticHashChain`. It does not read `kai_ledger.json` or `kai-ledger.jsonl`.

On that checkout the JSONL file had duplicate `index` values and `previousHash` values that did not match the previous line's `hash`. Those counts belong to that reading. Do not "repair" them by rewriting history.

## Migration path

```text
INVENTORY (this document, 2026-10-02)
→ DEPENDENCY MAP (docs/DEPENDENCY_MAP.md)
→ CONTRACT MAP
→ MIGRATION
→ TEST
→ OBSERVE
→ RECONCILE
```

Do NOT merge blindly. Do NOT delete history. Promote only when earned.


## Current manifest reconciliation — 2026-12-22

**Observed source revision:** `main` at `0ba3330a714d293aab29c280436da53df498e6a8` (recursive tree: 1,589 entries; `truncated=false`). This addendum supersedes the 2026-10-02 audit as the latest manifest-count snapshot while preserving the older audit as historical evidence.

**Manifest evidence:** `pnpm-workspace.yaml` SHA `5748b734f19cb08c7d6d859e9c7b9cd377f86f8d`; root `package.json` SHA `25d549bb14e5987defadfec2610c750ae74da97d`; `apps/api/package.json` SHA `f6996ba307c59a34dd726cd3e33f5fb8a62dc9fe`.

- Workspace membership is **19 packages + 2 apps = 21 members**.
- `apps/api/package.json` declares **9 direct workspace package dependencies**: `@oceanicos/attestation`, `@oceanicos/mini`, `@oceanicos/observer`, `@oceanicos/remember`, `@oceanicos/types`, `@oceanicos/verification`, `@omega-v/kernel`, `@omega-v/mood`, and `@omega-v/oreade`.
- The remaining **10 workspace-only packages** are `@oceanicos/paper-trading`, `@omega-v/auth`, `@omega-v/compiler`, `@omega-v/coordination`, `@omega-v/evolution`, `@omega-v/gateway`, `@omega-v/ir`, `@omega-v/pipeline`, `@omega-v/webhook`, and `@omega-v/worker`.
- The workspace applications are `apps/api` and `apps/web`.
- `tests/integration/repo-inventory-contract.integration.test.ts` is included in both root `test` and `test:e2e` scripts. The test compares the inventory tables and summary counts with the current manifests. This read verified test wiring and source contents; it did not execute the test locally.

**Current-main CI snapshot:** the exact-main-head check response showed the four strict branch-protection checks successful: `verify (22.x)`, `verify (24.x)`, `Windows compatibility`, and `Package and smoke test`. Worker verification, Compose configuration, CodeQL, encrypted Docker staging verification, and full-stack staging verification also reported success. Optional `Publish required status contexts`, `Report pipeline result`, and `Publish attested artifact` jobs were skipped. See [workflow run 50670159578](https://github.com/starofgodmayomi-droid/omega-v-oceanicos/actions/runs/50670159578). CI success is not production deployment or runtime-health evidence.

**Evidence boundary:** workspace membership and direct API dependency declarations are manifest facts, not proof of runtime imports, built capability, active worker execution, deployment, or commercial value. The older root-ledger observations in this document remain dated 2026-11-23 and were not re-audited in this pass. The 10-layer House specification's older `SUPPORTED` claims remain a separate audit item; this inventory update does not promote them.
