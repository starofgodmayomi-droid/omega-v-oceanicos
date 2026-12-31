import type { FastifyInstance } from 'fastify';
import type { EteConsentStore } from './ete-consent-store.js';
import {
  soulHarmonicGate,
  type HarmonicPreflightInput,
} from './harmonic-preflight.js';
import { attestSoulTriadThroughTaproot, foldSoulTriad } from '@oceanicos/mini';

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
    // The gate's own three evidence legs are the Spirit ⊗ Body ⊗ Soul triad: the
    // response names which of the eight positions the caller occupies and attests
    // it. The gate's verdict and status code are unchanged by the record.
    const triad = {
      ...foldSoulTriad({
        spirit: input.spiritEvidenceObserved,
        body: input.bodyEvidenceObserved,
        soul: input.soulEvidenceObserved,
      }),
      taproot: attestSoulTriadThroughTaproot({
        spirit: input.spiritEvidenceObserved,
        body: input.bodyEvidenceObserved,
        soul: input.soulEvidenceObserved,
      }),
    };
    if (result.status === 'DIVERGENT') {
      return reply.status(422).send({ success: false, ...result, triad });
    }
    if (result.status === 'UNKNOWN' && !result.reasons.includes('CALLER_DECLARED_NOT_SOUL_EVIDENCE')) {
      return reply.status(503).send({ success: false, ...result, triad });
    }
    if (result.status === 'NOT_EXECUTED') {
      return reply.status(200).send({ success: true, ...result, triad });
    }
    return reply.status(200).send({ success: true, ...result, triad });
  };

  for (const path of ['/v1/house/soul/preflight', '/api/v1/house/soul/preflight']) {
    fastify.post(path, preflightHandler);
  }
}
