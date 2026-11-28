import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComposioReadPanel } from '../../ComposioReadPanel';
import { composeComposioReadBody, presentComposioRead } from '../../composio-read';
import { installFetch, json } from './harness';

describe('Composio read-only source inspection', () => {
  it('offers only the fixed allowlist and posts toolSlug plus arguments', async () => {
    const fetchMock = installFetch({
      '/api/v1/omega/composio/read': () =>
        json({
          success: true,
          status: 'UNKNOWN',
          toolSlug: 'GITHUB_GET_A_REPOSITORY',
          toolkit: 'github',
          result: { full_name: 'starofgodmayomi-droid/omega-v-oceanicos' },
          evidenceHash: 'ab'.repeat(32),
          journal: { sequence: 7, hash: 'cd'.repeat(32), limitation: 'local journal only' },
          limitation: 'observation only',
        }),
    });
    const user = userEvent.setup();
    render(<ComposioReadPanel />);

    expect(screen.getByRole('option', { name: 'GitHub · repository' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /create|write|issue/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/api key|token|endpoint/i)).not.toBeInTheDocument();
    expect(screen.getByText(/empty/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Read source' }));

    expect(await screen.findByText('UNKNOWN')).toBeInTheDocument();
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument();
    expect(screen.getByText(/unverified observation/i)).toBeInTheDocument();
    expect(screen.getByText(/journal sequence 7/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/omega/composio/read',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          toolSlug: 'GITHUB_GET_A_REPOSITORY',
          arguments: { owner: 'starofgodmayomi-droid', repo: 'omega-v-oceanicos' },
        }),
      }),
    );
  });

  it('shows NOT_EXECUTED when the gateway is not configured', async () => {
    installFetch({
      '/api/v1/omega/composio/read': () =>
        json({
          success: true,
          status: 'NOT_EXECUTED',
          toolSlug: 'GITHUB_GET_A_REPOSITORY',
          toolkit: 'github',
          result: null,
          evidenceHash: null,
          observation: { issues: [] },
          journal: { sequence: 1, hash: 'ee'.repeat(32), limitation: 'no provider call' },
        }),
    });
    const user = userEvent.setup();
    render(<ComposioReadPanel />);
    await user.click(screen.getByRole('button', { name: 'Read source' }));
    expect(await screen.findByText('NOT_EXECUTED')).toBeInTheDocument();
    expect(screen.getByText(/not-configured/i)).toBeInTheDocument();
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument();
  });

  it('fails closed on a denied tool and on provider errors without promoting them', async () => {
    const fetchMock = installFetch({
      '/api/v1/omega/composio/read': () => json({ error: 'COMPOSIO_TOOL_NOT_ALLOWLISTED' }, { status: 400 }),
    });
    const user = userEvent.setup();
    const view = render(<ComposioReadPanel />);
    await user.click(screen.getByRole('button', { name: 'Read source' }));
    expect(await screen.findByText('denied')).toBeInTheDocument();
    expect(screen.getByText('NOT_EXECUTED')).toBeInTheDocument();

    fetchMock.mockImplementation(() =>
      Promise.resolve(
        json({
          success: true,
          status: 'UNKNOWN',
          result: null,
          observation: { issues: ['COMPOSIO_HTTP_502'] },
          evidenceHash: null,
          journal: { sequence: 3, hash: null, limitation: 'provider error redacted' },
        }) as unknown as Response,
      ),
    );
    view.unmount();
    render(<ComposioReadPanel />);
    await user.click(screen.getByRole('button', { name: 'Read source' }));
    expect(await screen.findByText(/COMPOSIO_HTTP_502/)).toBeInTheDocument();
    expect(screen.getByText('UNKNOWN')).toBeInTheDocument();
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument();
  });

  it('refuses slugs and secret-shaped arguments before any request', () => {
    expect(() => composeComposioReadBody('GITHUB_CREATE_AN_ISSUE', { title: 'no' })).toThrow(
      'COMPOSIO_TOOL_NOT_ALLOWLISTED',
    );
    expect(() =>
      composeComposioReadBody('GITHUB_GET_A_REPOSITORY', {
        owner: 'owner',
        repo: 'repo',
        access_token: 'should-not-send',
      } as Record<string, string>),
    ).toThrow('ARGUMENT_NOT_IN_TOOL_SHAPE');
    const timeout = presentComposioRead({
      ok: false,
      httpStatus: 0,
      body: null,
      aborted: true,
      networkError: 'The operation was aborted',
    });
    expect(timeout.phase).toBe('timeout');
    expect(timeout.status).toBe('UNKNOWN');
  });
});
