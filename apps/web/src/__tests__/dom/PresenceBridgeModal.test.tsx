import { describe, expect, it, jest } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';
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
          projection360: {
            notation: '4×4×4×4',
            capacity: 256,
            records: 8,
            filled: 8,
            empty: 248,
            compressionDigest: 'a'.repeat(64),
            roundTrip: {
              status: 'VERIFIED',
              lossless: true,
              digestMatches: true,
              reverseExpandedCount: 8,
              expandedEntries: Array.from({ length: 8 }, (_, index) => ({
                id: `limb-${index + 1}`,
                name: `House limb ${index + 1}`,
                source: 'PORT',
                status: 'VERIFIED',
                layer: 'reality',
                organ: 'sense',
                form: 'runtime',
                evidence: 'VERIFIED',
              })),
            },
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
    const dialog = screen.getByRole('dialog', { name: 'House Presence AI and Voice Bridge' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(screen.getByText(/:8088 · Python Voice Bridge/i)).toBeInTheDocument();
    expect(await screen.findByText(/KAI Continuity Memory \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Single house body · VERIFIED/i)).toBeInTheDocument();
    expect(screen.getByText(/Aligned\. 0 unknown limbs/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/360 degree House singularity projection/i)).toBeInTheDocument();
    expect(screen.getByText(/360° 4⁴ Singular Body/i)).toBeInTheDocument();
    expect(screen.getByText(/8\/256 cells · 8 limbs/i)).toBeInTheDocument();
    expect(screen.getByText(/reverse VERIFIED · lossless · digest matched/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /8 of 256 4 by 4 by 4 by 4 cells filled/i })).toBeInTheDocument();
    const reverseSummary = screen.getByText(/Reverse-expanded records \(8\)/i);
    for (let index = 0; index < 100 && document.activeElement !== reverseSummary; index += 1) {
      await user.tab();
    }
    expect(document.activeElement).toBe(reverseSummary);
    await user.keyboard('{Enter}');
    expect(screen.getByText('House limb 1')).toBeInTheDocument();
    expect(screen.getByText(/Local projection records only/i)).toBeInTheDocument();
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

  it('reacts to EXECUTE_CYCLE frames on /v1/stream and refreshes KAI memory + Water Sync', async () => {
    const user = userEvent.setup();
    let latestSource: {
      onopen: (() => void) | null;
      onmessage: ((evt: MessageEvent) => void) | null;
    } | null = null;
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onmessage: ((evt: MessageEvent) => void) | null = null;
      constructor(_url: string) {
        latestSource = this;
        queueMicrotask(() => this.onopen?.());
      }
      close() {}
    }

    let memoryFetches = 0;
    let waterFetches = 0;
    let llmFetches = 0;
    let houseBodyFetches = 0;
    installFetch({
      '/api/v1/llm/health': () => {
        llmFetches += 1;
        return json({
          success: true,
          status: 'VERIFIED',
          model: 'qwen2.5:0.5b',
          detail:
            llmFetches > 1
              ? 'qwen2.5:0.5b · port 11434 active (warm runner)'
              : 'qwen2.5:0.5b · port 11434 active (cold runner)',
        });
      },
      '/api/v1/presence/state': () =>
        json({
          success: true,
          status: 'VERIFIED',
          presenceDigest: 'a'.repeat(64),
          activePortsCount: 5,
          totalPorts: 5,
          ports: [],
          davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
          ledger: { status: 'VERIFIED', count: 180, latestHash: 'b'.repeat(64) },
          voiceOrgans: [],
          actionCatalog: [],
          evidenceBoundary: 'Direct local probes only.',
          observedAt: '2026-12-14T22:50:00.000Z',
        }),
      '/api/v1/house/body': () => {
        houseBodyFetches += 1;
        const filled = houseBodyFetches > 1 ? 9 : 8;
        return json({
          success: true,
          status: 'VERIFIED',
          synchronization: { mode: 'SINGLE_HOUSE_BODY', aligned: true, verifiedLimbs: ['api'], unknownLimbs: [] },
          projection360: {
            notation: '4×4×4×4',
            capacity: 256,
            records: filled,
            filled,
            empty: 256 - filled,
            compressionDigest: (filled === 8 ? 'a' : 'b').repeat(64),
            roundTrip: {
              status: 'VERIFIED',
              lossless: true,
              digestMatches: true,
              reverseExpandedCount: filled,
              expandedEntries: Array.from({ length: filled }, (_, index) => ({
                id: `limb-${index + 1}`,
                name: `House limb ${index + 1}`,
                source: 'PORT',
                status: 'VERIFIED',
                layer: 'reality',
                organ: 'sense',
                form: 'runtime',
                evidence: 'VERIFIED',
              })),
            },
          },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        });
      },
      '/api/v1/house/water-sync': () => {
        waterFetches += 1;
        return json({
          success: true,
          status: 'VERIFIED',
          organs: [{ id: 'brain', status: 'VERIFIED' }],
          water: { stagesCount: waterFetches > 1 ? 8 : 4 },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        });
      },
      '/api/kai/memory?limit=5': () => {
        memoryFetches += 1;
        return json({
          records:
            memoryFetches > 1
              ? [
                  {
                    id: 'kai-mem-live-1',
                    intent: 'Initial',
                    status: 'VERIFIED',
                    evidence_hash: 'e'.repeat(64),
                    timestamp: '2026-12-14T22:50:00.000Z',
                  },
                  {
                    id: 'kai-mem-live-2',
                    intent: 'SSE Cycle Updated',
                    status: 'VERIFIED',
                    evidence_hash: 'f'.repeat(64),
                    timestamp: '2026-12-14T22:51:00.000Z',
                  },
                ]
              : [
                  {
                    id: 'kai-mem-live-1',
                    intent: 'Initial',
                    status: 'VERIFIED',
                    evidence_hash: 'e'.repeat(64),
                    timestamp: '2026-12-14T22:50:00.000Z',
                  },
                ],
        });
      },
    });

    const previous = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      render(<PresenceBridgeModal onClose={jest.fn()} />);

      expect(await screen.findByText(/KAI Continuity Memory \(1\)/i)).toBeInTheDocument();
      expect(await screen.findByText(/Water 4-stage current/i)).toBeInTheDocument();
      expect(await screen.findByLabelText(/Local Brain LLM telemetry/i)).toHaveTextContent(/cold runner/i);
      expect(houseBodyFetches).toBe(1);
      expect(screen.getByLabelText(/360 degree House singularity projection/i)).toBeInTheDocument();
      expect(screen.getByText(/360° 4⁴ Singular Body/i)).toBeInTheDocument();
      expect(screen.getByText(/8\/256 cells · 8 limbs/i)).toBeInTheDocument();
      expect(screen.getByText(/reverse VERIFIED · lossless · digest matched/i)).toBeInTheDocument();
      expect(screen.getByRole('img', { name: /8 of 256 4 by 4 by 4 by 4 cells filled/i })).toBeInTheDocument();
      expect(latestSource).not.toBeNull();
      await user.click(screen.getByText(/Reverse-expanded records \(8\)/i));
      expect(screen.getByText('House limb 8')).toBeInTheDocument();

      act(() => {
        latestSource?.onmessage?.({
          data: JSON.stringify({
            event: 'EXECUTE_CYCLE',
            data: {
              status: 'VERIFIED',
              engine: 'local-deterministic',
              provenance: 'LOCAL_DETERMINISTIC',
              hashPrefix: 'deadbeef1234',
            },
          }),
        } as MessageEvent);
      });

      expect(await screen.findByText(/EXECUTE_CYCLE/i)).toBeInTheDocument();
      expect(screen.getByText(/local-deterministic · LOCAL_DETERMINISTIC · VERIFIED · deadbeef1234/i)).toBeInTheDocument();
      expect(await screen.findByText(/KAI Continuity Memory \(2\)/i)).toBeInTheDocument();
      expect(await screen.findByText(/Water 8-stage current/i)).toBeInTheDocument();
      expect(await screen.findByLabelText(/Local Brain LLM telemetry/i)).toHaveTextContent(/warm runner/i);
      expect(await screen.findByText(/9\/256 cells · 9 limbs/i)).toBeInTheDocument();
      expect(screen.getByRole('img', { name: /9 of 256 4 by 4 by 4 by 4 cells filled/i })).toBeInTheDocument();
      expect(await screen.findByText(/Reverse-expanded records \(9\)/i)).toBeInTheDocument();
      expect(screen.getByText('House limb 9')).toBeInTheDocument();
      expect(houseBodyFetches).toBe(2);
    } finally {
      globalThis.EventSource = previous;
    }
  });
});
