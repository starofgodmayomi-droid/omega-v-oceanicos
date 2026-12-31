import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StudioSettingsModal } from '../../components/StudioSettingsModal';
import { installFetch, json } from './harness';

describe('StudioSettingsModal', () => {
  it('displays live observed port status (mixed VERIFIED/UNKNOWN) without static fake VERIFIED claims', async () => {
    installFetch({
      '/api/v1/presence/state': () =>
        json({
          success: true,
          status: 'UNKNOWN',
          ports: [
            { id: 'web', port: 3000, online: true, status: 'VERIFIED' },
            { id: 'belville', port: 3001, online: true, status: 'VERIFIED' },
            { id: 'api', port: 5000, online: true, status: 'VERIFIED' },
            { id: 'voice', port: 8088, online: false, status: 'UNKNOWN' },
            { id: 'ollama', port: 11434, online: false, status: 'UNKNOWN' },
          ],
        }),
    });

    render(<StudioSettingsModal onClose={jest.fn()} />);

    const topology = await screen.findByLabelText(/Local Ports Topology/i);
    await waitFor(() => {
      expect(topology).toHaveTextContent(/3000.*VERIFIED/i);
      expect(topology).toHaveTextContent(/5000.*VERIFIED/i);
      expect(topology).toHaveTextContent(/8088.*UNKNOWN/i);
      expect(topology).toHaveTextContent(/11434.*UNKNOWN/i);
    });
  });

  it('starts voice & image synthesis as NOT_EXECUTED, forwards organ/frequencyHz, and surfaces offline UNKNOWN', async () => {
    const user = userEvent.setup();
    let acousticMode: 'verified' | 'offline' = 'verified';
    let lastRequested: { organ?: string; frequencyHz?: number } = { organ: 'Truth Weaver', frequencyHz: 888 };
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = jest.fn(async () => undefined);

    try {
      const fetchMock = installFetch({
        '/api/v1/presence/state': () =>
          json({
            success: true,
            status: 'VERIFIED',
            ports: [
              { id: 'web', port: 3000, online: true, status: 'VERIFIED' },
              { id: 'belville', port: 3001, online: true, status: 'VERIFIED' },
              { id: 'api', port: 5000, online: true, status: 'VERIFIED' },
              { id: 'voice', port: 8088, online: true, status: 'VERIFIED' },
              { id: 'ollama', port: 11434, online: true, status: 'VERIFIED' },
            ],
          }),
        '/api/v1/presence/voice-synth': () => {
          if (acousticMode === 'offline') {
            return json({
              success: false,
              status: 'UNKNOWN',
              organ: { id: lastRequested.organ, frequencyHz: lastRequested.frequencyHz },
              frequencyHz: lastRequested.frequencyHz,
              error: 'Presence voice service HTTP 503',
            });
          }
          return json({
            success: true,
            status: 'VERIFIED',
            organ: { id: lastRequested.organ, frequencyHz: lastRequested.frequencyHz },
            frequencyHz: lastRequested.frequencyHz,
            bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
            companionOnline: false,
            sha256: 'a'.repeat(64),
          });
        },
      });

      render(<StudioSettingsModal onClose={jest.fn()} />);

      await user.click(screen.getByRole('tab', { name: /Voice Studio/i }));
      expect(screen.getByText(/Current Frequency:/i).closest('p')).toHaveTextContent(/Status:\s*NOT_EXECUTED/i);

      await user.click(screen.getByRole('button', { name: /888 Hz/i }));
      await user.click(screen.getByRole('button', { name: /Truth Weaver/i }));
      await user.click(screen.getByRole('button', { name: /Play Harmonic Tone/i }));

      await waitFor(() => {
        expect(screen.getByText(/Current Frequency:/i).closest('p')).toHaveTextContent(
          /888 Hz · Status: VERIFIED \(Truth Weaver @ 888 Hz · WEB_AUDIO_SYNTH_FALLBACK/i,
        );
      });
      const synthCall = fetchMock.mock.calls.find(([url]) => url === '/api/v1/presence/voice-synth');
      expect(synthCall?.[1]).toMatchObject({
        method: 'POST',
        body: JSON.stringify({ organ: 'Truth Weaver', frequencyHz: 888 }),
      });

      acousticMode = 'offline';
      await user.click(await screen.findByRole('button', { name: /Play Harmonic Tone/i }, { timeout: 2000 }));
      await waitFor(() => {
        expect(screen.getByText(/Current Frequency:/i).closest('p')).toHaveTextContent(
          /Status: UNKNOWN \(Presence voice service HTTP 503\)/i,
        );
      });

      await user.click(screen.getByRole('tab', { name: /Image Studio/i }));
      expect(screen.getByText(/Evidence Seal:/i).closest('span')).toHaveTextContent(/NOT_EXECUTED/i);
      expect(screen.getByText(/Asset ID:/i).closest('span')).toHaveTextContent(/unrendered/i);
    } finally {
      HTMLMediaElement.prototype.play = originalPlay;
    }
  });

  it('surfaces DIVERGENT status when KAI Shield blocks studio synthesis', async () => {
    const user = userEvent.setup();
    installFetch({
      '/api/v1/presence/state': () => json({ success: true, status: 'VERIFIED', ports: [] }),
      '/api/v1/studio/synthesize': () =>
        json({
          success: false,
          status: 'DIVERGENT',
          reason: 'KAI Shield blocked studio synthesis prompt.',
        }),
    });

    render(<StudioSettingsModal onClose={jest.fn()} />);

    await user.click(screen.getByRole('tab', { name: /Image Studio/i }));
    await user.click(screen.getByRole('button', { name: /Render Canvas/i }));

    await waitFor(() => {
      expect(screen.getByText(/Evidence Seal:/i).closest('span')).toHaveTextContent(/DIVERGENT/i);
      expect(screen.getByText(/Asset ID:/i).closest('span')).toHaveTextContent(/unrendered/i);
    });
  });

  it('surfaces offline UNKNOWN dispatch error in Studio Tools tab instead of swallowing failure', async () => {
    const user = userEvent.setup();
    installFetch({
      '/api/v1/presence/state': () => json({ success: true, status: 'UNKNOWN', ports: [] }),
      '/api/v1/reality/dispatch': () =>
        json({
          success: false,
          status: 'UNKNOWN',
          error: 'Tool "tool-ollama-neural" is offline (:11434 Ollama unreachable).',
          evidenceHash: 'f'.repeat(64),
        }),
    });

    render(<StudioSettingsModal onClose={jest.fn()} />);
    await user.click(screen.getByRole('tab', { name: /Reality Tools/i }));
    await user.click(screen.getByRole('button', { name: /⚡ Dispatch Local/i }));

    expect(await screen.findByText(/Tool "tool-ollama-neural" is offline \(:11434 Ollama unreachable\)\./i)).toBeInTheDocument();
    expect(screen.getByText(/^UNKNOWN$/i)).toBeInTheDocument();
  });

  it('renders DIVERGENT tools status dashboard, orchestration/pipeline error details, and observed authMode', async () => {
    const user = userEvent.setup();
    installFetch({
      '/api/v1/presence/state': () => json({ success: true, status: 'UNKNOWN', ports: [] }),
      '/api/v1/studio/capabilities': () =>
        json({
          success: true,
          status: 'VERIFIED',
          studio: { settings: { authMode: 'required' } },
        }),
      '/api/v1/reality/tools/status': () =>
        json({
          success: false,
          status: 'DIVERGENT',
          dashboard: {
            healthyTools: 7,
            totalTools: 8,
            chainSeal: 'a'.repeat(64),
            integrityCheck: {
              status: 'DIVERGENT',
              error: 'Circuit breaker tripped for tool-voice-acoustic: Pitch drift detected',
            },
          },
        }),
      '/api/v1/reality/orchestrate': () =>
        json({
          success: false,
          status: 'UNKNOWN',
          error: 'Orchestration halted at stage 0: :8088 Voice Companion unreachable.',
        }),
      '/api/v1/reality/pipeline/execute': () =>
        json({
          success: false,
          status: 'DIVERGENT',
          error: 'Live execution halted at stage 1: tool-svg-tensor-canvas quarantined by failsafe',
        }),
    });

    render(<StudioSettingsModal onClose={jest.fn()} />);

    expect(await screen.findByText(/required \(Observed from \/v1\/studio\/capabilities\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Reality Tools/i }));
    await user.click(screen.getByRole('button', { name: /📊 Fetch Live Reality Status/i }));
    expect(await screen.findByText(/7\/8/i)).toBeInTheDocument();
    expect(screen.getByText(/Circuit breaker tripped for tool-voice-acoustic: Pitch drift detected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /🧬 Run Multi-Tool Continuum Pipeline/i }));
    expect(await screen.findByText(/Orchestration halted at stage 0: :8088 Voice Companion unreachable\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /⚡ Execute Real-Time Live Pipeline/i }));
    expect(await screen.findByText(/Live execution halted at stage 1: tool-svg-tensor-canvas quarantined by failsafe/i)).toBeInTheDocument();
  });

  it('closes cleanly via Escape and handles non-JSON 502 responses plus unmount abort without crashing', async () => {
    const previousFetch = globalThis.fetch;
    let failsafeSignal: AbortSignal | undefined;
    let dispatchCall = 0;

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      async (url: string, init?: { signal?: AbortSignal }) => {
        if (url.endsWith('/v1/presence/state') || url.endsWith('/v1/studio/capabilities')) {
          return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, ports: [] }) };
        }
        if (url.endsWith('/v1/reality/tools/circuit-breaker')) {
          return { ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' };
        }
        if (url.endsWith('/v1/reality/dispatch')) {
          dispatchCall += 1;
          return { ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' };
        }
        if (url.endsWith('/v1/reality/tools/failsafe')) {
          failsafeSignal = init?.signal;
          return new Promise(() => {});
        }
        return { ok: false, status: 404, text: async () => '' };
      },
    );

    const onClose = jest.fn();
    const user = userEvent.setup();
    try {
      const { unmount } = render(<StudioSettingsModal onClose={onClose} />);
      await user.click(screen.getByRole('tab', { name: /Reality Tools/i }));

      await user.click(screen.getByRole('button', { name: /⚡ Dispatch Local/i }));
      expect(await screen.findByText(/Dispatch failed \(HTTP 502\)/i)).toBeInTheDocument();
      expect(dispatchCall).toBe(1);

      await user.click(screen.getByRole('button', { name: /Probe Circuit Breaker/i }));
      expect(await screen.findByText(/Circuit breaker HTTP 502/i)).toBeInTheDocument();

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: /Run Failsafe Quarantine Verification/i }));
      expect(failsafeSignal?.aborted).toBe(false);

      unmount();
      expect(failsafeSignal?.aborted).toBe(true);
    } finally {
      (globalThis as unknown as { fetch: unknown }).fetch = previousFetch;
    }
  });
});
