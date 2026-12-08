# Assignment 104 — Clear Remaining CodeQL Alerts & Install `delta-vro-house` Skill

- **Branch:** `agent/gemini/p10-clear-codeql-alerts-and-skills`
- **Scope:**
  - `apps/api/src/__tests__/documentation.test.ts`: escape all regex metacharacters in banner route checks (`js/incomplete-sanitization`, alert #1).
  - `packages/sandbox/src/index.ts`: replace `new Function` runtime compilation (`js/unsafe-code-construction`, alert #41) with deterministic AST expression evaluator `evaluateSafeExpression`.
  - `packages/mini/src/connector-observation-journal.ts`, `apps/api/src/composio-gateway.ts`, `apps/api/src/composio-gateway-route.ts`: normalize/allowlist fields before fd-based JSONL writes (`js/http-to-file-access`, alert #74).
  - `scripts/smoke-api.cjs` & `jest.setup.ts`: sanitize log strings against newline/control-char injection (`js/log-injection`, alerts #75 & #59) and scope hermetic `smokeSigningKey` via `randomBytes(32)`.
  - `apps/api/src/__tests__/api.state-attestation-tamper.test.ts`: decouple outbound `/attest/verify` test payload from `readFileSync` (`js/file-access-to-http`, alert #20).
  - `skills/delta-vro-house/SKILL.md`: install uploaded ΔVRØ House operational skill pack verbatim.
- **Verification Gate:** Recursive build, Jest API/sandbox unit tests, integration suites (`codeql-security-hardening`, `connector_observation`, `composio_gateway`, `smoke-api`), validators, and GitHub CodeQL PR scan.
