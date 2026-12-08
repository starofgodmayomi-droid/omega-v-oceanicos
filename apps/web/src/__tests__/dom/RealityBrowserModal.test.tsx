import { describe, expect, it } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RealityBrowserModal } from '../../components/RealityBrowserModal';
import { installFetch, json } from './harness';

describe('RealityBrowserModal', () => {
  it('browses target URL, renders extracted links, and executes reality intent through the dock', async () => {
    const user = userEvent.setup();
    installFetch({
      '/api/v1/reality/browser/presets': () =>
        json({
          success: true,
          presets: [
            {
              id: 'continuum-audit',
              label: 'Continuum Audit (:5000)',
              url: 'http://127.0.0.1:5000/v1/continuum/audit',
              scope: 'LOCAL_ECOSYSTEM',
              mode: 'reader',
              description: 'Continuum Audit',
            },
          ],
        }),
      '/api/v1/reality/browser/browse': () =>
        json({
          success: true,
          title: 'Observed: https://example.com/',
          excerpt: 'Verified ecosystem excerpt payload.',
          links: [{ href: 'https://example.com/subpage', label: 'Subpage Link' }],
          truncated: false,
          entry: {
            id: 'brw-1',
            url: 'https://example.com/',
            scope: 'PUBLIC_WEB',
            httpStatus: 200,
            contentType: 'text/html',
            title: 'Observed: https://example.com/',
            bytes: 128,
            contentHash: 'a'.repeat(64),
            elapsedMs: 12,
            observedAt: '2026-12-08T10:00:00.000Z',
          },
        }),
      '/api/v1/reality/browser/intent': () =>
        json({
          success: true,
          status: 'VERIFIED',
          verified: true,
          output: 'Verified browser reality execution receipt.',
          evidenceHash: 'b'.repeat(64),
          contractId: 'cnt-1',
          steps: [
            { actor: 'KAI', phase: 'OBSERVE', status: 'PASSED', detail: 'Intent clear', at: 'now' },
            { actor: 'OMEGA', phase: 'VERIFY', status: 'VERIFIED', detail: 'Digest valid', at: 'now' },
          ],
        }),
    });

    render(<RealityBrowserModal initialUrl="https://example.com/" />);

    expect(await screen.findByText('Observed: https://example.com/')).toBeInTheDocument();
    expect(screen.getByText(/Verified ecosystem excerpt payload/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Subpage Link/i })).toBeInTheDocument();

    const intentBox = screen.getByLabelText('Reality Browser Intent');
    await user.type(intentBox, 'Inspect observed page digest');
    await user.click(screen.getByRole('button', { name: 'Execute Reality Intent' }));

    await waitFor(() => {
      expect(screen.getByText('Status: VERIFIED')).toBeInTheDocument();
    });
    expect(screen.getByText(/Verified browser reality execution receipt/i)).toBeInTheDocument();
  });
});
