# ÃVRØ HOUSE — Cutaway Architecture Blueprint

**Status:** Conceptual visual reference; mapped to the repository's existing ten-layer specification.  
**Scope:** Architecture communication and future Command Center information design. This document does not assert that every depicted room, pipe, service, or subsystem is implemented or connected.

## Reading the house

The cutaway illustration presents one coherent house with several connected spaces. Treat it as a visual metaphor for the existing `docs/AVRO-HOUSE-10-LAYER-ECOSYSTEM.md`, not as a replacement architecture or a literal deployment diagram.

| Visual element | Architectural meaning | Existing house layer(s) | Evidence boundary |
| --- | --- | --- | --- |
| Roof, crest, and central golden core | Parent identity, shared orchestration, and the single coherent system view | Layer 1 Frontend Surface; Layer 2 Backend Spine & Orchestrator | The image is a metaphor. Runtime orchestration must be established from code and service evidence. |
| Golden branching lines | Signals and tool/data pathways between surfaces and services | Layer 6 Tool Protocols & Live Grounding; Layer 7 Real-Time Multimodal & Streaming | Drawn connections do not prove live connectivity, authorization, or delivery. |
| Library and clocks | Knowledge, retrieval, durable memory, and time-aware records | Layer 5 Memory, Vector & Ledger Storage | A stored memory or ledger entry is not, by itself, proof of a claim. |
| Greenhouse | Growth, experimentation, creative work, and future capability development | Layer 3 Inference Engine & Acceleration; Layer 9 Automated Evals & Data Flywheel | Experiments and proposed capabilities must remain distinct from shipped and verified capabilities. |
| Workroom / control desk | Human-agent collaboration, tools, and bounded execution | Layer 1 Frontend Surface; Layer 2 Backend Spine; Layer 4 Sandboxed Execution & Computer Use | Human authority and explicit authorization remain required; capability is not authority. |
| Water channels and reservoirs | Continuous flow of information, events, and state across the system | Layers 2, 5, 6, and 7 | Flow is a design metaphor, not proof of data lineage, freshness, or successful execution. |
| Stone foundation and lower chambers | Trust boundaries, provenance, safety, operational infrastructure, and cost controls | Layer 8 Trust, Safety & Provenance; Layer 10 Edge, Caching & FinOps Infrastructure | The foundation must fail closed when evidence, permissions, or dependencies are unavailable. |
| Whole building | One parent house with distinct but interoperable platform layers | All ten layers | Integration is demonstrated only where source, tests, runtime observations, and authorization support it. |

## Command Center translation

The illustration can guide a future Command Center layout:

1. **Identity / roof:** show the House and platform identity, current environment, and selected workspace.
2. **Core / orchestration:** show the active system state and the next authorized action, with its evidence.
3. **Rooms / capabilities:** represent the ten architecture layers as distinct domains rather than blending unrelated capabilities into one status.
4. **Channels / flow:** show only observed data paths, their source, freshness, and health.
5. **Foundation / trust:** keep permission state, verification, CI, provenance, and unresolved risks visible.
6. **Water / continuity:** show event and memory continuity only when timestamps and source lineage are available.

## Display and evidence rules

- Use the existing ten-layer names and evidence status vocabulary from `docs/AVRO-HOUSE-10-LAYER-ECOSYSTEM.md`.
- Distinguish **SUPPORTED**, **PROPOSED**, **UNKNOWN**, **BLOCKED**, and **FAILED** where the underlying source supports those states. Do not infer health from a decorative connection.
- Every live status should expose its source, observed timestamp, relevant commit or resource identifier, and a path to inspect the evidence.
- Missing or stale observations remain **UNKNOWN**; they must not be silently promoted to healthy.
- The House visual is an orientation model. It must not override product contracts, service boundaries, permission gates, or the existing brand charter.
- Preserve the distinction in the brand charter: AVRØ HOUSE is the parent creative and engineering studio identity; OCEANICOS is the platform identity; Ω∞v is the verification identity.

## Source alignment

- `docs/AVRO-HOUSE-10-LAYER-ECOSYSTEM.md` — canonical ten-layer technical specification.
- `docs/brand-house/CHARTER.md` — parent identity, brand hierarchy, visual principles, and governance.
- `docs/BRAND.md` — canonical product-facing brand system.
- `apps/web/src/tokens.css` — product UI design tokens.

## Implementation boundary

This document records the architectural interpretation of the supplied cutaway image. It does not modify runtime behavior, claim that the image has been added to the web asset bundle, or mark any new capability as implemented. A later UI change should introduce the actual visual asset through the repository's approved binary-asset workflow, then connect each displayed status to a tested, read-only evidence source.
