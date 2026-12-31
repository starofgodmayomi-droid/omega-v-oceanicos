import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AmbientBar } from '../../AmbientBar';
import { DependencyMapPanel } from '../../DependencyMapPanel';
import { MoodCodexPanel } from '../../MoodCodexPanel';
import { TransitionProvenancePanel } from '../../TransitionProvenancePanel';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

describe('AmbientBar', () => {
  it('renders human-readable connection, simulation, identity, reality, memory, and activity states', () => {
    const view = render(
      <AmbientBar
        connected={false}
        reconnectAttempt={2}
        simulationMode={true}
        identityActive={true}
        realityStatus="VERIFIED"
        epochsRemembered={1}
        miningActive={false}
      />,
    );

    expect(screen.getByText('REST mode')).toBeInTheDocument();
    expect(
      screen.getByText('Simulation · Nothing can affect external systems'),
    ).toBeInTheDocument();
    expect(screen.getByText('Protected')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('1 epoch')).toBeInTheDocument();
    expect(screen.getByText('Idle')).toBeInTheDocument();

    view.rerender(
      <AmbientBar
        connected={true}
        reconnectAttempt={0}
        simulationMode={false}
        identityActive={false}
        realityStatus={null}
        epochsRemembered={4}
        miningActive={true}
      />,
    );

    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(screen.getByText('Live mode')).toBeInTheDocument();
    expect(screen.getByText('Not mounted')).toBeInTheDocument();
    expect(screen.getByText('Awaiting observation')).toBeInTheDocument();
    expect(screen.getByText('4 epochs')).toBeInTheDocument();
    expect(screen.getByText('Autonomous mining')).toBeInTheDocument();
  });
});

describe('DependencyMapPanel', () => {
  it('loads workspace dependency nodes, filters classifications, and aborts in-flight refresh on unmount', async () => {
    let callCount = 0;
    let observedSignal: AbortSignal | undefined;
    let resolvePending: ((value: unknown) => void) | null = null;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) => {
        callCount += 1;
        observedSignal = init?.signal;
        if (callCount > 1) {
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
                name: 'dependency-map.v3',
                version: '3',
                migrationStep: 'Step 3 verified',
                invariant: 'PRESENT != WORKSPACE != IMPORTED',
                evaluatedAt: '2026-12-29T00:00:00.000Z',
              },
              nodes: [
                {
                  name: 'verification',
                  package: '@oceanicos/verification',
                  classification: 'BUILT',
                  specRole: 'OMEGA invariants',
                  dependsOn: ['types'],
                  lines: 420,
                  workspaceActive: true,
                  apiImported: true,
                },
                {
                  name: 'replay',
                  package: '@oceanicos/replay',
                  classification: 'WORKSPACE',
                  specRole: 'Deterministic replay',
                  dependsOn: ['types'],
                  lines: 180,
                  workspaceActive: true,
                  apiImported: false,
                },
              ],
              summary: {
                built: 1,
                workspace: 1,
                sourceOnly: 0,
                stub: 0,
                total: 2,
                lowestRiskPromotions: ['mini'],
                blockedBySdk: [],
                archiveCandidates: 0,
              },
            }),
        });
      },
    );

    const user = userEvent.setup();
    const { unmount } = render(<DependencyMapPanel />);

    expect(await screen.findByText(/Step 3 verified/i)).toBeInTheDocument();
    expect(screen.getByText('verification')).toBeInTheDocument();
    expect(screen.getByText('replay')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Workspace' }));
    expect(screen.queryByText('verification')).not.toBeInTheDocument();
    expect(screen.getByText('replay')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '↻' }));
    expect(observedSignal?.aborted).toBe(false);

    unmount();
    expect(observedSignal?.aborted).toBe(true);
    resolvePending?.({ ok: false, status: 500, text: async () => '' });
  });

  it('surfaces HTTP status cleanly when the proxy returns non-JSON 502 HTML', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: false,
      status: 502,
      text: async () => '<html>Bad Gateway</html>',
    }));

    const { unmount } = render(<DependencyMapPanel />);
    expect(await screen.findByText('HTTP 502')).toBeInTheDocument();
    unmount();
  });
});

describe('TransitionProvenancePanel', () => {
  it('fetches command ledger entries, URL-encodes commandId for provenance lookup, and handles non-JSON errors', async () => {
    const requestedUrls: string[] = [];
    let failProvenance = false;

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string) => {
      requestedUrls.push(url);
      if (url.endsWith('/v1/omega/commands')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              commands: [
                {
                  commandId: 'cmd/slash#1',
                  intent: 'Verify water+oil flow',
                  requestedBy: 'human:operator',
                  status: 'VERIFIED',
                  createdAt: '2026-12-29T00:00:00.000Z',
                  workers: ['alpha-1'],
                  decision: 'ADMITTED',
                  authority: 'human',
                  policy: 'omega-v1',
                  execution: null,
                  reality: null,
                },
              ],
            }),
        };
      }
      if (failProvenance) {
        return {
          ok: false,
          status: 503,
          text: async () => '<html>Service Unavailable</html>',
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            provenance: {
              commandId: 'cmd/slash#1',
              intent: 'Verify water+oil flow',
              requestedBy: 'human:operator',
              createdAt: '2026-12-29T00:00:00.000Z',
              context: {},
              workers: ['alpha-1'],
              status: 'VERIFIED',
              ir: { status: 'READY' },
              change: null,
              execution: null,
              reality: {
                observedState: 'WATER_OIL_OK',
                evidence: 'DAV N=4=1536',
                observedAt: '2026-12-29T00:00:01.000Z',
                classification: 'VERIFIED',
              },
              events: [],
              lineage: [{ type: 'CREATED', at: '2026-12-29T00:00:00.000Z', status: 'PROPOSED' }],
            },
          }),
      };
    });

    const user = userEvent.setup();
    const { unmount } = render(<TransitionProvenancePanel />);
    const section = screen.getByRole('region', { name: 'Transition provenance surface' });

    await user.click(within(section).getByRole('button', { name: /FETCH COMMANDS/i }));
    expect(await within(section).findByText('COMMAND LEDGER (1 COMMANDS)')).toBeInTheDocument();

    await user.click(within(section).getByText('Verify water+oil flow'));
    expect(
      await within(section).findByText(/PROVENANCE RECORD — cmd\/slash#1/i),
    ).toBeInTheDocument();
    expect(requestedUrls).toContain('/api/v1/omega/commands/cmd%2Fslash%231/provenance');

    await user.click(within(section).getByRole('button', { name: /BACK TO LIST/i }));
    failProvenance = true;
    await user.click(within(section).getByText('Verify water+oil flow'));
    expect(await within(section).findByText(/HTTP 503/i)).toBeInTheDocument();

    unmount();
  });
});

describe('MoodCodexPanel', () => {
  it('plans without authority, advances bounded proposal -> approval -> execute -> observe, and reports non-JSON errors cleanly', async () => {
    const requestedUrls: string[] = [];
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string) => {
      requestedUrls.push(url);
      if (url.endsWith('/v1/mood/codex')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              codex: {
                decision: 'BOUNDED_PLAN_ONLY',
                execution: 'NOT_EXECUTED',
                uncertainty: 0,
                steps: [{ order: 1, action: 'OBSERVE', instruction: 'Check surface state' }],
                evidenceBoundary: 'Planner does not execute.',
              },
            }),
        };
      }
      if (url.endsWith('/v1/mood/codex/proposal')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              codex: {
                decision: 'PROPOSAL_CREATED',
                execution: 'PROPOSED',
                uncertainty: 0,
                steps: [{ order: 1, action: 'REVIEW', instruction: 'Await explicit approval' }],
                evidenceBoundary: 'Admission requires explicit approval.',
              },
              command: { commandId: 'mood#cmd/1', status: 'PROPOSED' },
            }),
        };
      }
      if (url.endsWith('/approve')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              command: { commandId: 'mood#cmd/1', status: 'AUTHORIZED' },
            }),
        };
      }
      if (url.endsWith('/execute')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              command: { commandId: 'mood#cmd/1', status: 'EXECUTED' },
            }),
        };
      }
      if (url.endsWith('/observe')) {
        return {
          ok: false,
          status: 502,
          text: async () => '<html>Gateway Restarting</html>',
        };
      }
      return { ok: false, status: 404, text: async () => '' };
    });

    const user = userEvent.setup();
    const { unmount } = render(<MoodCodexPanel />);
    const section = screen.getByRole('region', { name: 'Mood Codex autopilot planner' });

    await user.click(within(section).getByRole('button', { name: 'RUN MOOD CODEX' }));
    expect(await within(section).findByText('BOUNDED_PLAN_ONLY')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'CREATE CODEX PROPOSAL' }));
    expect(await within(section).findByText('PROPOSAL_CREATED')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'APPROVE CODEX PROPOSAL' }));
    expect(requestedUrls).toContain('/api/v1/omega/commands/mood%23cmd%2F1/approve');
    expect(
      await within(section).findByRole('button', { name: 'EXECUTE BOUNDED ACTION' }),
    ).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'EXECUTE BOUNDED ACTION' }));
    const obsInput = await within(section).findByLabelText('Observed state');
    await user.type(obsInput, 'water pressure steady');
    await user.click(within(section).getByRole('button', { name: 'RECORD SUPPLIED OBSERVATION' }));

    expect(await within(section).findByRole('alert')).toHaveTextContent('observe failed (502)');
    unmount();
  });
});
