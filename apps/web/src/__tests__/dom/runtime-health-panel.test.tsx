import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react';
import { SystemHealthPanel } from '../../SystemHealthPanel';

const response = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(body),
});

describe('runtime health / persistence evidence panel', () => {
  let fetchDescriptor: PropertyDescriptor | undefined;

  afterEach(() => {
    cleanup();
    if (fetchDescriptor) {
      Object.defineProperty(globalThis, 'fetch', fetchDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'fetch');
    }
    jest.restoreAllMocks();
  });

  it('renders observed persistence, recovery, and policy evidence', async () => {
    fetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: jest.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/health')) {
          return response({
            data: {
              readiness: 'degraded',
              checks: {
                observer: 'ready',
                verifier: 'ready',
                attester: 'degraded',
                memory: { status: 'ready', integrity: true, encryption: 'disabled' },
                persistence: {
                  mode: 'file',
                  eventLogSource: 'restored',
                  skippedLogEntries: 3,
                  keySource: 'mixed',
                  rotationPending: true,
                  operatorAction: 'review-key-rotation',
                  coverage: {
                    complete: false,
                    surfaces: [
                      { name: 'runtime-snapshot', encryption: 'aes-256-gcm', keySource: 'env' },
                      { name: 'event-log', encryption: 'aes-256-gcm', keySource: 'env' },
                    ],
                    unverifiedSurfaces: ['event-log-backfill'],
                  },
                },
              },
              policy: {
                authMode: 'required',
                revocationEnabled: true,
                persistenceEncryption: 'aes-256-gcm',
              },
            },
          });
        }
        if (url.endsWith('/v1/house/body')) {
          return response({
            success: true,
            status: 'VERIFIED',
            entityCount: 1,
            ledgerMutation: false,
            synchronization: {
              verifiedLimbs: ['web', 'api', 'dav', 'ledger'],
              unknownLimbs: [],
              aligned: true,
            },
            limbs: [
              { id: 'web', status: 'VERIFIED' },
              { id: 'api', status: 'VERIFIED' },
              { id: 'dav', status: 'VERIFIED' },
              { id: 'ledger', status: 'VERIFIED' },
            ],
            projection360: {
              notation: '4×4×4×4',
              capacity: 256,
              filled: 4,
              roundTrip: { status: 'VERIFIED', lossless: true },
            },
            taproot: {
              status: 'VERIFIED',
              steps: [
                { step: 'OBSERVE', layer: 'mind', anchor: 'Ọríṣẹ́ Tó', status: 'VERIFIED', detail: 'the fold reports VERIFIED' },
                { step: 'VERIFY', layer: 'spine', anchor: 'Omi', status: 'VERIFIED', detail: 'digest recomputed' },
                { step: 'AUTHORIZE', layer: 'soul', anchor: 'Ìwà', status: 'VERIFIED', detail: 'READ_ONLY granted' },
                { step: 'EXECUTE', layer: 'voice', anchor: 'Garri-in-Rice', status: 'NOT_EXECUTED', detail: 'recorded, not performed' },
                { step: 'REMEMBER', layer: 'hands', anchor: 'Ọríṣẹ́ Tó', status: 'VERIFIED', detail: 'anchor recorded' },
              ],
              halt: null,
              reason: null,
              execution: 'NOT_EXECUTED',
              ledgerMutation: false,
              anchorDigest: 'a'.repeat(64),
              boundary: 'VERIFIED attests this payload only — not a signature, a deployment, or a human outcome.',
            },
          });
        }
        return response({ error: 'service unavailable' }, 503);
      }),
    });

    render(<SystemHealthPanel />);

    expect(await screen.findByText('degraded')).toBeInTheDocument();
    expect(screen.getByText('Persistence · file')).toBeInTheDocument();
    expect(screen.getByText('event log: restored')).toBeInTheDocument();
    expect(screen.getByText('skipped: 3')).toBeInTheDocument();
    expect(screen.getByText('rotation pending: true')).toBeInTheDocument();
    expect(
      screen.getByText(/operator action: review-key-rotation · review evidence, not recovery/)
    ).toBeInTheDocument();
    expect(screen.getByText('unverified: event-log-backfill')).toBeInTheDocument();
    expect(
      screen.getByText('surfaces: runtime-snapshot=aes-256-gcm (env), event-log=aes-256-gcm (env)')
    ).toBeInTheDocument();
    expect(screen.getByText('Policy').parentElement).toHaveTextContent('auth: required');
    expect(screen.getByText('enabled')).toBeInTheDocument();
    expect(screen.getByText('aes-256-gcm')).toBeInTheDocument();
    const houseCard = await screen.findByLabelText('House Body Telemetry');
    expect(houseCard).toHaveTextContent(/House Body \(\/v1\/house\/body\).*VERIFIED/i);
    expect(houseCard).toHaveTextContent(/entityCount: 1 · aligned: true · ledgerMutation: false/i);
    expect(houseCard).toHaveTextContent(/4×4×4×4 projection: 4\/256 · reverse: VERIFIED/i);
    expect(houseCard).toHaveTextContent(/limbs \(4\): web=VERIFIED · api=VERIFIED · dav=VERIFIED · ledger=VERIFIED/i);
    expect(houseCard).toHaveTextContent(
      /ΔVRØ taproot: VERIFIED · execution: NOT_EXECUTED · ledgerMutation: false/i
    );
    const steps = await screen.findByLabelText('ΔVRØ taproot steps over the house body');
    expect(steps).toHaveTextContent(/OBSERVE.*VERIFIED/);
    expect(steps).toHaveTextContent(/EXECUTE.*NOT_EXECUTED/);
    expect(houseCard).toHaveTextContent(/anchor: aaaaaaaaaaaa…/);
    expect(houseCard).toHaveTextContent(/VERIFIED attests this payload only/i);
  });

  it('states the house body is unattested when the read carries no taproot record', async () => {
    fetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: jest.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/health')) {
          return response({ data: { readiness: 'ready', checks: {} } });
        }
        if (String(input).endsWith('/v1/house/body')) {
          return response({
            success: true,
            status: 'VERIFIED',
            entityCount: 1,
            ledgerMutation: false,
            synchronization: { verifiedLimbs: ['web'], unknownLimbs: [], aligned: true },
            limbs: [{ id: 'web', status: 'VERIFIED' }],
          });
        }
        return response({ error: 'service unavailable' }, 503);
      }),
    });

    render(<SystemHealthPanel />);

    const houseCard = await screen.findByLabelText('House Body Telemetry');
    expect(houseCard).toHaveTextContent(/ΔVRØ taproot: UNKNOWN/i);
    expect(houseCard).toHaveTextContent(/No taproot record in this read — the house body is unattested \(UNKNOWN\)\./);
  });

  it('keeps absent readiness and persistence evidence UNKNOWN', async () => {
    fetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: jest.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/health')) {
          return response({ data: { readiness: 'ready', checks: { persistence: {} } } });
        }
        return response({ error: 'service unavailable' }, 503);
      }),
    });

    render(<SystemHealthPanel />);

    expect(await screen.findByText('Persistence')).toBeInTheDocument();
    expect(screen.getByText('Observer').parentElement).toHaveTextContent('UNKNOWN');
    expect(screen.getByText('event log: UNKNOWN')).toBeInTheDocument();
    expect(screen.getByText('key: UNKNOWN')).toBeInTheDocument();
    expect(screen.getByText('rotation pending: UNKNOWN')).toBeInTheDocument();
    expect(screen.getByText('Policy').parentElement).toHaveTextContent('auth: UNKNOWN');
    const houseCard = await screen.findByLabelText('House Body Telemetry');
    expect(houseCard).toHaveTextContent(/House body unavailable .* UNKNOWN/i);
  });
});
