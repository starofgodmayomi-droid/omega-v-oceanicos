import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { HouseUpgradePanel } from '../../HouseUpgradePanel';

const fixture = {
  success: true,
  status: 'COMPRESSED',
  remembered: 7,
  reconciliation: 'VERIFIED',
  halt: null,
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

describe('∆VRØ HOUSE compression upgrade panel', () => {
  it('shows the unexecuted upgrade candidate the house compression selected', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => fixture,
    }));
    render(<HouseUpgradePanel />);

    expect(await screen.findByText(/upgrade\.3bab007c28bb94b0/)).toBeInTheDocument();
    expect(screen.getByText(/∆VRØ HOUSE COMPRESSION · COMPRESSED/)).toBeInTheDocument();
    expect(screen.getByText(/NOT_EXECUTED/)).toBeInTheDocument();
    expect(screen.getByText(/compression-is-not-permission/)).toBeInTheDocument();
  });

  it('stays UNKNOWN and names the failure when the API refuses', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({ success: false, issues: [{ message: 'house ring not observed' }] }),
    }));
    render(<HouseUpgradePanel />);

    expect(await screen.findByText(/House compression unavailable — house ring not observed/)).toBeInTheDocument();
    expect(screen.getByText(/∆VRØ HOUSE COMPRESSION · UNKNOWN/)).toBeInTheDocument();
  });
});
