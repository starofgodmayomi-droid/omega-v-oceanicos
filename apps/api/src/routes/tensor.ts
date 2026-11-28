import type { FastifyInstance } from 'fastify';
import { createTensorDav, isTensorDavSize, DavAttestationUnavailable, DavDivergenceError, verifyAndAttestDav } from '@oceanicos/verification';

export interface TensorRouteOptions {
  readonly companionUrl?: string;
  readonly companionFetch?: typeof fetch;
  readonly signingKey?: string;
}

export function registerTensorDavRoutes(fastify: FastifyInstance, options: TensorRouteOptions = {}): void {
  const companionUrl = (options.companionUrl ?? process.env.OMEGA_COMPANION_URL ?? 'http://127.0.0.1:8088').replace(/\/$/, '');
  const companionFetch = options.companionFetch ?? fetch;
  const signingKey = options.signingKey ?? process.env.OMEGA_SIGNING_KEY;

  const handler = async (
    request: { params: { size: string } },
    reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  ) => {
    if (!/^(4|6|8)$/.test(request.params.size)) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        error: 'UNKNOWN_TENSOR_SIZE',
        allowedSizes: [4, 6, 8],
      });
    }
    const size = Number(request.params.size);
    if (!isTensorDavSize(size)) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        error: 'UNKNOWN_TENSOR_SIZE',
        allowedSizes: [4, 6, 8],
      });
    }

    let upstream: Response;
    try {
      upstream = await companionFetch(`${companionUrl}/tensor/${size}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(4_000),
      });
    } catch {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'COMPANION_OFFLINE',
      });
    }

    if (upstream.status === 422) {
      return reply.status(422).send({
        success: false,
        status: 'DIVERGENT',
        error: 'TENSOR_CHECKSUM_DIVERGENCE',
      });
    }
    if (!upstream.ok) {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'COMPANION_OFFLINE',
        upstreamStatus: upstream.status,
      });
    }

    let payload: unknown;
    try {
      payload = await upstream.json();
    } catch {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'COMPANION_RESPONSE_NOT_JSON',
      });
    }

    const values = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as { values?: unknown }).values
      : undefined;

    try {
      const receipt = verifyAndAttestDav({ n: size, values, signingKey });
      const verified = createTensorDav(size);
      if (verified.status !== 'VERIFIED') {
        return reply.status(422).send({
          success: false,
          status: 'DIVERGENT',
          error: 'TENSOR_INVARIANT_DIVERGENCE',
          issues: verified.issues,
        });
      }
      return reply.status(200).send({
        success: true,
        status: 'VERIFIED',
        ...verified.payload,
        sha256: receipt.hash,
        receipt,
        ledgerAppend: 'NOT_EXECUTED',
      });
    } catch (error) {
      if (error instanceof DavDivergenceError) {
        return reply.status(422).send({
          success: false,
          status: 'DIVERGENT',
          error: 'TENSOR_CHECKSUM_DIVERGENCE',
          expected: error.expected,
          observed: error.observed,
        });
      }
      if (error instanceof DavAttestationUnavailable) {
        return reply.status(503).send({
          success: false,
          status: 'UNKNOWN',
          error: error.message,
        });
      }
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'TENSOR_ATTESTATION_UNAVAILABLE',
      });
    }
  };

  fastify.get<{ Params: { size: string } }>('/tensor/:size', handler);
  fastify.get<{ Params: { size: string } }>('/api/tensor/:size', handler);
}
