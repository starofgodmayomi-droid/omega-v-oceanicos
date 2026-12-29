import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EcosystemPanel } from '../../EcosystemPanel';
import { OreadConsole } from '../../OreadConsole';
import { RealityPanel } from '../../RealityPanel';
import { ValueNavigatorPanel } from '../../ValueNavigatorPanel';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

describe('EcosystemPanel', () => {
  it('renders contract layers and oneBody aggregate and aborts in-flight refresh on unmount', async () => {
    let calls = 0;
    let observedSignal: AbortSignal | undefined;
    let resolvePending: ((value: unknown) => void) | null = null;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) => {
        calls += 1;
        observedSignal = init?.signal;
        if (calls > 1) {
          return new Promise((resolve) => {
            resolvePending = resolve;
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              contract: {
                name: 'ecosystem-status.v1',
                version: '1.0.0',
                schemaVersion: '1',
                growthLaw: '0 -> MINI -> FULL_STACK -> ECOSYSTEM -> REALITY',
                currentStage: 'ECOSYSTEM',
                invariant: 'Expected === Observed',
                evaluatedAt: '2026-12-29T00:00:00.000Z',
              },
              layers: [
                {
                  layer: 'Water Matrix',
                  capabilities: ['incompressible-truth'],
                  evidenceStatus: 'VERIFIED',
                  source: 'packages/mini',
                  scope: 'local',
                  policy: 'omega-v1',
                  provenance: 'sha256-verified',
                },
              ],
              valueAssessment: {
                formula: 'evidence > hype',
                verifiedBenefit: 'Local verification active',
                humanAgency: 'Required',
                status: 'SUPPORTED',
              },
              governance: {
                authMode: 'local',
                humanAuthorizationRequired: true,
                boundedSecurity: 'FAIL_CLOSED',
                failClosed: true,
                status: 'VERIFIED',
              },
              oneBody: {
                name: 'OCEANICOS',
                invariant: 'One Body',
                stage: 'ECOSYSTEM',
                evidenceStatus: 'VERIFIED',
                evidence: '5 ports bound',
                scope: 'local-host',
                organs: [{ name: 'API Spine', status: 'VERIFIED', source: ':5000' }],
                limitations: [],
              },
            }),
        });
      },
    );

    const user = userEvent.setup();
    const { unmount } = render(<EcosystemPanel />);

    const region = screen.getByRole('region', { name: 'Ecosystem status adapter contract' });
    expect(await within(region).findByText('OCEANICOS — ONE BODY')).toBeInTheDocument();
    expect(within(region).getByText('Water Matrix')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: /REFRESH/i }));
    expect(observedSignal?.aborted).toBe(false);

    unmount();
    expect(observedSignal?.aborted).toBe(true);
    resolvePending?.({ ok: false, status: 500, text: async () => '' });
  });

  it('surfaces HTTP status cleanly on non-JSON 502 HTML responses', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: false,
      status: 502,
      text: async () => '<html>Bad Gateway</html>',
    }));

    const { unmount } = render(<EcosystemPanel />);
    expect(await screen.findByText(/HTTP 502/i)).toBeInTheDocument();
    unmount();
  });
});

describe('RealityPanel', () => {
  it('renders reality status vector fields and handles non-JSON proxy failures cleanly', async () => {
    let failNext = false;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => {
      if (failNext) {
        return { ok: false, status: 503, text: async () => '<html>Restarting</html>' };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            success: true,
            contract: {
              name: 'reality-status.v1',
              version: '1.0.0',
              schemaVersion: '1',
              growthLaw: '0 -> REALITY',
              currentStage: 'REALITY',
              invariant: 'ATTEST != ASSERT',
              governingEquation: 'OMEGA = VERIFY(REALITY)',
              evaluatedAt: '2026-12-29T00:00:00.000Z',
            },
            statusVector: [
              {
                field: 'waterAndOilCompressed',
                value: 'YES',
                evidence: 'DAV N=4=1536',
                provenance: 'okun-os',
                scope: 'local',
              },
            ],
            epistemicDistinctions: ['MEMORY != PROOF'],
            reconciliationContract: {
              formula: 'Expected === Observed',
              verifiedRequires: 'Digest match',
              statuses: ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'],
            },
            realityAuthority: {
              principle: 'Reality has final say',
              humanAgency: 'Required',
              aiBound: 'NO_SELF_MERGE',
              failClosed: true,
            },
          }),
      };
    });

    const user = userEvent.setup();
    const { unmount } = render(<RealityPanel />);
    const region = screen.getByRole('region', { name: 'Reality verification status vector' });

    expect(await within(region).findByText('waterAndOilCompressed')).toBeInTheDocument();
    expect(within(region).getByText('OMEGA = VERIFY(REALITY)')).toBeInTheDocument();

    failNext = true;
    await user.click(within(region).getByRole('button', { name: /REFRESH/i }));
    expect(await within(region).findByText(/HTTP 503/i)).toBeInTheDocument();
    unmount();
  });
});

describe('OreadConsole', () => {
  it('translates drops, URL-encodes commandId on approval, and surfaces non-JSON approval errors', async () => {
    const requestedUrls: string[] = [];
    let failApprove = false;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string) => {
      requestedUrls.push(url);
      if (url.endsWith('/v1/omega/oreade/drop')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              drop: {
                dropId: 'drop-1',
                kind: 'SYMBOLIC_DROP',
                mode: 'BUILD',
                intent: 'Align water flow',
                requestedBy: 'dashboard-user',
                targetScope: ['oracle:reflection'],
                idempotencyKey: 'idem-1',
                authority: 'NONE',
                admission: 'READ_ONLY',
                stopCondition: 'stop after one bounded response',
                expectedObservation: 'one response labeled symbolic is returned',
                evidenceBoundary: 'Read-only symbolic translation.',
                createdAt: '2026-12-29T00:00:00.000Z',
              },
              nextAction: 'Create a bounded proposal if execution is requested.',
              readOnly: true,
              executed: false,
            }),
        };
      }
      if (url.endsWith('/v1/omega/oreade/proposal')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              drop: {
                dropId: 'drop-2',
                kind: 'PROPOSED_DROP',
                mode: 'BUILD',
                intent: 'Align water flow',
                requestedBy: 'dashboard-user',
                targetScope: ['oracle:reflection'],
                idempotencyKey: 'idem-2',
                authority: 'HUMAN_REQUIRED',
                admission: 'PROPOSED',
                stopCondition: 'stop after one bounded response',
                expectedObservation: 'one response labeled symbolic is returned',
                evidenceBoundary: 'Awaiting approval.',
                createdAt: '2026-12-29T00:00:00.000Z',
              },
              command: {
                commandId: 'oreade#cmd/42',
                status: 'PROPOSED',
                dryRun: true,
                workers: [],
                change: { authority: null, authorized: false, decision: 'REVIEW' },
              },
              nextAction: 'Human must approve before execution.',
              executed: false,
            }),
        };
      }
      if (failApprove) {
        return { ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' };
      }
      return { ok: false, status: 404, text: async () => '' };
    });

    const user = userEvent.setup();
    const { unmount } = render(<OreadConsole />);
    const region = screen.getByRole('region', { name: 'ƆREADE symbolic intent console' });

    await user.type(within(region).getByPlaceholderText('What do you want to explore or build?'), 'Align water flow');
    await user.click(within(region).getByRole('button', { name: 'TRANSLATE DROP' }));
    expect(await within(region).findByText(/Drop: drop-1/i)).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'CREATE PROPOSED COMMAND' }));
    expect(await within(region).findByText(/Command: oreade#cmd\/42/i)).toBeInTheDocument();

    failApprove = true;
    await user.click(within(region).getByRole('button', { name: 'APPROVE BOUNDED PROPOSAL' }));
    expect(requestedUrls).toContain('/api/v1/omega/commands/oreade%23cmd%2F42/approve');
    expect(await within(region).findByRole('alert')).toHaveTextContent('Approval failed (502)');
    unmount();
  });
});

describe('ValueNavigatorPanel', () => {
  it('loads proposals once without re-fetching on selection changes and records an observation cleanly', async () => {
    let getCount = 0;
    const requestedUrls: string[] = [];
    const entryOne = {
      kind: 'OMEGA_VALUE_NAVIGATOR',
      claimKind: 'CURRENT_HYPOTHESIS',
      proposalId: 'prop#one/1',
      phase: 'PROPOSAL',
      record: {
        id: 'rec-1',
        subject: 'Water seal hardening',
        intent: 'Verify non-JSON errors',
        decision: 'REVIEW',
        authorized: false,
        createdAt: '2026-12-29T00:00:00.000Z',
        provenance: { source: 'dashboard', observedAt: '2026-12-29T00:00:00.000Z' },
      },
      expectedOutcome: 'Clean status message',
      reconciliationStatus: 'NOT_EXECUTED',
      verificationScope: 'hypothesis-reconciliation-only',
      evidenceStatus: 'STATED',
      sequence: 1,
    };
    const entryTwo = {
      ...entryOne,
      proposalId: 'prop#two/2',
      record: { ...entryOne.record, id: 'rec-2', subject: 'Oil stability check' },
      sequence: 2,
    };

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string, init?: RequestInit) => {
      requestedUrls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url.endsWith('/v1/value-navigator/proposals') && (!init?.method || init.method === 'GET')) {
        getCount += 1;
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ success: true, entries: [entryOne, entryTwo] }),
        };
      }
      if (url.endsWith('/observe')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              success: true,
              entry: { ...entryTwo, phase: 'OBSERVATION', reconciliationStatus: 'VERIFIED' },
            }),
        };
      }
      return { ok: false, status: 500, text: async () => '<html>Error</html>' };
    });

    const user = userEvent.setup();
    const { unmount } = render(<ValueNavigatorPanel />);
    const region = screen.getByRole('region', { name: 'Value Navigator proposal and observation' });

    expect(await within(region).findByText('Water seal hardening · PROPOSAL')).toBeInTheDocument();
    expect(getCount).toBe(1);

    await user.selectOptions(within(region).getByLabelText('Select proposal'), 'prop#two/2');
    await waitFor(() => {
      expect(within(region).getByLabelText('Select proposal')).toHaveValue('prop#two/2');
    });
    expect(getCount).toBe(1);

    await user.click(within(region).getByRole('button', { name: 'APPEND OBSERVATION' }));
    expect(requestedUrls).toContain('POST /api/v1/value-navigator/proposals/prop%23two%2F2/observe');
    expect(await within(region).findByRole('status')).toHaveTextContent(
      'Observation appended: VERIFIED.',
    );
    expect(getCount).toBe(2);
    unmount();
  });
});
