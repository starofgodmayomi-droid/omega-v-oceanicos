import type { FastifyInstance } from 'fastify';
import type { LocalSenderbox } from '@oceanicos/mini';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

const DRAFT_FIELDS = new Set(['draftId', 'recipientLabel', 'subject', 'body', 'createdAt']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function registerLocalSenderboxRoutes(
  fastify: FastifyInstance,
  senderbox: LocalSenderbox,
  jsonError: JsonError,
): void {
  fastify.get('/v1/senderbox/drafts', async () => ({
    success: true,
    law: 'omega.local-senderbox.v1',
    transport: 'LOCAL_ONLY',
    delivery: 'NOT_EXECUTED',
    drafts: senderbox.listDrafts(),
    total: senderbox.listDrafts().length,
    capacity: 64,
    persistence: 'IN_MEMORY_ONLY',
  }));

  fastify.get('/v1/senderbox/drafts/:draftId', async (request: any, reply) => {
    const draftId = typeof request.params?.draftId === 'string' ? request.params.draftId : '';
    const draft = senderbox.getDraft(draftId);
    if (!draft) return jsonError(reply, 404, 'LOCAL_SENDERBOX_DRAFT_NOT_FOUND');
    return { success: true, draft };
  });

  fastify.get('/v1/senderbox/drafts/:draftId/delivery', async (request: any, reply) => {
    const draftId = typeof request.params?.draftId === 'string' ? request.params.draftId : '';
    if (!senderbox.getDraft(draftId)) return jsonError(reply, 404, 'LOCAL_SENDERBOX_DRAFT_NOT_FOUND');
    return { success: true, delivery: senderbox.deliveryStatus(draftId) };
  });

  fastify.post('/v1/senderbox/drafts', async (request: any, reply) => {
    if (!isRecord(request.body) || Object.keys(request.body).some((field) => !DRAFT_FIELDS.has(field))) {
      return jsonError(reply, 400, 'INVALID_LOCAL_SENDERBOX_DRAFT_FIELDS');
    }
    const result = senderbox.createDraft(request.body);
    if (result.status === 'INVALID') {
      return jsonError(reply, 400, 'INVALID_LOCAL_SENDERBOX_DRAFT', { issues: result.issues });
    }
    if (result.status === 'REJECTED') {
      const status = result.issues[0]?.code === 'DRAFT_CAPACITY_REACHED' ? 409 : 409;
      return jsonError(reply, status, result.issues[0]?.code ?? 'LOCAL_SENDERBOX_DRAFT_REJECTED', { issues: result.issues });
    }
    return reply.code(result.status === 'CREATED' ? 201 : 200).send({
      success: true,
      status: result.status,
      draft: result.draft,
    });
  });
}
