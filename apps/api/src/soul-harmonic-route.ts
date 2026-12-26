import type { FastifyInstance } from 'fastify';
import { soulHarmonicGate, type HarmonicPreflightInput } from './harmonic-preflight.js';

const optionalBoolean = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null;

const optionalUnit = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : null;

export function registerSoulHarmonicRoute(
  fastify: FastifyInstance,
  preHandler?: (request: any, reply: any) => void | Promise<void>,
): void {
  const handler = async (request: any, reply: any) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const actionId = typeof body.actionId === 'string' ? body.actionId.trim() : '';
    if (!actionId) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        reasons: ['ACTION_ID_REQUIRED'],
      });
    }
    const input: HarmonicPreflightInput = {
      actionId,
      humanAuthorityVerified: optionalBoolean(body.humanAuthorityVerified),
      humanConsentVerified: optionalBoolean(body.humanConsentVerified),
      bodyEvidenceObserved: optionalBoolean(body.bodyEvidenceObserved),
      spiritEvidenceObserved: optionalBoolean(body.spiritEvidenceObserved),
      soulEvidenceObserved: optionalBoolean(body.soulEvidenceObserved),
      presenceImpact: optionalUnit(body.presenceImpact),
      mentalWellbeingImpact: optionalUnit(body.mentalWellbeingImpact),
      culturalVitalityImpact: optionalUnit(body.culturalVitalityImpact),
      harmRisk: optionalUnit(body.harmRisk),
    };
    const result = soulHarmonicGate(input);
    if (result.status === 'DIVERGENT') {
      return reply.status(422).send({ success: false, ...result });
    }
    if (result.status === 'UNKNOWN') {
      return reply.status(503).send({ success: false, ...result });
    }
    return reply.status(200).send({ success: true, ...result });
  };
  fastify.post('/v1/house/soul/preflight', preHandler ? { preHandler } : {}, handler);
  fastify.post('/api/v1/house/soul/preflight', preHandler ? { preHandler } : {}, handler);
}
