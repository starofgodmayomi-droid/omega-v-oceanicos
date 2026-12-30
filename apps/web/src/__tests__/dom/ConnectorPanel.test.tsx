import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { ConnectorPanel } from '../../ConnectorPanel';
import { installFetch, json } from './harness';

describe('connector observation panel', () => {
  it('renders verified provenance from the API journal envelope', async () => {
    installFetch({
      '/api/v1/omega/connectors/observations': () =>
        json({
          success: true,
          entries: [
            {
              kind: 'OMEGA_CONNECTOR_OBSERVATION',
              connectorId: 'github.read-repository',
              system: 'github',
              observation: {
                status: 'NOT_EXECUTED',
                authorized: false,
                executed: false,
                observed: false,
                expectedObservation: 'read-only repository metadata',
                evidence: 'No connector execution was performed.',
                issues: [],
                observedAt: '2026-10-15T00:00:00.000Z',
                admission: { decision: 'REVIEW', admitted: false },
              },
              sequence: 1,
              previousHash: 'omega-connector-observation-genesis-v1',
              hash: 'a'.repeat(64),
              limitation: 'local-hash-chain-is-not-deployment-health-or-live-github',
            },
          ],
          total: 1,
          truncated: false,
          integrity: 'verified-local-hash-chain',
          limitation: 'local journal only',
        }),
    });
    render(<ConnectorPanel />);

    expect(await screen.findByText(/provenance verified · 1 recent journal entry/)).toBeInTheDocument();
    expect(await screen.findByText(/#1 · github\.read-repository · github/)).toBeInTheDocument();
  });
});
