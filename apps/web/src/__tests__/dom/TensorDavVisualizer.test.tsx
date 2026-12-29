import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TensorDavVisualizer } from '../../components/TensorDavVisualizer';

describe('TensorDavVisualizer', () => {
  afterEach(() => {
    cleanup();
    delete (globalThis as unknown as { fetch?: unknown }).fetch;
  });

  it('renders a verified checksum and switches projections', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const size = Number(String(input).split('/').at(-1));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          status: 'VERIFIED',
          size,
          projection: { rows: size ** 2, columns: size ** 2 },
          values: Array.from({ length: size ** 2 }, () => Array.from({ length: size ** 2 }, () => 0)),
          invariants: { min: 0, max: 4 * (size - 1), mean: 2 * (size - 1), checksum: size === 4 ? 1536 : 12960 },
          sha256: 'a'.repeat(64),
        }),
      } as Response;
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    render(<TensorDavVisualizer />);
    expect(await screen.findByLabelText('SHA-256 verified')).toBeInTheDocument();
    expect(screen.getByText('1,536')).toBeInTheDocument();
    const cell0 = screen.getByLabelText('row 0, column 0, value 0 plus 0 plus 0 plus 0 equals 0');
    expect(cell0).toBeInTheDocument();

    await userEvent.click(cell0);
    expect(await screen.findByLabelText('Selected tensor coordinate')).toBeInTheDocument();
    expect(screen.getByText('T[0, 0, 0, 0]')).toBeInTheDocument();
    expect(screen.getByText('432 Hz')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Export DAV Tensor N=4 JSON' })).toHaveAttribute('href', '/api/tensor/4/export?format=json');
    expect(screen.getByRole('link', { name: 'Export DAV Tensor N=4 CSV' })).toHaveAttribute('href', '/api/tensor/4/export?format=csv');

    await userEvent.click(screen.getByRole('button', { name: '6×6×6×6' }));
    await waitFor(() => expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('/api/tensor/6'));
    expect(await screen.findByText('36 × 36 projection')).toBeInTheDocument();
    expect(screen.queryByLabelText('Selected tensor coordinate')).not.toBeInTheDocument();
  });

  it('keeps UNKNOWN visible and does not show a verified badge on API failure', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ success: false, status: 'UNKNOWN', error: 'UNKNOWN_TENSOR_SIZE' }),
    });
    render(<TensorDavVisualizer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('UNKNOWN');
    expect(screen.queryByLabelText('SHA-256 verified')).not.toBeInTheDocument();
  });

  it('handles non-JSON 502 HTML responses cleanly and aborts pending fetches on unmount', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });
    render(<TensorDavVisualizer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('UNKNOWNHTTP 502');

    let seenSignal: AbortSignal | undefined;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: RequestInfo | URL, init?: RequestInit) => {
        if (!seenSignal && init?.signal) seenSignal = init.signal;
        return new Promise(() => {});
      },
    );
    const { unmount } = render(<TensorDavVisualizer />);
    await waitFor(() => expect(seenSignal).toBeDefined());
    unmount();
    expect(seenSignal?.aborted).toBe(true);
  });
});
