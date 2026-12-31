import { describe, expect, it, jest } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';
import {
  parseHouseAsyncSnapshot,
  parseWaterSyncSummary,
  useHouseAsyncSnapshot,
} from '../../lib/house-async-spine';
import { requestEteJson } from '../../ete-house-client';
import { submitIntent } from '../../vibe-os-api';

function AsyncSpineProbeHarness(props: { autoFetch?: boolean; autoStream?: boolean; organ?: string }) {
  const { snapshot, refreshing, error, refresh } = useHouseAsyncSnapshot({
    autoFetch: props.autoFetch ?? true,
    autoStream: props.autoStream ?? false,
    organ: props.organ,
  });

  return (
    <div>
      <button type="button" onClick={() => void refresh()}>
        Refresh House Spine
      </button>
      <div data-testid="spine-state">{refreshing ? 'REFRESHING' : 'IDLE'}</div>
      {error && <div role="alert">{error}</div>}
      {snapshot && (
        <div data-testid="spine-snapshot">
          {snapshot.status} · ports {snapshot.activePortsCount}/{snapshot.totalPorts} · tasks{' '}
          {snapshot.concurrentTasks} · body {snapshot.bodyStatus} · okun {snapshot.okunStatus} ·{' '}
          {snapshot.execution}
        </div>
      )}
    </div>
  );
}

describe('house-async-spine', () => {
  it('parses water-sync and house-async payloads while failing closed on malformed data', () => {
    expect(parseWaterSyncSummary(null)).toBeNull();
    expect(parseHouseAsyncSnapshot({ status: 'VERIFIED' })).toBeNull();

    const water = parseWaterSyncSummary({
      status: 'UNEXPECTED',
      organs: [{ id: 'brain', status: 'VERIFIED' }, { id: 123 }],
      water: { stagesCount: 8 },
      waterSyncDigest: 'a'.repeat(64),
    });
    expect(water?.status).toBe('UNKNOWN');
    expect(water?.organs).toEqual([{ id: 'brain', status: 'VERIFIED' }]);

    const snap = parseHouseAsyncSnapshot({
      status: 'DIVERGENT',
      mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
      concurrentTasks: 5,
      presence: { activePortsCount: 4, totalPorts: 5 },
      singleBody: { status: 'UNKNOWN', bodyDigest: 'b'.repeat(64) },
      eteHouse: { status: 'VERIFIED', sanctuaryRuntime: { enforcement: 'NO_EGRESS_ENFORCED' } },
      okun: { status: 'DIVERGENT' },
      tasks: [{ id: 'presence', settled: 'fulfilled', status: 'UNKNOWN', elapsedMs: 12, detail: 'ok' }],
      ledgerMutation: false,
      execution: 'NOT_EXECUTED',
    });
    expect(snap).toMatchObject({
      status: 'DIVERGENT',
      activePortsCount: 4,
      totalPorts: 5,
      bodyStatus: 'UNKNOWN',
      eteStatus: 'VERIFIED',
      okunStatus: 'DIVERGENT',
      sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
      ledgerMutation: false,
      execution: 'NOT_EXECUTED',
    });
  });

  it('fetches /v1/house/async, refreshes on EXECUTE_CYCLE stream events, and surfaces 502 HTML safely', async () => {
    let streamSource: { onmessage: ((evt: MessageEvent) => void) | null } | null = null;
    class MockEventSource {
      onmessage: ((evt: MessageEvent) => void) | null = null;
      constructor(url: string) {
        if (url.endsWith('/v1/stream')) streamSource = this;
      }
      close() {}
    }

    let call = 0;
    const fetchMock = jest.fn(async () => {
      call += 1;
      if (call === 1) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              status: 'UNKNOWN',
              mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
              concurrentTasks: 5,
              presence: { activePortsCount: 4, totalPorts: 5 },
              singleBody: { status: 'UNKNOWN' },
              eteHouse: { status: 'VERIFIED' },
              okun: { status: 'VERIFIED' },
              tasks: [],
              ledgerMutation: false,
              execution: 'NOT_EXECUTED',
            }),
        };
      }
      if (call === 2) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              status: 'VERIFIED',
              mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
              concurrentTasks: 5,
              presence: { activePortsCount: 5, totalPorts: 5 },
              singleBody: { status: 'VERIFIED' },
              eteHouse: { status: 'VERIFIED' },
              okun: { status: 'VERIFIED' },
              tasks: [],
              ledgerMutation: false,
              execution: 'NOT_EXECUTED',
            }),
        };
      }
      return {
        ok: false,
        status: 502,
        text: async () => '<html><body>502 Bad Gateway</body></html>',
      };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const prevEs = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      render(<AsyncSpineProbeHarness autoFetch autoStream organ="Truth Weaver" />);
      expect(await screen.findByTestId('spine-snapshot')).toHaveTextContent(
        'UNKNOWN · ports 4/5 · tasks 5 · body UNKNOWN · okun VERIFIED · NOT_EXECUTED',
      );
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/house/async?organ=Truth+Weaver',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );

      act(() => {
        streamSource?.onmessage?.({
          data: JSON.stringify({ event: 'EXECUTE_CYCLE', data: { status: 'VERIFIED' } }),
        } as MessageEvent);
      });

      await waitFor(() => {
        expect(screen.getByTestId('spine-snapshot')).toHaveTextContent(
          'VERIFIED · ports 5/5 · tasks 5 · body VERIFIED · okun VERIFIED · NOT_EXECUTED',
        );
      });

      act(() => {
        streamSource?.onmessage?.({
          data: JSON.stringify({ event: 'PRESENCE_ACTION', data: { status: 'UNKNOWN' } }),
        } as MessageEvent);
      });

      expect(await screen.findByRole('alert')).toHaveTextContent('House async sweep unavailable (502)');
    } finally {
      globalThis.EventSource = prevEs;
    }
  });

  it('aborts in-flight /v1/house/async fetches on unmount without state warnings', async () => {
    let seenSignal: AbortSignal | undefined;
    let resolvePending!: (value: unknown) => void;
    const pending = new Promise((resolve) => {
      resolvePending = resolve;
    });
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn((_url: string, init?: RequestInit) => {
      seenSignal = init?.signal;
      return pending;
    });

    const { unmount } = render(<AsyncSpineProbeHarness autoFetch />);
    await waitFor(() => expect(seenSignal).toBeDefined());
    unmount();
    expect(seenSignal?.aborted).toBe(true);
    resolvePending({ ok: false, status: 503, text: async () => '' });
    await Promise.resolve();
  });

  it('keeps submitIntent and requestEteJson fail-closed on non-JSON 502 proxy errors and AbortError', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });

    const intentReceipt = await submitIntent('Check health');
    expect(intentReceipt).toMatchObject({
      status: 'UNKNOWN',
      verified: false,
      output: null,
      hash: null,
    });
    expect(intentReceipt.reason).toContain('HTTP 502 · unreadable response');

    const eteResult = await requestEteJson('/v1/house/ete');
    expect(eteResult).toEqual({
      ok: false,
      status: 502,
      error: 'HTTP_502',
      detail: 'HTTP 502',
      data: null,
    });

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn().mockRejectedValue(abortErr);

    const abortedIntent = await submitIntent('Check abort');
    expect(abortedIntent.status).toBe('UNKNOWN');
    expect(abortedIntent.reason).toContain('request aborted');

    const abortedEte = await requestEteJson('/v1/house/ete');
    expect(abortedEte).toMatchObject({ ok: false, status: 0, error: 'ABORTED' });
  });
});
