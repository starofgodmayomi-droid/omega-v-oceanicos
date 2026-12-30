# Assignment 118 — Resolve CodeQL Alert #87 (`js/http-to-file-access`) in Connector Observation Spine

- **Branch:** `agent/antigravity/p15-codeql-alert-87-journal-hardening`
- **Scope:**
  - `packages/mini/src/github-public-repository.ts`: validate GitHub `full_name` against caller-pinned `${owner}/${repo}`, normalize HTTP status as bounded integer, and avoid persisting raw network error strings.
  - `apps/api/src/composio-gateway.ts` & `apps/api/src/composio-gateway-route.ts`: normalize Composio HTTP status numerically and keep remote response digests out of persisted journal error strings while still returning `evidenceHash` in the HTTP response.
  - `packages/mini/src/connector-observation-journal.ts`: strengthen scalar sanitization/canonical serialization before fd-based JSONL writes (`alert #87`).
  - `tests/integration/codeql-security-hardening.integration.test.ts` & `tests/integration/connector_observation.integration.test.ts`: assert mismatched GitHub repo identity does not copy remote text into disk observation.
- **Verification Gate:** `pnpm build`, `pnpm --recursive run typecheck`, `codeql-security-hardening`, `connector_observation`, `composio-gateway`, `pnpm validate:swarm`, GitHub CodeQL scan (`0` open alerts), and live 5-port runtime checks.
