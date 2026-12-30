import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  OneUIMirrorPortal,
  refractVectors,
  resolveOneUIDepth,
} from '../../components/OneUIMirrorPortal';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

describe('OneUIMirrorPortal (Samsung One UI 7/8 Ergonomics)', () => {
  it('computes 0..4 depth rings, Mirror-Water inverted reflection, and keeps Ø Air-Gap locked strictly STAGED_ONLY', async () => {
    expect(resolveOneUIDepth(0).depth).toBe(0);
    expect(resolveOneUIDepth(12).depth).toBe(1);
    expect(resolveOneUIDepth(48).depth).toBe(2);
    expect(resolveOneUIDepth(120).depth).toBe(3);
    expect(resolveOneUIDepth(250).depth).toBe(4);
    expect(refractVectors('SYNC', 'Observe water', 3)).toHaveLength(3);

    const fetchMock = jest.fn();
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);

    expect(screen.getByText('Stillness is Enough')).toBeInTheDocument();
    expect(screen.getByText('SYNC = 1 = GOOD - O = GOD')).toBeInTheDocument();

    // Lock Air-Gap before typing & submitting
    await user.click(screen.getByRole('button', { name: /TAPROOT SYNC ON/i }));
    expect(screen.getByRole('button', { name: /AIR-GAP LOCKED/i })).toHaveAttribute('aria-pressed', 'true');

    // Type >32 chars to trigger depth 2 ("First Light · 2 Vectors")
    const intent = 'Reconcile mirror-water pulse across all 5 continuum ports cleanly';
    await user.type(screen.getByLabelText('One UI intent input'), intent);

    expect(screen.getByText('First Light Reflection')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Mirror-Water inverted reflection')).getByText(intent)).toBeInTheDocument();
    expect(screen.getByText('Δ FIRST LIGHT · 2 VECTORS')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Refract & Run Swarm \(2\)/i }));

    expect(fetchMock).not.toHaveBeenCalled();
    const waveCard = screen.getByRole('article', { name: /Swarm wave W-/i });
    expect(waveCard).toHaveTextContent('STAGED_ONLY');
    expect(waveCard).toHaveTextContent('Ø Air-Gap locked · STAGED_ONLY · zero network calls');
  });

  it('dispatches parallel /v1/taproot/kernel checks, clamps non-2xx/HTML responses to UNKNOWN, and preserves execution NOT_EXECUTED', async () => {
    let callIdx = 0;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      callIdx += 1;
      expect(url.endsWith('/v1/taproot/kernel')).toBe(true);
      const parsed = JSON.parse(String(init?.body));
      expect(parsed.authority).toEqual({ granted: 'READ_ONLY', required: 'READ_ONLY' });
      expect(parsed.evidence.digest).toMatch(/^[0-9a-f]{64}$/);

      // 1st vector returns VERIFIED; 2nd simulates forged non-2xx VERIFIED which must clamp to UNKNOWN
      if (callIdx === 1) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              status: 'VERIFIED',
              execution: 'NOT_EXECUTED',
              anchorDigest: 'a'.repeat(64),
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

    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);

    const intent = 'Attest dual vector wave through Taproot kernel boundary cleanly';
    await user.type(screen.getByLabelText('One UI intent input'), intent);
    await user.click(screen.getByRole('button', { name: /Refract & Run Swarm \(2\)/i }));

    await waitFor(() => {
      const waveCard = screen.getByRole('article', { name: /Swarm wave W-/i });
      expect(waveCard).toHaveTextContent('VERIFIED');
      expect(waveCard).toHaveTextContent('UNKNOWN');
      expect(waveCard).toHaveTextContent('anchor aaaaaaaaaaaa…');
      expect(waveCard).toHaveTextContent('execution NOT_EXECUTED · ledgerMutation false');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aborts in-flight /v1/taproot/kernel calls cleanly on unmount', async () => {
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => {
      if (init?.signal) capturedSignal = init.signal;
      return new Promise<never>(() => {});
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    const { unmount } = render(<OneUIMirrorPortal />);

    await user.type(screen.getByLabelText('One UI intent input'), 'Check unmount abort');
    await user.click(screen.getByRole('button', { name: /Refract & Run Swarm \(1\)/i }));

    await waitFor(() => {
      expect(capturedSignal).toBeDefined();
    });
    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
