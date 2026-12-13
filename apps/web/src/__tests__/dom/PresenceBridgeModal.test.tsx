import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PresenceBridgeModal } from '../../components/PresenceBridgeModal';
import { installFetch, json } from './harness';

describe('PresenceBridgeModal', () => {
  it('renders 5-port pulse, synthesizes organ tone, runs bounded actions, and hands off to Reality Browser', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    const onOpenBrowser = jest.fn();
    const onOpenStudio = jest.fn();

    installFetch({
      '/api/v1/presence/state': () =>
        json({
          success: true,
          status: 'VERIFIED',
          presenceDigest: 'a'.repeat(64),
          activePortsCount: 5,
          totalPorts: 5,
          ports: [
            { id: 'web', port: 3000, label: 'VibeOS', role: 'UI', online: true, status: 'VERIFIED', detail: 'OK' },
            { id: 'belville', port: 3001, label: 'Project Belville', role: 'Board', online: true, status: 'VERIFIED', detail: 'OK' },
            { id: 'api', port: 5000, label: 'Fastify API Spine', role: 'Spine', online: true, status: 'VERIFIED', detail: 'OK' },
            { id: 'voice', port: 8088, label: 'Python Voice Bridge', role: 'Voice', online: true, status: 'VERIFIED', detail: 'OK' },
            { id: 'ollama', port: 11434, label: 'Ollama Local Brain', role: 'LLM', online: true, status: 'VERIFIED', detail: 'OK' },
          ],
          davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
          ledger: { status: 'VERIFIED', count: 166, latestHash: 'b'.repeat(64) },
          voiceOrgans: [
            { id: 'Soul AI', role: 'Architecture', frequencyHz: 432, mode: 'harmonic-pure' },
            { id: 'Truth Weaver', role: 'Verification', frequencyHz: 528, mode: 'solfeggio-verify' },
          ],
          actionCatalog: [],
          evidenceBoundary: 'Direct local probes only.',
          observedAt: '2026-12-08T12:45:00.000Z',
        }),
      '/api/v1/presence/voice-synth': () =>
        json({
          success: true,
          status: 'VERIFIED',
          frequencyHz: 528,
          bridgeMode: 'COMPANION_8088_WAV',
          sha256: 'c'.repeat(64),
        }),
      '/api/v1/presence/bridge': () =>
        json({
          success: true,
          status: 'VERIFIED',
          verified: true,
          actionId: 'reality-browser-handoff',
          output: 'Reality Browser handoff validated: https://example.com/',
          hash: 'd'.repeat(64),
          engine: 'local-deterministic',
          provenance: 'LOCAL_DETERMINISTIC',
          browserHandoffUrl: 'https://example.com/',
        }),
      '/api/v1/presence/continuum-run': () =>
        json({
          success: true,
          status: 'VERIFIED',
          verified: true,
          runDigest: 'f'.repeat(64),
          phases: [
            { order: 1, name: 'FIVE_PORT_PULSE', status: 'VERIFIED', detail: '5/5 House ports online' },
            { order: 2, name: 'DAV_HYPERCUBE_INVARIANTS', status: 'VERIFIED', detail: 'N8=57344' },
          ],
        }),
      '/api/v1/house/body': () =>
        json({
          success: true,
          status: 'VERIFIED',
          synchronization: {
            mode: 'SINGLE_HOUSE_BODY',
            aligned: true,
            verifiedLimbs: ['api'],
            unknownLimbs: [],
          },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        }),
      '/api/kai/memory?limit=5': () =>
        json({
          records: [
            {
              id: 'kai-mem-1',
              intent: 'Verify DAV N=8 invariant',
              status: 'VERIFIED',
              evidence_hash: 'e'.repeat(64),
              timestamp: '2026-12-08T14:00:00.000Z',
            },
          ],
        }),
      '/api/v1/house/sync': () =>
        json({
          success: true,
          status: 'VERIFIED',
          syncBlock: '# OCEANICOS::SYNC [ENTITY]\nTARGET: CLEAR\n1%_STRIKE: Keep flowing.',
          syncDigest: 'a'.repeat(64),
        }),
      '/api/v1/house/water-sync': () =>
        json({
          success: true,
          status: 'VERIFIED',
          organs: [
            { id: 'brain', status: 'VERIFIED' },
            { id: 'mind', status: 'VERIFIED' },
            { id: 'soul', status: 'VERIFIED' },
          ],
          water: { stagesCount: 8 },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        }),
    });

    render(
      <PresenceBridgeModal
        onClose={onClose}
        onOpenBrowser={onOpenBrowser}
        onOpenStudio={onOpenStudio}
      />,
    );

    expect(await screen.findByText(/VERIFIED · 5\/5 PORTS/i)).toBeInTheDocument();
    expect(screen.getByText(/:8088 · Python Voice Bridge/i)).toBeInTheDocument();
    expect(await screen.findByText(/KAI Continuity Memory \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Single house body · VERIFIED/i)).toBeInTheDocument();
    expect(screen.getByText(/Aligned\. 0 unknown limbs/i)).toBeInTheDocument();
    expect(screen.getByText(/Brain · Mind · Soul · Water \(VERIFIED\): brain=VERIFIED · mind=VERIFIED · soul=VERIFIED · Water 8-stage current/i)).toBeInTheDocument();
    expect(screen.getByText(/Verify DAV N=8 invariant/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /🎨 Studio/i }));
    expect(onOpenStudio).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Truth Weaver/i }));
    await waitFor(() => expect(screen.getByText(/528 Hz · COMPANION_8088_WAV/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Run Continuum Pass/i }));
    expect(await screen.findByText(/FIVE_PORT_PULSE/i)).toBeInTheDocument();
    expect(screen.getByText(/N8=57344/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Validate Browser URL/i }));
    expect(await screen.findByText(/Reality Browser handoff validated/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /10-Min CLI/i }));
    expect(await screen.findByText(/pnpm dev:house/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /🔄 \/sync/i }));
    expect(await screen.findByText(/# OCEANICOS::SYNC \[ENTITY\]/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open Validated Target in Reality Browser/i }));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenBrowser).toHaveBeenCalledWith('https://example.com/', expect.any(String));
  });

  it('keeps house alignment UNKNOWN when the body omits the flag', async () => {
    installFetch({
      '/api/v1/presence/state': () =>
        json({
          success: true,
          status: 'UNKNOWN',
          presenceDigest: 'a'.repeat(64),
          activePortsCount: 0,
          totalPorts: 5,
          ports: [],
          davInvariants: { verified: false, n4: 0, n6: 0, n8: 0 },
          ledger: { status: 'UNKNOWN', count: 0, latestHash: '' },
          voiceOrgans: [],
          actionCatalog: [],
          evidenceBoundary: 'Direct local probes only.',
          observedAt: '2026-12-09T02:00:00.000Z',
        }),
      '/api/v1/house/body': () =>
        json({
          success: true,
          status: 'UNKNOWN',
          synchronization: { mode: 'SINGLE_HOUSE_BODY' },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        }),
      '/api/kai/memory?limit=5': () => json({ records: [] }),
    });

    render(<PresenceBridgeModal onClose={jest.fn()} />);

    expect(await screen.findByText(/Single house body · UNKNOWN/i)).toBeInTheDocument();
    expect(screen.getByText(/Alignment UNKNOWN/i)).toBeInTheDocument();
    expect(screen.queryByText(/Not aligned/i)).not.toBeInTheDocument();
  });
});
