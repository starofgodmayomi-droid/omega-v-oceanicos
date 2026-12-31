import { fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../../../../public/Glober/index.html', import.meta.url), 'utf8');
const mirror = readFileSync(new URL('../../../../../apps/web/public/Glober/index.html', import.meta.url), 'utf8');

const responses: Record<string, { status: number; payload: Record<string, unknown> }> = {
  '/api/health': { status: 200, payload: { status: 'ok', readiness: 'ready' } },
  '/api/v1/llm/health': { status: 503, payload: { status: 'UNKNOWN' } },
  '/api/v1/companion/tensor/8': { status: 503, payload: { status: 'UNKNOWN' } },
  '/api/v1/brain/rag/status': { status: 503, payload: { status: 'UNKNOWN' } },
  '/api/v1/house/async': {
    status: 200,
    payload: { success: true, status: 'UNKNOWN', concurrentTasks: 5, body: { status: 'UNKNOWN' } },
  },
  '/api/v1/continuum/audit': { status: 200, payload: { status: 'UNKNOWN' } },
  '/api/v1/house/body': {
    status: 200,
    payload: { status: 'UNKNOWN', davInvariants: { verified: false, n8: 57344 } },
  },
};

const installPage = () => {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1];
  const script = body?.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
  if (!body || !script) throw new Error('Glober page body or controller script is missing');

  document.body.innerHTML = body.replace(/<script>[\s\S]*?<\/script>/i, '');
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const result = responses[String(input)] ?? { status: 404, payload: { status: 'UNKNOWN' } };
    return {
      ok: result.status >= 200 && result.status < 300,
      status: result.status,
      json: async () => result.payload,
    } as Response;
  });
  Object.defineProperty(window, 'fetch', { configurable: true, value: fetchMock });
  window.eval(script);
  return fetchMock;
};

afterEach(() => {
  document.body.replaceChildren();
  Object.defineProperty(window, 'fetch', { configurable: true, value: undefined });
});

describe('Glober Ambient Horizon', () => {
  it('keeps probes evidence-bound and blocks external attestation dispatch', async () => {
    expect(mirror).toBe(html);
    const fetchMock = installPage();

    await waitFor(() => {
      expect(document.getElementById('glober-observed-at')).toHaveTextContent('async fan-out');
    });

    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(document.querySelector('[data-indicator="spine"]')).toHaveTextContent('OBSERVED');
    expect(document.querySelector('[data-indicator="companion"]')).toHaveTextContent('UNKNOWN');
    expect(document.getElementById('dav-state')).toHaveTextContent('UNKNOWN');
    expect(document.getElementById('receipt-hash')).toHaveTextContent('NOT PROVIDED');
    expect(document.getElementById('authorize-attest')).toBeDisabled();

    const callsBeforeMcpCommand = fetchMock.mock.calls.length;
    fireEvent.change(document.getElementById('command-input') as HTMLInputElement, {
      target: { value: '@mcp attest' },
    });
    fireEvent.submit(document.getElementById('command-form') as HTMLFormElement);

    expect(document.getElementById('command-status')).toHaveTextContent('NOT_EXECUTED');
    expect(document.getElementById('command-status')).toHaveTextContent('external actions are not dispatched');
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeMcpCommand);
    for (const [, init] of fetchMock.mock.calls) expect(init?.method).toBe('GET');
  });

  it('routes async House queries only to the read-only sweep endpoint', async () => {
    const fetchMock = installPage();
    await waitFor(() => {
      expect(document.getElementById('glober-observed-at')).toHaveTextContent('async fan-out');
    });

    fireEvent.click(document.getElementById('mode-async') as HTMLButtonElement);
    fireEvent.change(document.getElementById('command-input') as HTMLInputElement, {
      target: { value: '/house' },
    });
    fireEvent.submit(document.getElementById('command-form') as HTMLFormElement);

    await waitFor(() => {
      expect(document.getElementById('command-output')).toHaveTextContent('"concurrentTasks": 5');
    });
    const asyncCall = fetchMock.mock.calls.find(([input]) => String(input) === '/api/v1/house/async');
    expect(asyncCall?.[1]?.method).toBe('GET');
    expect(document.getElementById('command-status')).toHaveTextContent('UNKNOWN');
  });
});
