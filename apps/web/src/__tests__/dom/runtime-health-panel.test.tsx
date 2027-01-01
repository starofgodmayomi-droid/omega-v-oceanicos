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
              halt: null,
              reason: null,
              execution: 'NOT_EXECUTED',
              ledgerMutation: false,
              anchorDigest: 'a'.repeat(64),
            },
          });
        }
        if (url.endsWith('/v1/house/fold')) {
          return response({
            success: true,
            mode: 'WHOLE_HOUSE_FOLD',
            status: 'UNKNOWN',
            entityCount: 1,
            activePortsCount: 5,
            totalPorts: 5,
            ledgerMutation: false,
            execution: 'NOT_EXECUTED',
            limbs: [
              { id: 'presence', status: 'VERIFIED' },
              { id: 'dependencies', status: 'UNKNOWN' },
            ],
            projection360: {
              notation: '4×4×4×4',
              capacity: 256,
              filled: 2,
              roundTrip: { status: 'VERIFIED', lossless: true },
            },
            taproot: {
              status: 'VERIFIED',
              halt: null,
              reason: null,
              execution: 'NOT_EXECUTED',
              ledgerMutation: false,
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

    const foldCard = await screen.findByLabelText('Whole House Fold Telemetry');
    expect(foldCard).toHaveTextContent(/Whole-House Fold \(\/v1\/house\/fold\).*UNKNOWN/i);
    expect(foldCard).toHaveTextContent(/mode: WHOLE_HOUSE_FOLD · entityCount: 1 · ports: 5\/5 · ledgerMutation: false/i);
    expect(foldCard).toHaveTextContent(/4×4×4×4 projection: 2\/256 · reverse: VERIFIED/i);
    expect(foldCard).toHaveTextContent(/limbs \(2\): presence=VERIFIED · dependencies=UNKNOWN/i);
    expect(foldCard).toHaveTextContent(/ΔVRØ taproot: VERIFIED · execution: NOT_EXECUTED/i);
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
    const foldCard = await screen.findByLabelText('Whole House Fold Telemetry');
    expect(foldCard).toHaveTextContent(/Whole-house fold unavailable .* UNKNOWN/i);
  });
});
