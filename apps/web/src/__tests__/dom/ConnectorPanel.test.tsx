import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConnectorPanel } from '../../ConnectorPanel';
import { installFetch, json } from './harness';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

function journalEntry(status: 'NOT_EXECUTED' | 'VERIFIED', sequence: number) {
  return {
    kind: 'OMEGA_CONNECTOR_OBSERVATION',
    connectorId: 'github.read-repository',
    system: 'github',
    observation: {
      status,
      authorized: status === 'VERIFIED',
      executed: status === 'VERIFIED',
      observed: status === 'VERIFIED',
      expectedObservation: 'read-only repository metadata',
      evidence:
        status === 'VERIFIED'
          ? 'Live adapter observed public repository metadata.'
          : 'No connector execution was performed.',
      issues: [],
      observedAt: '2026-10-15T00:00:00.000Z',
      admission: { decision: status === 'VERIFIED' ? 'ADMITTED' : 'REVIEW', admitted: status === 'VERIFIED' },
    },
    sequence,
    previousHash: 'omega-connector-observation-genesis-v1',
    hash: 'a'.repeat(64),
    limitation: 'local-hash-chain-is-not-deployment-health-or-live-github',
  };
}

describe('connector observation panel', () => {
  it('renders verified provenance from the API journal envelope', async () => {
    installFetch({
      '/api/v1/omega/connectors/observations': () =>
        json({
          success: true,
          entries: [journalEntry('NOT_EXECUTED', 1)],
          total: 1,
          truncated: false,
          integrity: 'verified-local-hash-chain',
          limitation: 'local journal only',
        }),
    });
    render(<ConnectorPanel />);

    expect(await screen.findByText(/provenance verified · 1 recent journal entry/)).toBeInTheDocument();
    expect(await screen.findByText(/#1 · github\.read-repository · github/)).toBeInTheDocument();
  });

  it('submits ADMIT ONLY and LIVE GITHUB OBSERVE actions and refreshes verified journal state', async () => {
    const submittedBodies: Array<Record<string, unknown>> = [];
    let observationsCount = 0;

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/omega/connectors/observations')) {
        observationsCount += 1;
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              entries:
                observationsCount === 1
                  ? []
                  : [journalEntry('VERIFIED', observationsCount)],
              total: observationsCount === 1 ? 0 : 1,
              truncated: false,
              integrity: 'verified-local-hash-chain',
              limitation: 'local journal only',
            }),
        };
      }
      if (url.endsWith('/v1/omega/connectors/observe')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        submittedBodies.push(body);
        const live = Boolean(body.liveAdapter);
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              status: live ? 'VERIFIED' : 'NOT_EXECUTED',
              authorized: live,
              executed: live,
              observed: live,
              expectedObservation: 'github:starofgodmayomi-droid/omega-v-oceanicos:metadata',
              actualObservation: live ? 'observed repo metadata' : undefined,
              evidence: live ? 'Live read verified' : 'Admission recorded without execution',
              issues: [],
              observedAt: '2026-12-29T00:00:00.000Z',
              admission: { decision: live ? 'ADMITTED' : 'REVIEW', admitted: live },
            }),
        };
      }
      return { ok: false, status: 404, text: async () => '' };
    });

    const user = userEvent.setup();
    render(<ConnectorPanel />);
    const region = screen.getByRole('region', { name: 'GitHub connector observation' });

    expect(await within(region).findByText(/provenance verified · 0 recent journal entries/)).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'ADMIT ONLY' }));
    expect(await within(region).findByText('Admission recorded without execution')).toBeInTheDocument();
    expect(submittedBodies[0]).not.toHaveProperty('liveAdapter');

    await user.click(within(region).getByRole('button', { name: 'LIVE GITHUB OBSERVE' }));
    expect(await within(region).findByText('Live read verified')).toBeInTheDocument();
    expect(submittedBodies[1]).toMatchObject({ liveAdapter: 'github-public-repository' });
  });

  it('withholds unverified journal entries and recovers cleanly from non-JSON 502 responses and unmount', async () => {
    let failMode = false;
    let observedSignal: AbortSignal | undefined;
    let resolvePending: ((value: unknown) => void) | null = null;
    let callIdx = 0;

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) => {
        callIdx += 1;
        observedSignal = init?.signal;
        if (callIdx === 1) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                entries: [journalEntry('VERIFIED', 1)],
                integrity: 'corrupted-chain',
              }),
          });
        }
        if (failMode && callIdx === 2) {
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
    const { unmount } = render(<ConnectorPanel />);
    const region = screen.getByRole('region', { name: 'GitHub connector observation' });

    expect(
      await within(region).findByText(/connector journal integrity is not verified/i),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(/provenance unavailable · journal entries withheld/i),
    ).toBeInTheDocument();
    expect(within(region).queryByText(/#1 · github\.read-repository/i)).not.toBeInTheDocument();

    failMode = true;
    await user.click(within(region).getByRole('button', { name: 'ADMIT ONLY' }));
    expect(await within(region).findByText(/API request failed \(502\)/i)).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'LIVE GITHUB OBSERVE' }));
    expect(observedSignal?.aborted).toBe(false);

    unmount();
    expect(observedSignal?.aborted).toBe(true);
    resolvePending?.({ ok: false, status: 500, text: async () => '' });
  });
});
