# Assignment 161 — Futura One UI portal, staged only

- **Branch:** `agent/grok/futura-one-ui-staged`
- **File:** `apps/web/src/components/FuturaOneUIPortal.tsx`
- **State:** `STAGED_ONLY`. The component is not mounted as the `:3000` landing page.
- **Held:** `/v1/taproot/ship` is not in the house, so the portal does not call it. Vectors do not talk to each other. No ledger write.
- **Not this pass:** mounting the portal in `App.tsx`, or adding `/v1/swarm/refract`.
- **Verification:** `node --test tests/futura-one-ui-portal.test.mjs`
