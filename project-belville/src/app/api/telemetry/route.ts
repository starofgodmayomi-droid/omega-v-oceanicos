import { NextRequest } from 'next/server';
import { getSimulatedTelemetryAfter, nextSimulatedTelemetryEvent, type TelemetryEventRecord } from '@/lib/belvilleDb';

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get('mode');
  const cadenceMs = mode === 'fast' ? 1500 : mode === 'slow' ? 7000 : 3500;
  const encoder = new TextEncoder();

  let timer: ReturnType<typeof setInterval> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        if (heartbeat) clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      const sendEvent = (evt: TelemetryEventRecord = nextSimulatedTelemetryEvent()) => {
        if (closed) return;
        const chunk = `id: ${evt.id}\nevent: ${evt.eventType}\ndata: ${JSON.stringify(evt)}\n\n`;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      controller.enqueue(encoder.encode(`: connected simulated=true cadenceMs=${cadenceMs}\n\n`));
      const lastEventId = request.headers.get('last-event-id') ?? request.nextUrl.searchParams.get('after');
      if (lastEventId) {
        for (const event of getSimulatedTelemetryAfter(lastEventId)) {
          sendEvent(event);
        }
      }
      sendEvent();

      timer = setInterval(sendEvent, cadenceMs);
      heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: heartbeat ${new Date().toISOString()}\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);

      request.signal.addEventListener('abort', cleanup);
    },
    cancel() {
      if (timer) clearInterval(timer);
      if (heartbeat) clearInterval(heartbeat);
      closed = true;
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
