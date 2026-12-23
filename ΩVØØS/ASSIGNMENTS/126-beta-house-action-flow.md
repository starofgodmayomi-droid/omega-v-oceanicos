# Assignment 126 — House action law beside the single body

- **Branch:** `agent/grok/house-action-flow`
- **Scope:** `GET /v1/house/body` now carries the 24-cell action matrix. Zero cells are verified before a witness. External work stays `NOT_EXECUTED`. The 8-limb 4⁴ projection is unchanged. The read does not write the ledger.
- **Surfaces:** `apps/api/src/flow-matrix.ts`, `foldSingleHouseBody`, Presence strip when `flow` is present, `oceanicos house --body`.
- **Not done:** no engine call, no spend, no deploy, no upgrade execution.
