# ETE Generational House

**Status:** Architectural specification + Slices 1–7 implemented across `@oceanicos/mini`, `prisma/ete-house.prisma`, and `EteConsentStore` (`GET /v1/house/ete`, consents, Sanctuary no-egress, read-only resource visibility, human-approved action governance with fail-closed `NOT_EXECUTED` physical boundary, opt-in attributed correctable generational memory, and consent-gated Macro–Micro Civic Outbox Bridge with `transport: 'NONE'`). Household physical sensors, autonomous hardware actuation, verified truth status on subjective memories, external network civic dispatch, and runtime worker instances remain `UNKNOWN` / `NOT_EXECUTED` unless independently observed and verified.
**Parent:** ΔVRØ House / OceanicOS.

## Purpose

ETE Generational House expresses the household-scale meaning of the wider House: sustain life, learn across generations, protect dignity, and remain connected without surrendering privacy or human authority. It is a bounded sanctuary inside the existing House architecture, not a second platform, competing constitution, autonomous authority, family registry, or claim that software is conscious.

The parent constitution remains authoritative. This specification specializes its evidence-first, consent-first principles for household and generational continuity.

## One House, two scales

### Macro: Body / Spirit / Soul

| Dimension | Scope | Decision test |
|---|---|---|
| **Body** | Physical and ecological conditions: water, air, energy, food, housing, mobility, materials, infrastructure, nature. | Is the condition observed? Is the change safe, reversible, and authorized? |
| **Spirit** | Digital, cognitive, informational, educational, and governance systems: tools, records, communication, learning, coordination. | What data/system is involved? Who may access or act? Can the result be verified? |
| **Soul** | Human dignity, belonging, culture, relationships, meaning, wellbeing, care, and intergenerational connection. | Who is affected? Is participation voluntary? Are dignity and choice protected? |

Assess all three together for consequential changes. Technical success is not automatically human or ecological success.

### Micro: ETE household organs

| Symbol | Organ | Meaning | Design direction |
|---|---|---|---|
| 💧 | **Flow** | Water, air, energy, nutrition, sustenance, emotional climate, daily life. | Make essential resources legible; never claim unobserved measurements. |
| ∆ | **Delta** | Learning, adaptation, generational evolution, skills, wisdom transfer. | Support voluntary learning, reflection, and intergenerational teaching. |
| V | **Vitality** | Environment, rest, sleep rhythms, movement, nourishment, care, daily momentum. | Offer user-controlled routines and records; do not diagnose or infer health. |
| R | **Resonance** | Family stories, oral traditions, cultural memory, values, relationships. | Store stories only with contributor consent, attribution, context, and correction/deletion paths. |
| Ø | **Origin** | Privacy, stillness, sanctuary, personal boundaries, freedom from noise. | Privacy by default; minimize collection; provide no-egress/offline mode only when implemented and tested. |

The organs are complementary, not hierarchical. Flow and connectivity must never silently erode Origin.

## Macro–micro bridge

The House may coordinate with approved community, city, educational, environmental, or public-infrastructure resources when there is a clear benefit and an authorized exchange. The bridge must state the need, affected people/devices/data, purpose, recipient, retention, and revocation path; obtain relevant consent; minimize outbound data; observe the result; and disconnect when permission expires or is withdrawn. External networks gain no automatic right to household records. Family lineage creates no obligation to publish private information.

## Consent, privacy, and generational safeguards

- Participation is opt-in, purpose-bound, and revocable. One household member cannot automatically consent for every other adult or child.
- Use role- and scope-specific permissions; access to one activity is not access to the whole household.
- Minimize collection; prefer local-first storage and offline sanctuary functions where feasible.
- Do not scrape genealogy or infer ancestry, family relationships, emotion, mental state, diagnosis, belief, vulnerability, or relationship quality as fact.
- Attribute user-supplied stories and claims to their contributors; do not convert inference or remembered statements into verified truth.
- No advertising, unrelated profiling, hidden scoring, or model training from household data by default.
- Define access, export, correction, retention, deletion, and audit rules. Preserve necessary provenance without retaining unnecessary sensitive content.
- Apply age-appropriate safeguards and minimal collection to children’s information; never use it to manipulate or rank children.
- Sanctuary mode must block routine external sync when enabled. Any emergency exception must be household-configured, visible, narrow, and auditable.
- “Private”, “offline”, “secure”, and “deleted” are implementation claims requiring evidence, not guarantees created by this document.

## Physical-world safety

This specification does not authorize autonomous control of water, energy, locks, appliances, medical devices, transport, or other physical systems. Each future integration requires a named supported device/service, documented capability, explicit least-privilege authorization, current telemetry, safe failure behaviour, manual override, recovery path, hazard-appropriate limits, and independent testing. Human approval remains required for consequential or safety-critical changes. A simulation, model output, or proposed command is not proof of physical action.

## Lifecycle and evidence contract

```text
OBSERVE → VERIFY → CONSENT → ACT → OBSERVE RESULT
        → RECONCILE → REMEMBER WITH PROVENANCE → LEARN
        → NEXT FINITE, AUTHORIZED STEP
```

For consequential transitions, record only what is necessary: intended outcome and scope; evidence source and time; inference versus observation; authorizing person, permission and expiry; action attempted and actual result; verification, divergence and unknowns; retention and correction/deletion route.

An authorization is not execution. Execution is not verification. A missing observation is not success. Missing evidence remains `UNKNOWN`; conflicting observation remains `DIVERGENT`.

## Shared House equation

```text
HOUSE CHANGE =
  HUMAN INTENT
  + BODY / SPIRIT / SOUL IMPACT
  + FLOW / DELTA / VITALITY / RESONANCE / ORIGIN BALANCE
  + EVIDENCE + CONSENT / AUTHORITY
  + BOUNDED ACTION + OBSERVATION
  + RECONCILIATION + PROVENANCE
```

Admit a consequential change only when purpose, scope, authority, risks, data boundary, observation path, and recovery path are clear. Otherwise defer and preserve `UNKNOWN`.

## Repository integration and implementation slices

This is the canonical ETE household specification under the existing OceanicOS constitution. Existing House navigation, policy, memory, and runtime components should consume it through their established contracts; do not create a disconnected dashboard.

The repository’s parent constitutional model is the governing design reference. This document records intent alongside Slice 1–7 contract, persistence, and workbench UI bindings (`packages/mini/src/ete-house.ts`, `apps/api/src/ete-consent-store.ts`, `apps/api/src/ete-house-route.ts`, `apps/web/src/EteHousePanel.tsx`, `apps/web/src/components/EteHouseWorkbench.tsx`); it does not prove physical household sensor calibration, physical hardware actuation, verified objective truth on family memories, or live external civic dispatch.

Finite implementation sequence:
1. Documentation traceability, `@oceanicos/mini` typed ETE/14D/Sanctuary/worker-map evaluators (`ete-house.ts`), and read-only `GET /v1/house/ete` House contract folding (`execution: 'NOT_EXECUTED'`, `ledgerMutation: false`, `householdTelemetry: 'UNKNOWN'`). **[Implemented — Slice 1]**
2. Consent/data persistence model (`EteConsentStore`, `/v1/house/ete/consents*`, `POST /v1/house/ete/evaluate`): roles, scopes, self-consent & youth safeguards, revocation, retention, export, metadata-tombstone deletion, and tests. **[Implemented — Slice 2]**
3. Sanctuary boundary enforcement across outbound network routes (`composio-gateway`, `connector-github-live`, `reality-browser-public-web`, `external-llm-egress`), `GET|POST /v1/house/ete/sanctuary`, `GET /v1/house/async` integration, and end-to-end no-egress tests. **[Implemented — Slice 3]**
4. Read-only resource visibility (`evaluateEteResourceVisibility` for `flow` & `vitality`, `/v1/house/ete/resources*`, `POST /v1/house/soul/preflight`) using named authorized sources, freshness (`FRESH`/`STALE`/`UNKNOWN`), conflict detection (`DIVERGENT`), and uncertainty. **[Implemented — Slice 4]**
5. Human-approved actions (`evaluateEteActionSafety`, `/v1/house/ete/actions*`, explicit approval separation, D13 SOUL gate, hazard bounds, dry-run/safe-fail fault isolation, manual override, verified recovery, and fail-closed `NOT_EXECUTED` physical hardware boundary) after safety, override, audit, and recovery tests. **[Implemented — Slice 5]**
6. Opt-in, attributed, correctable generational memory (`evaluateEteGenerationalMemory`, `/v1/house/ete/memories*`, contributor attribution, cultural context, versioned correction revisions, withdrawal, export, youth safeguards, non-fact epistemic status `CONTRIBUTOR_ATTRIBUTED_UNVERIFIED`, and tombstone erasure) only after privacy lifecycle controls pass. **[Implemented — Slice 6]**
7. Macro–Micro Civic Outbox Bridge & Prisma Schema Parity (`evaluateEteCivicBridge`, `/v1/house/ete/bridge*`, `prisma/ete-house.prisma`, disclosed need/affectedScope/purpose/recipient/retention/revocationPath, data minimization, refusal of raw `Origin`/memory leakage, D13 SOUL + Sanctuary gating with `transport: 'NONE'`, observed result reconciliation, and automatic disconnect on consent revocation/expiry). **[Implemented — Slice 7]**

For every slice: inspect → distinguish → implement → test → observe → reconcile → report → choose the next finite step.

## Non-goals and constitutional summary

ETE is not a surveillance system, genealogy scraper, family ranking engine, automated therapist, medical diagnostic service, legal identity authority, or unrestricted home-automation agent. It does not claim software has a soul or that one person can surrender another person’s privacy.

**Build a household that can learn without being watched, remember without pretending memory is truth, connect without losing its sanctuary, and evolve without sacrificing dignity.** 💧∆ V R Ø


## 11. Fourteen semantic coordinates and the civic-family bridge

The wider OCEANICOS 14D model is the shared coordinate vocabulary for entities, events, decisions, capabilities, and outcomes. These are **semantic dimensions**, not fourteen physical dimensions or a new runtime schema. Reuse the existing 14D contract; do not create a competing coordinate system. Missing values remain `UNKNOWN`, not applicable, conflicting, or time-bounded as appropriate.

| 14D coordinate | Meaning | ETE House connection |
|---|---|---|
| X — Structure | What exists and where | Body / Origin: household, place, resources, and bounded system components |
| Y — Flow | What moves through the system | 💧 Flow: resources, communication, and daily transitions |
| Z — Verification | What evidence supports a claim | Ω∞v cross-cutting: observed facts, evidence scope, and uncertainty |
| T — Continuity | When state changed | R Resonance + ∆ Delta: lineage, history, learning, and versioned change |
| A — Authority | Who may do what | Ø Origin: consent, identity, permission, expiry, and revocation |
| P — Policy | What constraints govern action | Ø Origin + House governance: privacy, safety, and stop conditions |
| R — Relationships | How entities connect | R Resonance: family, community, culture, and provenance-bearing edges |
| I — Intelligence | What was reasoned or proposed | Spirit + ∆ Delta: hypotheses, plans, learning, and explicit uncertainty |
| V — Value | What outcome matters and was measured | Body + Soul: beneficiary, baseline, actual outcome, and cost |
| ∆ — Adaptation | What controlled change comes next | ∆ Delta: finite, reversible evolution |
| ID — Identity | Which actor or resource this is | Ø Origin: verified identity and ownership boundaries |
| C — Communication | How meaning is transferred | 💧 Flow + R Resonance: messages, protocols, and shared understanding |
| H — Resilience | How failure and recovery work | V Vitality + Body: safe failure, manual override, recovery, and continuity |
| E — Emergence | What composition creates | Whole House: admit only after evaluation and evidence, never by metaphor alone |

### Civic-family principle

The family-to-city idea is represented through existing coordinates, not an extra axis: **R Relationships** links household, neighbours, community, and city; **Y Flow** describes consented movement of resources and support; **V Value** asks whether the exchange produces a real shared benefit. The household remains a sanctuary inside that larger network. A city may become more connected through mutual care and goodness, but civic connectivity does not grant access to private household records or override a person's consent.

### Agent ecology: map existing workers, do not invent autonomous agents

The repository's registered worker descriptors remain the executable role inventory. The following is a responsibility map across the 14D coordinates, not a claim that each worker is a separately running agent or that all have active leases.

| Registered worker | Primary dimensions | Bounded responsibility | Boundary |
|---|---|---|---|
| observer | X, Y, Z, T | Normalize supplied observations and preserve their source/time | Supplied observations do not prove external reality |
| researcher | X, Z, R | Collect cited repository/document evidence and lineage | Cannot authorize actions |
| planner | I, ∆, V, P | Produce bounded declarative plans and identify expected outcomes | Plans contain no executable code |
| tester | Z, H, ∆ | Run allowlisted repository tests/builds and report results | Local-mutating; human approval required |
| security-reviewer | A, P, Z, H | Review proposed commands, diffs, and trust boundaries | Review is not authorization |
| governance-reviewer | A, P, R | Preserve dissent, policy concerns, and affected-party boundaries | Cannot approve its own proposal |
| mirror | X, T, R, Z | Reflect repository state and change surfaces into bounded evidence | Does not mutate repository or claim runtime truth |
| repo-builder | Y, ∆, H | Prepare allowlisted repository changes | Human approval required; no arbitrary shell, credentials, deployment, or self-authorization |
| repo-verifier | Z, T, H | Verify repository evidence and reconcile proposed versus observed state | No authorization or merge authority |

Notion's Receive / Reflect / Return workflow labels may inform intake, prioritization, and artifact delivery, but they are not additional executable workers unless registered, versioned, permissioned, and observed in the repository. Human Root remains the authority for consequential decisions.

### Evidence rule for the House mirror

A worker definition is not a worker instance; a worker instance is not an active lease; a lease is not completed work; completed work is not verified outcome. The House mirror must display each state separately and preserve `UNKNOWN` when its source is unavailable.
