# Assignment 103 — Resolve 4 High-Severity CodeQL Security Alerts on `main`

- **Branch:** `agent/gemini/p10-codeql-security-hardening`
- **Scope:**
  - `packages/compiler/src/index.ts`: replace backtracking logical/binary regexes (`js/polynomial-redos`) with strict linear parsers.
  - `packages/security/src/index.ts`: replace single-pass script tag regex (`js/bad-tag-filter`, `js/incomplete-multi-character-sanitization`) with iterative tag removal and angle-bracket stripping.
  - `packages/vaas/src/index.ts`: switch `hashKey` from unsalted SHA-256 (`js/insufficient-password-hash`) to `crypto.scryptSync`.
  - `packages/mini/src/ecosystem-body-equation.ts`: switch `statSync` + `readFileSync` (`js/file-system-race`) to descriptor-based `openSync` + `fstatSync` + `readSync` + `closeSync`.
  - `tests/integration/codeql-security-hardening.integration.test.ts`: regression tests for all hardened modules.
- **Verification Gate:** Monorepo build, typecheck, `codeql-security-hardening`, `evolve-recompile`, `ecosystem-body-equation`, `fullstack_e2e`, `ONE_FILE_OS.test.js`, validators, and GitHub CodeQL CI scan.

