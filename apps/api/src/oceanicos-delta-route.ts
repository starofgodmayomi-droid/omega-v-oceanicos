/**
 * POST /v1/oceanicos/delta — ∆VRØ HOUSE delta gate, fail closed.
 *
 * Runs the taproot kernel loop (Observe → Verify → Authorize → Execute →
 * Remember) over a caller-supplied DeltaEnvelope. Nothing is executed and
 * nothing is remembered here: the endpoint only answers with the verdict.
 *
 *   VERIFIED     → 200
 *   DIVERGENT    → 422
 *   UNKNOWN      → 503
 *   NOT_EXECUTED → 403
 */
import type { FastifyInstance } from 'fastify';
import { runTaprootCycle } from '@oceanicos/mini';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

export function registerOceanicosDeltaRoute(fastify: FastifyInstance, jsonError: JsonError): void {
  fastify.post('/v1/oceanicos/delta', async (request, reply) => {
    const result = runTaprootCycle(request.body);
    const details = {
      status: result.status,
      halt: result.halt,
      reason: result.reason,
      steps: result.steps,
      evidenceHash: result.evidenceHash,
      execution: result.execution,
      remembered: result.remembered,
      ledgerMutation: false,
    };

    if (result.status === 'VERIFIED') {
      return reply.status(200).send({ success: true, ...details });
    }
    if (result.status === 'DIVERGENT') {
      return jsonError(reply, 422, 'DIVERGENT', details);
    }
    if (result.status === 'UNKNOWN') {
      return jsonError(reply, 503, 'UNKNOWN', details);
    }
    return jsonError(reply, 403, 'NOT_EXECUTED', details);
  });
}
