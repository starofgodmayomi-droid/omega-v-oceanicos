import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContinuumActivationPanel } from '../../ContinuumActivationPanel';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

function continuumFixture(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    status: 'VERIFIED',
    overallStatus: 'VERIFIED',
    activationDigest: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
    equation: 'ΔVRØ := Ω(:3000) ∘ Θ(:5000)',
    law: 'Expected === Observed',
    davInvariants: { n4: 1536, n6: 12960, n8: 57344 },
    ledger: {
      count: 244,
      status: 'VERIFIED',
      integrity: 'verified-receipt-schema',
      reason: null,
    },
    layers: [
      { layer: 1, symbol: 'Δ', name: 'Root', status: 'VERIFIED', detail: 'Explicit authority' },
      { layer: 2, symbol: 'Σ', name: 'KAI Shield', status: 'VERIFIED', detail: 'DAV N=4/6/8 ok' },
    ],
    ...overrides,
  };
}

describe('ContinuumActivationPanel', () => {
  it('renders live continuum activation telemetry and fails closed if VERIFIED lacks verified ledger integrity', async () => {
    let callIdx = 0;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => {
      callIdx += 1;
      if (callIdx === 1) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify(continuumFixture()),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify(
            continuumFixture({
              ledger: {
                count: 244,
                status: 'VERIFIED',
                integrity: 'unknown',
                reason: 'receipt-schema-invalid',
              },
            }),
          ),
      };
    });

    const user = userEvent.setup();
    render(<ContinuumActivationPanel />);
    const region = screen.getByRole('region', { name: 'Continuum activation telemetry' });

    expect(await within(region).findByText('1536 / 12960 / 57344')).toBeInTheDocument();
    expect(within(region).getByText('244 receipts (VERIFIED)')).toBeInTheDocument();
    expect(within(region).getByText('receipt schema verified')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: /refresh continuum/i }));
    expect(
      await within(region).findByText(
        'UNKNOWN · VERIFIED continuum telemetry lacks verified ledger integrity',
      ),
    ).toBeInTheDocument();
  });

  it('reports HTTP 502 cleanly on non-JSON gateway responses and aborts in-flight refresh on unmount', async () => {
    let callIdx = 0;
    let observedSignal: AbortSignal | undefined;
    let resolvePending: ((value: unknown) => void) | null = null;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) => {
        callIdx += 1;
        observedSignal = init?.signal;
        if (callIdx === 1) {
          return Promise.resolve({
            ok: false,
            status: 502,
            text: async () => '<html>Bad Gateway</html>',
          });
        }
        return new Promise((resolve) => {
          resolvePending = resolve;
        });
      },
    );

    const user = userEvent.setup();
    const { unmount } = render(<ContinuumActivationPanel />);
    const region = screen.getByRole('region', { name: 'Continuum activation telemetry' });

    expect(await within(region).findByText('UNKNOWN · HTTP 502')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: /refresh continuum/i }));
    expect(observedSignal?.aborted).toBe(false);

    unmount();
    expect(observedSignal?.aborted).toBe(true);
    resolvePending?.({ ok: false, status: 500, text: async () => '' });
  });
});
