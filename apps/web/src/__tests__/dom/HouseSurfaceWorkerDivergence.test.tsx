import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DivergenceAlertsPanel } from '../../DivergenceAlertsPanel';
import { HouseSurfaceDock, type HouseSurface } from '../../HouseSurfaceDock';
import { WorkerCoordinationPanel } from '../../WorkerCoordinationPanel';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

describe('HouseSurfaceDock', () => {
  it('marks the active face with aria-current and dispatches surface changes', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn<(surface: HouseSurface) => void>();

    render(<HouseSurfaceDock active="ete" onChange={onChange} />);

    const nav = screen.getByRole('navigation', { name: 'House entity faces' });
    expect(within(nav).getByText('6 SURFACES')).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /∆VRØ House/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('button', { name: /Full stack/i })).not.toHaveAttribute(
      'aria-current',
    );

    await user.click(within(nav).getByRole('button', { name: /Reality browser/i }));
    await user.click(within(nav).getByRole('button', { name: /Presence AI/i }));
    expect(onChange).toHaveBeenNthCalledWith(1, 'browser');
    expect(onChange).toHaveBeenNthCalledWith(2, 'presence');
  });
});

describe('WorkerCoordinationPanel', () => {
  it('renders observed worker instances and active leases without granting authority', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          success: true,
          activeWorkers: [
            {
              workerId: 'worker-alpha-1',
              role: 'verifier',
              status: 'READY',
              lease: { leaseId: 'lease-01', expiresAt: '2026-12-29T00:00:00.000Z' },
            },
            {
              workerId: 'worker-beta-2',
              role: 'observer',
              status: 'IDLE',
              lease: null,
            },
          ],
        }),
    }));

    const { unmount } = render(<WorkerCoordinationPanel />);

    const region = screen.getByRole('region', { name: 'Worker coordination observation' });
    await waitFor(() => {
      expect(within(region).getByText('OBSERVED')).toBeInTheDocument();
    });

    expect(within(region).getByText('worker-alpha-1')).toBeInTheDocument();
    expect(within(region).getByText('LEASED')).toBeInTheDocument();
    expect(within(region).getByText('worker-beta-2')).toBeInTheDocument();
    expect(within(region).getByText('role: observer')).toBeInTheDocument();
    expect(
      within(region).getByText(/Runtime observation only\. This surface does not grant authority/i),
    ).toBeInTheDocument();

    unmount();
  });

  it('stays UNKNOWN when the proxy returns non-JSON 502 error text and aborts pending fetches on unmount', async () => {
    let observedSignal: AbortSignal | undefined;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      async (_url: string, init?: { signal?: AbortSignal }) => {
        observedSignal = init?.signal;
        return {
          ok: false,
          status: 502,
          text: async () => '<html>Bad Gateway</html>',
        };
      },
    );

    const { unmount } = render(<WorkerCoordinationPanel />);

    const region = screen.getByRole('region', { name: 'Worker coordination observation' });
    await waitFor(() => {
      expect(within(region).getByText('UNKNOWN · HTTP 502')).toBeInTheDocument();
    });
    expect(within(region).getByText('UNKNOWN')).toBeInTheDocument();

    unmount();
    expect(observedSignal?.aborted).toBe(true);
  });

  it('surfaces structured JSON errors when the worker endpoint returns success: false', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: false, error: 'worker registry offline' }),
    }));

    const { unmount } = render(<WorkerCoordinationPanel />);

    const region = screen.getByRole('region', { name: 'Worker coordination observation' });
    await waitFor(() => {
      expect(within(region).getByText('UNKNOWN · worker registry offline')).toBeInTheDocument();
    });
    unmount();
  });
});

describe('DivergenceAlertsPanel', () => {
  it('surfaces DIVERGENT observations and allows local acknowledgement without mutating ledger claims', async () => {
    const user = userEvent.setup();
    let cycle = 0;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => {
      cycle += 1;
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            alerts: [
              {
                commandId: 'cmd-div-1',
                intent: 'Verify port alignment',
                requestedBy: 'operator',
                status: 'DIVERGENT',
                createdAt: '2026-12-28T23:00:00.000Z',
                reality: {
                  observedState: 'PORT_MISMATCH',
                  evidence: `expected 5000 got 5001 (check ${cycle})`,
                  classification: 'DIVERGENT',
                },
              },
              {
                commandId: 'cmd-ok-2',
                intent: 'Ignore non-divergent entry',
                requestedBy: 'operator',
                status: 'VERIFIED',
                createdAt: '2026-12-28T23:00:00.000Z',
              },
            ],
          }),
      };
    });

    render(<DivergenceAlertsPanel />);

    const section = screen.getByRole('region', { name: 'Automated divergence alerts' });
    expect(await within(section).findByText('Verify port alignment')).toBeInTheDocument();
    expect(within(section).getByText('Observed: PORT_MISMATCH')).toBeInTheDocument();
    expect(within(section).getByText('expected 5000 got 5001 (check 1)')).toBeInTheDocument();
    expect(within(section).queryByText('Ignore non-divergent entry')).not.toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'ACKNOWLEDGE VIEWED' }));
    expect(within(section).getByText('No unacknowledged divergent observations.')).toBeInTheDocument();
    expect(
      within(section).getByText(/acknowledgement is local UI state only · divergence remains in ledger/i),
    ).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'REFRESH' }));
    await waitFor(() => {
      expect(within(section).getByRole('button', { name: 'REFRESH' })).toBeEnabled();
    });
    expect(cycle).toBe(2);
  });

  it('reports non-JSON proxy failures cleanly and aborts in-flight refresh on unmount', async () => {
    let observedSignal: AbortSignal | undefined;
    let firstCall = true;
    let resolvePending: ((value: unknown) => void) | null = null;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) => {
        observedSignal = init?.signal;
        if (firstCall) {
          firstCall = false;
          return Promise.resolve({
            ok: false,
            status: 503,
            text: async () => '<html>Service Restarting</html>',
          });
        }
        return new Promise((resolve) => {
          resolvePending = resolve;
        });
      },
    );

    const user = userEvent.setup();
    const { unmount } = render(<DivergenceAlertsPanel />);

    const section = screen.getByRole('region', { name: 'Automated divergence alerts' });
    expect(await within(section).findByRole('alert')).toHaveTextContent('Alert check failed (503)');

    await user.click(within(section).getByRole('button', { name: 'REFRESH' }));
    expect(observedSignal?.aborted).toBe(false);

    unmount();
    expect(observedSignal?.aborted).toBe(true);
    resolvePending?.({ ok: true, status: 200, text: async () => JSON.stringify({ alerts: [] }) });
  });
});
