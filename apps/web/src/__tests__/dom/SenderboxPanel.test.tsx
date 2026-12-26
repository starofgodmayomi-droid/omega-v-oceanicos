import { StrictMode } from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SenderboxPanel } from '../../SenderboxPanel';

describe('local senderbox panel', () => {
  it('loads drafts and exposes the bounded non-delivery contract', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, total: 0, drafts: [], persistence: 'IN_MEMORY_ONLY' }),
    }));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    render(
      <StrictMode>
        <SenderboxPanel />
      </StrictMode>,
    );

    expect(await screen.findByText('0/64 in-memory drafts · no transport')).toBeInTheDocument();
    expect(screen.getByText(/No mailbox, credentials, network transport, or message delivery/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/senderbox/drafts', { headers: { accept: 'application/json' } });
  });

  it('preserves a rejected API response as visible local feedback', async () => {
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => ({
      ok: Boolean(init?.method === undefined),
      status: init?.method === 'POST' ? 400 : 200,
      json: async () => init?.method === 'POST'
        ? { error: 'INVALID_LOCAL_SENDERBOX_DRAFT' }
        : { success: true, total: 0, drafts: [], persistence: 'IN_MEMORY_ONLY' },
    }));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();
    render(<SenderboxPanel />);

    await screen.findByText('0/64 in-memory drafts · no transport');
    await user.type(screen.getByLabelText('Draft ID'), 'draft-1');
    await user.type(screen.getByLabelText('Recipient label'), 'review');
    await user.type(screen.getByLabelText('Body'), 'body');
    await user.click(screen.getByRole('button', { name: 'Store local draft' }));

    expect(await screen.findByText('Draft not stored: INVALID_LOCAL_SENDERBOX_DRAFT')).toBeInTheDocument();
  });

  it('renders a created draft as LOCAL_ONLY and NOT_EXECUTED', async () => {
    const created = {
      draftId: 'draft-1', recipientLabel: 'review', subject: '', body: 'body',
      digest: 'a'.repeat(64), transport: 'LOCAL_ONLY', delivery: 'NOT_EXECUTED',
    };
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => ({
      ok: true,
      status: init?.method === 'POST' ? 201 : 200,
      json: async () => init?.method === 'POST'
        ? { success: true, status: 'CREATED', draft: created }
        : { success: true, total: 1, drafts: [created], persistence: 'IN_MEMORY_ONLY' },
    }));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    const user = userEvent.setup();
    render(<SenderboxPanel />);

    await screen.findByText('1/64 in-memory drafts · no transport');
    await user.type(screen.getByLabelText('Draft ID'), 'draft-1');
    await user.type(screen.getByLabelText('Recipient label'), 'review');
    await user.type(screen.getByLabelText('Body'), 'body');
    await user.click(screen.getByRole('button', { name: 'Store local draft' }));

    expect(await screen.findByText(/CREATED · LOCAL_ONLY · NOT_EXECUTED/)).toBeInTheDocument();
    expect(await screen.findByText(/draft-1 · review · NOT_EXECUTED/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/senderbox/drafts', expect.objectContaining({ method: 'POST' }));
  });
});
