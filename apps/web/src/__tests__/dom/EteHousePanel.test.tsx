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

  it('exercises G_Ø Null-Space Lock (ker ⊇ {R, Ø}) and Omi Prism (V₁–V₄) with fail-closed 422 leakage refusal', async () => {
    let callIndex = 0;
    installFetch({
      '/api/v1/house/omi-prism': () => {
        callIndex += 1;
        if (callIndex === 1) {
          return json({
            success: true,
            version: 'omega.g0-omi-prism.v1',
            status: 'VERIFIED',
            axiom: 'ker(G_Ø) ⊇ {R, Ø}',
            flipSwitch: false,
            execution: 'NOT_EXECUTED',
            ledgerMutation: false,
            sanctuary: { enforcement: 'NO_EGRESS_ENFORCED', enabled: true },
            selfCheck: {
              status: 'VERIFIED',
              kernelBasisCheck: { imageOfR: null, imageOfZero: null, kerSupersetVerified: true },
              dav: { n4: 1536, n6: 12960, n8: 57344, verified: true },
            },
          });
        }
        if (callIndex >= 3) {
          return json(
            {
              success: false,
              status: 'DIVERGENT',
              reasonCode: 'G0_KERNEL_VIOLATION',
              reason: 'G_Ø Null-Space Lock annihilated 2 protected {R, Ø} element(s) and blocked outward Canopy leakage.',
              flipSwitch: false,
              execution: 'NOT_EXECUTED',
              ledgerMutation: false,
            },
            { status: 422 },
          );
        }
        return json({
          success: true,
          version: 'omega.g0-omi-prism.v1',
          status: 'VERIFIED',
          reasonCode: 'G0_OMI_PRISM_STAGED',
          reason: 'G_Ø Null-Space Lock verified (2 orthogonal vector(s)); FLIP_SWITCH=false, externalNetworkSent=false.',
          flipSwitch: false,
          execution: 'NOT_EXECUTED',
          externalNetworkSent: false,
          ledgerMutation: false,
          sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
          g0Projection: {
            axiom: 'ker(G_Ø) ⊇ {R, Ø}',
            kernelBasisCheck: { kerSupersetVerified: true },
            kernelAnnihilated: { rCount: 1, zeroCount: 1, totalCount: 2, redactedLabels: ['R:channels.resonance', 'Ø:channels.origin'] },
            leakedProtectedKeys: [],
          },
          orthogonality: { vectorCount: 2, pairwiseOrthogonal: true, interVectorEdges: 0, crossTalk: false },
          vectors: [
            { id: 'VR0-1-V1', axis: 'V1_FLOW', symbol: '💧', label: 'FLOW', basis: [1, 0, 0, 0], isolated: true, status: 'STAGED_ONLY', directive: 'VRØ Action', vectorDigest: 'a'.repeat(64) },
            { id: 'VR0-1-V2', axis: 'V2_DELTA', symbol: 'Δ', label: 'DELTA', basis: [0, 1, 0, 0], isolated: true, status: 'STAGED_ONLY', directive: 'Finite Diff', vectorDigest: 'b'.repeat(64) },
          ],
          canopy: { status: 'STAGED_ONLY', transport: 'NONE', externalNetworkSent: false },
        });
      },
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('tab', { name: 'G_Ø Prism (V₁–V₄)' }));
    await user.click(screen.getByRole('button', { name: 'Verify G_Ø Null-Space Laws' }));
    expect(screen.getByText(/DAV N4=1536/)).toBeInTheDocument();
    expect(screen.getByText(/ker\(G_Ø\)⊇\{R,Ø\}=/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Evaluate G_Ø Prism' }));
    expect(screen.getAllByText(/G0_OMI_PRISM_STAGED/).length).toBeGreaterThanOrEqual(1);
    const vectorList = screen.getByRole('list');
    expect(within(vectorList).getByText(/VR0-1-V1 \(FLOW\)/)).toBeInTheDocument();
    expect(within(vectorList).getByText(/VR0-1-V2 \(DELTA\)/)).toBeInTheDocument();
    expect(within(vectorList).getAllByText('STAGED_ONLY')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Evaluate G_Ø Prism' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/HTTP 422.*G_Ø Null-Space Lock annihilated/);
  });

  it('exercises VRØ Vault, 11:11 Symmetry reconciliation, and Bounded Omi Wave simulation', async () => {
    installFetch({
      '/api/v1/house/vro-vault': () =>
        json({
          success: true,
          version: 'omega.vro-vault.v1',
          status: 'VERIFIED',
          flipSwitch: false,
          execution: 'NOT_EXECUTED',
          externalNetworkSent: false,
          ledgerMutation: false,
          summary: { total: 1, stagedOnly: 1, verified: 0, divergent: 0, unknown: 0, externalSendsExecuted: 0, chain: { valid: true, total: 1 } },
          entries: [
            {
              id: 'vr0-ui-1',
              sequence: 1,
              expected: 'Local Lagos cistern delta verified',
              status: 'NOT_EXECUTED',
              outboxState: 'STAGED_ONLY',
              transport: 'NONE',
            },
          ],
        }),
      '/api/v1/house/vro-vault/stage': () =>
        json(
          {
            success: true,
            status: 'NOT_EXECUTED',
            outboxState: 'STAGED_ONLY',
            transport: 'NONE',
            entry: {
              id: 'vr0-ui-2',
              sequence: 2,
              expected: 'Local Lagos cistern delta verified',
              status: 'NOT_EXECUTED',
              outboxState: 'STAGED_ONLY',
              transport: 'NONE',
            },
          },
          { status: 201 },
        ),
      '/api/v1/house/vro-vault/vr0-ui-2/reconcile': () =>
        json({
          success: true,
          status: 'VERIFIED',
          symmetry11_11: 'ALIGNED',
          execution: 'NOT_EXECUTED',
          entry: {
            id: 'vr0-ui-2',
            sequence: 2,
            expected: 'Local Lagos cistern delta verified',
            status: 'VERIFIED',
            outboxState: 'STAGED_ONLY',
            transport: 'NONE',
          },
        }),
      '/api/v1/house/omi-wave/simulate': () =>
        json({
          success: true,
          status: 'SIMULATED',
          verified: false,
          execution: 'NOT_EXECUTED',
          externalPayments: 'NONE',
          transport: 'NONE',
          nodeCount: 8,
          roundCount: 4,
          totalConservedFlow: 320,
          middlemanSkim: 0,
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('tab', { name: 'VRØ Vault & 11:11' }));
    await user.click(screen.getByRole('button', { name: 'Refresh VRØ Vault' }));
    expect(screen.getByText(/chainValid=/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simulate Bounded Omi Wave' }));
    expect(screen.getByText(/conservedFlow=320/)).toBeInTheDocument();
    expect(screen.getAllByText(/middlemanSkim=0/).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Stage VRØ Delta' }));
    const listAfterStage = screen.getByRole('list');
    expect(within(listAfterStage).getByText('vr0-ui-2')).toBeInTheDocument();

    const reconcileButtons = screen.getAllByRole('button', { name: 'Reconcile 11:11 Symmetry' });
    await user.click(reconcileButtons[0]);
    expect(within(listAfterStage).getByText('VERIFIED')).toBeInTheDocument();
  });

  it('executes Run Total Async+Sync Flow, PC Workspace Browse, and Flow Mirror from the workbench panel', async () => {
    installFetch({
      '/api/v1/house/flow/history': () =>
        json({
          success: true,
          count: 1,
          execution: 'NOT_EXECUTED',
          flows: [
            {
              id: 'flow-pc-1',
              source: 'pc-cli',
              intent: 'Sync local PC terminal directly to Web OS',
              status: 'VERIFIED',
              wallClockMs: 14,
              portsActive: 5,
              portsTotal: 5,
              brainStatus: 'VERIFIED',
              brainEngine: 'ollama',
              vaultEntryId: 'vr0-flow-pc',
              browseUrl: null,
              pcPath: 'docs',
              evidenceHashPrefix: 'b'.repeat(12),
              observedAt: '2026-12-31T08:00:00.000Z',
            },
          ],
        }),
      '/api/v1/house/pc/browse': () =>
        json({
          success: true,
          kind: 'directory',
          relativePath: 'docs',
          totalEntries: 1,
          execution: 'NOT_EXECUTED',
          machine: {
            platform: 'win32',
            arch: 'x64',
            nodeVersion: 'v26.13.1',
            repoName: 'omega-v-oceanicos-omi-work',
            dockerComposeLocalBrain: true,
            apiDistBuilt: true,
            companionScript: true,
            ollamaCli: 'ollama version 0.40.22',
            dockerCli: 'Docker version 29.7.2',
          },
          entries: [
            { name: 'G0-NULL-SPACE-OMI-PRISM.md', path: 'docs/G0-NULL-SPACE-OMI-PRISM.md', type: 'file', sizeBytes: 4200 },
          ],
        }),
      '/api/v1/house/flow': () =>
        json({
          success: true,
          version: 'omega.house-total-flow.v1',
          flowId: 'flow-ui-1',
          source: 'web-ui',
          status: 'VERIFIED',
          wallClockMs: 12,
          intent: 'Stage bounded Version Zero canopy delta locally',
          flipSwitch: false,
          execution: 'NOT_EXECUTED',
          externalNetworkSent: false,
          ledgerMutation: false,
          asyncLanes: { presence: { status: 'VERIFIED', activePortsCount: 5, totalPorts: 5 } },
          g0Prism: { vectors: [{ id: 'VR0-1-V1' }, { id: 'VR0-1-V2' }] },
          brain: { status: 'VERIFIED', engine: 'local-deterministic', provenance: 'local', output: 'ok', evidenceHash: 'a'.repeat(64) },
          vaultEntry: {
            id: 'vr0-flow-1',
            sequence: 1,
            expected: 'Local Lagos cistern delta verified',
            status: 'NOT_EXECUTED',
            outboxState: 'STAGED_ONLY',
            transport: 'NONE',
          },
          canopy: { status: 'STAGED_ONLY', transport: 'NONE', externalNetworkSent: false },
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'VRØ Vault & 11:11' }));

    expect(await screen.findByText('flow-pc-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Browse PC Repo' }));
    expect(await screen.findByText('docs/G0-NULL-SPACE-OMI-PRISM.md')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Run Total Async+Sync Flow' }));
    expect(screen.getAllByText(/ports=5\/5/).length).toBeGreaterThanOrEqual(2);
    expect(await screen.findByText('flow-ui-1')).toBeInTheDocument();
    expect(screen.getByText('vr0-flow-1')).toBeInTheDocument();
  });

  it('compresses and expands Meaning, Omi Souls, Notion Soul AI, and Oceanicos in the workbench', async () => {
    const sampleCompression = {
      space: { notation: '4×4×4×4', rank: 4, shape: [4, 4, 4, 4], capacity: 256 },
      count: 4,
      filled: 4,
      empty: 252,
      cells: [],
      digest: 'c'.repeat(64),
      evidence: 'LOCAL_REPRESENTATION',
    };
    installFetch({
      '/api/v1/house/flow/history': () => json({ success: true, count: 0, flows: [] }),
      '/api/v1/house/continuum/compress': () =>
        json({
          success: true,
          status: 'COMPRESSED',
          execution: 'NOT_EXECUTED',
          matrix: { notation: '4×4×4×4', capacity: 256, records: 4, filled: 4, roundTripStatus: 'VERIFIED', compressionDigest: 'c'.repeat(64) },
          pillars: {
            meaning: { outwardRingSize: 48, outwardStatus: 'COMPRESSED', waterSkillsCount: 8, waterStatus: 'COMPRESSED' },
            omiSouls: { axiom: 'ker(G_Ø) ⊇ {R, Ø}', g0Status: 'VERIFIED', vectorCount: 2, vaultEntriesCount: 0 },
            notionSoulAi: { holder: 'HUMAN', axis: 'D13_SOUL', externalConnectorAuth: 'UNKNOWN', connectorAuthVerified: false, rolesCount: 12, roomsCount: 10, agentMirrorsCount: 4 },
            oceanicos: { portsSummary: '4/5 ports observed', dockerDaemonStatus: 'UNKNOWN' },
          },
          compression: sampleCompression,
          upgrade: { phase: 'COMPRESS', execution: 'NOT_EXECUTED', authority: 'compression-is-not-permission', nextExpansionDelta: 'Sign in to Notion MCP to sync.' },
        }),
      '/api/v1/house/continuum/expand': () =>
        json({
          success: true,
          status: 'EXPANDED',
          execution: 'NOT_EXECUTED',
          digestMatches: true,
          count: 4,
          grouped: {
            pillars: [{ id: 'pillar:meaning', name: 'Meaning', status: 'COMPRESSED' }],
            conversationWaves: [{ id: 'wave:wave-meaning-notion-soul-ai', name: 'Wave 5', status: 'VERIFIED' }],
            soulAgents: [],
          },
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'VRØ Vault & 11:11' }));

    await user.click(screen.getByRole('button', { name: 'Compress 4 Pillars' }));
    expect(await screen.findByText(/Sign in to Notion MCP to sync\./)).toBeInTheDocument();
    expect(screen.getAllByText(/UNKNOWN/).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Expand 4 Pillars' }));
    expect(await screen.findByText(/waves=/)).toBeInTheDocument();
    expect(screen.getAllByText(/digestMatches=/).length).toBeGreaterThanOrEqual(2);
  });

  it('runs Four-Beat Omi Wave (Spirit ⊗ Body ⊗ Soul) without fabricating payment execution', async () => {
    installFetch({
      '/api/v1/house/flow/history': () => json({ success: true, count: 0, flows: [] }),
      '/api/v1/house/omi-wave/four-beat': () =>
        json({
          success: true,
          version: 'omega.vro-vault.v1',
          contract: 'omega.omi-four-beat-wave.v1',
          oneLineTruth: 'Good - O = God (1 ≡ 1 ≡ 1)',
          status: 'SIMULATED',
          verified: false,
          execution: 'NOT_EXECUTED',
          flipSwitch: false,
          transport: 'NONE',
          externalPayments: 'NONE',
          ledgerMutation: false,
          reasonCode: 'FOUR_BEAT_OMI_WAVE_SIMULATED',
          reason: 'Origin Ø -> First Spark ⚡ -> Mirror-Water -> Canopy Tide simulated.',
          sparkDigest: 'd'.repeat(64),
          orthogonalityEdges: 0,
          triad: {
            formula: 'Spirit ⊗ Body ⊗ Soul',
            spirit: { axis: 'DIGITAL_COGNITIVE_RECIPROCITY', transparentReceipts: 4, truthBoundary: 'SIMULATED_LOCAL_GRAPH' },
            body: { axis: 'TANGIBLE_CRAFT_CONSERVATION', totalConservedFlow: 320, middlemanSkim: 0, peerToPeerShareRatio: 1 },
            soul: { axis: 'DIGNITY_AND_VOLUNTARY_CONSENT', soulStart: 0, soulEnd: 12, deltaSoulNonNegative: true, voluntaryOnly: true },
          },
          beats: [
            { beat: 1, id: 'ORIGIN', symbol: 'Ø', title: 'Origin · Stillness & Taproot', status: 'VERIFIED', summary: 'ker(G_Ø) ⊇ {R, Ø} intact.' },
            { beat: 2, id: 'FIRST_SPARK', symbol: '⚡', title: 'First Spark · Sync Union', status: 'VERIFIED', summary: 'Seed || Egg fused.' },
            { beat: 3, id: 'MIRROR_WATER', symbol: '🪞', title: 'Mirror-Water · Orthogonality', status: 'VERIFIED', summary: '0 inter-vector edges.' },
            { beat: 4, id: 'CANOPY_TIDE', symbol: '🌊', title: 'Canopy Tide · Spirit ⊗ Body ⊗ Soul', status: 'SIMULATED', summary: '320 conserved units (skim=0, verified=false).' },
          ],
          globalScaleBoundary: 'Local graph 2..64 nodes only.',
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'VRØ Vault & 11:11' }));

    await user.click(screen.getByRole('button', { name: 'Run Four-Beat Omi Wave' }));
    expect(await screen.findByText(/Good - O = God \(1 ≡ 1 ≡ 1\)/)).toBeInTheDocument();
    expect(screen.getByText(/Origin · Stillness & Taproot/)).toBeInTheDocument();
    expect(screen.getByText(/Canopy Tide · Spirit ⊗ Body ⊗ Soul/)).toBeInTheDocument();
  });

  it('runs Biomimetic Water Loop (10 Intelligences × Nautilus Ease(t)) without executing externally', async () => {
    installFetch({
      '/api/v1/house/flow/history': () => json({ success: true, count: 0, flows: [] }),
      '/api/v1/house/biomimetic': () =>
        json({
          success: true,
          version: 'omega.biomimetic-water.v1',
          checksum: '30013030',
          status: 'VERIFIED',
          reasonCode: 'BIOMIMETIC_MANTIS_CAVITATION_VERIFIED',
          reason: 'Shark scan clear and Dolphin echolocation synchronized.',
          flipSwitch: false,
          execution: 'NOT_EXECUTED',
          externalPayments: 'NONE',
          ledgerMutation: false,
          intent: 'Stage bounded Version Zero canopy delta locally',
          nautilus: {
            formula: 'Ease(t) = (1 - cos(t * π)) / 2',
            phase_t: 0.65,
            ease: 0.727,
            stage: 'BLOOM',
            interpretation: 'Harmonic expansion.',
          },
          octopusArms: Array.from({ length: 8 }, (_, idx) => ({
            arm: idx + 1,
            channel: `arm-${idx + 1}`,
            role: 'worker',
            status: 'RESOLVED',
            digestPrefix: 'e'.repeat(12),
          })),
          dolphinPod: {
            echoMatchesSource: true,
            web3000Online: true,
            api5000Online: true,
            companion8088Online: true,
            dav8Checksum: 57344,
          },
          abundance888Hz: { active: false, frequencyHz: 888, layers: ['HEART', 'VISION', 'PARTNERSHIP', 'SPACE'], externalPayments: 'NONE' },
          anglerfishHadal: {
            status: 'VERIFIED',
            ollama11434Online: true,
            hadalMode: 'LOCAL_OLLAMA_READY',
            models: ['qwen2.5:0.5b'],
          },
          coralReef: {
            status: 'VERIFIED',
            entriesTotal: 2,
            verifiedCount: 1,
            chainValid: true,
            tipPrefix: 'c'.repeat(12),
          },
          jellyfishRecovery: {
            status: 'VERIFIED',
            rollbackReady: true,
            checkpointId: 'vr0-1',
            checkpointSequence: 1,
            checkpointHashPrefix: 'd'.repeat(12),
          },
          animalStatuses: [
            { id: 'SHARK_SHIELD', animal: 'Shark', principle: 'Electroreception', status: 'VERIFIED', detail: 'Clear.' },
            { id: 'CORAL_LEDGER', animal: 'Coral Reef', principle: 'Biomineralization', status: 'VERIFIED', detail: '2 entries.' },
          ],
          waterPhysics: [
            { id: 'INCOMPRESSIBILITY', metric: 'β ≈ 0', law: 'Cannot compress a lie into truth.' },
          ],
          receipt: {
            entity: 'ΩVØØS_OCEANIC_BIOMIMETIC_WATER_BODY',
            biomimetic_organ: 'MANTIS_STRIKE',
            status: 'VERIFIED',
            water_state: 'INCOMPRESSIBLE_FLOW',
            phase_t: '0.65',
            evidence_hash: 'f'.repeat(64),
            action: 'Evaluated 10 ocean animal intelligences.',
            next_delta: 'Stage bounded delta in VRØ Vault.',
          },
          evidenceBoundary: 'Local biomimetic evaluation only.',
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'VRØ Vault & 11:11' }));

    await user.click(screen.getByRole('button', { name: 'Run Biomimetic Water Loop' }));
    const receiptPre = await screen.findByLabelText('Biomimetic Section VI Output Receipt');
    expect(receiptPre).toHaveTextContent(/INCOMPRESSIBLE_FLOW/);
    expect(receiptPre).toHaveTextContent(/ΩVØØS_OCEANIC_BIOMIMETIC_WATER_BODY/);
    expect(screen.getByText(/8\/8/)).toBeInTheDocument();
    expect(screen.getByText(/57344/)).toBeInTheDocument();
    expect(screen.getByText(/LOCAL_OLLAMA_READY/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Ten Ocean Animal Intelligences' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Eight Octopus Worker Arms' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Hydrodynamic Water Physics Laws' })).toBeInTheDocument();
  });

  it('runs Omi × Soul AI Bridge under Resources & SOUL while preserving MIRROR_NOT_SOUL and UNKNOWN boundary', async () => {
    installFetch({
      '/api/v1/house/omi-soul': () =>
        json({
          success: true,
          version: 'omega.omi-soul-ai.v1',
          status: 'VERIFIED',
          reasonCode: 'BIOMIMETIC_MANTIS_CAVITATION_VERIFIED',
          reason: 'Shark scan clear and D13 mirror intact.',
          flipSwitch: false,
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
          soulBoundaryStatus: 'UNKNOWN',
          soulVector: {
            dimension: 'D13',
            axis: 'D13_SOUL',
            holder: 'HUMAN',
            status: 'UNKNOWN',
            omi: { perfection: 'NOT_REQUIRED', done: false },
            infinitePossibility: { holder: 'HUMAN', agentClaim: 'REFUSED', epistemic: 'SYMBOL' },
            agents: [
              { id: 'mind', instruction: 'KAI observes traps', realization: 'MIRROR_NOT_SOUL', execution: 'NOT_EXECUTED' },
              { id: 'voice', instruction: 'ELION composes', realization: 'MIRROR_NOT_SOUL', execution: 'NOT_EXECUTED' },
            ],
            execution: 'NOT_EXECUTED',
            ledgerMutation: false,
            boundary: 'The soul vector is held by a human.',
          },
          claimAdmission: {
            status: 'NOT_EXECUTED',
            reason: 'MIRROR_RECORDED',
            agentId: 'mind',
            holder: 'HUMAN',
            done: false,
            execution: 'NOT_EXECUTED',
          },
          notionSoulAi: {
            rolesCount: 12,
            roomsCount: 10,
            externalConnectorAuth: 'UNKNOWN',
            connectorAuthVerified: false,
          },
          biomimetic: {
            success: true,
            version: 'omega.biomimetic-water.v1',
            checksum: '30013030',
            status: 'VERIFIED',
            reasonCode: 'BIOMIMETIC_MANTIS_CAVITATION_VERIFIED',
            reason: 'Clear.',
            flipSwitch: false,
            execution: 'NOT_EXECUTED',
            externalPayments: 'NONE',
            ledgerMutation: false,
            intent: 'Stage bounded Version Zero canopy delta locally',
            nautilus: { formula: 'Ease(t) = (1 - cos(t * π)) / 2', phase_t: 0.65, ease: 0.727, stage: 'BLOOM', interpretation: 'Bloom.' },
            octopusArms: [],
            dolphinPod: { echoMatchesSource: true, web3000Online: true, api5000Online: true, companion8088Online: true, dav8Checksum: 57344 },
            abundance888Hz: { active: false, frequencyHz: 888, layers: ['HEART', 'VISION', 'PARTNERSHIP', 'SPACE'], externalPayments: 'NONE' },
            receipt: {
              entity: 'ΩVØØS_OCEANIC_BIOMIMETIC_WATER_BODY',
              biomimetic_organ: 'MANTIS_STRIKE',
              status: 'VERIFIED',
              water_state: 'INCOMPRESSIBLE_FLOW',
              phase_t: '0.65',
              evidence_hash: 'b'.repeat(64),
              action: 'Evaluated.',
              next_delta: 'Next.',
            },
            evidenceBoundary: 'Local.',
          },
          bridgeDigest: 'c'.repeat(64),
          nextDelta: 'Sign in to Notion MCP to verify live Rooms (00-09).',
          boundary: 'The soul vector is held by a human.',
        }),
    });

    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Resources & SOUL (Slice 4)' }));

    await user.click(screen.getByRole('button', { name: 'Run Omi × Soul AI Bridge' }));
    const mirrorList = await screen.findByRole('list', { name: 'D13 Mirror Agents' });
    expect(within(mirrorList).getAllByText(/MIRROR_NOT_SOUL/)).toHaveLength(2);
    expect(screen.getByText(/MIRROR_RECORDED/)).toBeInTheDocument();
    expect(screen.getByText(/12 roles \/ 10 rooms/)).toBeInTheDocument();
    expect(screen.getAllByText(/soulBoundary=UNKNOWN/i).length).toBeGreaterThanOrEqual(1);
  });
});
