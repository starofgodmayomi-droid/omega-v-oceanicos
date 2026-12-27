# @omega-v/api

Public contract for the OCEANICOS Fastify runtime. This README describes the currently supported API surface, evidence boundaries, and the local-operating model that the app enforces.

The executable contract is the current `createApp` surface. Persistence,
local jobs, readiness, attestation revocations, and optional static-client
serving are supported modules and are registered by `createApp`. The supported
route inventory is pinned in `src/route-contract.ts` and enforced by
`src/__tests__/route-inventory.test.ts`.

## Run

```bash
pnpm --filter api build
pnpm --filter api dev
```

The default port is `5000`; `PORT` or `API_PORT` overrides it.

## Authentication

`OMEGA_AUTH_MODE` is `local` by default outside production and `required` in
production. Required mode needs distinct `OMEGA_READ_TOKEN` and
`OMEGA_ADMIN_TOKEN` values. Health remains unauthenticated; GET evidence
routes use the read token and mutations use the admin token.

Omega command admission fails closed until a trusted server-side evidence
resolver is configured. Caller-supplied `authority`, `authorityVerified`, and
`policySatisfied` fields cannot authorize admission. Approval requires admin
access, the `human-review` policy, and an explicit operator claim. When
`OMEGA_ADMIN_REQUIRE_ALLOWLIST=on`, the claim must match an entry in
`OMEGA_ADMIN_OPERATOR_ALLOWLIST`; otherwise a request-body operator name is
self-reported. The runtime records the server principal separately:
`admin-bearer` in required mode or `local-development` in local mode. Neither
the bearer role nor an unallowlisted operator claim proves a human identity.
Local mode is for development and does not provide authenticated access
control.

Optional local-job authentication uses `OMEGA_LOCAL_JOB_LEDGER_TOKEN`.

## Persistence

Persistence is controlled by `OMEGA_PERSISTENCE=on|off`. If omitted, tests
default to off and normal runtime defaults to on. Paths and key handling are
configured with:

```text
OMEGA_RUNTIME_STORE_PATH
OMEGA_EVENT_LOG_PATH
OMEGA_PERSISTENCE_KEY
OMEGA_PERSISTENCE_KEY_PREVIOUS
OMEGA_PERSISTENCE_RECOVERY_MODE
OMEGA_PERSISTENCE_RECOVERY_REFERENCE
OMEGA_PERSISTENCE_DELETION_MODE
OMEGA_PERSISTENCE_CUSTODY_MODE
OMEGA_PERSISTENCE_CUSTODY_REFERENCE
OMEGA_PERSISTENCE_COORDINATION_MODE
OMEGA_PERSISTENCE_COORDINATION_REFERENCE
```

`GET /health` reports persistence source, key-source, recovery policy, custody
policy, coordination policy, event-log recovery, rotation state, and bounded
coverage. A corrupt snapshot or partial event log degrades readiness rather
than being silently treated as a clean store.

The Value Navigator appends local `OmegaChangeRecord` proposals and observations
to a separate hash-chained JSONL journal. Set `OMEGA_VALUE_NAVIGATOR_PATH` to
choose its location; otherwise the path is `{dbPath}.value-navigator.jsonl`.
The journal is tamper-evident for accidental edits/corruption, not a signature,
backup, distributed store, or proof of truth. A damaged journal fails closed.
New directories/files use restrictive local permissions where supported. The
journal is bounded to 5,000 entries and 100 observations per proposal; do not
put secrets or sensitive personal data in its caller-supplied evidence fields.
The collection route returns at most the most recent 200 records; the
per-proposal route returns that proposal's bounded complete history.

Operator controls:

```text
GET  /persistence/status
POST /persistence/acknowledge
POST /persistence/reencrypt
```

These routes expose or act on local evidence only. They do not prove HSM/KMS
custody, distributed recovery, distributed coordination, or external backup
state.

## ETE async outbox persistence

`EteConsentStore.createAsyncOutboxAdapter()` provides an API-owned SQLite
adapter for `@omega-v/worker`'s persistent outbox contract. It uses a dedicated
`EteAsyncOutbox` table in the consent store's database and encrypts entry
payloads with the API's AES-256-GCM persistence format. A current
`OMEGA_PERSISTENCE_KEY` is required; the previous key may be supplied for
decryption during key rotation. Participant ID, consent ID, purpose scope,
state, and timestamps remain plaintext SQLite metadata and need the same
filesystem access controls as the consent database. The encrypted payload is
authenticated against its entry ID, participant, consent, and purpose scope so
metadata changes fail closed on read.

Enqueue requires a matching active, opted-in consent for the participant and
exact purpose scope. Consent is rechecked when a batch is claimed and before
`ATTEMPTING` is persisted. Claims are fenced and bounded (50 by default, 100
maximum; 30-second lease by default). Expired `CLAIMED` rows may be reclaimed;
expired `ATTEMPTING` rows become `BLOCKED_UNKNOWN` and are never requeued.
Reusing a batch ID cannot reissue an attempted or finalized row. Entries are
capped at 64 KiB, and the store stops accepting records at its 10,000-row
capacity rather than silently deleting history.
Consent erasure replaces stored payloads and personal metadata with tombstones:
queued or claimed work becomes `NOT_EXECUTED`, while in-flight work becomes
`BLOCKED_UNKNOWN` and cannot be redispatched.

`createEteAsyncOutboxService()` composes the store adapter with the worker
coordinator for an internal caller. It requires injected batch authorization,
envelope verification, and dispatch callbacks; batch authorization runs before
any claim is made. The API does not register an outbox HTTP route or provide a
default transport, and creating or storing the service does not execute an
external action. The stored `soulEvidenceVerified` flag is not independent
proof.

Focused local verification:

```bash
pnpm --filter api... run build
node --test apps/api/src/__tests__/async-outbox-sqlite-adapter.test.mjs packages/worker/src/__tests__/async-outbox.test.mjs
```

## Local jobs

Enable the bounded local evidence ledger with:

```text
OMEGA_LOCAL_JOB_LEDGER=on
OMEGA_LOCAL_JOB_LEDGER_PATH=/path/to/jobs.json
OMEGA_LOCAL_JOB_LEDGER_KEY=<secret>
```

The path and key must be configured together for durable encrypted storage.
Without both, the ledger remains memory-backed when enabled.

Routes:

```text
GET  /jobs
POST /jobs
GET  /jobs/:jobId
POST /jobs/:jobId/claim
POST /jobs/:jobId/complete
POST /jobs/:jobId/fail
```

Jobs are local, bounded, idempotent, and provenance-bearing. They are not a
distributed worker scheduler and do not grant authorization to perform
external actions.

## Attestation revocation

```text
GET  /attest/revocations
POST /attest/revoke
GET  /attest/policy
```

Revocations are operator-mediated local control records separate from the
cryptographic attestation. With file-backed persistence enabled, the API uses
the shared SQLite command volume as an atomic revocation registry: independent
API instances observe new records and reject duplicate writes. Responses label
this evidence as `multi-process-single-volume` and `verified: true`. This does
not claim cross-host ordering, replica agreement, external storage, backup
consistency, or deployment health. Memory mode remains `single-process` and
unverified.

## Core runtime routes

```text
GET  /health
GET  /v1/kernel/capabilities
GET  /v1/mood
GET  /v1/therapeutic/state
POST /v1/therapeutic/transition
GET  /v1/ecosystem/status
POST /v1/attest
POST /v1/cycle
GET  /v1/block/tip
GET  /v1/stream
POST /v1/miner/start
POST /v1/miner/stop
GET  /v1/miner/status
GET  /v1/mesh/nodes
GET  /v1/mesh/simulate
POST /v1/auth/keypair
POST /v1/block/sign
POST /v1/block/verify-signature
GET  /v1/value-navigator/proposals
GET  /v1/value-navigator/proposals/:proposalId
POST /v1/value-navigator/proposals
POST /v1/value-navigator/proposals/:proposalId/observe
GET  /v1/house/body
POST /v1/house/body/expand
GET  /v1/house/sync
GET  /v1/house/water-sync
GET  /v1/house/async
GET  /v1/house/ete
GET  /v1/house/ete/consents/summary
GET  /v1/house/ete/consents
GET  /v1/house/ete/consents/:id/export
POST /v1/house/ete/consents
POST /v1/house/ete/consents/:id/revoke
POST /v1/house/ete/consents/:id/delete
POST /v1/house/ete/evaluate
GET  /v1/house/ete/sanctuary
POST /v1/house/ete/sanctuary
GET  /v1/house/ete/resources/summary
GET  /v1/house/ete/resources
POST /v1/house/ete/resources/observe
GET  /v1/house/ete/actions/summary
GET  /v1/house/ete/actions
GET  /v1/house/ete/actions/:id
POST /v1/house/ete/actions
POST /v1/house/ete/actions/:id/approve
POST /v1/house/ete/actions/:id/override
POST /v1/house/ete/actions/:id/run
POST /v1/house/ete/actions/:id/recover
GET  /v1/house/ete/memories/summary
GET  /v1/house/ete/memories
GET  /v1/house/ete/memories/:id/export
POST /v1/house/ete/memories
POST /v1/house/ete/memories/:id/correct
POST /v1/house/ete/memories/:id/withdraw
POST /v1/house/ete/memories/:id/delete
GET  /v1/house/ete/bridge/summary
GET  /v1/house/ete/bridge
POST /v1/house/ete/bridge
POST /v1/house/ete/bridge/:id/observe
POST /v1/house/ete/bridge/:id/disconnect
POST /v1/house/soul/preflight
```

`POST /v1/therapeutic/transition` records a bounded local transition; it does
not perform a remote action or independently verify reality. Its optional
`idempotencyKey` binds the intent, requester, expected outcome, context, and
supplied observation. An identical retry replays the stored result without
re-executing the transition. Reusing that key with a different request returns
`409 OMEGA_IDEMPOTENCY_CONFLICT` without changing the existing command.

`POST /api/execute` uses ELION's local deterministic composer by default. A
request may include `useExternalModel: true` to opt into the server-configured
OpenAI-compatible provider; if configured, the complete intent is sent as
entered, without automatic redaction. KAI's current guard is deterministic
pattern matching for a limited set of phrases, not a general fraud or crisis
classifier. No model is contacted when opt-in is absent, the credential is
missing, or KAI blocks a matching intent. Provider availability and model
output are not independently validated facts; the output digest verifies text
integrity only.

Value Navigator proposals always remain `decision: REVIEW`,
`authorized: false`, and `NOT_EXECUTED`. Observations are supplied by the
caller; a `VERIFIED` result means only that the submitted source/evidence and
normalized outcome match the stated hypothesis. It does not prove demand,
execution, earnings, deployment, or external-world truth. The API performs no
outbound observation, shell operation, outreach, spending, or proposal
execution. Writes inherit the existing admin bearer boundary in required-auth
mode. See [the repository contract](../../skills/oceanicos-value-navigator/references/repository-contract.md).

## Static client

Set `OMEGA_WEB_DIST` to a built `apps/web` directory to serve the SPA from the
same Fastify origin. `/` serves `index.html`, `/assets/*` serves built assets,
and eligible non-API GET paths fall back to `index.html` for client-side
routing. API/module paths remain JSON 404s when unmatched.

```text
OMEGA_WEB_DIST=apps/web/dist
```

Static serving is optional; the API remains usable without a web build.

## Contract verification

`src/route-contract.ts` is deliberately independent from route registration.
The contract test calls `createApp`, asks Fastify for its registered route
tree, and requires every inventory entry to be present. If a route is
intentionally removed, remove it from the inventory and update this document
in the same change; otherwise a supported module has become orphaned.

The operational invariant remains:

```text
IMPLEMENTED != VERIFIED
VERIFIED != ATTESTED
ATTESTED != AUTHORIZED
AUTHORIZED != DEPLOYED
DEPLOYED != HEALTHY
```

The API is an evidence boundary, not a claim that every downstream system is
controlled by this process.

---

## Whole-ecosystem alignment

This repository surface is one bounded form in the OCEANICOS body, rooted in human intent and source context. Its place in `SOURCE → ROOT → SUCCESS → relevant BODY → finite Δ` and the full-stack transition loop is defined by the [Whole-Ecosystem Master Prompt](../../WHOLE-ECOSYSTEM-MASTER-PROMPT.md).

The prompt is a design/continuity contract, not evidence that a named component exists, connects, runs, or is healthy. This README documents this surface; establish claims from relevant implementation, tests, and observations. Keep `UNKNOWN` and `DIVERGENT` explicit; capability is not authority, and execution is not verification.
