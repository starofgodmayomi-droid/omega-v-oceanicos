# Assignment 159 — Attest the cent-flow source through the taproot kernel

- **Branch:** `agent/grok/taproot-deltavro-cent-flow`
- **Scope:** `GET /v1/taproot/cent-flow` reads the admitted expert and runs the existing taproot loop. `VERIFIED` means the file digest matches the observation record and the kernel sentence recomputes.
- **Unchanged:** `orderExecution`, `mt5Compile`, and `execution` stay `NOT_EXECUTED`. No broker is attached.
- **Verification:** `node --experimental-strip-types --test tests/taproot-cent-flow-kernel.test.mjs tests/taproot-delta-vro-cent-flow.test.mjs`
