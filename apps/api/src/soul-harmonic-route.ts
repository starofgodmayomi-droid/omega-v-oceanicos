import type { FastifyInstance } from 'fastify';
import type { EteConsentStore } from './ete-consent-store.js';
import {
  soulHarmonicGate,
  type HarmonicPreflightInput,
} from './harmonic-preflight.js';

function optionalBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function optionalUnit(value: unknown): number | null {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value >= 0
    && value <= 1
    ? value
    : null;
}

export function registerSoulHarmonicRoute(
  fastify: FastifyInstance,
  consentStore?: EteConsentStore,
): void {
  const preflightHandler = async (request: any, reply: any) => {
    const body = request.body && typeof request.body === 'object'
      && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};

    const actionId = typeof body.actionId === 'string' && body.actionId.trim()
      ? body.actionId.trim()
      : '';
    if (!actionId) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        reasons: ['ACTION_ID_REQUIRED'],
      });
    }

    let consentVerified = optionalBoolean(body.humanConsentVerified);
    const consentId = typeof body.consentId === 'string' ? body.consentId.trim() : '';
    if (consentId && consentStore) {
      const stored = consentStore.getById(consentId);
      if (!stored || stored.status !== 'ACTIVE' || stored.optIn !== true) {
        consentVerified = false;
      } else if (consentVerified === null) {
        consentVerified = true;
      }
    }

    const input: HarmonicPreflightInput = {
      actionId,
      humanAuthorityVerified: optionalBoolean(body.humanAuthorityVerified),
      humanConsentVerified: consentVerified,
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
    if (result.status === 'UNKNOWN' && !result.reasons.includes('CALLER_DECLARED_NOT_SOUL_EVIDENCE')) {
      return reply.status(503).send({ success: false, ...result });
    }
    if (result.status === 'NOT_EXECUTED') {
      return reply.status(200).send({ success: true, ...result });
    }
    return reply.status(200).send({ success: true, ...result });
  };

  for (const path of ['/v1/house/soul/preflight', '/api/v1/house/soul/preflight']) {
    fastify.post(path, preflightHandler);
  }
}
