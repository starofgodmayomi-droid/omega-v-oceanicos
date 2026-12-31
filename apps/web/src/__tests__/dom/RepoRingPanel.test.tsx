import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RepoRingPanel } from '../../RepoRingPanel';

const memory = [
  {
    index: 0,
    id: 'equation',
    path: 'ECOSYSTEM_BODY.md',
    role: 'contract',
    evidence: 'filesystem:1200',
    hash: 'a'.repeat(64),
  },
  {
    index: 1,
    id: 'api',
    path: 'apps/api/src/index.ts',
    role: 'api',
    evidence: 'filesystem:9000',
    hash: 'b'.repeat(64),
  },
];

const body = {
  law: 'omega.ecosystem-body.y.v1',
  source: 'ECOSYSTEM_BODY.md',
  reality: 'Expected ≡ Observed',
  status: 'COMPRESSED',
  memory,
  halt: null,
  digest: 'c'.repeat(64),
};

const readPayload = {
  success: true,
  status: 'COMPRESSED',
  ring: 2,
  remembered: 2,
  digest: 'c'.repeat(64),
  halt: null,
  reconciliation: 'VERIFIED',
  compression: body,
  issues: [],
};

const installFetch = (routes: Record<string, () => { ok: boolean; status: number; json: () => Promise<unknown> }>) =>
  jest.fn(async (url: string) => {
    const handler = routes[url];
    if (!handler) throw new Error(`unexpected fetch ${url}`);
    return handler();
  });

const ok = (payload: unknown) => ({ ok: true, status: 200, json: async () => payload });

describe('whole repository ring panel', () => {
  it('reads the ring from the API and reports what it observed', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = installFetch({
      '/api/v1/ecosystem/repo': () => ok(readPayload),
    });

    render(<RepoRingPanel />);

    expect(await screen.findByText(/2 remembered/)).toBeInTheDocument();
    expect(screen.getByText(/FOLD COMPRESSED/)).toBeInTheDocument();
    expect(screen.getByText('ECOSYSTEM_BODY.md')).toBeInTheDocument();
    expect(screen.getByText('apps/api/src/index.ts')).toBeInTheDocument();
  });

  it('expands the returned body through the API and shows the reconciliation verdict', async () => {
    const fetchMock = installFetch({
      '/api/v1/ecosystem/repo': () => ok(readPayload),
      '/api/v1/ecosystem/repo/expand': () =>
        ok({
          success: true,
          status: 'VERIFIED',
          entries: 2,
          digestMatches: true,
          reconciliation: { status: 'VERIFIED', compared: 2, issues: [] },
        }),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();

    render(<RepoRingPanel />);
    const expandButton = await screen.findByRole('button', { name: 'EXPAND' });
    await waitFor(() => expect(expandButton).toBeEnabled());
    await user.click(expandButton);

    expect(await screen.findByText(/EXPANDED 2 records · reconciled VERIFIED · 2 paths re-read/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/ecosystem/repo/expand', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ compression: body }),
    });
  });

  it('shows a refused expansion instead of a verdict when the API rejects the body', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = installFetch({
      '/api/v1/ecosystem/repo': () => ok(readPayload),
      '/api/v1/ecosystem/repo/expand': () => ({
        ok: false,
        status: 400,
        json: async () => ({ success: false, status: 'INVALID', issues: [{ message: 'body digest does not match memory and halt' }] }),
      }),
    });
    const user = userEvent.setup();

    render(<RepoRingPanel />);
    const expandButton = await screen.findByRole('button', { name: 'EXPAND' });
    await waitFor(() => expect(expandButton).toBeEnabled());
    await user.click(expandButton);

    expect(await screen.findByText(/Repository read refused · body digest does not match/)).toBeInTheDocument();
    expect(screen.queryByText(/EXPANDED/)).not.toBeInTheDocument();
  });
});
