import { describe, expect, it, jest } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RealityBrowserModal } from '../../components/RealityBrowserModal';
import { installFetch, json } from './harness';

describe('RealityBrowserModal', () => {
  it('browses target URL, renders extracted links, and executes reality intent through the dock', async () => {
    const user = userEvent.setup();
    installFetch({
      '/api/v1/reality/browser/presets': () =>
        json({
          success: true,
          presets: [
            {
              id: 'continuum-audit',
              label: 'Continuum Audit (:5000)',
              url: 'http://127.0.0.1:5000/v1/continuum/audit',
              scope: 'LOCAL_ECOSYSTEM',
              mode: 'reader',
              description: 'Continuum Audit',
            },
          ],
        }),
      '/api/v1/reality/browser/browse': () =>
        json({
          success: true,
          title: 'Observed: https://example.com/',
          excerpt: 'Verified ecosystem excerpt payload.',
          links: [{ href: 'https://example.com/subpage', label: 'Subpage Link' }],
          truncated: false,
          entry: {
            id: 'brw-1',
            url: 'https://example.com/',
            scope: 'PUBLIC_WEB',
            httpStatus: 200,
            contentType: 'text/html',
            title: 'Observed: https://example.com/',
            bytes: 128,
            contentHash: 'a'.repeat(64),
            elapsedMs: 12,
            observedAt: '2026-12-08T10:00:00.000Z',
          },
        }),
      '/api/v1/reality/browser/intent': () =>
        json({
          success: true,
          status: 'VERIFIED',
          verified: true,
          output: 'Verified browser reality execution receipt.',
          evidenceHash: 'b'.repeat(64),
          contractId: 'cnt-1',
          steps: [
            { actor: 'KAI', phase: 'OBSERVE', status: 'PASSED', detail: 'Intent clear', at: 'now' },
            { actor: 'OMEGA', phase: 'VERIFY', status: 'VERIFIED', detail: 'Digest valid', at: 'now' },
          ],
        }),
    });

    render(<RealityBrowserModal initialUrl="https://example.com/" />);

    expect(await screen.findByText('Observed: https://example.com/')).toBeInTheDocument();
    expect(screen.getByText(/Verified ecosystem excerpt payload/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Subpage Link/i })).toBeInTheDocument();

    const intentBox = screen.getByLabelText('Reality Browser Intent');
    await user.type(intentBox, 'Inspect observed page digest');
    await user.click(screen.getByRole('button', { name: 'Execute Reality Intent' }));

    await waitFor(() => {
      expect(screen.getByText('Status: VERIFIED')).toBeInTheDocument();
    });
    expect(screen.getByText(/Verified browser reality execution receipt/i)).toBeInTheDocument();
  });

  it('formats /v1/stream SSE events via the shared stream codec', async () => {
    let streamSource: {
      onopen: (() => void) | null;
      onmessage: ((evt: MessageEvent) => void) | null;
    } | null = null;
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onmessage: ((evt: MessageEvent) => void) | null = null;
      constructor(_url: string) {
        streamSource = this;
        queueMicrotask(() => this.onopen?.());
      }
      close() {}
    }

    installFetch({
      '/api/v1/reality/browser/presets': () => json({ success: true, presets: [] }),
      '/api/v1/reality/browser/browse': () =>
        json({
          success: true,
          title: 'Example',
          excerpt: 'Loaded',
          links: [],
          truncated: false,
          entry: {
            id: 'brw-2',
            url: 'https://example.com/',
            scope: 'PUBLIC_WEB',
            httpStatus: 200,
            contentType: 'text/html',
            title: 'Example',
            bytes: 32,
            contentHash: 'a'.repeat(64),
            elapsedMs: 5,
            observedAt: '2026-12-14T23:18:00.000Z',
          },
        }),
    });

    const previous = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      const user = userEvent.setup();
      render(<RealityBrowserModal initialUrl="https://example.com/" />);
      const dialog = screen.getByRole('dialog', { name: 'Ω∞v Real-Time Reality Browser' });
      expect(dialog.contains(document.activeElement)).toBe(true);
      await user.tab({ shift: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(await screen.findByText(/Real-Time Ecosystem Stream \(CONNECTED\)/i)).toBeInTheDocument();

      act(() => {
        streamSource?.onmessage?.({
          data: JSON.stringify({
            event: 'EXECUTE_CYCLE',
            data: { status: 'VERIFIED', engine: 'local-deterministic', hashPrefix: 'beef9876cafe' },
          }),
        } as MessageEvent);
        streamSource?.onmessage?.({
          data: JSON.stringify({
            event: 'REALITY_BROWSE',
            data: { scope: 'PUBLIC_WEB', httpStatus: 200 },
          }),
        } as MessageEvent);
      });

      expect(await screen.findByText(/EXECUTE_CYCLE · local-deterministic · VERIFIED · beef9876cafe/i)).toBeInTheDocument();
      expect(screen.getByText(/REALITY_BROWSE · PUBLIC_WEB · HTTP 200/i)).toBeInTheDocument();
    } finally {
      globalThis.EventSource = previous;
    }
  });

  it('closes via Escape, surfaces non-JSON 502 proxy errors cleanly, and aborts pending fetches on unmount', async () => {
    const previousFetch = globalThis.fetch;
    let browseSignal: AbortSignal | undefined;
    let intentSignal: AbortSignal | undefined;
    let callCount = 0;

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      async (url: string, init?: { signal?: AbortSignal }) => {
        if (url.endsWith('/v1/reality/browser/presets')) {
          return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, presets: [] }) };
        }
        if (url.endsWith('/v1/reality/browser/browse')) {
          callCount += 1;
          browseSignal = init?.signal;
          if (callCount === 1) {
            return { ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' };
          }
          return new Promise(() => {});
        }
        if (url.endsWith('/v1/reality/browser/intent')) {
          intentSignal = init?.signal;
          return { ok: false, status: 503, text: async () => '<html>Service Restarting</html>' };
        }
        return { ok: false, status: 404, text: async () => '' };
      },
    );

    const onClose = jest.fn();
    const user = userEvent.setup();
    try {
      const { unmount } = render(<RealityBrowserModal initialUrl="https://example.com/" onClose={onClose} />);

      expect(
        await screen.findByText(/Invalid response while browsing https:\/\/example\.com\/ \(HTTP 502\)/i),
      ).toBeInTheDocument();

      await user.type(screen.getByLabelText('Reality Browser Intent'), 'Check error resilience');
      await user.click(screen.getByRole('button', { name: 'Execute Reality Intent' }));
      expect(await screen.findByText(/Invalid response \(503\)/i)).toBeInTheDocument();
      expect(intentSignal?.aborted).toBe(false);

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'Browse' }));
      expect(browseSignal?.aborted).toBe(false);

      unmount();
      expect(browseSignal?.aborted).toBe(true);
    } finally {
      (globalThis as unknown as { fetch: unknown }).fetch = previousFetch;
    }
  });
});
