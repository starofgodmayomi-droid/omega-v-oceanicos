import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EteHousePanel } from '../../EteHousePanel';
import { installFetch, json } from './harness';

describe('💧 ∆VRØ House panel', () => {
  it('renders the five-node dock and keeps Origin as the stillness default', () => {
    render(<EteHousePanel onClose={() => {}} />);

    const dock = screen.getByRole('navigation', { name: '💧 ∆VRØ five-node dock' });
    expect(within(dock).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByText('Stillness is active')).toBeInTheDocument();
    expect(screen.getByText(/No external sync is authorized/)).toBeInTheDocument();
  });

  it('switches nodes locally and renders the R ↔ V lineage constellation', async () => {
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Resonance Roots' }));
    expect(screen.getByRole('heading', { name: 'Resonance · Roots' })).toBeInTheDocument();
    expect(screen.getByText(/Ancestral voices, family memory/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Ancestral roots linked to future vision/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Vitality Vision' }));
    expect(screen.getByRole('heading', { name: 'Vitality · Vision' })).toBeInTheDocument();
  });

  it('reports Origin as the only default external-sync state', async () => {
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Delta Learning' }));
    expect(screen.getByText('Return to stillness')).toBeInTheDocument();
    expect(screen.getByText(/Selecting a node remains local until human consent is explicit/i)).toBeInTheDocument();
  });

  it('probes live ETE Sanctuary, Resource Visibility, Action Governance, Generational Memory, and Civic Bridge without claiming physical control', async () => {
    installFetch({
      '/api/v1/house/ete': () =>
        json({
          success: true,
          status: 'VERIFIED',
          householdTelemetry: 'OBSERVED_AUTHORIZED_SLICE_4',
          sanctuaryRuntime: { enforcement: 'NO_EGRESS_ENFORCED' },
          resourceVisibility: { status: 'LOCAL_STORE_ACTIVE', total: 2, observed: 1, fresh: 1, stale: 1, divergent: 0, unknown: 0 },
          actionGovernance: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            proposed: 1,
            approved: 0,
            overridden: 0,
            safeFailed: 0,
            executedDryRun: 0,
            recovered: 1,
            notExecuted: 0,
          },
          generationalMemory: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            active: 2,
            corrected: 1,
            withdrawn: 0,
            deleted: 0,
            contributorAttributed: 2,
            verifiedFactsClaimed: 0,
          },
          civicBridge: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            queuedLocal: 1,
            blockedSanctuary: 0,
            observed: 1,
            divergent: 0,
            disconnected: 0,
            externalSendsExecuted: 0,
          },
          physicalControl: 'NOT_EXECUTED',
        }),
    });
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Probe Live ETE House/i }));
    const liveStatus = screen.getByLabelText('ETE live Slice 3-7 status');
    expect(liveStatus).toHaveTextContent(
      /ETE: VERIFIED · Sanctuary=NO_EGRESS_ENFORCED · Telemetry=OBSERVED_AUTHORIZED_SLICE_4 · Resources=LOCAL_STORE_ACTIVE \(fresh 1 · stale 1 · divergent 0\) · Actions=LOCAL_STORE_ACTIVE \(proposed 1 · approved 0 · recovered 1\) · Memories=LOCAL_STORE_ACTIVE \(active 2 · corrected 1\) · Bridge=LOCAL_STORE_ACTIVE \(queued 1 · observed 1\) · physicalControl=NOT_EXECUTED/i,
    );
  });
});
