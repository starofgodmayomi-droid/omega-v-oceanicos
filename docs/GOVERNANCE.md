# Governance

Who may do what, and — more importantly — what is not protected.

Section XXIX asks that governance itself be versioned and observable. This
document is that record, and a test holds it to the routes the API actually
registers, so it cannot quietly fall behind the code.

## The three controls

| Variable                          | Effect when set                                                                                                                                                              | Effect when unset                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `OMEGA_READ_TOKEN`                | Every `GET` except `/health` requires a matching bearer token                                                                                                                | All reads are open                               |
| `OMEGA_ADMIN_TOKEN`               | Admin POST routes, including command approval and the three persistence/revocation mutations, require a matching bearer token when auth mode is `required`                  | Local-mode mutations need no token               |
| `OMEGA_ADMIN_OPERATOR_ALLOWLIST`  | The three persistence/revocation mutations and Ω command approval require `x-omega-operator-id` from the list                                                               | Any operator identity is accepted                |
| `OMEGA_ADMIN_REQUIRE_ALLOWLIST`   | When `on`, the three persistence/revocation mutations and Ω command approval fail closed unless the allowlist is configured and the identity is listed                       | Allowlist remains optional                       |
| `OMEGA_PERSISTENCE_DELETION_MODE` | Declares `unlink-only` or `overwrite-unlink`; invalid values degrade readiness and every mode reports `verified:false`                                                       | `unavailable`; no erasure capability is declared |
| `OMEGA_PERSISTENCE_CUSTODY_MODE`  | Declares `unverified-local`, `operator-managed`, `hsm-kms`, or `external-reference`; invalid/reference-less values degrade readiness and every mode reports `verified:false` | `unverified-local`; no custody proof is declared |

Tokens are compared with `timingSafeEqual`. The read token, admin token, and operator allowlist controls default to **off**; `OMEGA_ADMIN_REQUIRE_ALLOWLIST=on` is an explicit fail-closed hardening decision. `OMEGA_PERSISTENCE_DELETION_MODE` is a separate local capability declaration and never proves secure erasure, backup deletion, replica deletion, or custody. `OMEGA_PERSISTENCE_CUSTODY_MODE` and its bounded reference are declaration evidence only; they never verify an HSM/KMS, operator, external system, recovery material, or deployment. An unconfigured deployment is fully open, and that is a deployment decision
rather than a safe default. It is stated here rather than discovered.

## What is gated

**Read-gated** — every `GET` other than `/health`, when `OMEGA_READ_TOKEN` is
set. `/health` stays open so a load balancer can probe it without holding a
credential.

**Admin-gated** — `POST /attest/revoke`, `POST /persistence/acknowledge`, `POST /persistence/reencrypt`, and `POST /v1/omega/commands/:id/approve`. When configured, admin bearer authentication and the operator allowlist apply. Approval only advances a `PROPOSED` or `REVIEW` command to `AUTHORIZED`; it does not execute the command. Revocation changes what an existing attestation means; persistence acknowledgement records a human review event and does not change readiness or claim repair; re-encryption rewrites authenticated local ciphertext only after complete previous-key evidence, records non-secret counts and key-source provenance, and uses a local transaction journal to reconcile or block interrupted startup; it does not prove distributed recovery or authorize deployment. Deterministic short fingerprints for configured local current/previous secrets are configuration-equality evidence only; they never prove custody, HSM/KMS control, recovery, or secure deletion. Recovery policy declarations (`unavailable`, `operator-provided`, or `external-reference`) expose bounded configuration labels only; unsupported or malformed declarations are invalid and fail readiness closed, while valid labels never verify an operator, custodian, recovery material, or external system. Custody declarations follow the same boundary and always report `verified:false`.

**Local-job-gated** — `POST /jobs`, `POST /jobs/:jobId/claim`, `POST /jobs/:jobId/complete`, and `POST /jobs/:jobId/fail` require `OMEGA_LOCAL_JOB_LEDGER=on`, `OMEGA_LOCAL_JOB_LEDGER_TOKEN`, a matching bearer token, and loopback transport. `GET /jobs` and `GET /jobs/:jobId` use the same token and loopback gate. The ledger is in-memory, bounded, and `durable:false`; it is not a queue, crawler, scheduler, or proof of durable execution.

## What is not gated

**Every other write.** These accept requests from anyone who can reach the
port, regardless of how the three variables are configured:

- `POST /chat`
- `POST /execute`
- `POST /kai/memory/:id/reconcile`
- `POST /taproot/kernel`
- `POST /v1/attest`
- `POST /v1/auth/keypair`
- `POST /v1/belville/artifacts/:slug/inspect`
- `POST /v1/belville/clues/:id/decrypt`
- `POST /v1/belville/clues/:id/position`
- `POST /v1/belville/decode-six`
- `POST /v1/belville/edges`
- `POST /v1/belville/reset`
- `POST /v1/block/sign`
- `POST /v1/block/verify-signature`
- `POST /v1/brain/rag/index`
- `POST /v1/brain/rag/search`
- `POST /v1/companion/synthesize`
- `POST /v1/cycle`
- `POST /v1/ecosystem/body/expand`
- `POST /v1/ecosystem/equation`
- `POST /v1/ecosystem/equation/expand`
- `POST /v1/execute`
- `POST /v1/house/body/expand`
- `POST /v1/house/ete/actions`
- `POST /v1/house/ete/actions/:id/approve`
- `POST /v1/house/ete/actions/:id/override`
- `POST /v1/house/ete/actions/:id/recover`
- `POST /v1/house/ete/actions/:id/run`
- `POST /v1/house/ete/bridge`
- `POST /v1/house/ete/bridge/:id/disconnect`
- `POST /v1/house/ete/bridge/:id/observe`
- `POST /v1/house/ete/consents`
- `POST /v1/house/ete/consents/:id/delete`
- `POST /v1/house/ete/consents/:id/revoke`
- `POST /v1/house/ete/evaluate`
- `POST /v1/house/ete/memories`
- `POST /v1/house/ete/memories/:id/correct`
- `POST /v1/house/ete/memories/:id/delete`
- `POST /v1/house/ete/memories/:id/withdraw`
- `POST /v1/house/ete/resources/observe`
- `POST /v1/house/ete/sanctuary`
- `POST /v1/house/fold/expand`
- `POST /v1/house/soul/preflight`
- `POST /v1/house/soul/vector`
- `POST /v1/miner/start`
- `POST /v1/miner/stop`
- `POST /v1/mood/codex`
- `POST /v1/mood/codex/proposal`
- `POST /v1/notion/schema-sync`
- `POST /v1/okun/execute`
- `POST /v1/omega/commands`
- `POST /v1/omega/commands/:id/admit`
- `POST /v1/omega/commands/:id/execute`
- `POST /v1/omega/commands/:id/lease-execute`
- `POST /v1/omega/commands/:id/observe`
- `POST /v1/omega/commands/:id/reconciliation`
- `POST /v1/omega/commands/:id/verify-reality`
- `POST /v1/omega/composio/read`
- `POST /v1/omega/connectors/observe`
- `POST /v1/omega/continuum`
- `POST /v1/omega/coordination/evidence`
- `POST /v1/omega/oreade/drop`
- `POST /v1/omega/oreade/proposal`
- `POST /v1/omega/workers/:workerId/heartbeat`
- `POST /v1/omega/workers/:workerId/lease`
- `POST /v1/omega/workers/:workerId/lease/:leaseId/release`
- `POST /v1/omega/workers/register`
- `POST /v1/pipeline`
- `POST /v1/presence/bridge`
- `POST /v1/presence/continuum-run`
- `POST /v1/presence/voice-synth`
- `POST /v1/reality/browser/browse`
- `POST /v1/reality/browser/intent`
- `POST /v1/reality/dispatch`
- `POST /v1/reality/orchestrate`
- `POST /v1/reality/pipeline/execute`
- `POST /v1/reality/tools/circuit-breaker`
- `POST /v1/reality/tools/failsafe`
- `POST /v1/repo/fold/expand`
- `POST /v1/senderbox/drafts`
- `POST /v1/studio/synthesize`
- `POST /v1/taproot/kernel`
- `POST /v1/therapeutic/transition`
- `POST /v1/tokenizer/train`
- `POST /v1/value-navigator/proposals`
- `POST /v1/value-navigator/proposals/:proposalId/observe`

A caller who can reach the service can write into the append-only chain,
submit commands, register workers, and record observations. `POST
/v1/block/verify-signature` is read-shaped but is listed here because it is a
`POST` and takes no token.

The pre-`/v1` names this list used to carry (`/observe`, `/act`, `/learn`,
`/complete-loop`, `/dissensus`, `/os/admit`, `/mini/cycle`, `/mini/total`) are
gone from the router; they are not aliases and cannot be called. The ones that
remain are listed under the name they answer to: `POST /execute`, `POST /chat`,
and `POST /taproot/kernel` are pre-`/v1` aliases of the same handlers the
`/v1` routes run.

This is defensible for a service intended to sit behind a gateway that
authenticates before it. It is indefensible as an assumption nobody wrote
down, which is what it was until now. **Do not expose this API directly to a
network you do not control.**

## What the loop enforces regardless of tokens

Authorization is not the only control, and these hold with every variable
unset:

- `/act` refuses an attestation whose signature does not verify (**403**)
- `/act` refuses an attestation with no recorded runtime lineage (**404**)
- `/act` refuses an attestation that verified negative (**409**)
- `/act` refuses a `dissensusId` that was never recorded (**404**)
- `/attest/revoke` refuses to revoke twice (**409**) or to revoke something
  never recorded (**404**)
- the attestation service refuses to start without `OMEGA_SIGNING_KEY`

An open write surface is not the same as an unconstrained one. What a caller
cannot do is make the system attest to something it did not verify.

## What is deliberately absent

There are no user accounts, no roles, no per-caller identity beyond the
operator header on revocation, persistence acknowledgement, persistence re-encryption, and Ω command approval, and no rate limiting. `x-omega-operator-id` is
an assertion by the caller, checked against an allowlist — it is not
authentication, and the allowlist is the only thing standing behind it.

Recording that these do not exist is the point. A governance document listing
only the controls that are present would describe a stricter system than the
one that runs.

## Symbolic scene simulation

`POST /scene/simulate` is a bounded, unauthenticated local simulation route. It accepts only a bounded seed and step count, emits deterministic trace evidence under `scene-equation.v1`, and always reports `verified:false`. The route, SDK method, CLI command, and dashboard control expose the same boundary: symbolic narrative states are simulation data, not scientific, cosmological, consciousness, sentience, deployment, or external-execution proof.

## Portable runtime smoke evidence

The root `pnpm smoke:api` command is a local reproducibility control. It builds the workspace, starts the compiled API from the `apps/api` package directory, checks `/health`, reads the ledger tip and mood routes, and verifies that `/v1/stream` emits `TIP` and `BLOCK_MINTED` frames. Its result is evidence that this local compiled package graph served the tested contract under a local signing key with persistence disabled. It is not deployment authorization, distributed readiness, production availability, external custody, backup or replica evidence, or proof that a remote environment runs the same state.

## Coordination declaration boundary

Persistence accepts `local-single-process`, `operator-coordinated`, and `external-coordinator` declarations, requiring a non-empty reference for the latter two. API health/readiness, observability/state, SDK, CLI, dashboard, and operator documentation preserve the same mode, reference, reason, and `verified:false` provenance. Invalid declarations degrade readiness. This evidence does not prove distributed consistency, leader election, replica agreement, global ordering, external coordinator control, or deployment availability.

## Container healthcheck boundary

The published container declares a Docker healthcheck against the unauthenticated `/health` route and fails on an unreachable service or non-2xx response. This is local process and API-probe evidence only; it does not prove deployment availability, replica agreement, persistence durability, external coordination, or production authorization.

## Observation lineage boundary

The Observer and API now preserve optional `parentId` and a bounded `lineage` array of at most 32 non-empty observation identifiers. Invalid lineage input fails closed. This is local predecessor evidence for tracing state transitions; it does not prove causality, distributed ordering, replica agreement, external execution, or truth. The fields remain distinct from verification and attestation.

## Strict operator identity source boundary

When `OMEGA_ADMIN_OPERATOR_ALLOWLIST` is configured, the three persistence/revocation mutations and Ω command approval require a matching `x-omega-operator-id`; `OMEGA_ADMIN_REQUIRE_ALLOWLIST=on` also fails closed if the list is missing. A JSON body operator cannot substitute for the dedicated header when the allowlist policy is active. Without the policy, legacy body fallback remains for compatibility. The header is still a caller assertion checked against the configured allowlist, not authentication, identity proofing, or evidence of the human behind the request. The dashboard and SDK use the labels `dashboard-operator` and `sdk-operator` by default; deployments enabling the allowlist must configure the labels their clients use.


## Pipeline admission boundary

`POST /v1/pipeline` is open when auth mode is local. Fields named authorityVerified or policySatisfied inside the request admission object are not authority. If either is present the route returns 400 PIPELINE_ADMISSION_EVIDENCE_NOT_ACCEPTED and does not run. With those fields absent, admission evidence comes only from the server pipelineAdmissionEvidence option supplied to createApp. That option is not read from the request, the environment, or an admin bearer token. When it is absent, the route still compiles and can return a water-flow prefix, then the existing gate returns DENY. The response is halted at ADMIT with haltReason DENIED, authorized false, and no execution, attestation, or reality verification. A thrown or malformed server resolver returns 403 PIPELINE_ADMISSION_EVIDENCE_UNAVAILABLE and does not run. The HTTP route does not use caller-supplied `handlerStateAfter`, `handlerConsequence`, or `observedState` as execution or reality evidence. Without a server-owned execution and independent observation adapter, execution and reality attestation remain absent and reality status is `UNKNOWN`, even if request fields match the expected state. A dry run is a kernel execution barrier: `resolveBoundedWorkerHandler` returns DRY_RUN before a caller-supplied handler or the local default handler can run. Compile, validate, admit, and the bounded water-flow prefix still run. A dry run is not an external simulation.

`POST /v1/omega/connectors/observe` follows the same rule for connector admission and execution. Request fields named authorityVerified, policySatisfied, or approvalVerified are not authority. If any of them is present the route returns 400 CONNECTOR_ADMISSION_EVIDENCE_NOT_ACCEPTED and does not observe. A request field named execution is not an observation. If it is present the route returns 400 CONNECTOR_EXECUTION_NOT_ACCEPTED and does not call the admission resolver, the live adapter, or the journal. Admission evidence comes only from the server connectorAdmissionEvidence option passed to createApp. When that option is absent, the route denies admission and does not call a live adapter. The only HTTP execution is the server-side github-public-repository adapter, and only after admission. A degraded local journal still fails before the client-field checks.

## Ω command lifecycle governance

The `/v1/omega/commands` lifecycle records human intent, worker attribution, ΩIR, evidence, authority, policy, approval, execution, attestation, provenance, and reality observation as separate states. `DENY` and `REVIEW` never execute. Approval does not claim success; execution does not claim reality; observation does not become proof without defined evidence.

`POST /v1/omega/commands/:id/observe` accepts only a caller-supplied `observedState`. A string that matches the executor's recorded `stateAfter` is stored as `comparison: MATCH` with `observationSource: caller-supplied` and `independentObservation: false`. The command status stays `UNKNOWN`. It does not become `VERIFIED`. A different non-empty string remains `DIVERGENT`. There is no server-side reality observer on this route.

`POST /v1/omega/commands/:id/verify-reality` does not accept a client verdict. Fields named `verified`, `classification`, `observedState`, `independentObservation`, `comparison`, or `observationSource` return `400 REALITY_VERIFICATION_CLAIM_NOT_ACCEPTED` and do not write. With no stored reality the route returns `409 OMEGA_REALITY_OBSERVATION_REQUIRED`. A stored caller-supplied match, an unknown observation, or a divergence returns `409 COMMAND_REALITY_NOT_INDEPENDENTLY_VERIFIED`. `success: true` requires the stored command status and classification to already be `VERIFIED` with `independentObservation` not `false`. This route does not create that state.

The first worker registry enables only observer, researcher, planner, tester, security-reviewer, and governance-reviewer. Arbitrary shell, credentials, remote mutation, finance, broad publication, deployment, and hidden autonomous loops remain disabled. Dissent and conflicting evidence are retained rather than silently collapsed.
