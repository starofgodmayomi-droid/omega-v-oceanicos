# Whole-House Asynchronous Execution & Compression Contract

**Status:** Architecture consolidation and implementation sequence. Existing capabilities and proposed work are explicitly separated.  
**Branch:** `feature/avro-house-unified-command-center`  
**System of record:** this repository's source, tests, CI evidence, and explicitly observed runtime records.

## 1. House-wide objective

Unify asynchronous work and bounded compression across the ten House layers without creating a second scheduler, bypassing authorization, or treating a compact representation as proof.

The common flow is:

```text
HUMAN INTENT
  -> ADMIT + AUTHORIZE
  -> CREATE IDEMPOTENT JOB
  -> QUEUE / LEASE CAPABLE WORKER
  -> EXECUTE WITH DEADLINE + RESOURCE BUDGET
  -> OBSERVE RESULT
  -> NORMALIZE + COMPRESS ELIGIBLE DATA
  -> HASH / VERIFY / ATTEST
  -> APPEND PROVENANCE + LEDGER EVENT
  -> STREAM SMALL STATUS DELTAS
  -> RECONCILE + DISPLAY
  -> REMEMBER VERIFIED EVIDENCE
```

The execution path is asynchronous; the evidence path is append-only and reconcilable. A UI stream is a notification channel, not the system of record.

## 2. Existing repository evidence

| Capability | Existing source | Current evidence boundary |
| --- | --- | --- |
| Bounded worker pool, capability matching, leases, retry budgets, worker authority and policy checks | `packages/worker/src/index.ts`, `docs/WORKER-LIFECYCLE.md` | Local TypeScript behavior and tests; no distributed fleet or deployment claim |
| Local job ledger, idempotency, job events, optional encrypted file persistence | `apps/api/src/jobs.ts`, `apps/api/src/__tests__/jobs.api.test.ts` | Local ledger; file persistence is synchronous and opt-in, not a remote queue |
| Live event parsing for the House stream | `apps/web/src/lib/stream-events.ts` | Client parser/formatter; stream delivery and freshness must be observed separately |
| Whole-conversation compression admission validator | `packages/mini/src/total-compress.ts` | Input validation only; result explicitly says `execution: NOT_STARTED` and `evidence: INPUT_STRUCTURE_ONLY` |
| Compression and ecosystem doctrine | `docs/AVRO-HOUSE-MAXIMUM-COMPRESSION.md`, `docs/ECOSYSTEM-COMPRESSION.md` | Architecture and repository inventory, not proof of a unified runtime compressor |
| Existing integration coverage | `tests/integration/total-compress-admission.integration.test.ts`, worker and job tests | Admission and local worker/job invariants only |

Do not describe the above as a production distributed async platform or end-to-end compressor. Keep those claims `UNKNOWN` until independently observed.

## 3. Shared asynchronous job envelope

All future async work should use one versioned envelope at the orchestration boundary. Existing job types remain backward-compatible; adoption requires explicit adapters rather than silently changing their contracts.

```ts
type HouseJobEnvelopeV1 = {
  schemaVersion: '1';
  jobId: string;
  kind: string;
  idempotencyKey: string;
  correlationId: string;
  parentJobId: string | null;
  actor: string;
  authority: { subject: string; policyId: string; expiresAt: string };
  requestedCapability: string;
  input: { digest: string; mediaType: string; byteLength: number };
  budget: {
    deadlineAt: string;
    maxAttempts: number;
    maxInputBytes: number;
    maxOutputBytes: number;
    maxMemoryBytes: number;
  };
  createdAt: string;
};
```

Rules:
- Validate the complete envelope and reject unknown authority-shaped fields.
- Idempotency is bound to a canonical payload digest. Same key + different digest is a conflict.
- A worker must match capability, scope, policy, unexpired authority, and available concurrency before leasing.
- Every lease has an expiry; stale workers cannot complete, fail, or renew a reclaimed job.
- Retries are finite, classified, and limited to retryable failures. Terminal states are immutable.
- Cancellation is cooperative and recorded; it does not imply that external side effects were rolled back.
- Propagate correlation and parent-job identifiers across child jobs, tool calls, and events.
- Use bounded concurrency, queue depth, payload size, execution time, and memory. Apply backpressure instead of unbounded buffering.
- Job state and evidence records are authoritative; SSE/WebSocket notifications may be replayed or missed and must be reconcilable by ID and sequence.

## 4. Compression contract

Compression is a data transformation, not an authority, verification, or deletion operation.

### 4.1 Classify before compressing

| Data class | Default treatment | Integrity requirement |
| --- | --- | --- |
| Canonical source, policy, schema, signatures, ledger receipts | Preserve canonical bytes; optionally compress a derived transport/storage copy | Hash canonical bytes and retain schema/version |
| Text logs, traces, event history, documentation | Deduplicate and normalize only where semantics are preserved; compress for transport/archive | Preserve source, timestamp, sequence, and original digest |
| JSON/API payloads | Bound and serialize; negotiate supported transport compression | Validate decompressed size and schema |
| Images/audio/video | Prefer media-native codecs and explicit quality/retention policy; avoid double compression | Preserve media type, dimensions/duration, codec, and content digest |
| Generated summaries and embeddings | Treat as derived, lossy representations | Keep source references and label as derived; never replace canonical evidence |
| Secrets and encrypted payloads | Do not expect useful compression after encryption; avoid leaking side channels | Preserve encryption and key boundaries |

### 4.2 Required pipeline

1. **Inspect:** identify media type, byte length, sensitivity class, and schema version.
2. **Admit:** enforce per-class input and output limits before allocating large buffers.
3. **Normalize:** canonicalize only structured formats with an explicit canonicalization contract.
4. **Deduplicate:** use stable content digests; do not merge records with distinct provenance or authority.
5. **Compress:** choose an allowlisted codec by data class and client capability. Codec choice is policy-controlled and versioned.
6. **Verify:** decompress in a bounded test path, validate the original schema, and compare canonical digest.
7. **Record:** store codec, codec version, original/compressed byte counts, digest, source, and timestamp.
8. **Deliver:** stream chunks with bounded buffers and backpressure; expose cancellation and timeout.
9. **Reconcile:** distinguish stored bytes, transmitted bytes, decompressed bytes, and semantic loss.

Never trust an advertised compressed size. Enforce both compressed and decompressed limits, maximum expansion ratio, CPU/time budget, and nesting/depth bounds. Reject malformed streams and decompression bombs. Do not silently truncate evidence.

### 4.3 Honest metrics

Report measured values only:
- `originalBytes`, `compressedBytes`, `ratio` (when originalBytes > 0)
- codec and codec version
- compression/decompression duration
- CPU/memory budget and outcome
- original and reconstructed content digests
- source, timestamp, and job ID

A smaller payload is not automatically a successful compression if reconstruction fails or semantics change.

## 5. Ten-layer House mapping

| House layer | Asynchronous responsibility | Compression responsibility |
| --- | --- | --- |
| 01 Frontend Surface | Submit jobs, show progress, cancel, reconnect, reconcile by job ID | Progressive disclosure, lazy assets, bounded client payloads |
| 02 Backend Spine & Orchestrator | Admission, idempotency, queue coordination, deadlines, cancellation | Request/response negotiation, bounded streaming, policy routing |
| 03 Inference Engine & Acceleration | Bounded inference jobs, worker leases, timeout and retry | Token/context budgets, prompt/context compaction with source references |
| 04 Sandboxed Execution & Computer Use | Isolated task execution, lease-bound tool use, cancellation | Bounded artifacts and logs; never compress away audit evidence |
| 05 Memory, Vector & Ledger Storage | Durable job state, event sequence, replay and reconciliation | Archive/retention tiers, deduplication, derived indexes; preserve canonical receipts |
| 06 Tool Protocols & Live Grounding | Async connector calls, per-tool authorization, rate limits | Per-tool payload limits and negotiated transport encoding |
| 07 Real-Time Multimodal & Streaming | Event streams, chunked delivery, backpressure and reconnect | Media-native encoding and chunk compression where supported |
| 08 Trust, Safety & Provenance | Authority checks at admission and lease; immutable terminal outcomes | Hash canonical inputs/outputs; label lossy derivatives; preserve provenance |
| 09 Automated Evals & Data Flywheel | Async test/eval jobs and finite retries | Measure quality/latency/size trade-offs; regression fixtures |
| 10 Edge, Caching & FinOps Infrastructure | Bounded queues, cache refresh, deadlines, circuit breakers | Codec selection, cache variants, byte/CPU budgets and cost telemetry |

## 6. Operational status vocabulary

- `VERIFIED`: a named test or runtime observation completed and its evidence is available.
- `SUPPORTED`: source code or a contract supports the capability, but the requested runtime behavior was not independently observed.
- `PROPOSED`: design direction not yet implemented.
- `UNKNOWN`: evidence is missing, stale, or insufficient.
- `BLOCKED`: a required dependency, permission, budget, or gate prevents execution.
- `FAILED`: a specific operation or check produced a failure.

Never convert a documentation entry, seeded worker, mock, or UI indicator into a live health claim.

## 7. Implementation sequence

### Phase A — Contract and inventory
- Preserve the existing worker and job APIs.
- Define the shared envelope and adapter boundaries.
- Inventory all synchronous I/O, large buffers, unbounded arrays, and duplicate compression helpers.
- Add threat-model cases for replay, duplicate jobs, stale leases, decompression bombs, corrupt streams, and cancellation races.

### Phase B — Async orchestration adapters
- Adapt existing job ledger and worker pool through a single admission/dispatch boundary.
- Keep local ledger mode explicitly local; do not imply distributed durability.
- Add job status, event replay, cancellation, lease expiry, bounded retries, and idempotency tests.
- Keep connector side effects behind per-tool authority and explicit policy.

### Phase C — Compression engine
- Implement a separate bounded codec adapter with explicit allowlist and media-class policy.
- Add round-trip and canonical-digest tests, adversarial expansion tests, memory/time limits, and streaming backpressure tests.
- Keep the current compression validator validation-only until this execution engine is independently tested.

### Phase D — Whole-house observability
- Surface queue depth, active/expired leases, retries, latency, payload sizes, compression ratio, codec, and evidence IDs.
- Mark unobserved deployment and distributed runtime states `UNKNOWN`.
- Display provenance and timestamps next to every status.

### Phase E — Controlled rollout
- Run unit, integration, adversarial, compatibility, and CI matrix checks.
- Benchmark representative text, JSON, image, audio, and event-stream workloads.
- Roll out behind explicit feature flags with rollback criteria and no implicit production deployment.

## 8. Acceptance gates

A capability is not complete until:
- duplicate submissions are idempotent and conflicting payload reuse is rejected;
- stale or unauthorized workers cannot mutate jobs;
- deadlines, cancellation, retry budgets, and concurrency limits are enforced;
- queue/event replay reconciles to authoritative job state;
- compressed payloads round-trip to the same canonical digest when lossless;
- lossy derivatives are labelled and retain source lineage;
- decompression expansion, CPU, memory, and payload bounds fail closed;
- UI and API statuses expose source, timestamp, job ID, and evidence;
- tests and CI results are attached to the exact commit;
- no deployment or external side effect occurs without the required authorization.

## 9. Governing equation

```text
NEXT = argmax(
  AuthorizedEvidenceBackedValue
  / (Risk + Cost + Latency + ResourceUse + ε)
)
subject to:
  bounded_async_execution
  ∧ provenance_preservation
  ∧ lossless_reconstruction_for_canonical_data
  ∧ explicit_authority
  ∧ fail_closed_unknowns
```

**House rule:** asynchronous for responsiveness, compressed for efficiency, canonical for truth, bounded for safety, and evidence-backed for every status.
