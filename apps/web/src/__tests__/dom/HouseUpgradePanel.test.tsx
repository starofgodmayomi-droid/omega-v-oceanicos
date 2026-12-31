import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HouseUpgradePanel } from '../../HouseUpgradePanel';

const compressionBody = {
  law: 'omega.ecosystem-body.y.v1',
  source: 'ECOSYSTEM_BODY.md',
  reality: 'Expected ≡ Observed',
  status: 'COMPRESSED',
  memory: [],
  halt: null,
  digest: '3bab007c28bb94b0c2ac4771bddabcd1de054866abda25b8636c49b117387f69',
};

const fixture = {
  success: true,
  status: 'COMPRESSED',
  remembered: 7,
  reconciliation: 'VERIFIED',
  halt: null,
  compression: compressionBody,
  upgrade: {
    execution: 'NOT_EXECUTED',
    authority: 'compression-is-not-permission',
    selected: {
      id: 'upgrade.3bab007c28bb94b0',
      kind: 'review-verified-repo',
      evidenceHash: '3bab007c28bb94b0c2ac4771bddabcd1de054866abda25b8636c49b117387f69',
    },
    reason: 'Verified repo memory compressed to one unexecuted upgrade candidate. Selection is not permission and nothing was upgraded.',
  },
};

const response = (payload: unknown, ok = true, status = 200) => ({ ok, status, json: async () => payload });

describe('∆VRØ HOUSE compression upgrade panel', () => {
  it('shows the unexecuted upgrade candidate the house compression selected', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => response(fixture));
    render(<HouseUpgradePanel />);

    expect(await screen.findByText(/upgrade\.3bab007c28bb94b0/)).toBeInTheDocument();
    expect(screen.getByText(/∆VRØ HOUSE COMPRESSION · COMPRESSED/)).toBeInTheDocument();
    expect(screen.getByText(/NOT_EXECUTED/)).toBeInTheDocument();
    expect(screen.getByText(/compression-is-not-permission/)).toBeInTheDocument();
  });

  it('expands the house compression through the API and lists the restored records', async () => {
    const fetchMock = jest.fn(async (url: string, init?: { method?: string }) => {
      if (init?.method === 'POST') {
        return response({
          success: true,
          status: 'EXPANDED',
          entries: [
            { index: 0, id: 'house-contract', path: 'packages/types/src/oceanic-os.ts', role: 'contract', observed: 'a'.repeat(64) },
            { index: 1, id: 'house-kernel', path: 'packages/mini/src/taproot-kernel.ts', role: 'kernel', observed: 'b'.repeat(64) },
          ],
          digestMatches: true,
        });
      }
      expect(String(url)).toMatch(/\/v1\/ecosystem\/equation\/house$/);
      return response(fixture);
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();
    render(<HouseUpgradePanel />);

    const expandButton = await screen.findByRole('button', { name: 'EXPAND HOUSE' });
    await screen.findByText(/upgrade\.3bab007c28bb94b0/);
    await user.click(expandButton);

    expect(await screen.findByText('packages/mini/src/taproot-kernel.ts')).toBeInTheDocument();
    expect(screen.getByText(/EXPANDED · 2 records · digest MATCHES/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/v1\/ecosystem\/equation\/expand$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('stays UNKNOWN and names the failure when the API refuses', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => response({ success: false, issues: [{ message: 'house ring not observed' }] }, false, 503));
    render(<HouseUpgradePanel />);

    expect(await screen.findByText(/House compression unavailable — house ring not observed/)).toBeInTheDocument();
    expect(screen.getByText(/∆VRØ HOUSE COMPRESSION · UNKNOWN/)).toBeInTheDocument();
  });
});
