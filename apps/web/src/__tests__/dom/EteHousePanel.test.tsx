import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EteHousePanel } from '../../EteHousePanel';
import { installFetch, json } from './harness';

describe('💧 ∆VRØ House panel', () => {
  it('renders the five-node dock and keeps Origin as the stillness default', () => {
    render(<EteHousePanel onClose={() => {}} />);

    const dock = screen.getByRole('navigation', { name: '💧 ∆VRØ five-node dock' });
    expect(within(dock).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByText('Sanctuary status unverified')).toBeInTheDocument();
    expect(screen.getByText(/Probe live status to observe the current no-egress state/)).toBeInTheDocument();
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

  it('announces shared workbench activity and disables duplicate requests until completion', async () => {
    let resolveSanctuary: ((response: ReturnType<typeof json>) => void) | undefined;
    installFetch({
      '/api/v1/house/ete/sanctuary': () =>
        new Promise((resolve) => {
          resolveSanctuary = resolve;
        }),
    });
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    const refreshButton = screen.getByRole('button', { name: 'Refresh Sanctuary' });

    await user.click(refreshButton);

    expect(await screen.findByText('Request in progress…')).toHaveAttribute('role', 'status');
    expect(refreshButton).toBeDisabled();
    resolveSanctuary?.(
      json({
        sanctuary: { enforcement: 'NO_EGRESS_ENFORCED', blockedAttemptsCount: 0 },
        recentAudit: [],
      }),
    );

    expect(await screen.findByText(/Sanctuary=NO_EGRESS_ENFORCED/)).toBeInTheDocument();
    expect(refreshButton).toBeEnabled();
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
    expect(screen.getByText('Stillness is active')).toBeInTheDocument();
    expect(screen.getByText(/Sanctuary no-egress is enforced for configured external routes/)).toBeInTheDocument();
    const liveStatus = screen.getByLabelText('ETE live Slice 3-7 status');
    expect(liveStatus).toHaveTextContent(
      /ETE: VERIFIED · Sanctuary=NO_EGRESS_ENFORCED · Telemetry=OBSERVED_AUTHORIZED_SLICE_4 · Resources=LOCAL_STORE_ACTIVE \(fresh 1 · stale 1 · divergent 0\) · Actions=LOCAL_STORE_ACTIVE \(proposed 1 · approved 0 · recovered 1\) · Memories=LOCAL_STORE_ACTIVE \(active 2 · corrected 1\) · Bridge=LOCAL_STORE_ACTIVE \(queued 1 · observed 1\) · physicalControl=NOT_EXECUTED/i,
    );
  });

  it('reports observed standby instead of presenting Sanctuary as active', async () => {
    installFetch({
      '/api/v1/house/ete': () =>
        json({
          success: true,
          status: 'VERIFIED',
          sanctuaryRuntime: { enforcement: 'STANDBY_OPEN' },
        }),
    });
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Probe Live ETE House/i }));

    expect(screen.getByText('Sanctuary is in standby')).toBeInTheDocument();
    expect(screen.getByText(/Configured external egress routes are not currently blocked/)).toBeInTheDocument();
  });

  it('surfaces failed async overview probes and clears values from the previous observation', async () => {
    let probeCount = 0;
    installFetch({
      '/api/v1/house/ete': () => {
        probeCount += 1;
        return probeCount === 1
          ? json({
              success: true,
              status: 'OBSERVED',
              resourceVisibility: { status: 'LOCAL_STORE_ACTIVE', fresh: 3, stale: 1, divergent: 0 },
            })
          : json(
              { error: 'ETE_STORE_UNAVAILABLE', detail: 'The local overview store is unavailable.' },
              { status: 503 },
            );
      },
    });
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Probe Live ETE House/i }));
    expect(
      await screen.findByText('ETE overview response received; summary reflects this response only.'),
    ).toHaveAttribute('role', 'status');
    expect(screen.getByLabelText('ETE live Slice 3-7 status')).toHaveTextContent(/fresh 3 · stale 1/);

    await user.click(screen.getByRole('button', { name: /Probe Live ETE House/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ETE overview unavailable: ETE_STORE_UNAVAILABLE (HTTP 503). The local overview store is unavailable. Summary remains UNKNOWN.',
    );
    expect(screen.getByLabelText('ETE live Slice 3-7 status')).toHaveTextContent(
      /ETE: UNKNOWN · Sanctuary=UNKNOWN · Telemetry=UNKNOWN · Resources=UNKNOWN \(fresh — · stale — · divergent —\)/,
    );
    expect(screen.getByLabelText('ETE live Slice 3-7 status')).toHaveTextContent(
      /physicalControl=NOT_EXECUTED/,
    );
  });

  it('exercises Sanctuary (Slice 3), Consents (Slice 2), Resources + D13 SOUL gate (Slice 4) without fabricating control', async () => {
    let sanctuaryEnabled = false;
    const overview = () =>
      json({
        success: true,
        status: 'VERIFIED',
        householdTelemetry: 'OBSERVED_AUTHORIZED_SLICE_4',
        sanctuaryRuntime: { enforcement: sanctuaryEnabled ? 'NO_EGRESS_ENFORCED' : 'STANDBY_OPEN' },
        resourceVisibility: { status: 'LOCAL_STORE_ACTIVE', fresh: 1, stale: 0, divergent: 0 },
        actionGovernance: { status: 'LOCAL_STORE_ACTIVE', proposed: 0, approved: 0, recovered: 0 },
        generationalMemory: { status: 'LOCAL_STORE_ACTIVE', active: 0, corrected: 0 },
        civicBridge: { status: 'LOCAL_STORE_ACTIVE', queuedLocal: 0, observed: 0 },
        physicalControl: 'NOT_EXECUTED',
      });

    let blockSecondGrant = false;
    installFetch({
      '/api/v1/house/ete': overview,
      '/api/v1/house/ete/sanctuary': () => {
        sanctuaryEnabled = true;
        return json({
          success: true,
          sanctuary: { enabled: true, enforcement: 'NO_EGRESS_ENFORCED', blockedAttemptsCount: 1, enforcedRoutesCount: 4 },
          recentAudit: [{ id: 'aud-1', eventType: 'SANCTUARY_ENFORCED', actorId: 'human-root', reason: 'Strict privacy' }],
        });
      },
      '/api/v1/house/ete/consents': () => {
        if (blockSecondGrant) {
          return json({ error: 'SELF_CONSENT_REQUIRED', detail: 'One adult cannot consent for another adult.' }, { status: 403 });
        }
        blockSecondGrant = true;
        return json(
          {
            success: true,
            consent: {
              id: 'consent-ui-1',
              participantId: 'human-root',
              role: 'adult',
              scope: 'house:flow house:vitality house:resonance house:delta',
              organIds: ['flow', 'delta', 'vitality', 'resonance'],
              optIn: true,
              contributorAttributed: true,
              status: 'ACTIVE',
            },
          },
          { status: 201 },
        );
      },
      '/api/v1/house/ete/consents?participantId=human-root&actorId=human-root': () =>
        json({
          success: true,
          consents: [
            {
              id: 'consent-ui-1',
              participantId: 'human-root',
              role: 'adult',
              scope: 'house:flow',
              organIds: ['flow'],
              optIn: true,
              status: 'ACTIVE',
            },
          ],
        }),
      '/api/v1/house/ete/consents/consent-ui-1/revoke': () =>
        json({
          success: true,
          consent: {
            id: 'consent-ui-1',
            participantId: 'human-root',
            role: 'adult',
            scope: 'house:flow',
            organIds: ['flow'],
            optIn: true,
            status: 'REVOKED',
          },
        }),
      '/api/v1/house/ete/resources/observe': () =>
        json(
          {
            success: true,
            resource: {
              id: 'res-ui-1',
              consentId: 'consent-ui-1',
              organId: 'flow',
              resourceKey: 'cistern.reserve.liters',
              sourceId: 'local-ultrasonic-level-1',
              valueText: '420',
              unit: 'L',
              uncertainty: '+/-5L',
              freshnessStatus: 'FRESH',
              status: 'OBSERVED',
              readOnly: true,
              physicalControl: 'NOT_EXECUTED',
            },
          },
          { status: 201 },
        ),
      '/api/v1/house/soul/preflight': () =>
        json(
          {
            success: false,
            status: 'DIVERGENT',
            execution: 'NOT_EXECUTED',
            ledgerMutation: false,
            reasons: ['SOUL_METRIC_THRESHOLD_NOT_MET'],
          },
          { status: 422 },
        ),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    // Slice 3 Sanctuary toggle updates status & Overview
    await user.click(screen.getByRole('button', { name: 'Enforce Sanctuary No-Egress' }));
    expect(screen.getByText(/Enforcement:/i).parentElement).toHaveTextContent('NO_EGRESS_ENFORCED');
    expect(screen.getByText(/SANCTUARY_ENFORCED/)).toBeInTheDocument();

    // Slice 2 Consent grant, load, revoke, and rejection surfacing
    await user.click(screen.getByRole('tab', { name: 'Consents (Slice 2)' }));
    await user.click(screen.getByRole('button', { name: 'Grant Consent' }));
    expect(screen.getByLabelText('Active Consent ID')).toHaveValue('consent-ui-1');
    await user.click(screen.getByRole('button', { name: 'Load Consents' }));
    expect(screen.getByText('consent-ui-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(screen.getByText('REVOKED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Grant Consent' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/SELF_CONSENT_REQUIRED/);

    // Slice 4 Resource Observation + fail-closed 422 D13 SOUL gate
    await user.click(screen.getByRole('button', { name: 'Flow Sustenance' }));
    expect(screen.getByRole('tab', { name: 'Resources & SOUL (Slice 4)' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'Record Observation' }));
    const resourceList = screen.getByRole('list');
    expect(within(resourceList).getByText('cistern.reserve.liters')).toBeInTheDocument();
    expect(within(resourceList).getByText(/physicalControl=NOT_EXECUTED/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Run D13 SOUL Pre-Flight' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/D13 SOUL gate DIVERGENT \(HTTP 422\)/);
  });

  it('exercises Actions (Slice 5), Memories (Slice 6), and Civic Bridge (Slice 7) preserving fail-closed boundaries', async () => {
    installFetch({
      '/api/v1/house/ete': () =>
        json({
          success: true,
          status: 'VERIFIED',
          householdTelemetry: 'OBSERVED_AUTHORIZED_SLICE_4',
          sanctuaryRuntime: { enforcement: 'NO_EGRESS_ENFORCED' },
          resourceVisibility: { status: 'LOCAL_STORE_ACTIVE', fresh: 1, stale: 0, divergent: 0 },
          actionGovernance: { status: 'LOCAL_STORE_ACTIVE', proposed: 1, approved: 1, recovered: 0 },
          generationalMemory: { status: 'LOCAL_STORE_ACTIVE', active: 1, corrected: 1 },
          civicBridge: { status: 'LOCAL_STORE_ACTIVE', queuedLocal: 1, observed: 1 },
          physicalControl: 'NOT_EXECUTED',
        }),
      '/api/v1/house/ete/actions': () =>
        json(
          {
            success: true,
            action: {
              id: 'act-ui-1',
              consentId: 'consent-ui-1',
              organId: 'flow',
              deviceId: 'cistern-intake-valve',
              capability: 'set-flow-rate',
              requestedScope: 'house:flow:valve',
              hazardClass: 'moderate',
              proposedMagnitude: 20,
              minMagnitude: 0,
              maxMagnitude: 40,
              executionMode: 'physical',
              lifecycleStatus: 'PROPOSED',
              soulPreflightStatus: 'VERIFIED',
              proposedBy: 'flow-planner-worker',
              physicalControl: 'NOT_EXECUTED',
            },
          },
          { status: 201 },
        ),
      '/api/v1/house/ete/actions/act-ui-1/approve': () =>
        json({
          success: true,
          action: {
            id: 'act-ui-1',
            consentId: 'consent-ui-1',
            organId: 'flow',
            deviceId: 'cistern-intake-valve',
            capability: 'set-flow-rate',
            requestedScope: 'house:flow:valve',
            hazardClass: 'moderate',
            proposedMagnitude: 20,
            minMagnitude: 0,
            maxMagnitude: 40,
            executionMode: 'physical',
            lifecycleStatus: 'APPROVED',
            soulPreflightStatus: 'VERIFIED',
            proposedBy: 'flow-planner-worker',
            approvedBy: 'human-root',
            physicalControl: 'NOT_EXECUTED',
          },
        }),
      '/api/v1/house/ete/actions/act-ui-1/run': () =>
        json(
          {
            error: 'PHYSICAL_DRIVER_NOT_ATTACHED',
            detail: 'Autonomous or unattached physical control is prohibited.',
            physicalControl: 'NOT_EXECUTED',
          },
          { status: 501 },
        ),
      '/api/v1/house/ete/memories': () =>
        json(
          {
            success: true,
            memory: {
              id: 'mem-ui-1',
              consentId: 'consent-ui-1',
              organId: 'resonance',
              kind: 'oral-history',
              contributorId: 'human-root',
              title: 'Jakpa Evening River Proverb',
              contentText: 'Water remembers every bend without losing its source.',
              contextNote: 'Attributed by elder',
              epistemicStatus: 'CONTRIBUTOR_ATTRIBUTED_UNVERIFIED',
              version: 1,
              lifecycleStatus: 'ACTIVE',
              verifiedFact: false,
              physicalControl: 'NOT_EXECUTED',
            },
          },
          { status: 201 },
        ),
      '/api/v1/house/ete/memories/mem-ui-1/correct': () =>
        json({
          success: true,
          memory: {
            id: 'mem-ui-1',
            consentId: 'consent-ui-1',
            organId: 'resonance',
            kind: 'oral-history',
            contributorId: 'human-root',
            title: 'Jakpa Evening River Proverb',
            contentText: 'Water remembers every bend and returns clean.',
            contextNote: 'Attributed by elder',
            epistemicStatus: 'CORRECTED_ATTRIBUTED',
            version: 2,
            lifecycleStatus: 'ACTIVE',
            verifiedFact: false,
            physicalControl: 'NOT_EXECUTED',
          },
        }),
      '/api/v1/house/ete/bridge': () =>
        json(
          {
            success: true,
            exchange: {
              id: 'bridge-ui-1',
              consentId: 'consent-ui-1',
              organId: 'flow',
              resourceCategory: 'community',
              need: 'Share anonymized rainwater surplus status',
              affectedScope: 'Aggregate cistern liters only; no names',
              purpose: 'Neighborhood dry-season water coordination',
              recipient: 'jakpa-watershed-mesh',
              retentionDays: 7,
              revocationPath: 'POST /v1/house/ete/consents/consent-ui-1/revoke',
              minimizedPayload: '{"surplusBand":"MODERATE"}',
              dataMinimized: true,
              soulPreflightStatus: 'VERIFIED',
              sanctuaryStatus: 'ENFORCED_LOCAL_ONLY',
              dispatchStatus: 'QUEUED_LOCAL_OUTBOX',
              transport: 'NONE',
              externalNetworkSent: false,
              physicalControl: 'NOT_EXECUTED',
            },
          },
          { status: 201 },
        ),
      '/api/v1/house/ete/bridge/bridge-ui-1/observe': () =>
        json({
          success: true,
          exchange: {
            id: 'bridge-ui-1',
            consentId: 'consent-ui-1',
            organId: 'flow',
            resourceCategory: 'community',
            need: 'Share anonymized rainwater surplus status',
            affectedScope: 'Aggregate cistern liters only; no names',
            purpose: 'Neighborhood dry-season water coordination',
            recipient: 'jakpa-watershed-mesh',
            retentionDays: 7,
            revocationPath: 'POST /v1/house/ete/consents/consent-ui-1/revoke',
            minimizedPayload: '{"surplusBand":"MODERATE"}',
            dataMinimized: true,
            soulPreflightStatus: 'VERIFIED',
            sanctuaryStatus: 'ENFORCED_LOCAL_ONLY',
            dispatchStatus: 'OBSERVED_RECONCILED',
            transport: 'NONE',
            externalNetworkSent: false,
            physicalControl: 'NOT_EXECUTED',
          },
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.type(screen.getByLabelText('Active Consent ID'), 'consent-ui-1');

    // Slice 5 Actions bound to Delta node
    await user.click(screen.getByRole('button', { name: 'Delta Learning' }));
    expect(screen.getByRole('tab', { name: 'Actions (Slice 5)' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'Propose Action' }));
    expect(screen.getByText('PROPOSED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByText('APPROVED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/PHYSICAL_DRIVER_NOT_ATTACHED.*physicalControl=NOT_EXECUTED/);

    // Slice 6 Generational Memory bound to Resonance node (never verified truth)
    await user.click(screen.getByRole('button', { name: 'Resonance Roots' }));
    expect(screen.getByRole('tab', { name: 'Memories (Slice 6)' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'Record Attributed Memory' }));
    const memoryList = screen.getByRole('list');
    expect(within(memoryList).getByText('CONTRIBUTOR_ATTRIBUTED_UNVERIFIED')).toBeInTheDocument();
    expect(within(memoryList).getByText(/verifiedFact=false/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Apply Correction' }));
    expect(within(memoryList).getByText('CORRECTED_ATTRIBUTED')).toBeInTheDocument();

    // Slice 7 Macro-Micro Civic Bridge (transport=NONE, externalNetworkSent=false)
    await user.click(screen.getByRole('tab', { name: 'Civic Bridge (Slice 7)' }));
    await user.click(screen.getByRole('button', { name: 'Stage Civic Exchange' }));
    const bridgeList = screen.getByRole('list');
    expect(within(bridgeList).getByText('QUEUED_LOCAL_OUTBOX')).toBeInTheDocument();
    expect(within(bridgeList).getByText(/transport=NONE · externalNetworkSent=false/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reconcile Observed' }));
    expect(within(bridgeList).getByText('OBSERVED_RECONCILED')).toBeInTheDocument();
  });

  it('preserves UNKNOWN cleanly on non-JSON 502 overview errors and aborts on unmount', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Probe Live ETE House/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/HTTP_502.*HTTP 502.*UNKNOWN/i);

    let seenSignal: AbortSignal | undefined;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: RequestInfo | URL, init?: RequestInit) => {
        if (!seenSignal && init?.signal) seenSignal = init.signal;
        return new Promise(() => {});
      },
    );
    const second = render(<EteHousePanel onClose={() => {}} />);
    const buttons = screen.getAllByRole('button', { name: /Probe Live ETE House/i });
    await user.click(buttons.at(-1)!);
    await waitFor(() => expect(seenSignal).toBeDefined());
    second.unmount();
    expect(seenSignal?.aborted).toBe(true);
  });
});
