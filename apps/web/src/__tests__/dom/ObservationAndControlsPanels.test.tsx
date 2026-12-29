import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ObservationStreamPanel } from '../../ObservationStreamPanel';
import { SystemControlsPanel } from '../../SystemControlsPanel';

afterEach(() => {
  cleanup();
});

function makeBlock(index: number, siliconYield = 0.94, gridLoadMegawatts = 1200) {
  return {
    index,
    nonce: 42 + index,
    hash: `${String(index).padStart(8, '0')}${'f'.repeat(56)}`,
    timestamp: '2026-12-29T06:00:00.000Z',
    observation: {
      siliconYield,
      gridLoadMegawatts,
      acceleratorInventory: 120000,
    },
    evidence: { status: 'VERIFIED' },
  };
}

describe('ObservationStreamPanel', () => {
  it('renders integrity-aware awaiting state when no tip is observed', () => {
    const view = render(
      <ObservationStreamPanel
        tip={null}
        history={[]}
        minerActive={false}
        minerStats={{ totalMined: 0, lastBlockTime: '' }}
        integrity={{ valid: true, height: 12, genesisHash: null, tipHash: null }}
      />,
    );

    expect(
      screen.getByText('Awaiting initial observation · ledger integrity valid (height 12)'),
    ).toBeInTheDocument();

    view.rerender(
      <ObservationStreamPanel
        tip={null}
        history={[]}
        minerActive={false}
        minerStats={{ totalMined: 0, lastBlockTime: '' }}
        integrity={{
          valid: false,
          height: 12,
          genesisHash: null,
          tipHash: null,
          reason: 'hash-mismatch',
        }}
      />,
    );

    expect(screen.getByText('Ledger integrity DEGRADED · hash-mismatch')).toBeInTheDocument();
  });

  it('renders ledger tip metrics, SVG timeline, and block history rows', () => {
    const blocks = [makeBlock(12, 0.96, 1350), makeBlock(11, 0.9, 950)];
    const { container } = render(
      <ObservationStreamPanel
        tip={blocks[0]}
        history={blocks}
        minerActive={true}
        minerStats={{ totalMined: 5, lastBlockTime: '2026-12-29T06:00:00.000Z' }}
        integrity={{
          valid: true,
          height: 12,
          genesisHash: '0'.repeat(64),
          tipHash: blocks[0].hash,
        }}
      />,
    );

    expect(screen.getByText('INTEGRITY VALID · h12')).toBeInTheDocument();
    expect(screen.getAllByText('96%')).toHaveLength(2);
    expect(screen.getByText('1350 MW')).toBeInTheDocument();
    expect(screen.getByText('1350MW')).toBeInTheDocument();
    expect(screen.getByText('120k')).toBeInTheDocument();
    expect(screen.getByText('Yield timeline · 2 epochs')).toBeInTheDocument();
    expect(screen.getByText('Auto-mining · 5 total')).toBeInTheDocument();
    expect(container.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(3);
  });
});

describe('SystemControlsPanel', () => {
  it('wires control actions and renders identity, mesh convergence, attestation, and mood context cleanly', async () => {
    const user = userEvent.setup();
    const handlers = {
      onCycle: jest.fn(),
      onToggleMiner: jest.fn(),
      onSetMinerInterval: jest.fn<(v: number) => void>(),
      onRunMesh: jest.fn(),
      onRequestAttestation: jest.fn(),
      onFetchMood: jest.fn(),
      onGenerateWebCrypto: jest.fn(),
      onGenerateServerKeys: jest.fn(),
      onSetSignRequests: jest.fn<(v: boolean) => void>(),
    };

    render(
      <SystemControlsPanel
        {...handlers}
        cycleLoading={false}
        minerActive={false}
        minerInterval={5000}
        meshSimulation={{
          effectiveStatus: 'CONVERGED_PASS',
          quorumReached: true,
          participatingNodes: 2,
          votes: [
            { nodeId: 'node-us-east', region: 'us-east', verdict: 'VERIFIED', latencyMs: 12 },
            { nodeId: 'node-eu-west', region: 'eu-west', verdict: 'VERIFIED', latencyMs: 28 },
          ],
        } as any}
        meshLoading={false}
        attestationData={{
          signingAlgorithm: 'HMAC-SHA256',
          verified: true,
          confidence: 1,
          signature: 'sig-hex-1234',
        }}
        attestLoading={false}
        moodData={{
          status: 'VERIFIED',
          evaluation: {
            state: 'CALM',
            evidenceQuality: 'verified',
            description: 'Pidgin fit carry the warmth; evidence go carry the claim.',
          },
          ledger: { integrity: { valid: true } },
          evidenceBoundary: 'Mood is context, not evidence or authority.',
        }}
        keyPair={{ type: 'Ed25519', publicKey: '-----BEGIN PUBLIC KEY-----\nTESTKEY' } as any}
        signRequests={false}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Execute cycle/i }));
    await user.click(screen.getByRole('button', { name: /Start auto-miner/i }));
    await user.selectOptions(screen.getByRole('combobox'), '10000');
    await user.click(screen.getByRole('button', { name: /Mesh consensus/i }));
    await user.click(screen.getByRole('button', { name: /Attestation/i }));
    await user.click(screen.getByRole('button', { name: /Mood/i }));
    await user.click(screen.getByRole('button', { name: /WebCrypto key/i }));
    await user.click(screen.getByRole('button', { name: /Ed25519 key/i }));
    await user.click(screen.getByRole('checkbox', { name: /Asymmetric seal active/i }));

    expect(handlers.onCycle).toHaveBeenCalledTimes(1);
    expect(handlers.onToggleMiner).toHaveBeenCalledTimes(1);
    expect(handlers.onSetMinerInterval).toHaveBeenCalledWith(10000);
    expect(handlers.onRunMesh).toHaveBeenCalledTimes(1);
    expect(handlers.onRequestAttestation).toHaveBeenCalledTimes(1);
    expect(handlers.onFetchMood).toHaveBeenCalledTimes(1);
    expect(handlers.onGenerateWebCrypto).toHaveBeenCalledTimes(1);
    expect(handlers.onGenerateServerKeys).toHaveBeenCalledTimes(1);
    expect(handlers.onSetSignRequests).toHaveBeenCalledWith(true);

    expect(screen.getByText('Identity · Ed25519')).toBeInTheDocument();
    expect(screen.getByText('Quorum: reached · 2 nodes')).toBeInTheDocument();
    expect(screen.getByText('Attestation receipt · HMAC-SHA256')).toBeInTheDocument();
    expect(screen.getByText('Mood · CALM')).toBeInTheDocument();
    expect(screen.getByText('Mood is context, not evidence or authority.')).toBeInTheDocument();
  });
});
