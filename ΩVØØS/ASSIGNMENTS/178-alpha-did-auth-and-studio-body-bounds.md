# Order 178 — Alpha Domain: DID Auth Crypto & Studio Synthesis Bounds

- **Domain:** `alpha`
- **Branch:** `agent/antigravity/house-pc-install-rag-taproot-wave`
- **Receipt:** `#257` (`kai_ledger.json`)
- **Doctrine:** `ATTEST, DON'T ASSERT` — identity creation, token verification, and synthesis intake fail closed without silent fallbacks.

## Problem Fixed
1. In `@omega-v/auth` (`packages/auth/src/index.ts`), `createIdentity` allowed overwriting already-registered DIDs including `did:omega:system:root`; `verifyToken` checked `exp` (`Date.now() > payload.exp`, where missing/`NaN` `exp` evaluated `false`) and identity state before signature authentication and used non-constant-time `!==`; `issueToken` and `rotateSecret` also used non-constant-time comparisons and did not validate `expiresInMs` finiteness or non-empty claims.
2. In `POST /v1/studio/synthesize` (`apps/api/src/studio-route.ts`), malformed arrays, non-string prompts, empty prompts, and malformed `organ` inputs silently fell back to `'DAV Tensor N=8 Invariant Matrix'` / `'Soul AI'` and returned `200 VERIFIED`.

## Changes Implemented
1. `packages/auth/src/index.ts` & `packages/auth/src/__tests__/auth.test.ts`:
   - Enforced `timingSafeHexEqual` (strict 64-hex check + `crypto.timingSafeEqual`) across `issueToken`, `verifyToken`, and `rotateSecret`, and trimmed-length >= 32 `masterSecret`.
   - Blocked overwriting existing DIDs in `createIdentity`, validated `DIDSubjectType` and `DIDCapability[]`, rejected blank `customSecret`/`explicitDid`, authenticated token claims (`sub`, `iss === 'omega-v-auth'`, finite `iat`/`exp`, `nonce`, `capabilities[]`) and cryptographic signatures before checking revocation/expiration, and rejected `NaN`/`Infinity` `expiresInMs`.
2. `apps/api/src/studio-route.ts` & `apps/api/src/__tests__/studio-route-bounds.test.mts`:
   - Required plain object JSON bodies (`400 INVALID_STUDIO_BODY`), non-empty string `prompt` (`400 INVALID_STUDIO_PROMPT`), and valid optional string `organ` (`400 INVALID_STUDIO_ORGAN`).

## Verification Scope
- `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm --filter @omega-v/auth test`, `pnpm --filter @omega-v/gateway test`, `pnpm --filter @omega-v/webhook test`, extra Node suites (Orders 171–178), extra DOM suites, `validate-ecosystem-compressed.mjs`, `validate:skills`, `validate:docs`, `validate:ci`, `flow:water`, `compress:repo`, markdown link check, `pnpm validate:swarm`, `pnpm test:swarm-ledger`.
