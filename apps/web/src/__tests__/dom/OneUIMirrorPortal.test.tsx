import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HouseSurfaceDock, type HouseSurface } from '../../HouseSurfaceDock';
import { OneUIMirrorPortal } from '../../OneUIMirrorPortal';
import { installFetch, json } from './harness';

afterEach(cleanup);

const taprootState = (stateHash: string) => ({
  success: true,
  status: 'VERIFIED',
  kernel: 'omega-v-oceanicos',
  bus: { mode: 'SYNC', peer: 'local' },
  active_vector: 'taproot/state.json',
  hard_constraints: ['read-only'],
  state_hash: stateHash,
  next_finite_action: 'Run the focused Taproot check',
  execution: 'NOT_EXECUTED',
  ledgerMutation: false,
  boundary: 'Local handoff only.',
});

describe('One UI Mirror-Water local preview', () => {
  it('mirrors a file-backed Taproot handoff without promoting it to runtime proof', async () => {
    installFetch();
    render(<OneUIMirrorPortal />);

    const map = screen.getByRole('region', { name: '11:11 alignment map' });
    expect(await screen.findByText('VERIFIED · LOCAL HANDOFF')).toBeInTheDocument();
    expect(within(map).getByText('SYMBOLIC MAP · NOT PROOF')).toBeInTheDocument();
    expect(within(map).getByText('UNKNOWN · NO RECEIPT')).toBeInTheDocument();
    expect(within(map).getByText('UNKNOWN · NOT OBSERVED')).toBeInTheDocument();
    expect(within(map).getByText(/runtime evidence is required/i)).toBeInTheDocument();

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(within(taproot).getByText('VERIFIED', { selector: 'span' })).toBeInTheDocument();
    expect(within(taproot).getByText('omega-v-oceanicos/apps/api/src/taproot-route.ts')).toBeInTheDocument();
    expect(
      within(taproot).getByText(/tests\/integration\/taproot-kernel\.integration\.test\.ts/),
    ).toBeInTheDocument();
    expect(within(taproot).getByText(/execution NOT_EXECUTED · no ledger write/)).toBeInTheDocument();
  });

  it('refreshes the Taproot handoff with another read-only GET', async () => {
    let stateHash = 'a'.repeat(64);
    const fetchMock = installFetch({
      '/api/v1/taproot/state': () => json(taprootState(stateHash)),
    });
    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(await within(taproot).findByText('aaaaaaaaaaaaaaaa…')).toBeInTheDocument();
    stateHash = 'b'.repeat(64);
    await user.click(screen.getByRole('button', { name: 'Refresh Taproot handoff' }));

    expect(await within(taproot).findByText('bbbbbbbbbbbbbbbb…')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/taproot/state', {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
  });

  it('fails closed when a Taproot refresh is unavailable', async () => {
    let unavailable = false;
    const fetchMock = installFetch({
      '/api/v1/taproot/state': () =>
        unavailable
          ? json(
              { success: false, status: 'UNKNOWN', error: 'HANDOFF_REFRESH_UNAVAILABLE' },
              { status: 503 },
            )
          : json(taprootState('a'.repeat(64))),
    });
    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(await within(taproot).findByText('aaaaaaaaaaaaaaaa…')).toBeInTheDocument();
    unavailable = true;
    await user.click(screen.getByRole('button', { name: 'Refresh Taproot handoff' }));

    expect(await within(taproot).findByText('UNKNOWN')).toBeInTheDocument();
    expect(within(taproot).getByText(/HANDOFF_REFRESH_UNAVAILABLE/)).toBeInTheDocument();
    expect(within(taproot).queryByText('aaaaaaaaaaaaaaaa…')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps intent local and marks every preview lane staged, not executed', async () => {
    const fetchMock = installFetch();
    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);
    await screen.findByText('VERIFIED · LOCAL HANDOFF');

    const intent = 'A bounded idea. '.repeat(12);
    await user.type(screen.getByRole('textbox', { name: 'Seed / intent' }), intent);
    await user.click(screen.getByRole('button', { name: 'Create local preview' }));

    const card = screen.getByText('VRØ-1').closest('article');
    if (!card) throw new Error('Expected the local preview card to render');
    expect(within(card).getByText(/STAGED_ONLY · NOT EXECUTED/)).toBeInTheDocument();
    expect(within(card).getByLabelText('4 local preview lanes')).toBeInTheDocument();
    expect(within(card).getAllByText('STAGED_ONLY')).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/taproot/state', {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
  });

  it('keeps Taproot UNKNOWN when the handoff read is unavailable', async () => {
    installFetch({
      '/api/v1/taproot/state': () =>
        json(
          { success: false, status: 'UNKNOWN', error: 'HANDOFF_STATE_UNAVAILABLE' },
          { status: 503 },
        ),
    });
    render(<OneUIMirrorPortal />);

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(await within(taproot).findByText('UNKNOWN')).toBeInTheDocument();
    expect(within(taproot).getByText(/HANDOFF_STATE_UNAVAILABLE/)).toBeInTheDocument();
    expect(
      within(taproot).queryByText(/tests\/integration\/taproot-kernel\.integration\.test\.ts/),
    ).not.toBeInTheDocument();
  });

  it('shows DIVERGENT with both hashes when a refresh reports a hash mismatch', async () => {
    let tampered = false;
    installFetch({
      '/api/v1/taproot/state': () =>
        tampered
          ? json(
              {
                success: false,
                status: 'DIVERGENT',
                error: 'STATE_HASH_MISMATCH',
                expected_hash: 'c'.repeat(64),
                observed_hash: 'd'.repeat(64),
                declared_state: { active_vector: 'tampered-vector' },
                execution: 'NOT_EXECUTED',
                ledgerMutation: false,
              },
              { status: 422 },
            )
          : json(taprootState('a'.repeat(64))),
    });
    const user = userEvent.setup();
    render(<OneUIMirrorPortal />);

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(await within(taproot).findByText('aaaaaaaaaaaaaaaa…')).toBeInTheDocument();
    tampered = true;
    await user.click(screen.getByRole('button', { name: 'Refresh Taproot handoff' }));

    expect(await within(taproot).findByText('DIVERGENT')).toBeInTheDocument();
    expect(screen.getByText('DIVERGENT · STATE_HASH_MISMATCH')).toBeInTheDocument();
    expect(within(taproot).getByText('c'.repeat(64))).toBeInTheDocument();
    expect(within(taproot).getByText('d'.repeat(64))).toBeInTheDocument();
    expect(within(taproot).queryByText('VERIFIED')).not.toBeInTheDocument();
    expect(within(taproot).queryByText('tampered-vector')).not.toBeInTheDocument();
    expect(within(taproot).queryByText('aaaaaaaaaaaaaaaa…')).not.toBeInTheDocument();
  });

  it('does not promote a malformed successful response to VERIFIED', async () => {
    installFetch({
      '/api/v1/taproot/state': () =>
        json({
          success: true,
          status: 'VERIFIED',
          execution: 'EXECUTED',
          ledgerMutation: true,
          active_vector: 'untrusted',
        }),
    });
    render(<OneUIMirrorPortal />);

    const taproot = screen.getByRole('region', { name: 'Taproot read-only mirror' });
    expect(await within(taproot).findByText('UNKNOWN')).toBeInTheDocument();
    expect(within(taproot).getByText(/TAPROOT_STATE_SCHEMA_INVALID/)).toBeInTheDocument();
    expect(within(taproot).queryByText('untrusted')).not.toBeInTheDocument();
  });

  it('limits retained local previews to the newest sixteen', async () => {
    installFetch();
    render(<OneUIMirrorPortal />);
    await screen.findByText('VERIFIED · LOCAL HANDOFF');
    const textarea = screen.getByRole('textbox', { name: 'Seed / intent' });
    const form = textarea.closest('form');
    expect(textarea).toHaveAttribute('maxLength', '240');
    if (!form) throw new Error('Expected the local preview composer form to render');

    for (let index = 1; index <= 17; index += 1) {
      fireEvent.change(textarea, { target: { value: `intent ${index}` } });
      fireEvent.submit(form);
    }

    expect(screen.queryByText('VRØ-1')).not.toBeInTheDocument();
    expect(screen.getByText('VRØ-17')).toBeInTheDocument();
    expect(screen.getAllByText(/STAGED_ONLY · NOT EXECUTED/)).toHaveLength(16);
  });

  it('exposes the preview as a selectable dock surface', async () => {
    const onChange = jest.fn<(surface: HouseSurface) => void>();
    const user = userEvent.setup();
    render(<HouseSurfaceDock active="conversation" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'One UI mirror' }));

    expect(onChange).toHaveBeenCalledWith('oneui');
  });
});
