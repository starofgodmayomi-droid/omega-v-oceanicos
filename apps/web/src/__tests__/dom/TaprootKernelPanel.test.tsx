import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaprootKernelPanel } from '../../TaprootKernelPanel';

const KERNEL_FIXTURE = {
  notation: 'ΔVRØ TAPROOT',
  entity: 'OCEANICOS Ω∞v',
  status: 'VERIFIED',
  order: [
    { step: 'OBSERVE', layer: 'mind', anchor: 'omi' },
    { step: 'VERIFY', layer: 'spine', anchor: 'garri-in-rice' },
    { step: 'AUTHORIZE', layer: 'soul', anchor: 'iwa' },
    { step: 'EXECUTE', layer: 'voice', anchor: 'orise-to' },
    { step: 'REMEMBER', layer: 'hands', anchor: 'orise-to' },
  ],
  anchors: [{ id: 'omi', name: 'Omi', gloss: 'Clean-water clarity', rule: 'Evidence must be legible.' }],
  layers: [{ id: 'mind', name: 'Immune System', role: 'KAI observes.' }],
  verdicts: ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'],
  selfCheck: {
    status: 'VERIFIED',
    cases: [{ id: 'verified-record', expected: 'VERIFIED', observed: 'VERIFIED', halt: null, matches: true }],
  },
  execution: 'NOT_EXECUTED',
  ledgerMutation: false,
  boundary: 'Record verdict only.',
};

const CENT_FLOW_FIXTURE = {
  status: 'VERIFIED',
  fileState: 'OBSERVED',
  fileSha256: 'a'.repeat(64),
  orderExecution: 'NOT_EXECUTED',
  mt5Compile: 'NOT_EXECUTED',
  reason: null,
};

const WATER_OIL_FIXTURE = {
  status: 'VERIFIED',
  water: { status: 'VERIFIED' },
  oil: { status: 'VERIFIED' },
  davChecksumN4: 1536,
  security: { syncWuRedactionVerified: true, liveGatedFailClosed: true },
  projection360: { filled: 4, capacity: 256, roundTrip: { lossless: true } },
  compressionDigest: 'b'.repeat(64),
  taproot: { status: 'VERIFIED' },
  execution: 'NOT_EXECUTED',
  ledgerMutation: false,
};

describe('TaprootKernelPanel', () => {
  it('concurrently probes Taproot kernel, cent-flow, and water+oil compression while keeping execution NOT_EXECUTED', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/v1/taproot/kernel')) {
        return { ok: true, status: 200, json: async () => KERNEL_FIXTURE };
      }
      if (url.endsWith('/v1/taproot/cent-flow')) {
        return { ok: true, status: 200, json: async () => CENT_FLOW_FIXTURE };
      }
      if (url.endsWith('/v1/okun/compress')) {
        return { ok: true, status: 200, json: async () => WATER_OIL_FIXTURE };
      }
      return { ok: false, status: 404, json: async () => ({ error: 'NOT_FOUND' }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    render(<TaprootKernelPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText('Kernel self-check status')).toHaveTextContent('SELF-CHECK VERIFIED');
    });
    const waterOilCard = screen.getByLabelText('Water and oil compression summary');
    expect(waterOilCard).toHaveTextContent('VERIFIED');
    expect(waterOilCard).toHaveTextContent('water=VERIFIED · oil=VERIFIED · DAV N=4=1536');
    expect(waterOilCard).toHaveTextContent('Sync.Wu=true · Àṣẹ=true');
    expect(waterOilCard).toHaveTextContent('execution NOT_EXECUTED · ledgerMutation false');

    const centFlowCard = screen.getByLabelText('Cent-flow source attestation');
    expect(centFlowCard).toHaveTextContent('VERIFIED');
    expect(centFlowCard).toHaveTextContent('orderExecution=NOT_EXECUTED · mt5Compile=NOT_EXECUTED');
  });

  it('preserves UNKNOWN and DIVERGENT fail-closed when probes partially fail or diverge', async () => {
    let phase: 'degraded' | 'recovered' = 'degraded';
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/v1/taproot/kernel')) {
        return { ok: true, status: 200, json: async () => KERNEL_FIXTURE };
      }
      if (url.endsWith('/v1/taproot/cent-flow')) {
        return {
          ok: true,
          status: 200,
          json: async () =>
            phase === 'degraded'
              ? { ...CENT_FLOW_FIXTURE, status: 'DIVERGENT', reason: 'FILE_DIGEST_MISMATCH' }
              : CENT_FLOW_FIXTURE,
        };
      }
      if (url.endsWith('/v1/okun/compress')) {
        if (phase === 'degraded') {
          return { ok: false, status: 503, json: async () => ({ error: 'OKUN_UNAVAILABLE' }) };
        }
        return { ok: true, status: 200, json: async () => WATER_OIL_FIXTURE };
      }
      return { ok: false, status: 404, json: async () => ({ error: 'NOT_FOUND' }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    render(<TaprootKernelPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText('Kernel self-check status')).toHaveTextContent('SELF-CHECK VERIFIED');
    });
    expect(screen.getByLabelText('Water and oil compression summary')).toHaveTextContent('UNKNOWN');
    expect(screen.getByLabelText('Water and oil compression summary')).toHaveTextContent('OKUN_UNAVAILABLE');
    expect(screen.getByLabelText('Cent-flow source attestation')).toHaveTextContent('DIVERGENT');
    expect(screen.getByLabelText('Cent-flow source attestation')).toHaveTextContent('FILE_DIGEST_MISMATCH');

    phase = 'recovered';
    await user.click(screen.getByRole('button', { name: 'REFRESH PROBES' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Water and oil compression summary')).toHaveTextContent('water=VERIFIED · oil=VERIFIED');
      expect(screen.getByLabelText('Cent-flow source attestation')).toHaveTextContent('VERIFIED');
    });
  });

  it('submits ATTEST RECORD with recomputed SHA-256 and renders NOT_EXECUTED execution boundary', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/taproot/kernel') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.evidence.digest).toMatch(/^[0-9a-f]{64}$/);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: 'VERIFIED',
            steps: [
              { step: 'OBSERVE', layer: 'mind', anchor: 'omi', status: 'VERIFIED', detail: 'Observed' },
              { step: 'EXECUTE', layer: 'voice', anchor: 'orise-to', status: 'NOT_EXECUTED', detail: 'Recorded only' },
            ],
            halt: null,
            reason: null,
            meaning: { symbols: ['omi'], authority: 'CREATIVE_MEANING', note: 'Meaning only.' },
            execution: 'NOT_EXECUTED',
            anchorDigest: 'c'.repeat(64),
            boundary: 'Local verdict only.',
          }),
        };
      }
      if (url.endsWith('/v1/taproot/kernel')) return { ok: true, status: 200, json: async () => KERNEL_FIXTURE };
      if (url.endsWith('/v1/taproot/cent-flow')) return { ok: true, status: 200, json: async () => CENT_FLOW_FIXTURE };
      if (url.endsWith('/v1/okun/compress')) return { ok: true, status: 200, json: async () => WATER_OIL_FIXTURE };
      return { ok: false, status: 404, json: async () => ({ error: 'NOT_FOUND' }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    render(<TaprootKernelPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText('Kernel self-check status')).toHaveTextContent('SELF-CHECK VERIFIED');
    });
    await user.click(screen.getByRole('button', { name: 'ATTEST RECORD' }));

    expect(await screen.findByText(/anchor cccccccccccccccc…/)).toBeInTheDocument();
    expect(screen.getByText(/^execution NOT_EXECUTED$/)).toBeInTheDocument();
  });

  it('aborts in-flight probes cleanly on unmount without updating unmounted state', async () => {
    let seenSignal: AbortSignal | undefined;
    let resolvePending!: (val: unknown) => void;
    const pending = new Promise((resolve) => {
      resolvePending = resolve;
    });
    const fetchMock = jest.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) seenSignal = init.signal;
      return pending;
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const { unmount } = render(<TaprootKernelPanel />);
    unmount();

    expect(seenSignal?.aborted).toBe(true);
    resolvePending({ ok: true, status: 200, json: async () => KERNEL_FIXTURE });
    await Promise.resolve();
  });

  it('handles non-JSON 502 HTML proxy responses fail-closed on refresh and attest', async () => {
    const html502 = async () => ({
      ok: false,
      status: 502,
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/taproot/kernel') && init?.method === 'POST') return html502();
      if (url.endsWith('/v1/okun/compress')) return html502();
      if (url.endsWith('/v1/taproot/kernel')) return { ok: true, status: 200, json: async () => KERNEL_FIXTURE };
      if (url.endsWith('/v1/taproot/cent-flow')) return { ok: true, status: 200, json: async () => CENT_FLOW_FIXTURE };
      return html502();
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    render(<TaprootKernelPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText('Water and oil compression summary')).toHaveTextContent(
        'water/oil compression unavailable (502)',
      );
    });

    await user.click(screen.getByRole('button', { name: 'ATTEST RECORD' }));
    expect(await screen.findByText(/Record refused · kernel refused \(502\)/)).toBeInTheDocument();
  });

  it('preserves structured DIVERGENT status when /v1/okun/compress responds HTTP 503', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/v1/taproot/kernel')) {
        return { ok: true, status: 200, json: async () => KERNEL_FIXTURE };
      }
      if (url.endsWith('/v1/taproot/cent-flow')) {
        return { ok: true, status: 200, json: async () => CENT_FLOW_FIXTURE };
      }
      if (url.endsWith('/v1/okun/compress')) {
        return {
          ok: false,
          status: 503,
          text: async () =>
            JSON.stringify({
              ...WATER_OIL_FIXTURE,
              status: 'DIVERGENT',
              water: { status: 'DIVERGENT' },
              oil: { status: 'DIVERGENT' },
              davChecksumN4: 999,
            }),
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: 'NOT_FOUND' }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    render(<TaprootKernelPanel />);

    await waitFor(() => {
      const summary = screen.getByLabelText('Water and oil compression summary');
      expect(summary).toHaveTextContent('DIVERGENT');
      expect(summary).toHaveTextContent('water=DIVERGENT · oil=DIVERGENT · DAV N=4=999');
    });
  });
});
