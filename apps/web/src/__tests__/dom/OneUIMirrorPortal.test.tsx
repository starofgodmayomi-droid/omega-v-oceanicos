import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HouseSurfaceDock, type HouseSurface } from '../../HouseSurfaceDock';
import { OneUIMirrorPortal } from '../../OneUIMirrorPortal';

afterEach(cleanup);

describe('One UI Mirror-Water local preview', () => {
  it('maps 11:11 symbolically and leaves runtime proof unknown', () => {
    render(<OneUIMirrorPortal />);

    const map = screen.getByRole('region', { name: '11:11 alignment map' });
    expect(within(map).getByText('SYMBOLIC MAP · NOT PROOF')).toBeInTheDocument();
    expect(within(map).getByText('USER-STATED · NOT PROBED')).toBeInTheDocument();
    expect(within(map).getByText('UNKNOWN · NO RECEIPT')).toBeInTheDocument();
    expect(within(map).getByText('UNKNOWN · NOT OBSERVED')).toBeInTheDocument();
    expect(within(map).getByText(/runtime evidence is required/i)).toBeInTheDocument();
    expect(within(map).queryByText('VERIFIED')).not.toBeInTheDocument();
  });

  it('keeps intent local and marks every preview lane staged, not executed', async () => {
    const fetchMock = jest.fn<typeof fetch>();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock;
    try {
      const user = userEvent.setup();
      render(<OneUIMirrorPortal />);

      const intent = 'A bounded idea. '.repeat(12);
      await user.type(screen.getByRole('textbox', { name: 'Seed / intent' }), intent);
      await user.click(screen.getByRole('button', { name: 'Create local preview' }));

      const card = screen.getByText('VRØ-1').closest('article');
      if (!card) throw new Error('Expected the local preview card to render');
      expect(within(card).getByText(/STAGED_ONLY · NOT EXECUTED/)).toBeInTheDocument();
      expect(within(card).getByLabelText('4 local preview lanes')).toBeInTheDocument();
      expect(within(card).getAllByText('STAGED_ONLY')).toHaveLength(4);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('limits retained local previews to the newest sixteen', () => {
    render(<OneUIMirrorPortal />);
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
