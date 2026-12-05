import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { BelvilleStore } from './belville-store.js';

const MAX_BELVILLE_STREAM_CLIENTS = 128;
const MAX_BELVILLE_REPLAY_EVENTS = 128;
const BELVILLE_SSE_RETRY_MS = 3000;
const BELVILLE_SSE_HEARTBEAT_MS = 15000;

type BelvilleStreamEvent = {
  id: number;
  event: string;
  emittedAt: string;
  simulation: true;
  payload: unknown;
};

function parseLastEventId(value: string | string[] | undefined): number | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !/^\d+$/.test(candidate)) return null;
  const parsed = Number(candidate);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function registerBelvilleRoutes(fastify: FastifyInstance, dbPath: string): BelvilleStore {
  const basePath = dbPath === ':memory:' ? ':memory:' : `${dbPath}.belville.db`;
  const store = new BelvilleStore(basePath);
  const clients = new Set<(event: BelvilleStreamEvent) => void>();
  const replayHistory: BelvilleStreamEvent[] = [];
  let nextEventId = 1;

  const createEvent = (event: string, payload: unknown): BelvilleStreamEvent => ({
    id: nextEventId++,
    event,
    emittedAt: new Date().toISOString(),
    simulation: true,
    payload,
  });

  const remember = (envelope: BelvilleStreamEvent): void => {
    replayHistory.push(envelope);
    if (replayHistory.length > MAX_BELVILLE_REPLAY_EVENTS) {
      replayHistory.splice(0, replayHistory.length - MAX_BELVILLE_REPLAY_EVENTS);
    }
  };

  const publish = (event: string, payload: unknown): void => {
    const envelope = createEvent(event, payload);
    remember(envelope);
    for (const send of clients) send(envelope);
  };

  fastify.get('/v1/belville/state', async () => ({
    success: true,
    ...store.getState(),
  }));

  fastify.post('/v1/belville/clues/:id/position', async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { id?: string };
    const body = (request.body ?? {}) as { posX?: unknown; posY?: unknown; pinned?: unknown };
    const posX = Number(body.posX);
    const posY = Number(body.posY);
    if (!params.id || !Number.isFinite(posX) || !Number.isFinite(posY)) {
      return reply.status(400).send({ success: false, error: 'INVALID_CLUE_POSITION' });
    }
    const pinned = typeof body.pinned === 'boolean' ? body.pinned : undefined;
    const nextState = store.updateCluePosition(params.id, posX, posY, pinned);
    if (!nextState) {
      return reply.status(404).send({ success: false, error: 'CLUE_NOT_FOUND' });
    }
    publish('BELVILLE_STATE', nextState);
    return { success: true, ...nextState };
  });

  fastify.post('/v1/belville/clues/:id/decrypt', async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { id?: string };
    if (!params.id) {
      return reply.status(400).send({ success: false, error: 'CLUE_ID_REQUIRED' });
    }
    const result = store.decryptClue(params.id);
    if (!result) {
      return reply.status(404).send({ success: false, error: 'CLUE_NOT_FOUND' });
    }
    publish('BELVILLE_GLITCH', {
      reason: `CLUE_DECRYPTED:${result.clue.slug}`,
      stabilityScore: result.state.session.stabilityScore,
      glitchPulse: true,
    });
    publish('BELVILLE_STATE', result.state);
    return { success: true, newlyDecrypted: result.newlyDecrypted, clue: result.clue, ...result.state };
  });

  fastify.post('/v1/belville/edges', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = (request.body ?? {}) as { fromClueId?: unknown; toClueId?: unknown; label?: unknown };
    const fromClueId = String(body.fromClueId ?? '').trim();
    const toClueId = String(body.toClueId ?? '').trim();
    if (!fromClueId || !toClueId || fromClueId === toClueId) {
      return reply.status(400).send({ success: false, error: 'INVALID_CLUE_EDGE' });
    }
    const result = store.createEdge(fromClueId, toClueId, typeof body.label === 'string' ? body.label : undefined);
    if (!result) {
      return reply.status(404).send({ success: false, error: 'CLUE_NOT_FOUND' });
    }
    publish('BELVILLE_STATE', result.state);
    return { success: true, created: result.created, ...result.state };
  });

  fastify.post('/v1/belville/artifacts/:slug/inspect', async (request: FastifyRequest, reply: FastifyReply) => {
    const params = request.params as { slug?: string };
    const body = (request.body ?? {}) as { action?: unknown };
    const action = body.action === 'decrypt' ? 'decrypt' : 'inspect';
    if (!params.slug) {
      return reply.status(400).send({ success: false, error: 'ARTIFACT_SLUG_REQUIRED' });
    }
    const result = store.inspectArtifact(params.slug, action);
    if (!result) {
      return reply.status(404).send({ success: false, error: 'ARTIFACT_NOT_FOUND' });
    }
    publish('BELVILLE_GLITCH', {
      reason: `ARTIFACT_${action.toUpperCase()}:${result.artifact.slug}`,
      stabilityScore: result.state.session.stabilityScore,
      glitchPulse: true,
    });
    publish('BELVILLE_STATE', result.state);
    return { success: true, artifact: result.artifact, ...result.state };
  });

  fastify.post('/v1/belville/decode-six', async (request: FastifyRequest) => {
    const body = (request.body ?? {}) as { frequency?: unknown };
    const frequency = body.frequency === undefined ? '' : (body.frequency as string | number);
    const result = store.decodeFrequencySix(frequency);
    if (result.accepted) {
      publish('BELVILLE_GLITCH', {
        reason: 'FREQUENCY_6_DECODED',
        stabilityScore: result.state.session.stabilityScore,
        glitchPulse: true,
      });
      publish('BELVILLE_STATE', result.state);
    }
    return { success: true, accepted: result.accepted, message: result.message, ...result.state };
  });

  fastify.post('/v1/belville/reset', async () => {
    const nextState = store.triggerOceanReset();
    publish('BELVILLE_STATE', nextState);
    return { success: true, ...nextState };
  });

  fastify.get('/v1/belville/stream', async (request: FastifyRequest, reply: FastifyReply) => {
    if (clients.size >= MAX_BELVILLE_STREAM_CLIENTS) {
      return reply.status(503).send({ success: false, error: 'BELVILLE_STREAM_CAPACITY_REACHED' });
    }

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    for (const header of ['access-control-allow-origin', 'access-control-allow-credentials', 'access-control-expose-headers', 'vary']) {
      const value = reply.getHeader(header);
      if (value !== undefined) reply.raw.setHeader(header, value);
    }
    reply.raw.flushHeaders();

    let retrySent = false;
    const writeEvent = (envelope: BelvilleStreamEvent): void => {
      if (reply.raw.destroyed || reply.raw.writableEnded) return;
      const payload = typeof envelope.payload === 'object' && envelope.payload !== null
        ? envelope.payload as Record<string, unknown>
        : { data: envelope.payload };
      const retry = retrySent ? '' : `retry: ${BELVILLE_SSE_RETRY_MS}\n`;
      retrySent = true;
      reply.raw.write(
        `${retry}id: ${envelope.id}\ndata: ${JSON.stringify({
          ...payload,
          id: envelope.id,
          event: envelope.event,
          emittedAt: envelope.emittedAt,
          simulation: envelope.simulation,
        })}\n\n`,
      );
    };

    let ticker: ReturnType<typeof setInterval> | undefined;
    let heartbeatTicker: ReturnType<typeof setInterval> | undefined;
    const cleanup = () => {
      clients.delete(writeEvent);
      if (ticker) clearInterval(ticker);
      if (heartbeatTicker) clearInterval(heartbeatTicker);
    };

    const lastEventId = parseLastEventId(request.headers['last-event-id']);
    const oldestAvailableId = replayHistory[0]?.id ?? nextEventId;
    const canReplay = lastEventId !== null && lastEventId >= oldestAvailableId - 1;

    clients.add(writeEvent);
    if (lastEventId !== null && canReplay) {
      for (const event of replayHistory) {
        if (event.id > lastEventId) writeEvent(event);
      }
    } else {
      // A first connection or an expired cursor receives a bounded current snapshot.
      // The snapshot gets an ID but is intentionally not added to the replay ring.
      writeEvent(createEvent('BELVILLE_STATE', store.getState()));
    }

    ticker = setInterval(() => {
      if (reply.raw.destroyed || reply.raw.writableEnded) {
        cleanup();
        return;
      }
      const tick = store.emitTelemetryTick();
      publish('BELVILLE_TELEMETRY', tick);
    }, 3500);
    heartbeatTicker = setInterval(() => {
      if (reply.raw.destroyed || reply.raw.writableEnded) {
        cleanup();
        return;
      }
      reply.raw.write(`: belville-heartbeat ${new Date().toISOString()}\n\n`);
    }, BELVILLE_SSE_HEARTBEAT_MS);

    request.raw.once('close', cleanup);
    request.raw.once('aborted', cleanup);
    reply.raw.once('error', cleanup);
  });

  fastify.addHook('onClose', async () => {
    store.close();
  });

  return store;
}
