import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { installFetch, json } from './harness';

describe('current Oceanicos app shell', () => {
  beforeEach(() => {
    installFetch();
  });

  afterEach(() => {
    cleanup();
  });

  const renderApp = async () => {
    await act(async () => {
      render(<App />);
    });
  };

  it('keeps the front surface visible and the detailed workspace collapsed by default', async () => {
    await renderApp();

    expect(screen.getByRole('heading', { level: 1, name: /what shall we make real/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Invisible Online Computer' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /open background full-stack/i })
    ).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('background-full-stack-workspace')).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });

  it('shows a proposed command receipt without executing it', async () => {
    const fetchMock = installFetch({
      '/api/v1/omega/commands': () =>
        json({
          success: true,
          command: { commandId: 'omega-front-receipt-1', status: 'PROPOSED', intent: 'Map AI SOUL.' },
          status: 'PROPOSED',
          nextAction: 'admit the command with explicit authority and policy evidence',
        }),
    });
    const user = userEvent.setup();
    await renderApp();

    await user.type(
      screen.getByPlaceholderText("Tell me what you're trying to do…"),
      'Map AI SOUL.'
    );
    await user.click(screen.getByRole('button', { name: '→' }));

    const receipt = await screen.findByRole('status', { name: 'Command receipt' });
    expect(receipt).toHaveTextContent('Command PROPOSED · not executed');
    expect(receipt).toHaveTextContent('omega-front-receipt-1');
    expect(fetchMock.mock.calls.some(([url, init]) =>
      url === '/api/v1/omega/commands/omega-front-receipt-1/execute'
      || (init as { method?: string } | undefined)?.method?.toUpperCase() === 'POST'
        && url !== '/api/v1/omega/commands'
    )).toBe(false);
  });

  it('surfaces a proposal error instead of showing a successful receipt', async () => {
    installFetch({
      '/api/v1/omega/commands': () => json({ message: 'command service unavailable' }, { status: 503 }),
    });
    const user = userEvent.setup();
    await renderApp();

    await user.type(
      screen.getByPlaceholderText("Tell me what you're trying to do…"),
      'Review the current state.'
    );
    await user.click(screen.getByRole('button', { name: '→' }));

    expect(await screen.findByText('command service unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Command receipt' })).not.toBeInTheDocument();
  });

  it('renders the latest omega command water-flow trace and keeps it UNKNOWN', async () => {
    installFetch({
      '/api/v1/omega/commands': () =>
        json({ success: true, count: 1, commands: [{ commandId: 'omega-flow-1', status: 'REVIEW' }] }),
      '/api/v1/omega/commands/omega-flow-1': () =>
        json({
          success: true,
          command: { commandId: 'omega-flow-1', status: 'REVIEW' },
          waterFlow: [
            {
              flowVersion: 'omega.water-flow.v1',
              sequence: 0,
              stage: 'REALITY',
              state: 's0',
              transition: 'observe:s0',
              traceId: 'omega-flow-1',
              deterministic: true,
              bounds: { maxSteps: 2 },
              provenance: { source: 'local-water-flow', verified: false, note: 'bounded' },
            },
            {
              flowVersion: 'omega.water-flow.v1',
              sequence: 1,
              stage: 'ATTENTION',
              state: 's0',
              transition: 'attention:map',
              traceId: 'omega-flow-1',
              deterministic: true,
              bounds: { maxSteps: 2 },
              provenance: { source: 'local-water-flow', verified: false, note: 'bounded' },
            },
          ],
        }),
    });
    const user = userEvent.setup();
    await renderApp();

    await user.click(screen.getByRole('button', { name: /open background full-stack/i }));
    const panel = screen.getByRole('region', { name: 'KAI bounded water-flow trace' });
    expect(await within(panel).findByText(/trace: omega-flow-1/)).toBeInTheDocument();
    expect(within(panel).getByText('UNKNOWN')).toBeInTheDocument();
    expect(within(panel).getByText(/provenance.verified remains false/)).toBeInTheDocument();
  });

  it('leaves the water-flow panel NOT_EXECUTED when no omega command is readable', async () => {
    installFetch({
      '/api/v1/omega/commands': () => json({ success: true, count: 0, commands: [] }),
    });
    const user = userEvent.setup();
    await renderApp();

    await user.click(screen.getByRole('button', { name: /open background full-stack/i }));
    const panel = await screen.findByRole('region', { name: 'KAI bounded water-flow trace' });
    expect(within(panel).getByText('NOT_EXECUTED')).toBeInTheDocument();
    expect(within(panel).getByText(/No pipeline receipt supplied/)).toBeInTheDocument();
  });
});
