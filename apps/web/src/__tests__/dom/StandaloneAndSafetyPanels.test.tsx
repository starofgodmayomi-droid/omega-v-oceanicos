import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AgentSafetyBoundaryPanel } from '../../AgentSafetyBoundaryPanel';
import { ExperienceSwitcher } from '../../ExperienceSwitcher';
import { LifecycleFlow, deriveStageStates, type LifecycleStage } from '../../LifecycleFlow';
import { StandaloneVerifier } from '../../StandaloneVerifier';
import { probeLlmHealth } from '../../lib/llm-client';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

describe('probeLlmHealth (shared fail-closed brain probe)', () => {
  it('returns VERIFIED on valid health payload and fails closed on 502 HTML, corrupt 200 JSON, and network error', async () => {
    let scenario: 'ok' | 'html502' | 'corrupt200' | 'offline' = 'ok';
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => {
      if (scenario === 'ok') {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ status: 'VERIFIED', model: 'qwen2.5:0.5b' }),
        };
      }
      if (scenario === 'html502') {
        return {
          ok: false,
          status: 502,
          text: async () => '<html>Bad Gateway</html>',
        };
      }
      if (scenario === 'corrupt200') {
        return {
          ok: true,
          status: 200,
          text: async () => '<html>not-json</html>',
        };
      }
      throw new Error('ECONNREFUSED');
    });

    await expect(probeLlmHealth('/api/v1/llm/health')).resolves.toEqual({
      status: 'VERIFIED',
      detail: 'qwen2.5:0.5b · port 11434 active',
    });

    scenario = 'html502';
    await expect(probeLlmHealth('/api/v1/llm/health')).resolves.toEqual({
      status: 'UNKNOWN',
      detail: 'GET /v1/llm/health · HTTP 502',
    });

    scenario = 'corrupt200';
    await expect(probeLlmHealth('/api/v1/llm/health')).resolves.toEqual({
      status: 'UNKNOWN',
      detail: 'GET /v1/llm/health · HTTP 200 (invalid JSON)',
    });

    scenario = 'offline';
    await expect(probeLlmHealth('/api/v1/llm/health')).resolves.toEqual({
      status: 'UNKNOWN',
      detail: 'GET /v1/llm/health offline (local brain unreachable).',
    });
  });
});

describe('ExperienceSwitcher', () => {
  it('marks the active experience view and dispatches switches cleanly', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();

    render(<ExperienceSwitcher active="vibe" onChange={onChange} />);

    const nav = screen.getByRole('navigation', { name: 'OCEANICOS views' });
    const vibeBtn = within(nav).getByRole('button', { name: 'Vibe OS' });
    const dashBtn = within(nav).getByRole('button', { name: 'Full system dashboard' });

    expect(vibeBtn).toHaveAttribute('aria-current', 'page');
    expect(dashBtn).not.toHaveAttribute('aria-current');

    await user.click(dashBtn);
    await user.click(vibeBtn);
    expect(onChange).toHaveBeenNthCalledWith(1, 'dashboard');
    expect(onChange).toHaveBeenNthCalledWith(2, 'vibe');
  });
});

describe('AgentSafetyBoundaryPanel', () => {
  it('renders fail-closed controls, verified count ratio, and preserves DIVERGENT classifications', () => {
    render(
      <AgentSafetyBoundaryPanel
        capabilityObserved={true}
        policySatisfied={true}
        humanGateRequired={true}
        leaseObserved={false}
        executed={false}
        observedStatus="DIVERGENT"
        revocationObserved={false}
        reconciliationStatus={undefined}
      />,
    );

    const panel = screen.getByRole('region', { name: 'Agent safety boundary' });
    expect(within(panel).getByText('2/8 verified')).toBeInTheDocument();
    expect(within(panel).getByText(/human approval remains required/i)).toBeInTheDocument();
    expect(within(panel).getByText(/no execution lease observed/i)).toBeInTheDocument();
    expect(within(panel).getByText(/MODEL OUTPUT ≠ AUTHORITY/i)).toBeInTheDocument();
  });
});

describe('StandaloneVerifier', () => {
  it('enforces shape, algorithm, PEM key checks, and WebCrypto Ed25519 signature verification without server calls', async () => {
    const user = userEvent.setup();
    const onBack = jest.fn();
    render(<StandaloneVerifier onBack={onBack} />);

    const action = screen.getByRole('button', { name: 'VERIFY SIGNATURE' });
    expect(action).toBeDisabled();

    const jsonBox = screen.getByLabelText('Attestation JSON');
    const pemBox = screen.getByLabelText('Public key PEM');

    await user.click(jsonBox);
    await user.paste('{bad-json');
    await user.click(pemBox);
    await user.paste('-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----');
    await user.click(action);

    expect(await screen.findByRole('status')).toHaveTextContent(/× SIGNATURE NOT VERIFIED/);

    const validAttestation = {
      status: 'signed',
      signingAlgorithm: 'Ed25519',
      verificationId: 'ver-1',
      observationId: 'obs-1',
      verified: true,
      confidence: 1,
      ruleVersions: ['v1'],
      attestedAt: '2026-12-29T00:00:00.000Z',
      attestedBy: 'test-node',
      keyVersion: 'k1',
      signature: '0x' + 'aa'.repeat(64),
    };

    const previousCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        subtle: {
          importKey: jest.fn(async () => ({ type: 'public' } as CryptoKey)),
          verify: jest.fn(async () => true),
        },
      },
    });

    try {
      await user.clear(jsonBox);
      await user.click(jsonBox);
      await user.paste(JSON.stringify({ ...validAttestation, signingAlgorithm: 'HMAC-SHA256' }));
      await user.click(action);
      expect(await screen.findByRole('status')).toHaveTextContent(/checks Ed25519 only/);

      await user.clear(jsonBox);
      await user.click(jsonBox);
      await user.paste(JSON.stringify(validAttestation));
      await user.click(action);
      expect(await screen.findByRole('status')).toHaveTextContent(/✓ SIGNATURE VALID/);
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: previousCrypto,
      });
    }

    await user.click(screen.getByRole('button', { name: '← Dashboard' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('LifecycleFlow and deriveStageStates', () => {
  it('derives dormant, VERIFIED, and DIVERGENT pipeline stages cleanly and toggles stage detail', async () => {
    expect(deriveStageStates(null).intent).toBe('dormant');

    const verifiedStates = deriveStageStates({
      command: { status: 'VERIFIED', change: { decision: 'ALLOW' } },
    });
    expect(verifiedStates).toMatchObject({
      intent: 'done',
      authority: 'done',
      admit: 'done',
      execute: 'done',
      observe: 'done',
      verify: 'done',
      remember: 'done',
      next: 'dormant',
    });

    const divergentStates = deriveStageStates({
      command: { status: 'DIVERGENT', change: { decision: 'DENY' } },
    });
    expect(divergentStates.verify).toBe('divergent');

    const stages: LifecycleStage[] = [
      {
        id: 'verify',
        icon: '✓',
        label: 'Verify Reality',
        subtitle: 'Expected === Observed',
        state: 'done',
        detail: <div>Evidence receipt detail block</div>,
      },
    ];
    const onStageToggle = jest.fn();
    const user = userEvent.setup();
    render(<LifecycleFlow stages={stages} onStageToggle={onStageToggle} />);

    expect(screen.queryByText('Evidence receipt detail block')).not.toBeInTheDocument();
    await user.click(screen.getByText('Verify Reality'));
    expect(screen.getByText('Evidence receipt detail block')).toBeInTheDocument();
    expect(onStageToggle).toHaveBeenCalledWith('verify');
  });
});
