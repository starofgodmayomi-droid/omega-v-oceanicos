import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SingleBodyPanel } from '../../SingleBodyPanel';

const fixture = {
  compression: {
    space: { notation: '4×4×4×4', rank: 4, shape: [4, 4, 4, 4], capacity: 256 },
    projection: 'body.layers.v1',
    count: 2,
    filled: 2,
    empty: 254,
    digest: 'a'.repeat(64),
    cells: [
      {
        address: [0, 0, 0, 1],
        key: 'reality/sense/runtime/SUPPORTED',
        digest: 'b'.repeat(64),
        entries: [{ index: 0, id: 'sensory', name: 'Sensory runtime', source: 'observer-runtime', status: 'OBSERVED' }],
      },
      {
        address: [2, 1, 0, 0],
        key: 'evidence/verify/runtime/VERIFIED',
        digest: 'c'.repeat(64),
        entries: [{ index: 1, id: 'verification', name: 'Verification receipt', source: 'declarative-verification', status: 'VERIFIED' }],
      },
    ],
    expansion: { status: 'VERIFIED', entries: 2, digestMatches: true, lossless: true },
  },
  taproot: {
    status: 'VERIFIED',
    steps: [
      { step: 'OBSERVE', layer: 'mind', anchor: 'omi', status: 'VERIFIED', detail: 'observed from ecosystem-body-fold' },
      { step: 'VERIFY', layer: 'spine', anchor: 'garri-in-rice', status: 'VERIFIED', detail: 'digest recomputes' },
      { step: 'AUTHORIZE', layer: 'soul', anchor: 'iwa', status: 'VERIFIED', detail: 'granted meets required' },
      { step: 'EXECUTE', layer: 'voice', anchor: 'orise-to', status: 'NOT_EXECUTED', detail: 'recorded, not performed' },
      { step: 'REMEMBER', layer: 'hands', anchor: 'orise-to', status: 'VERIFIED', detail: 'remembered for this record only' },
    ],
    halt: null,
    reason: null,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    anchorDigest: 'd'.repeat(64),
    boundary: 'A VERIFIED taproot record means this payload is internally consistent.',
  },
  wave: {
    status: 'FLOWING',
    cells: 24,
    filled: 24,
    digest: 'f'.repeat(64),
    boundary: 'A FLOWING wave means all three axes were legible and none contradicted itself.',
    axes: [
      { id: 'spirit', name: 'Spirit', state: 'OBSERVED', status: 'VERIFIED', source: 'ecosystem-fixpoint', detail: 'fixpoint VERIFIED over 1 remembered step(s)', delta: null },
      { id: 'body', name: 'Body', state: 'OBSERVED', status: 'VERIFIED', source: 'single-body-compression', detail: '2 record(s) in 2/256 cells', delta: null },
      { id: 'soul', name: 'Soul', state: 'OBSERVED', status: 'SUPPORTED', source: 'kernel-governance', detail: 'human authorization required · ledger intact', delta: null },
    ],
    bands: ['REALITY', 'ATTENTION', 'INTENTION', 'ACTION', 'CONSEQUENCE', 'OBSERVATION', 'LEARNING', 'RETURN'].map((band) => ({
      band,
      cells: ['spirit', 'body', 'soul'].map((axis) => ({ band, axis, state: 'OBSERVED', digest: 'g'.repeat(64) })),
    })),
    taproot: {
      status: 'VERIFIED',
      steps: [],
      halt: null,
      reason: null,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      anchorDigest: 'h'.repeat(64),
      boundary: 'A VERIFIED taproot record means this payload is internally consistent.',
    },
  },
};

describe('single body 4×4×4×4 panel', () => {
  it('draws every address and reports the observed compression, not a guess', () => {
    const { container } = render(<SingleBodyPanel body={fixture} />);

    expect(screen.getByText(/2 records in 2 cells · 254 empty/)).toBeInTheDocument();
    expect(screen.getByText(/ROUND TRIP VERIFIED/)).toBeInTheDocument();
    // 4 layers × 4 organs × 4 forms; evidence is the fourth pip in each cell.
    expect(container.querySelectorAll('.single-body-cell')).toHaveLength(64);
    expect(container.querySelectorAll('.single-body-cell.is-filled')).toHaveLength(2);
    expect(screen.getByText('reality/sense/runtime/SUPPORTED')).toBeInTheDocument();
  });

  it('expands through the API and shows the restored records', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        status: 'EXPANDED',
        entries: [
          { index: 0, id: 'sensory', name: 'Sensory runtime', source: 'observer-runtime', status: 'OBSERVED' },
          { index: 1, id: 'verification', name: 'Verification receipt', source: 'declarative-verification', status: 'VERIFIED' },
        ],
        digestMatches: true,
      }),
    }));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();
    render(<SingleBodyPanel body={fixture} />);

    await user.click(screen.getByRole('button', { name: 'EXPAND' }));

    expect(await screen.findByText('Verification receipt')).toBeInTheDocument();
    expect(screen.getByText(/restored by API/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { method?: string }];
    expect(url).toContain('/v1/ecosystem/body/expand');
    expect(init.method).toBe('POST');
  });

  it('mirrors the ΔVRØ taproot record the API attested over this same body read', () => {
    const { container } = render(<SingleBodyPanel body={fixture} />);

    expect(screen.getByText('TAPROOT VERIFIED')).toBeInTheDocument();
    const steps = container.querySelectorAll('.single-body-taproot-steps li');
    expect(steps).toHaveLength(5);
    expect(steps[3].getAttribute('data-status')).toBe('not_executed');
    expect(screen.getByText(/execution NOT_EXECUTED · ledgerMutation false/)).toBeInTheDocument();
    expect(screen.getByText(/anchor dddddddddddd…/)).toBeInTheDocument();
  });

  it('keeps the anchor digests it observed, newest first, without duplicating a repeat read', () => {
    const { container, rerender } = render(<SingleBodyPanel body={fixture} />);
    const history = () => Array.from(container.querySelectorAll('.single-body-taproot-history li'));

    expect(history()).toHaveLength(1);
    expect(history()[0].getAttribute('data-current')).toBe('true');

    // The same anchor read again is the same observation, not a new one.
    rerender(<SingleBodyPanel body={{ ...fixture, taproot: { ...fixture.taproot, anchorDigest: 'd'.repeat(64) } }} />);
    expect(history()).toHaveLength(1);

    // A changed anchor is recorded above the previous one.
    rerender(<SingleBodyPanel body={{ ...fixture, taproot: { ...fixture.taproot, anchorDigest: 'e'.repeat(64) } }} />);
    expect(history()).toHaveLength(2);
    expect(history()[0].getAttribute('data-current')).toBe('true');
    expect(String(history()[0].textContent)).toContain('eeeeeeeeeeee…eeeeee');
    expect(history()[1].getAttribute('data-current')).toBe('false');
    expect(String(history()[1].textContent)).toContain('dddddddddddd…dddddd');
    expect(screen.getByText(/not stored and not proof/)).toBeInTheDocument();
  });

  it('mirrors the 8B omi wave the API compressed, without claiming a soul derivative', () => {
    render(<SingleBodyPanel body={fixture} />);

    expect(screen.getByText('WAVE FLOWING')).toBeInTheDocument();
    expect(screen.getByText(/24\/24 cells legible/)).toBeInTheDocument();
    expect(screen.getByText('human authorization required · ledger intact')).toBeInTheDocument();
    expect(screen.getByText(/not observed — this read carries no time series/)).toBeInTheDocument();
    expect(screen.getByText(/wave record VERIFIED/)).toBeInTheDocument();
  });

  it('says the wave is unattested when the read carries none', () => {
    render(<SingleBodyPanel body={{ compression: fixture.compression, taproot: fixture.taproot }} />);

    expect(screen.getByText('WAVE UNKNOWN')).toBeInTheDocument();
    expect(screen.getByText(/spirit ⊗ body ⊗ soul compression is unattested/)).toBeInTheDocument();
  });

  it('says the compression is unattested when the read carries no taproot record', () => {
    const { compression } = fixture;
    render(<SingleBodyPanel body={{ compression }} />);

    expect(screen.getByText('TAPROOT UNKNOWN')).toBeInTheDocument();
    expect(screen.getByText(/body compression is unattested/)).toBeInTheDocument();
  });

  it('states UNKNOWN rather than inventing a body it has not observed', () => {
    render(<SingleBodyPanel body={null} />);

    expect(screen.getByText(/ROUND TRIP UNKNOWN/)).toBeInTheDocument();
    expect(screen.getByText(/No compressed body observed/)).toBeInTheDocument();
  });
});
