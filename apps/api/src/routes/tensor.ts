import type { FastifyInstance } from 'fastify';
import { createTensorDav, isTensorDavSize, DavAttestationUnavailable, DavDivergenceError, verifyAndAttestDav } from '@oceanicos/verification';

export interface TensorRouteOptions {
  readonly companionUrl?: string;
  readonly companionFetch?: typeof fetch;
  readonly signingKey?: string;
}

interface ExportReply {
  header(name: string, value: string): ExportReply;
  status(code: number): { send(body: unknown): unknown };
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

  const exportHandler = async (
    request: { params: { size: string }; query?: { format?: string } },
    reply: ExportReply,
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
    const result = createTensorDav(size);
    if (result.status !== 'VERIFIED') {
      return reply.status(422).send({
        success: false,
        status: 'DIVERGENT',
        error: 'TENSOR_INVARIANT_DIVERGENCE',
        issues: result.issues,
      });
    }
    const format = String(request.query?.format ?? 'json').toLowerCase();
    if (format === 'csv') {
      const header = `# DAV Tensor N=${size} | Checksum=${result.payload.invariants.checksum} | SHA256=${result.sha256}`;
      const rows = result.payload.values.map((row: number[]) => row.join(','));
      return reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', `attachment; filename="dav-tensor-n${size}.csv"`)
        .status(200)
        .send([header, ...rows].join('\n'));
    }
    return reply
      .header('content-type', 'application/json; charset=utf-8')
      .header('content-disposition', `attachment; filename="dav-tensor-n${size}.json"`)
      .status(200)
      .send({
        success: true,
        status: 'VERIFIED',
        exportedAt: new Date().toISOString(),
        formula: 'T[i,j,k,l] = i+j+k+l',
        expectedChecksumFormula: '2N^4(N-1)',
        ...result.payload,
        sha256: result.sha256,
      });
  };

  fastify.get<{ Params: { size: string }; Querystring: { format?: string } }>('/tensor/:size/export', exportHandler);
  fastify.get<{ Params: { size: string }; Querystring: { format?: string } }>('/api/tensor/:size/export', exportHandler);
}
