# Assignment 106 — Resolve Windows `release-bundle` Bash Path & Verify Skill Packs

- **Branch:** `agent/gemini/p10-windows-release-bundle-fix`
- **Scope:**
  - `tests/integration/release-bundle.integration.test.ts`: resolve Git Bash (`C:\Program Files\Git\bin\bash.exe` / `usr\bin\bash.exe`) when running on native Windows PowerShell without `bash` in default `PATH`.
  - `tests/integration/skill-install-contract.integration.test.ts`: verify installed `delta-vro-house` and `omega-full-stack-max` skill packs and `project-belville-app-contract.md` reference.
- **Verification Gate:** Full `47`-suite Node integration run (`265/265`), `pnpm test:web`, `pnpm --recursive run build`, `pnpm validate:skills`, `pnpm validate:docs`, `npm run validate:swarm`, `git diff --check`, and GitHub CI.
