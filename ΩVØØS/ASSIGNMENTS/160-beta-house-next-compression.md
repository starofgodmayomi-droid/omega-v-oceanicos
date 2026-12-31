# Assignment 160 — Ask the house what to compress next

- **Branch:** `agent/grok/house-next-compression`
- **Answer:** Water and oil are already one local digest. The next fold is `none` / `NOT_EXECUTED`.
- **Held out:** money into that pair, a single basin, and broker orders.
- **Surface:** `GET /v1/okun/state` now includes `nextCompression`. The read does not start a fold.
- **Verification:** `node --experimental-strip-types --test tests/house-next-compression.test.mjs`
