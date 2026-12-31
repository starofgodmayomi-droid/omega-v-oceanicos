import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  BelvilleInventoryModal,
  type BelvilleArtifactView,
} from '../../components/BelvilleInventoryModals';
import { EntityCodexModal, SCHEMATICS } from '../../components/EntityCodexModal';
import { HypercubeInspectionModal } from '../../components/HypercubeInspectionModal';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

function foiledArtifact(): BelvilleArtifactView {
  return {
    id: 'art-foiled-329',
    slug: 'foiled-329',
    name: 'Foiled Magazine (Issue 329)',
    locationNote: 'Found under rusted workbench.',
    inspected: true,
    decrypted: true,
    stabilityImpact: -5,
    payload: {
      pages: [
        { pageNumber: 1, title: 'COVER // ISSUE 329', kicker: 'LEONIDA', body: 'Page one copy.' },
        { pageNumber: 2, title: 'CHILIAD EYE', kicker: 'SAN ANDREAS', body: 'Page two copy.' },
      ],
    },
  };
}

function meteoriteArtifact(): BelvilleArtifactView {
  return {
    id: 'art-sub-bed-meteorite',
    slug: 'sub-bed-meteorite',
    name: 'Sub-Bed Meteorite',
    locationNote: 'Shielded in foil wrap beneath the cot.',
    inspected: true,
    decrypted: true,
    stabilityImpact: -8,
    payload: {
      composition: 'Iron-Nickel Chondrite',
      elfResonanceHz: 6.0,
      dominantPeakGhz: 1.536,
      spectrumBands: [{ freqMhz: 1536, amplitude: 0.99, label: 'SIM_CLOCK_SPIKE' }],
      note: 'Oscilloscope spikes at 1536 MHz.',
    },
  };
}

function collectibleCardArtifact(decrypted = false): BelvilleArtifactView {
  return {
    id: 'art-desk-collectible-card',
    slug: 'desk-collectible-card',
    name: 'Desk Collectible Card (#006 / 140)',
    locationNote: 'Tucked under CRT bezel.',
    inspected: true,
    decrypted,
    stabilityImpact: 0,
    payload: {
      series: 'FOUNDERS SERIES',
      serial: '#006 / 140',
      cipherHex: '0x1536deadbeef',
      hint: 'Checkspawn exception tag.',
      decryptedMetadata: {
        buildTag: 'BELVILLE-BUILD-006',
        exceptionAgents: ['Jason', 'Lucia'],
        spawnInvariant: '2*N^4*(N-1) = 1536',
        garageNote: 'No external transmission.',
      },
    },
  };
}

describe('BelvilleInventoryModal', () => {
  it('supports paginated foiled-329 inspection, Escape close, backdrop close, and focus restoration', async () => {
    const user = userEvent.setup();
    const opener = document.createElement('button');
    opener.textContent = 'Open Artifact';
    document.body.appendChild(opener);
    opener.focus();

    const onClose = jest.fn();
    const view = render(
      <BelvilleInventoryModal
        artifact={foiledArtifact()}
        onClose={onClose}
        onDecryptCard={async () => {}}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Foiled Magazine (Issue 329)' });
    const closeBtn = within(dialog).getByRole('button', { name: 'Close Artifact' });
    expect(closeBtn).toHaveFocus();

    expect(within(dialog).getByRole('button', { name: 'Prev Page' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Next Page' }));
    expect(within(dialog).getByText('CHILIAD EYE')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Next Page' })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);

    view.unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('renders sub-bed-meteorite RF sweep canvas cleanly and detects SIM_CLOCK anomaly band', () => {
    const fillText = jest.fn();
    const ctxStub = {
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      stroke: jest.fn(),
      fillText,
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1,
      font: '',
    };
    jest
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctxStub as unknown as CanvasRenderingContext2D);

    const onClose = jest.fn();
    const { unmount } = render(
      <BelvilleInventoryModal
        artifact={meteoriteArtifact()}
        onClose={onClose}
        onDecryptCard={async () => {}}
      />,
    );

    expect(screen.getByText(/1536 MHz · SIM_CLOCK ANOMALY DETECTED/i)).toBeInTheDocument();
    expect(fillText).toHaveBeenCalledWith('SWEEP: 1536 MHz', expect.any(Number), 18);

    const slider = screen.getByLabelText(/RF Analyzer Sweep/i);
    fireEvent.change(slider, { target: { value: '432' } });
    expect(screen.queryByText(/SIM_CLOCK ANOMALY DETECTED/i)).not.toBeInTheDocument();
    expect(screen.getByText('432 MHz')).toBeInTheDocument();
    unmount();
  });

  it('runs #006 hardware decrypt callback and renders decrypted card metadata', async () => {
    const user = userEvent.setup();
    const onDecryptCard = jest.fn(async () => {});

    const view = render(
      <BelvilleInventoryModal
        artifact={collectibleCardArtifact(false)}
        onClose={() => {}}
        onDecryptCard={onDecryptCard}
      />,
    );

    expect(screen.getByText(/CIPHER_HEX: 0x1536deadbeef/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run Hardware Decrypt (#006)' }));
    expect(onDecryptCard).toHaveBeenCalledTimes(1);

    view.rerender(
      <BelvilleInventoryModal
        artifact={collectibleCardArtifact(true)}
        onClose={() => {}}
        onDecryptCard={onDecryptCard}
      />,
    );

    expect(screen.getByText(/BUILD TAG: BELVILLE-BUILD-006/i)).toBeInTheDocument();
    expect(screen.getByText(/EXCEPTION AGENTS: Jason \| Lucia/i)).toBeInTheDocument();
    expect(screen.getByText(/NOTE: No external transmission\./i)).toBeInTheDocument();
  });
});

describe('EntityCodexModal', () => {
  it('switches active schematic via click and keyboard and closes on Escape or backdrop click', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();

    render(<EntityCodexModal onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: 'Living Entity Codex' });
    expect(within(dialog).getByText('20 Master Schematics')).toBeInTheDocument();
    expect(SCHEMATICS).toHaveLength(20);
    expect(within(dialog).getByRole('button', { name: 'Close codex' })).toHaveFocus();

    const thirdCard = within(dialog).getByRole('button', {
      name: /DIMENSION 03.*Whole Entity Full Stack/i,
    });
    await user.click(thirdCard);
    expect(thirdCard).toHaveAttribute('aria-pressed', 'true');

    const firstCard = within(dialog).getByRole('button', {
      name: /DIMENSION 01.*Lucid Field/i,
    });
    firstCard.focus();
    await user.keyboard('{Enter}');
    expect(firstCard).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{Escape}');
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('HypercubeInspectionModal', () => {
  it('mounts TensorDavVisualizer inside focus-trapped dialog and handles Escape and backdrop close', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        status: 'VERIFIED',
        size: 4,
        projection: { rows: 16, columns: 16 },
        values: Array.from({ length: 16 }, (_, r) =>
          Array.from({ length: 16 }, (_, c) => (r + c) % 13),
        ),
        invariants: { min: 0, max: 12, mean: 6, checksum: 1536 },
        sha256: 'a'.repeat(64),
      }),
    }));

    const user = userEvent.setup();
    const onClose = jest.fn();

    render(<HypercubeInspectionModal onClose={onClose} />);

    const dialog = screen.getByRole('dialog', {
      name: /4D DAV Tensor Hypercube Inspector/i,
    });
    expect(
      within(dialog).getByRole('button', { name: 'Close Hypercube Inspector' }),
    ).toHaveFocus();
    expect(await within(dialog).findByText('1,536')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    fireEvent.click(dialog);
    await user.click(within(dialog).getByRole('button', { name: 'Close Hypercube Inspector' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
