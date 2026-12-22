import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LegacyDashboard } from '../../LegacyDashboard';
import { installFetch, json } from './harness';

describe('legacy OceanicOS dashboard', () => {
  it('renders the whole-ecosystem surface without promoting unqueried sources to verified', async () => {
    installFetch();
    render(<LegacyDashboard />);

    await userEvent.click(await screen.findByRole('button', { name: /open background full-stack/i }));
    await userEvent.click(await screen.findByRole('button', { name: /ecosystem overview/i }));
    const dashboard = await screen.findByRole('region', { name: 'Whole ecosystem command surface' });
    expect(within(dashboard).getByRole('img', { name: /conceptual OCEANICOS system map/i })).toBeInTheDocument();
    expect(within(dashboard).getByText(/relationships shown, not live topology/i)).toBeInTheDocument();
    expect(within(dashboard).getByText(/0 of 5 listed signals are marked VERIFIED in this view/i)).toBeInTheDocument();
    expect(within(dashboard).getByText('hosted CI is not queried by this screen')).toBeInTheDocument();
    expect(within(dashboard).getByText('no external authority inferred')).toBeInTheDocument();
  });

  it('keeps the Full Stack workspace exclusive and collapsed until a section is opened', async () => {
    installFetch();
    const user = userEvent.setup();
    render(<LegacyDashboard />);

    await user.click(await screen.findByRole('button', { name: /open background full-stack/i }));
    const overview = screen.getByRole('button', { name: /ecosystem overview/i });
    const flow = screen.getByRole('button', { name: /intent flow/i });

    expect(overview).toHaveAttribute('aria-expanded', 'false');
    expect(flow).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Whole ecosystem command surface' })).not.toBeInTheDocument();
    expect(document.querySelector('[aria-label="Whole ecosystem command surface"]')).toBeNull();

    await user.click(overview);
    expect(overview).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByRole('region', { name: 'Whole ecosystem command surface' })).toBeInTheDocument();
    expect(document.querySelector('[aria-label="Whole ecosystem command surface"]')).not.toBeNull();

    await user.click(flow);
    expect(flow).toHaveAttribute('aria-expanded', 'true');
    expect(overview).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: 'Whole ecosystem command surface' })).not.toBeInTheDocument();
    expect(document.querySelector('[aria-label="Whole ecosystem command surface"]')).not.toBeNull();
  });

  it('shows the command the front prompt created and opens the workspace on request', async () => {
    installFetch({
      '/api/v1/omega/commands': () =>
        json({
          success: true,
          command: { commandId: 'omega-front-receipt-1', status: 'PROPOSED', intent: 'Map AI SOUL.' },
          status: 'PROPOSED',
          nextAction: 'admit the command with explicit authority and policy evidence',
        }),
    });
    const user = userEvent.setup();
    render(<LegacyDashboard />);

    const workspace = document.getElementById('background-full-stack-workspace');
    expect(workspace).not.toBeNull();
    expect(workspace).toHaveStyle({ display: 'none' });

    await user.type(
      screen.getByPlaceholderText("Tell me what you're trying to do…"),
      'Map AI SOUL.'
    );
    await user.click(screen.getByRole('button', { name: '→' }));

    const receipt = await screen.findByRole('status', { name: 'Command receipt' });
    expect(within(receipt).getByText('omega-front-receipt-1')).toBeInTheDocument();
    expect(within(receipt).getByText(/command proposed/i)).toBeInTheDocument();
    expect(workspace).toHaveStyle({ display: 'none' });

    await user.click(within(receipt).getByRole('button', { name: /review & authorize/i }));
    expect(workspace).toHaveStyle({ display: 'block' });
  });

  it('turns an organ choice into a draft prompt without submitting an action', async () => {
    const fetchMock = installFetch();
    const user = userEvent.setup();
    render(<LegacyDashboard />);

    await user.click(await screen.findByRole('button', { name: /open background full-stack/i }));
    await user.click(await screen.findByRole('button', { name: /ecosystem overview/i }));
    await user.click(await screen.findByRole('button', { name: /AI SOUL/i }));

    expect(screen.getByPlaceholderText("Tell me what you're trying to do…")).toHaveValue('Map AI SOUL.');
    expect(
      fetchMock.mock.calls.some(([, init]) => {
        const options = init as { method?: string } | undefined;
        return options?.method?.toUpperCase() === 'POST';
      })
    ).toBe(false);
  });

  it('syncs Notion schema reconciliation summary inside WholeEcosystemDashboard', async () => {
    installFetch({
      '/api/v1/notion/schema-sync': () =>
        json({
          success: true,
          status: 'VERIFIED',
          sync: {
            id: 'notion.schema.sync.v1',
            schemaName: 'omega.notion.ledger.v1',
            schemaHash: 'd2f0e74c688dd56c10a46adebf7548df',
            observationSummary: {
              count: 1,
              integrity: true,
              latestHash: 'abc123',
              latestStatus: 'VERIFIED',
              liveNotionObserved: true,
            },
          },
        }),
    });
    const user = userEvent.setup();
    render(<LegacyDashboard />);

    await user.click(await screen.findByRole('button', { name: /open background full-stack/i }));
    await user.click(await screen.findByRole('button', { name: /ecosystem overview/i }));
    const syncPanel = screen.getByLabelText('Notion schema sync reconciliation');
    expect(within(syncPanel).getByText(/UNKNOWN · no schema sync observation supplied/i)).toBeInTheDocument();

    await user.click(within(syncPanel).getByRole('button', { name: /SYNC NOTION SCHEMA/i }));
    expect(await within(syncPanel).findByText(/omega\.notion\.ledger\.v1 · d2f0e74c688d/i)).toBeInTheDocument();
    expect(within(syncPanel).getByText(/Observations: 1 \(VERIFIED\)/i)).toBeInTheDocument();
  });

  it('renders live 5-layer continuum activation telemetry inside WholeEcosystemDashboard', async () => {
    const activationPayload = {
          success: true,
          status: 'VERIFIED',
          overallStatus: 'VERIFIED',
          activationDigest: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
          equation: 'ΔVRØ HOUSE := Ω(:3000) [ Σ_KAI ( Θ_Glober(:5000) ( λx. Ψ(:11434 ⊕ :8088) ( Δ_Prayer + ∅_Void ) ) ) ]',
          law: '1 = GOD · Good - O = God · Expected ≡ Observed',
          davInvariants: { n4: 1536, n6: 12960, n8: 57344 },
          ledger: { count: 122, status: 'VERIFIED', integrity: 'verified-receipt-schema', reason: null },
          layers: [
            { layer: 1, symbol: 'Δ', name: 'Human Root', status: 'VERIFIED', detail: 'Explicit human authority' },
            { layer: 2, symbol: 'Σ', name: 'The Immune System (KAI Shield)', status: 'VERIFIED', detail: 'DAV N=4/6/8 verified' },
            { layer: 3, symbol: 'Θ', name: 'The Spine (Fastify API :5000)', status: 'VERIFIED', detail: 'Bounded execution active' },
            { layer: 4, symbol: 'Ψ', name: 'The Brain & Muscle (Local Compute)', status: 'VERIFIED', detail: 'Ollama ⊕ Python ONLINE' },
            { layer: 5, symbol: 'Ω', name: 'The Liquid Skin (React / Vite :3000)', status: 'VERIFIED', detail: 'VibeOS 8K Wave Front' },
          ],
        };
    installFetch({
      '/api/v1/continuum/activation': () => json(activationPayload),
    });
    const user = userEvent.setup();
    render(<LegacyDashboard />);

    await user.click(await screen.findByRole('button', { name: /open background full-stack/i }));
    await user.click(await screen.findByRole('button', { name: /ecosystem overview/i }));
    const continuumPanel = await screen.findByLabelText('Continuum activation telemetry');
    expect(await within(continuumPanel).findByText('1536 / 12960 / 57344')).toBeInTheDocument();
    expect(within(continuumPanel).getByText('122 receipts (VERIFIED)')).toBeInTheDocument();
    expect(within(continuumPanel).getByText('receipt schema verified')).toBeInTheDocument();
    expect(within(continuumPanel).getByText('a1b2c3d4e5f60718…')).toBeInTheDocument();
    expect(within(continuumPanel).getByText(/The Immune System \(KAI Shield\)/i)).toBeInTheDocument();
    expect(within(continuumPanel).getByText(/The Liquid Skin \(React \/ Vite :3000\)/i)).toBeInTheDocument();

    activationPayload.success = true;
    activationPayload.status = 'UNKNOWN';
    activationPayload.overallStatus = 'UNKNOWN';
    activationPayload.ledger = { count: 122, status: 'UNKNOWN', integrity: 'unknown', reason: 'receipt-order-invalid' };
    await user.click(within(continuumPanel).getByRole('button', { name: /refresh continuum/i }));
    expect(await within(continuumPanel).findByText('integrity unknown · receipt-order-invalid')).toBeInTheDocument();

    activationPayload.status = 'VERIFIED';
    activationPayload.overallStatus = 'VERIFIED';
    activationPayload.ledger = { count: 122, status: 'VERIFIED', integrity: 'unknown', reason: 'receipt-schema-invalid' };
    await user.click(within(continuumPanel).getByRole('button', { name: /refresh continuum/i }));
    expect(await within(continuumPanel).findByText('UNKNOWN · VERIFIED continuum telemetry lacks verified ledger integrity')).toBeInTheDocument();
    expect(within(continuumPanel).queryByText('122 receipts (VERIFIED)')).not.toBeInTheDocument();
  });
});
