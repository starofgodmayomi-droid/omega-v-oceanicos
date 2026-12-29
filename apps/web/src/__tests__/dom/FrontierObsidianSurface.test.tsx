import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FrontierObsidianSurface } from '../../components/FrontierObsidianSurface';
import { davChecksum } from '../../lib/useOceanicosSyncAsync';

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  (globalThis as unknown as { fetch: unknown }).fetch = originalFetch;
});

function okJson(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

describe('FrontierObsidianSurface (Obsidian Mirror-Water Ultra-Sync/Async GenUI)', () => {
  it('computes DAV 2*N^4*(N-1) invariants and keeps offline limbs UNKNOWN until observed', async () => {
    expect(davChecksum(4)).toBe(1536);
    expect(davChecksum(6)).toBe(12960);
    expect(davChecksum(8)).toBe(57344);

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/v1/house/body')) {
        return okJson({
          status: 'UNKNOWN',
          bodyDigest: 'a'.repeat(64),
          limbs: [
            { id: 'api', status: 'VERIFIED', detail: ':5000 Fastify API' },
            { id: 'web', status: 'VERIFIED', detail: ':3000 VibeOS' },
            { id: 'belville', status: 'UNKNOWN', detail: ':3001 offline' },
            { id: 'voice', status: 'VERIFIED', detail: ':8088 tensor-only' },
            { id: 'ollama', status: 'UNKNOWN', detail: ':11434 offline' },
          ],
        });
      }
      if (url.includes('/v1/house/async')) {
        return okJson({ status: 'UNKNOWN', mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP', tasks: [] });
      }
      if (url.endsWith('/v1/omega/workers')) {
        return okJson({
          workers: [{ id: 'observer', role: 'normalize supplied observations', risk: 'read-only', enabled: true, humanApprovalRequired: false }],
        });
      }
      return okJson({ error: 'NOT_FOUND' }, 404);
    });

    const user = userEvent.setup();
    render(<FrontierObsidianSurface initialView="SWARM_MAP" />);

    const heartbeats = screen.getByLabelText('Live Port Heartbeats');
    await waitFor(() => {
      expect(heartbeats).toHaveTextContent(/Θ:SPINE:5000 \[\d+ms\]/);
      expect(heartbeats).toHaveTextContent(/Ω:BELVILLE:3001 \[UNKNOWN\]/);
      expect(heartbeats).toHaveTextContent(/Ψ:OLLAMA:11434 \[UNKNOWN\]/);
    });

    const swarm = screen.getByRole('region', { name: 'Spatial House Body and Worker Swarm Map' });
    expect(within(swarm).getByText('observer')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'DAV_4D' }));
    const davPanel = screen.getByRole('region', { name: '4D DAV Hypercube Inspector' });
    expect(within(davPanel).getByText(/N=8 · Checksum 57,344/)).toBeInTheDocument();
  });

  it('stages @mcp mutations at ConsentGateCard, honors FLIP_SWITCH veto lock, and fails closed on 502 HTML', async () => {
    const fetchMock = jest.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (url.endsWith('/v1/house/body')) {
        return okJson({ status: 'VERIFIED', limbs: [] });
      }
      if (url.endsWith('/execute') && init?.method === 'POST') {
        if (init.body?.includes('502 check')) {
          return { ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' };
        }
        return okJson({
          status: 'VERIFIED',
          engine: 'local-deterministic',
          response: 'Observed ledger checksum intact.',
          evidence_hash: 'b'.repeat(64),
        });
      }
      return okJson({ error: 'UNKNOWN' }, 503);
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const user = userEvent.setup();
    render(<FrontierObsidianSurface initialView="STREAM" />);

    const input = screen.getByLabelText('Glober Omnibox intent');
    await user.keyboard('{Control>}k{/Control}');
    expect(document.activeElement).toBe(input);

    // 1. Type '@' to surface connector pills, then stage @github/attest
    await user.type(input, '@github');
    const pills = screen.getByRole('listbox', { name: 'Matching connectors' });
    expect(within(pills).getByText(/@github\/attest/)).toBeInTheDocument();
    await user.click(within(pills).getByText(/@github\/attest/));
    await user.type(input, 'record wave 175');
    await user.click(screen.getByRole('button', { name: 'EMIT' }));

    const gateBtn = await screen.findByRole('button', { name: 'Authorize Δ' });
    expect(screen.getByText('STAGED_ONLY')).toBeInTheDocument();

    // 2. Toggle FLIP_SWITCH veto lock -> disables Authorize Δ and blocks new intents 503 DIVERGENT
    await user.click(screen.getByRole('button', { name: 'SOVEREIGN ARMED' }));
    expect(gateBtn).toBeDisabled();
    await user.type(input, 'blocked while locked');
    await user.click(screen.getByRole('button', { name: 'EMIT' }));
    expect(await screen.findByText(/BLOCKED BY SOVEREIGN VETO SWITCH/i)).toBeInTheDocument();

    // 3. Unlock and authorize staged ConsentGateCard -> executes via /execute -> VERIFIED + opens Receipt Drawer
    await user.click(screen.getByRole('button', { name: 'VETO LOCKED (503)' }));
    await user.click(gateBtn);
    await waitFor(() => {
      expect(screen.getByText(/Observed ledger checksum intact\./)).toBeInTheDocument();
    });

    await user.click(screen.getByText(/Observed ledger checksum intact\./));
    const drawer = screen.getByRole('dialog', { name: 'Cryptographic Attestation Receipt' });
    expect(within(drawer).getByText(/sha256:bbbbbbbb/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Cryptographic Attestation Receipt' })).not.toBeInTheDocument();

    // 4. Sync query receiving 502 HTML fails closed to UNKNOWN without crashing JSON.parse
    await user.type(input, 'trigger 502 check');
    await user.click(screen.getByRole('button', { name: 'EMIT' }));
    await waitFor(() => {
      expect(screen.getByText(/Invalid JSON response \(HTTP 502\)/)).toBeInTheDocument();
    });
  });

  it('handles slash commands (/dav 4, /belville, /browser), 432Hz voice bridge, and aborts fetches on unmount', async () => {
    let bodySignal: AbortSignal | undefined;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async (url: string, init?: { signal?: AbortSignal }) => {
      if (url.endsWith('/v1/house/body')) {
        bodySignal = init?.signal;
        return new Promise(() => {});
      }
      if (url.endsWith('/v1/belville/state')) {
        return okJson({
          station: 'PROJECT_BELVILLE_SIMULANT_TERMINAL',
          clues: [1, 2, 3, 4, 5, 6],
          session: { stabilityScore: 88, awakeningPct: 14, frequency6Decoded: false },
          evidenceDigest: 'c'.repeat(64),
        });
      }
      if (url.endsWith('/v1/presence/voice-synth')) {
        return { ok: false, status: 503, text: async () => JSON.stringify({ error: 'Voice offline' }) };
      }
      return okJson({});
    });

    const user = userEvent.setup();
    const { unmount } = render(<FrontierObsidianSurface initialView="STREAM" />);

    const input = screen.getByLabelText('Glober Omnibox intent');
    await user.type(input, '/dav 4');
    await user.click(screen.getByRole('button', { name: 'EMIT' }));
    expect(await screen.findByText(/N=4 · Checksum 1,536/)).toBeInTheDocument();

    await user.type(input, '/belville');
    await user.click(screen.getByRole('button', { name: 'EMIT' }));
    expect(await screen.findByText('88%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '432Hz' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '432Hz ON' })).toHaveAttribute('title', expect.stringMatching(/UNKNOWN · Voice offline/));
    });

    unmount();
    expect(bodySignal?.aborted).toBe(true);
  });
});
