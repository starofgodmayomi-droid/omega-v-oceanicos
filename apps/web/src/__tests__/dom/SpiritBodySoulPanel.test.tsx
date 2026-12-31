import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpiritBodySoulPanel } from '../../SpiritBodySoulPanel';

const wave = {
  law: 'omega.spirit-body-soul-wave.v1',
  source: 'ECOSYSTEM_BODY.md',
  reality: 'Expected ≡ Observed',
  status: 'COMPRESSED',
  axes: {
    spirit: { axis: 'spirit', roles: ['contract'], paths: ['ECOSYSTEM_BODY.md'], status: 'COMPRESSED', digest: 'a'.repeat(64), memory: [], halt: null },
    body: { axis: 'body', roles: ['kernel'], paths: ['packages/mini/src/index.ts'], status: 'COMPRESSED', digest: 'b'.repeat(64), memory: [], halt: null },
    soul: { axis: 'soul', roles: ['docs'], paths: ['README.md'], status: 'COMPRESSED', digest: 'c'.repeat(64), memory: [], halt: null },
  },
  digest: 'd'.repeat(64),
  halt: null,
};

const axes = [
  { axis: 'spirit', roles: ['contract'], declared: 3, remembered: 3, status: 'COMPRESSED', digest: 'a'.repeat(64) },
  { axis: 'body', roles: ['kernel'], declared: 19, remembered: 19, status: 'COMPRESSED', digest: 'b'.repeat(64) },
  { axis: 'soul', roles: ['docs'], declared: 14, remembered: 14, status: 'COMPRESSED', digest: 'c'.repeat(64) },
];

const readPayload = {
  success: true,
  status: 'COMPRESSED',
  ring: 36,
  remembered: 36,
  digest: 'd'.repeat(64),
  halt: null,
  execution: 'NOT_EXECUTED',
  axes,
  wave,
  issues: [],
};

const installFetch = (routes: Record<string, () => { ok: boolean; status: number; json: () => Promise<unknown> }>) =>
  jest.fn(async (url: string) => {
    const handler = routes[url];
    if (!handler) throw new Error(`unexpected fetch ${url}`);
    return handler();
  });

const ok = (payload: unknown) => ({ ok: true, status: 200, json: async () => payload });

describe('spirit body soul wave panel', () => {
  it('reads the wave from the API and shows the three axes', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = installFetch({
      '/api/v1/ecosystem/wave': () => ok(readPayload),
    });

    render(<SpiritBodySoulPanel />);

    expect(await screen.findByText(/36 remembered/)).toBeInTheDocument();
    expect(screen.getByText(/WAVE COMPRESSED/)).toBeInTheDocument();
    expect(screen.getByText('SPIRIT')).toBeInTheDocument();
    expect(screen.getByText('BODY')).toBeInTheDocument();
    expect(screen.getByText('SOUL')).toBeInTheDocument();
    expect(screen.getByText('3/3 remembered')).toBeInTheDocument();
    expect(screen.getByText('19/19 remembered')).toBeInTheDocument();
    expect(screen.getByText('14/14 remembered')).toBeInTheDocument();
  });

  it('expands the returned wave through the API and shows the reconciliation verdict', async () => {
    const fetchMock = installFetch({
      '/api/v1/ecosystem/wave': () => ok(readPayload),
      '/api/v1/ecosystem/wave/expand': () =>
        ok({
          success: true,
          status: 'VERIFIED',
          entries: 36,
          digestMatches: true,
          axes: { spirit: 'VERIFIED', body: 'VERIFIED', soul: 'VERIFIED' },
          reconciliation: { status: 'VERIFIED', compared: 36, issues: [] },
        }),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();

    render(<SpiritBodySoulPanel />);
    const expandButton = await screen.findByRole('button', { name: 'EXPAND' });
    await waitFor(() => expect(expandButton).toBeEnabled());
    await user.click(expandButton);

    expect(await screen.findByText(/EXPANDED 36 records · reconciled VERIFIED · 36 paths re-read/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/ecosystem/wave/expand', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ wave }),
    });
  });

  it('shows a refused expansion instead of a verdict when the API rejects the wave', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = installFetch({
      '/api/v1/ecosystem/wave': () => ok(readPayload),
      '/api/v1/ecosystem/wave/expand': () => ({
        ok: false,
        status: 400,
        json: async () => ({
          success: false,
          status: 'INVALID',
          issues: [{ message: 'wave digest does not match the three axis digests' }],
        }),
      }),
    });
    const user = userEvent.setup();

    render(<SpiritBodySoulPanel />);
    const expandButton = await screen.findByRole('button', { name: 'EXPAND' });
    await waitFor(() => expect(expandButton).toBeEnabled());
    await user.click(expandButton);

    expect(await screen.findByText(/Wave read refused · wave digest does not match/)).toBeInTheDocument();
    expect(screen.queryByText(/EXPANDED/)).not.toBeInTheDocument();
  });
});
