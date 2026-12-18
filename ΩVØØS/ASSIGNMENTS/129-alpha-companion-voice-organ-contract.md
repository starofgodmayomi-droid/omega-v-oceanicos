# Assignment 129-alpha: Companion Voice Organ Contract & Audio-to-Claim Parity

- **Branch:** `agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui`
- **Status:** `IN_PROGRESS`

## Problem Observed
1. `companion/python/main.py` (`:8088`) ignores query parameters and request payloads on `/voice/synthesize` and `/api/voice/synthesize`, always returning `432 Hz / Soul AI` PCM WAV bytes even when higher organs (`Truth Weaver` @ `528 Hz`, `The General` @ `639 Hz`, `Human Root` @ `741 Hz`) are requested.
2. `apps/api/src/presence-bridge-route.ts` (`/v1/presence/voice-synth`, `/v1/presence/continuum-run`) and `apps/api/src/reality-tools-route.ts` (`/v1/companion/synthesize`) neither forward `?organ=...&frequencyHz=...` to `:8088` nor verify returned organ/frequency identity against the requested organ, and `/v1/presence/voice-synth` always returned `status: "VERIFIED"` even when `:8088` was offline (`WEB_AUDIO_SYNTH_FALLBACK`).
3. `companion/python/test_oceanicos_companion.py` covers `oceanicos_companion.py` only, with no unit tests for `companion/python/main.py`.

## Bounded Scope
1. Parameterize & validate `organ` and `frequencyHz` (`110..963 Hz`, non-empty `<= 64` chars, fail-closed HTTP `400` on invalid input) uniformly across GET query strings and POST JSON bodies for both ASGI and `CompanionHTTPHandler` in `companion/python/main.py`.
2. Add shared `fetchVerifiedCompanionVoice(...)` in `apps/api/src/presence-bridge-route.ts` (reused by `voice-synth`, `continuum-run`, and `reality-tools-route.ts`'s `POST /v1/companion/synthesize`) that forwards `?organ=...&frequencyHz=...`, rejects organ/frequency mismatches, and marks offline/fallback responses `UNKNOWN` rather than `VERIFIED`.
3. Add WAV pitch + HTTP/ASGI/parameter unit tests in `companion/python/test_oceanicos_companion.py`, update `PresenceBridgeModal.tsx` to preserve explicit `UNKNOWN` visibility, and expand `tests/integration/presence-bridge.integration.test.ts` + DOM coverage.
4. Append Receipt `#188` to `kai_ledger.json`, run all build/typecheck/unit/integration/contract checks, restart `:8088` and `:5000`, and verify live 5-port organ synthesis parity.
