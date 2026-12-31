import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { WorkerCoordinationPanel } from '../../WorkerCoordinationPanel';

const response = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const steps = [
  { step: 'OBSERVE', layer: 'mind', anchor: 'omi', status: 'VERIFIED', detail: 'observed from omega-worker-read' },
  { step: 'VERIFY', layer: 'spine', anchor: 'garri-in-rice', status: 'VERIFIED', detail: 'digest recomputes' },
  { step: 'AUTHORIZE', layer: 'soul', anchor: 'iwa', status: 'VERIFIED', detail: 'granted READ_ONLY meets READ_ONLY' },
  { step: 'EXECUTE', layer: 'voice', anchor: 'orise-to', status: 'NOT_EXECUTED', detail: 'recorded, not performed' },
  { step: 'REMEMBER', layer: 'hands', anchor: 'orise-to', status: 'VERIFIED', detail: 'remembered for this record only' },
];

const mockFetch = (payload: unknown, status = 200) => {
  const fetchMock = jest.fn(async () => response(payload, status));
  Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fetchMock });
  return fetchMock;
};

describe('worker coordination panel', () => {
  it('mirrors the ΔVRØ taproot record the API attested over this same worker lease read', async () => {
    mockFetch({
      success: true,
      activeWorkers: [{ workerId: 'builder-a', status: 'BUSY', leaseCount: 1 }],
      taproot: {
        status: 'VERIFIED',
        steps,
        halt: null,
        reason: null,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        anchorDigest: 'e'.repeat(64),
        boundary: 'A VERIFIED taproot record means this payload is internally consistent.',
      },
    });

    const { container } = render(<WorkerCoordinationPanel />);

    expect(await screen.findByText('TAPROOT VERIFIED')).toBeInTheDocument();
    const rendered = container.querySelectorAll('[aria-label="ΔVRØ taproot record over this worker lease read"] li');
    expect(rendered).toHaveLength(5);
    expect(rendered[3].getAttribute('data-status')).toBe('not_executed');
    expect(screen.getByText(/execution NOT_EXECUTED · ledgerMutation false/)).toBeInTheDocument();
    expect(screen.getByText(/anchor eeeeeeeeeeee…/)).toBeInTheDocument();
    expect(screen.getByText('A VERIFIED taproot record means this payload is internally consistent.')).toBeInTheDocument();
    // The read reports leaseCount, not lease rows: the metric must agree with it.
    expect(screen.getByText('Active leases').nextElementSibling?.textContent).toBe('1');
    expect(screen.getByText('LEASED')).toBeInTheDocument();
  });

  it('states the worker lease read is unattested when the read carries no taproot record', async () => {
    mockFetch({ success: true, activeWorkers: [] });

    render(<WorkerCoordinationPanel />);

    expect(await screen.findByText(/the worker lease read is unattested \(UNKNOWN\)/)).toBeInTheDocument();
    expect(screen.getByText('TAPROOT UNKNOWN')).toBeInTheDocument();
  });

  it('reports a divergent record with its halt instead of a green verdict', async () => {
    mockFetch({
      success: true,
      activeWorkers: [{ workerId: 'builder-a', status: 'IDLE', leaseCount: 0 }],
      taproot: {
        status: 'DIVERGENT',
        steps,
        halt: 'VERIFY',
        reason: 'EXPECTATION_MISMATCH',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        anchorDigest: null,
        boundary: 'A VERIFIED taproot record means this payload is internally consistent.',
      },
    });

    render(<WorkerCoordinationPanel />);

    expect(await screen.findByText('TAPROOT DIVERGENT')).toBeInTheDocument();
    expect(screen.getByText(/halt VERIFY · EXPECTATION_MISMATCH/)).toBeInTheDocument();
    expect(screen.getByText(/anchor none/)).toBeInTheDocument();
  });
});
