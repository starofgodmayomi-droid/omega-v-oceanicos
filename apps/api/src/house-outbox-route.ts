/**
 * POST /v1/oceanicos/outbox/guard — ∆VRØ HOUSE async outbox guard, fail closed.
 *
 * Runs the pure guard `processAsyncOutboxBatch` over caller-supplied items.
 * It only decides which items may leave the house; it never sends, retries,
 * or mutates an item, and `execution` is always NOT_EXECUTED.
 */
import type { FastifyInstance } from 'fastify';
import { processAsyncOutboxBatch } from '@omega-v/worker';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

const MAX_ITEMS = 256;

export function registerHouseOutboxRoute(fastify: FastifyInstance, jsonError: JsonError): void {
  fastify.post('/v1/oceanicos/outbox/guard', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const items = body.items;
    if (!Array.isArray(items)) {
      return jsonError(reply, 400, 'INVALID', {
        issues: [{ code: 'INVALID_INPUT', field: 'items', message: 'items must be an array' }],
      });
    }
    if (items.length > MAX_ITEMS) {
      return jsonError(reply, 400, 'INVALID', {
        issues: [{ code: 'BODY_OVER_CAPACITY', field: 'items', message: `at most ${MAX_ITEMS} items can be guarded in one batch` }],
      });
    }
    const result = processAsyncOutboxBatch(items);
    return {
      success: true,
      status: 'GUARDED',
      decisions: result.decisions,
      accepted: result.accepted.length,
      rejected: result.rejected,
      execution: result.execution,
      evidenceBoundary: 'The guard only decides which outbox items may leave the house. It never sends, retries, or mutates an item; accepted items were not sent.',
    };
  });
}
