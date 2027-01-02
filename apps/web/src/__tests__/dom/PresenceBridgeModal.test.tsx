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
      '/api/health': () =>
        json({
          data: {
            status: 'ok',
            readiness: 'ready',
            checks: {
              memory: { status: 'ready', integrity: true, encryption: 'aes-256-gcm' },
              persistence: {
                keySource: 'env',
                coverage: {
                  complete: false,
                  surfaces: [
                    { name: 'runtime-snapshot', encryption: 'aes-256-gcm', keySource: 'env' },
                    { name: 'event-log', encryption: 'aes-256-gcm', keySource: 'env' },
                  ],
                },
              },
            },
            policy: { persistenceEncryption: 'aes-256-gcm' },
          },
        }),
      '/api/v1/house/body': () =>
        json({
          success: true,
          status: 'VERIFIED',
          synchronization: {
            mode: 'SINGLE_HOUSE_BODY',
            aligned: true,
            verifiedLimbs: ['web', 'api', 'dav', 'ledger'],
            unknownLimbs: [],
          },
          limbs: [
            { id: 'web', status: 'VERIFIED' },
            { id: 'api', status: 'VERIFIED' },
            { id: 'dav', status: 'VERIFIED' },
            { id: 'ledger', status: 'VERIFIED' },
          ],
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
      '/api/v1/notion/unification': () =>
        json({
          success: true,
          status: 'VERIFIED',
          unification: {
            rolesCount: 12,
            evidenceHash: 'a'.repeat(64),
            crawlLedger: {
              externalConnectorAuth: 'UNKNOWN',
              connectorAuthVerified: false,
            },
          },
        }),
      '/api/v1/house/async?organ=Truth+Weaver': () =>
        json({
          success: true,
          status: 'VERIFIED',
          concurrentTasks: 5,
          wallClockMs: 6,
          asyncDigest: 'd1d2d3d4e5e60708',
          tasks: [
            { id: 'presence', settled: 'fulfilled', status: 'VERIFIED', elapsedMs: 2 },
            { id: 'voiceBridge', settled: 'fulfilled', status: 'VERIFIED', elapsedMs: 1 },
            { id: 'evals', settled: 'fulfilled', status: 'OBSERVED', elapsedMs: 1 },
            { id: 'dependencies', settled: 'fulfilled', status: 'OBSERVED', elapsedMs: 1 },
            { id: 'okun', settled: 'fulfilled', status: 'VERIFIED', elapsedMs: 1 },
          ],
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
    expect(screen.getByText(/Notion ↔ Repo \(VERIFIED\): 12 surfaces · Connector UNKNOWN \(unverified external connector\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Persistence Encryption \(aes-256-gcm\): memory aes-256-gcm · key=env · 2\/2 surfaces/i)).toBeInTheDocument();
    expect(screen.getByText(/House Limbs \(4\): web=VERIFIED · api=VERIFIED · dav=VERIFIED · ledger=VERIFIED/i)).toBeInTheDocument();
    expect(screen.getByText(/Brain · Mind · Soul · Water \(VERIFIED\): brain=VERIFIED · mind=VERIFIED · soul=VERIFIED · Water 8-stage current/i)).toBeInTheDocument();
    expect(screen.getByText(/Verify DAV N=8 invariant/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /🎨 Studio/i }));
    expect(onOpenStudio).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Truth Weaver/i }));
    await waitFor(() => expect(screen.getByText(/528 Hz · COMPANION_8088_WAV · VERIFIED/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Run Continuum Pass/i }));
    expect(await screen.findByText(/FIVE_PORT_PULSE/i)).toBeInTheDocument();
    expect(screen.getByText(/N8=57344/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /⚡ Async Sweep \(5 Tasks\)/i }));
    const asyncReceipt = await screen.findByLabelText(/Whole-House Async Sweep Receipt/i);
    expect(asyncReceipt).toHaveAttribute('role', 'status');
    expect(asyncReceipt).toHaveAttribute('aria-live', 'polite');
    expect(asyncReceipt).toHaveTextContent(
      /Concurrent Async Sweep · 5 tasks \(6ms\).*Digest d1d2d3d4e5e6/i,
    );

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

  it('clears stale presence after failed refreshes and announces retry outcomes', async () => {
    const user = userEvent.setup();
    let presenceRequests = 0;
    const presenceState = {
      success: true,
      status: 'VERIFIED',
      presenceDigest: 'a'.repeat(64),
      activePortsCount: 1,
      totalPorts: 5,
      ports: [
        { id: 'web', port: 3000, label: 'VibeOS', role: 'UI', online: true, status: 'VERIFIED', detail: 'OK' },
      ],
      davInvariants: { verified: true, n4: 1536, n6: 12960, n8: 57344 },
      ledger: { status: 'VERIFIED', count: 1, latestHash: 'b'.repeat(64) },
      voiceOrgans: [],
      actionCatalog: [],
      evidenceBoundary: 'Direct local probes only.',
      observedAt: '2026-12-23T11:00:00.000Z',
    };

    installFetch({
      '/api/v1/presence/state': () => {
        presenceRequests += 1;
        if (presenceRequests === 2) return json({}, { status: 503 });
        if (presenceRequests === 3) throw new Error('network offline');
        return json(presenceState);
      },
    });

    render(<PresenceBridgeModal onClose={jest.fn()} />);
    expect(await screen.findByText(/VERIFIED · 1\/5 PORTS/i)).toBeInTheDocument();
    expect(screen.getByText(/:3000 · VibeOS/i)).toBeInTheDocument();

    const refreshButton = screen.getByRole('button', { name: /Refresh 5-Port Pulse/i });
    await user.click(refreshButton);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Presence probe returned HTTP 503'),
    );
    expect(screen.getByText('UNKNOWN')).toBeInTheDocument();
    expect(screen.queryByText(/:3000 · VibeOS/i)).not.toBeInTheDocument();

    await user.click(refreshButton);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Presence state unreachable: network offline'),
    );
    expect(screen.getByText('UNKNOWN')).toBeInTheDocument();

    await user.click(refreshButton);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Presence state response received.'),
    );
    expect(screen.getByText(/VERIFIED · 1\/5 PORTS/i)).toBeInTheDocument();
    expect(screen.getByText(/:3000 · VibeOS/i)).toBeInTheDocument();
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
      '/api/v1/presence/voice-synth': () =>
        json({
          success: false,
          status: 'UNKNOWN',
          verified: false,
          frequencyHz: 432,
          bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK',
          reason: 'Companion status HTTP 503',
          sha256: '0'.repeat(64),
        }),
    });

    const user = userEvent.setup();
    render(<PresenceBridgeModal onClose={jest.fn()} />);

    expect(await screen.findByText(/Single house body · UNKNOWN/i)).toBeInTheDocument();
    expect(screen.getByText(/Alignment UNKNOWN/i)).toBeInTheDocument();
    expect(screen.queryByText(/Not aligned/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Emit Harmonic Tone/i }));
    await waitFor(() =>
      expect(screen.getByText(/432 Hz · WEB_AUDIO_SYNTH_FALLBACK · UNKNOWN/i)).toBeInTheDocument(),
    );
  });

  it('reacts to EXECUTE_CYCLE frames on /v1/stream and refreshes KAI memory + Water Sync', async () => {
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
    let expandFetches = 0;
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
        return json({
          success: true,
          status: 'VERIFIED',
          synchronization: { mode: 'SINGLE_HOUSE_BODY', aligned: true, verifiedLimbs: ['api'], unknownLimbs: [] },
          projection360: {
            notation: '4×4×4×4',
            capacity: 256,
            records: 8,
            filled: 8,
            empty: 248,
            compressionDigest: 'a'.repeat(64),
            roundTrip: { status: 'VERIFIED', lossless: true, digestMatches: true, reverseExpandedCount: 8 },
            coordinates: [
              { id: 'web', name: 'VibeOS', source: 'PORT', status: 'VERIFIED', key: 'reality/sense/runtime/VERIFIED', address: [0, 0, 0, 0] },
            ],
            compression: { digest: 'a'.repeat(64), cells: [] },
          },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        });
      },
      '/api/v1/house/body/expand': () => {
        expandFetches += 1;
        if (expandFetches === 1) {
          return json({
            success: true,
            status: 'EXPANDED',
            digestMatches: true,
            entries: [
              { id: 'web', name: 'VibeOS', source: 'PORT', status: 'VERIFIED', layer: 'reality', organ: 'sense', form: 'runtime', evidence: 'VERIFIED' },
              { id: 'api', name: 'Fastify API Spine', source: 'PORT', status: 'VERIFIED', layer: 'authority', organ: 'verify', form: 'boundary', evidence: 'VERIFIED' },
            ],
          });
        }
        return json(
          {
            success: false,
            status: 'INVALID',
            issues: [{ code: 'DIGEST_MISMATCH', field: 'digest', message: 'compressed digest mismatch' }],
          },
          { status: 400 },
        );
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
      '/api/v1/house/ete': () =>
        json({
          success: true,
          status: 'VERIFIED',
          sanctuaryModeDefault: true,
          sanctuaryRuntime: {
            enabled: false,
            enforcement: 'STANDBY_OPEN',
            enforcedRoutesCount: 4,
            enforcedRoutes: [
              'composio-gateway',
              'connector-github-live',
              'reality-browser-public-web',
              'external-llm-egress',
            ],
            blockedAttemptsCount: 0,
            emergencyExceptionActive: false,
            updatedAt: null,
            updatedBy: null,
            reason: null,
          },
          householdTelemetry: 'UNKNOWN',
          consentRegistryStatus: 'LOCAL_STORE_ACTIVE',
          consentSummary: { status: 'LOCAL_STORE_ACTIVE', total: 2, active: 1, revoked: 1, expired: 0, deleted: 0 },
          resourceVisibility: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 1,
            observed: 1,
            fresh: 1,
            stale: 0,
            divergent: 0,
            unknown: 0,
          },
          actionGovernance: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            proposed: 1,
            approved: 0,
            overridden: 0,
            safeFailed: 0,
            executedDryRun: 0,
            recovered: 1,
            notExecuted: 0,
          },
          generationalMemory: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            active: 2,
            corrected: 1,
            withdrawn: 0,
            deleted: 0,
            contributorAttributed: 2,
            verifiedFactsClaimed: 0,
          },
          civicBridge: {
            status: 'LOCAL_STORE_ACTIVE',
            total: 2,
            queuedLocal: 1,
            blockedSanctuary: 0,
            observed: 1,
            divergent: 0,
            disconnected: 0,
            externalSendsExecuted: 0,
          },
          semanticCoordinates: new Array(14).fill({}),
          workerEcology: new Array(9).fill({ runtimeInstances: 'UNKNOWN', activeLeases: 'UNKNOWN' }),
          eteDigest: '1'.repeat(64),
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        }),
      '/api/v1/house/ete/sanctuary': () =>
        json({
          success: true,
          sanctuary: {
            enabled: true,
            enforcement: 'NO_EGRESS_ENFORCED',
            enforcedRoutesCount: 4,
            blockedAttemptsCount: 0,
            emergencyExceptionActive: false,
          },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
        }),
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

    const user = userEvent.setup();
    const previous = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      render(<PresenceBridgeModal onClose={jest.fn()} />);

      expect(await screen.findByText(/KAI Continuity Memory \(1\)/i)).toBeInTheDocument();
      expect(await screen.findByText(/Water 4-stage current/i)).toBeInTheDocument();
      expect(await screen.findByLabelText(/Local Brain LLM telemetry/i)).toHaveTextContent(/cold runner/i);
      expect(screen.getByLabelText(/360 degree House singularity projection/i)).toBeInTheDocument();
      expect(screen.getByText(/8\/256 cells · 8 limbs/i)).toBeInTheDocument();
      expect(screen.getByText(/reverse VERIFIED · lossless · digest matched/i)).toBeInTheDocument();
      expect(latestSource).not.toBeNull();

      await user.click(screen.getByRole('button', { name: /Reverse-Expand 4⁴/i }));
      expect(await screen.findByLabelText(/Expanded 4x4x4x4 House Limbs/i)).toHaveTextContent(
        /EXPANDED · 2 limbs · digestMatches=true: web\(reality\/sense\/runtime\/VERIFIED\) · api\(authority\/verify\/boundary\/VERIFIED\)/i,
      );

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
      expect(houseBodyFetches).toBeGreaterThanOrEqual(2);

      await user.click(screen.getByRole('button', { name: /Reverse-Expand 4⁴/i }));
      expect(await screen.findByText(/Expansion refused · compressed digest mismatch/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /🏡 ETE House/i }));
      const eteBox = await screen.findByLabelText(/ETE Generational House Contract Summary/i);
      expect(eteBox).toHaveTextContent(/ETE Generational House \(VERIFIED\)/i);
      expect(eteBox).toHaveTextContent(/14D · Sanctuary=ON · householdTelemetry=UNKNOWN/i);
      expect(eteBox).toHaveTextContent(/consent=LOCAL_STORE_ACTIVE \(active 1 · revoked 1 · deleted 0\)/i);
      expect(eteBox).toHaveTextContent(/9 workers \(runtimeInstances=UNKNOWN, activeLeases=UNKNOWN\)/i);
      expect(eteBox).toHaveTextContent(/runtimeSanctuary=STANDBY_OPEN \(routes 4 · blocked 0\)/i);
      expect(eteBox).toHaveTextContent(/resources=LOCAL_STORE_ACTIVE \(fresh 1 · stale 0 · divergent 0\)/i);
      expect(eteBox).toHaveTextContent(/actions=LOCAL_STORE_ACTIVE \(proposed 1 · approved 0 · overridden 0 · recovered 1\)/i);
      expect(eteBox).toHaveTextContent(/memories=LOCAL_STORE_ACTIVE \(active 2 · corrected 1 · withdrawn 0\)/i);
      expect(eteBox).toHaveTextContent(/civicBridge=LOCAL_STORE_ACTIVE \(queued 1 · observed 1 · disconnected 0\)/i);

      await user.click(screen.getByRole('button', { name: /Enforce Sanctuary No-Egress/i }));
      await waitFor(() => {
        expect(eteBox).toHaveTextContent(/runtimeSanctuary=NO_EGRESS_ENFORCED \(routes 4 · blocked 0\)/i);
      });
    } finally {
      globalThis.EventSource = previous;
    }
  });

  it('triggers Omi × Soul AI Bridge from Presence AI and renders the non-collapse boundary summary', async () => {
    installFetch({
      '/api/v1/presence/bridge': () =>
        json({
          success: true,
          status: 'VERIFIED',
          verified: true,
          actionId: 'omi-soul-water-bridge',
          output: 'Omi × Soul AI Bridge (VERIFIED): soulBoundary=UNKNOWN · holder=HUMAN.',
          hash: 'e'.repeat(64),
          engine: 'local-deterministic',
          provenance: 'LOCAL_DETERMINISTIC',
          omiSoul: {
            status: 'VERIFIED',
            soulBoundaryStatus: 'UNKNOWN',
            soulVector: { holder: 'HUMAN', omi: { done: false } },
            notionSoulAi: { rolesCount: 12, roomsCount: 10, externalConnectorAuth: 'UNKNOWN' },
            biomimetic: { nautilus: { stage: 'BLOOM', ease: 0.727 }, octopusArms: new Array(8).fill({}) },
            bridgeDigest: 'f'.repeat(64),
          },
        }),
    });

    const user = userEvent.setup();
    render(<PresenceBridgeModal onClose={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: /🌊 Omi × Soul AI/i }));
    const summary = await screen.findByLabelText(/Omi × Soul AI Presence Summary/i);
    expect(summary).toHaveTextContent(/Omi × Soul AI \(VERIFIED\)/i);
    expect(summary).toHaveTextContent(/soulBoundary=UNKNOWN · holder=HUMAN · done=false/i);
    expect(summary).toHaveTextContent(/Nautilus=BLOOM \(Ease=0\.727\) · arms=8\/8 · Notion=12 roles\/10 rooms \(UNKNOWN\)/i);
  });
});
