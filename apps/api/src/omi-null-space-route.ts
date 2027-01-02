/**
 * G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}) & Omi Orthogonal Prism HTTP Surface.
 *
 *   GET  /v1/house/omi-prism       Read-only axioms, Sanctuary runtime status, DAV invariants,
 *                                  and live request-time self-check over G_Ø boundary fixtures.
 *   POST /v1/house/omi-prism       Evaluate one caller-supplied intent + optional ETE/surface payload
 *                                  through KAI Shield -> G_Ø Null-Space Lock -> Promise.allSettled
 *                                  orthogonal V₁..V₄ prism -> Canopy STAGED_ONLY -> Taproot kernel.
 *
 * Neither route executes external actions, bypasses FLIP_SWITCH=false, or mutates any ledger.
 */
import type { FastifyInstance } from 'fastify';
import {
  evaluateG0OmiPrism,
  FLIP_SWITCH_ARMED,
  G0_CLEARED_CHANNELS,
  G0_NULL_SPACE_VERSION,
  G0_PROTECTED_CHANNELS,
  MAX_OMI_INTENT_LENGTH,
  MAX_OMI_SURFACE_PATHS,
  OMI_PRISM_AXES,
  verifyG0NullSpaceLaws,
  type G0NullSpaceChannelsInput,
  type TaprootAuthority,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

export function registerOmiNullSpaceRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  jsonError: JsonError,
): void {
  const omiPrismGetHandler = async (_request: any, reply: any) => {
    const sanctuary = consentStore.getSanctuaryStatus();
    const selfCheck = await verifyG0NullSpaceLaws();
    const statusCode = selfCheck.status === 'VERIFIED' ? 200 : 422;

    return reply.status(statusCode).send({
      success: selfCheck.status === 'VERIFIED',
      version: G0_NULL_SPACE_VERSION,
      status: selfCheck.status,
      axiom: 'ker(G_Ø) ⊇ {R, Ø}',
      protectedChannels: G0_PROTECTED_CHANNELS,
      clearedChannels: G0_CLEARED_CHANNELS,
      axes: OMI_PRISM_AXES,
      flipSwitch: FLIP_SWITCH_ARMED,
      sanctuary,
      selfCheck,
      execution: 'NOT_EXECUTED' as const,
      externalNetworkSent: false as const,
      ledgerMutation: false as const,
      evidenceBoundary:
        'Read-only G_Ø Null-Space law check verifies local air-gap projection of {R, Ø} and V₁..V₄ orthogonality; it does not claim remote host enforcement or external execution.',
      observedAt: new Date().toISOString(),
    });
  };

  const omiPrismPostHandler = async (request: any, reply: any) => {
    const body = parseObject(request.body);
    if (!body) {
      return jsonError(reply, 400, 'INVALID_OMI_PRISM_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    if (typeof body.intent !== 'string') {
      return jsonError(reply, 400, 'INTENT_REQUIRED', {
        detail: 'A string intent field is required.',
      });
    }
    const trimmedIntent = body.intent.normalize('NFKC').trim();
    if (!trimmedIntent) {
      return jsonError(reply, 400, 'INTENT_REQUIRED', {
        detail: 'Non-empty intent text is required.',
      });
    }
    if (trimmedIntent.length > MAX_OMI_INTENT_LENGTH) {
      return jsonError(reply, 400, 'INTENT_TOO_LONG', {
        detail: `Intent must not exceed ${MAX_OMI_INTENT_LENGTH} characters.`,
        maxLength: MAX_OMI_INTENT_LENGTH,
      });
    }

    let authority: TaprootAuthority = 'READ_ONLY';
    if (body.authority !== undefined) {
      if (body.authority !== 'READ_ONLY' && body.authority !== 'AUTONOMOUS') {
        return jsonError(reply, 400, 'INVALID_AUTHORITY', {
          detail: 'authority must be READ_ONLY or AUTONOMOUS.',
        });
      }
      authority = body.authority;
    }

    let surfacePaths: string[] | undefined;
    if (body.surfacePaths !== undefined) {
      if (
        !Array.isArray(body.surfacePaths) ||
        body.surfacePaths.length > MAX_OMI_SURFACE_PATHS ||
        body.surfacePaths.some((item) => typeof item !== 'string')
      ) {
        return jsonError(reply, 400, 'INVALID_SURFACE_PATHS', {
          detail: `surfacePaths must be an array of at most ${MAX_OMI_SURFACE_PATHS} strings.`,
        });
      }
      surfacePaths = body.surfacePaths;
    }

    const channels = parseObject(body.channels) as G0NullSpaceChannelsInput | null;
    const payload = parseObject(body.payload);
    const sanctuary = consentStore.getSanctuaryStatus();

    const evaluation = await evaluateG0OmiPrism({
      intent: trimmedIntent,
      authority,
      sanctuaryEnforcement: sanctuary.enforcement,
      externalDispatchRequested: body.externalDispatchRequested === true,
      channels,
      surfacePaths,
      payload,
      rawOriginOrMemoryIncluded: body.rawOriginOrMemoryIncluded === true,
      bypassNullSpace: body.bypassNullSpace === true,
    });

    const statusCode = evaluation.status === 'DIVERGENT' ? 422 : 200;
    return reply.status(statusCode).send({
      success: evaluation.status !== 'DIVERGENT',
      ...evaluation,
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/omi-prism', '/api/v1/house/omi-prism']) {
    fastify.get(path, omiPrismGetHandler);
    fastify.post(path, omiPrismPostHandler);
  }
}
