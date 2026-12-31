import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  EntityBodyPanel,
  type EntityBodyContract,
  type EntityVisibility,
} from '../../EntityBodyPanel';
import { EntityVisibilitySettings } from '../../EntityVisibilitySettings';
import { LegacyDashboard } from '../../LegacyDashboard';
import { installFetch, json } from './harness';

function makeEntityBody({
  llmVisibility = 'BACKGROUND',
  overrides = llmVisibility === 'BACKGROUND' ? 0 : 1,
}: {
  llmVisibility?: EntityVisibility;
  overrides?: number;
} = {}): EntityBodyContract {
  const entities = [
    {
      id: 'environment.web',
      name: 'Web',
      family: 'environment' as const,
      source: 'apps/web',
      integration: 'INTEGRATED' as const,
      integrationDetail: 'Vite dev server and built shell active.',
      visibility: 'FRONT' as const,
      declaredVisibility: 'FRONT' as const,
      visibilityReason: 'Front-facing operator surface.',
    },
    {
      id: 'environment.llm',
      name: 'LLM',
      family: 'environment' as const,
      source: 'ollama://127.0.0.1:11434',
      integration: 'LOCAL' as const,
      integrationDetail: 'Local Ollama brain stays optional and background-bound.',
      visibility: llmVisibility,
      declaredVisibility: 'BACKGROUND' as const,
      visibilityReason: 'Local model output never executes unverified.',
    },
    {
      id: 'environment.deploy',
      name: 'Deploy',
      family: 'environment' as const,
      source: 'unconfigured',
      integration: 'NOT_INTEGRATED' as const,
      integrationDetail: 'No remote deploy bridge connected.',
      visibility: 'HIDDEN' as const,
      declaredVisibility: 'HIDDEN' as const,
      visibilityReason: 'Deliberately withheld until an explicit deploy bridge is integrated.',
    },
    {
      id: 'runtime.sensory',
      name: 'Sensory runtime',
      family: 'runtime-layer' as const,
      source: 'apps/api/src/index.ts',
      integration: 'INTEGRATED' as const,
      integrationDetail: 'API and SSE telemetry online.',
      visibility: 'FRONT' as const,
      declaredVisibility: 'FRONT' as const,
      visibilityReason: 'Live sensory heartbeat shown upfront.',
    },
  ];

  const frontVisible = entities.filter((entry) => entry.visibility === 'FRONT').length;
  const backgroundOnly = entities.filter((entry) => entry.visibility === 'BACKGROUND').length;
  const withheld = entities.filter((entry) => entry.visibility === 'HIDDEN').length;

  return {
    success: true,
    contract: 'omega.entity.body.visibility.v1',
    overrides,
    summary: {
      total: entities.length,
      frontVisible,
      backgroundOnly,
      withheld,
      needsIntegration: 1,
    },
    declared: {
      total: entities.length,
      frontVisible: 2,
      backgroundOnly: 1,
      withheld: 1,
      needsIntegration: 1,
    },
    entities,
  };
}

describe('EntityBodyPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders nothing when the visibility contract is missing or empty', () => {
    const nullView = render(<EntityBodyPanel data={null} scope="front" />);
    expect(nullView.container.firstChild).toBeNull();
    nullView.unmount();

    const emptyView = render(
      <EntityBodyPanel data={{ success: true, entities: [] }} scope="full" />
    );
    expect(emptyView.container.firstChild).toBeNull();
  });

  it('renders only FRONT entries in front scope and groups all entries in full scope', () => {
    const overridden = makeEntityBody({ llmVisibility: 'FRONT', overrides: 1 });
    const frontView = render(<EntityBodyPanel data={overridden} scope="front" />);

    const frontRegion = screen.getByRole('region', { name: 'Entity body seen in the app' });
    expect(within(frontRegion).getByText('Web')).toBeInTheDocument();
    expect(within(frontRegion).getByText('LLM')).toBeInTheDocument();
    expect(within(frontRegion).getByText('Sensory runtime')).toBeInTheDocument();
    expect(within(frontRegion).queryByText('Deploy')).not.toBeInTheDocument();
    frontView.unmount();

    const baseline = makeEntityBody({ llmVisibility: 'FRONT', overrides: 1 });
    render(<EntityBodyPanel data={baseline} scope="full" />);

    const fullRegion = screen.getByRole('region', {
      name: 'Entity body integration and visibility',
    });
    expect(
      within(fullRegion).getByText('3 seen · 0 background · 1 withheld · 1 need integration')
    ).toBeInTheDocument();
    expect(within(fullRegion).getByRole('link', { name: 'Edit in settings' })).toHaveAttribute(
      'href',
      '#settings'
    );
    expect(within(fullRegion).getByText('Seen in the app')).toBeInTheDocument();
    expect(within(fullRegion).getByText('Deliberately not shown')).toBeInTheDocument();
    expect(within(fullRegion).getByText('Deploy')).toBeInTheDocument();
    expect(within(fullRegion).getByText('declared: background workspace only')).toBeInTheDocument();
  });
});

describe('EntityVisibilitySettings', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows unavailable copy when empty and gates Reset to declared behind overrides', () => {
    const onVisibilityChange = jest.fn();
    const onReset = jest.fn();

    const emptyView = render(
      <EntityVisibilitySettings
        data={null}
        status="idle"
        onVisibilityChange={onVisibilityChange}
        onReset={onReset}
      />
    );
    expect(
      screen.getByText(/The entity body is unavailable right now/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset to declared' })).not.toBeInTheDocument();
    emptyView.unmount();

    const savingView = render(
      <EntityVisibilitySettings
        data={makeEntityBody({ llmVisibility: 'FRONT', overrides: 1 })}
        status="saving"
        onVisibilityChange={onVisibilityChange}
        onReset={onReset}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
    expect(screen.getByRole('button', { name: 'Reset to declared' })).toBeDisabled();
    savingView.unmount();
  });

  it('invokes visibility toggles, shows withholding reasons, and surfaces save status', async () => {
    const user = userEvent.setup();
    const onVisibilityChange = jest.fn();
    const onReset = jest.fn();

    render(
      <EntityVisibilitySettings
        data={makeEntityBody({ llmVisibility: 'FRONT', overrides: 1 })}
        status="saved"
        onVisibilityChange={onVisibilityChange}
        onReset={onReset}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Saved to the local ledger');
    expect(
      screen.getByText('Deliberately withheld until an explicit deploy bridge is integrated.')
    ).toBeInTheDocument();

    const llmGroup = screen.getByRole('group', { name: 'Visibility for LLM' });
    expect(within(llmGroup).getByRole('button', { name: 'Seen' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(within(llmGroup).getByRole('button', { name: 'Hidden' }));
    expect(onVisibilityChange).toHaveBeenCalledWith('environment.llm', 'HIDDEN');

    await user.click(screen.getByRole('button', { name: 'Reset to declared' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe('LegacyDashboard #settings entity visibility flow', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '#');
  });

  afterEach(() => {
    window.history.replaceState(null, '', '#');
    cleanup();
  });

  it('loads GET /v1/ecosystem/entities, updates visibility on PUT, and resets on DELETE', async () => {
    let currentBody = makeEntityBody();
    const fetchMock = installFetch({
      '/api/v1/ecosystem/entities': () => json(currentBody),
      '/api/v1/ecosystem/entities/environment.llm/visibility': () => {
        currentBody = makeEntityBody({ llmVisibility: 'FRONT', overrides: 1 });
        return json(currentBody);
      },
      '/api/v1/ecosystem/entities/visibility': () => {
        currentBody = makeEntityBody({ llmVisibility: 'BACKGROUND', overrides: 0 });
        return json(currentBody);
      },
    });
    const user = userEvent.setup();

    await act(async () => {
      render(<LegacyDashboard onClose={() => {}} />);
    });

    const frontRegion = await screen.findByRole('region', {
      name: 'Entity body seen in the app',
    });
    expect(within(frontRegion).getByText('Web')).toBeInTheDocument();
    expect(within(frontRegion).queryByText('LLM')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '#settings');

    await act(async () => {
      window.history.replaceState(null, '', '#settings');
      window.dispatchEvent(new Event('hashchange'));
    });

    expect(
      await screen.findByRole('region', { name: 'Entity visibility settings' })
    ).toBeInTheDocument();

    const llmGroup = screen.getByRole('group', { name: 'Visibility for LLM' });
    await user.click(within(llmGroup).getByRole('button', { name: 'Seen' }));

    expect(screen.getByRole('status')).toHaveTextContent('Saved to the local ledger');
    expect(within(llmGroup).getByRole('button', { name: 'Seen' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    const putCall = fetchMock.mock.calls.find(
      ([url]) => url === '/api/v1/ecosystem/entities/environment.llm/visibility'
    );
    expect(putCall?.[1]).toMatchObject({
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visibility: 'FRONT' }),
    });

    await user.click(screen.getByRole('button', { name: 'Reset to declared' }));
    expect(within(llmGroup).getByRole('button', { name: 'Background' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    const deleteCall = fetchMock.mock.calls.find(
      ([url]) => url === '/api/v1/ecosystem/entities/visibility'
    );
    expect(deleteCall?.[1]).toMatchObject({ method: 'DELETE' });
  });

  it('surfaces an error status if saving an entity visibility change fails', async () => {
    installFetch({
      '/api/v1/ecosystem/entities': () => json(makeEntityBody()),
      '/api/v1/ecosystem/entities/environment.llm/visibility': () =>
        json({ error: 'visibility ledger write failed' }, { status: 500 }),
    });
    const user = userEvent.setup();
    window.history.replaceState(null, '', '#settings');

    await act(async () => {
      render(<LegacyDashboard onClose={() => {}} />);
    });

    const llmGroup = await screen.findByRole('group', { name: 'Visibility for LLM' });
    await user.click(within(llmGroup).getByRole('button', { name: 'Hidden' }));

    expect(screen.getByRole('status')).toHaveTextContent('Save failed — try again');
    expect(screen.getByText('visibility ledger write failed')).toBeInTheDocument();
  });
});
