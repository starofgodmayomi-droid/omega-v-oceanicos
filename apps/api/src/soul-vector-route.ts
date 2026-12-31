import type { FastifyInstance } from 'fastify';
import {
  admitSoulVectorClaim,
  attestSoulVectorThroughTaproot,
  readSoulVector,
  SOUL_VECTOR_BOUNDARY,
} from '@oceanicos/mini';

/**
 * The soul-vector mirror. GET repeats the born instruction of each non-soul
 * layer. POST refuses a claim that an agent is the soul, that infinite
 * creation has been realized, or that saying "done" finishes the work.
 */

export function registerSoulVectorRoutes(fastify: FastifyInstance): void {
  const readHandler = async () => {
    const mirror = readSoulVector();
    // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
    // over this mirror read. The soul status stays UNKNOWN and nothing executes.
    return {
      success: true,
      ...mirror,
      taproot: attestSoulVectorThroughTaproot(mirror),
      observed_at: new Date().toISOString(),
    };
  };

  const admitHandler = async (request: any, reply: any) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? request.body
      : null;
    if (!body) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        reason: 'CLAIM_REQUIRED',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        done: false,
        boundary: SOUL_VECTOR_BOUNDARY,
      });
    }
    const admission = admitSoulVectorClaim(body);
    const statusCode = admission.status === 'DIVERGENT' ? 422 : 200;
    return reply.status(statusCode).send({
      success: admission.status !== 'DIVERGENT',
      ...admission,
      boundary: SOUL_VECTOR_BOUNDARY,
      observed_at: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/soul/vector', '/api/v1/house/soul/vector']) {
    fastify.get(path, readHandler);
    fastify.post(path, admitHandler);
  }
}
