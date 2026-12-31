import { describe, expect, it, jest } from '@jest/globals';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectBelvilleTerminal } from '../../components/ProjectBelvilleTerminal';
import { json } from './harness';

const BASE_STATE = {
  success: true,
  station: 'PROJECT_BELVILLE_SIMULANT_TERMINAL',
  location: 'Belville, South Leonard County, Leonida',
  session: {
    id: 'default',
    stabilityScore: 88,
    awakeningPct: 14,
    frequency6Decoded: false,
    totalGlitches: 2,
    cloneCount: 140,
    updatedAt: '2026-12-03T12:00:00.000Z',
  },
  clues: [
    {
      id: 'clue-its-a-simulation',
      slug: 'its-a-simulation',
      title: "IT'S A SIMULATION",
      quote: "IT'S A SIMULATION",
      detail: 'Solar cycle resets every 48 minutes.',
      category: 'SIMULATION',
      posX: 60,
      posY: 48,
      pinned: true,
      decrypted: false,
      cipherText: '0x53494D_TICK_48M',
      decryptedNote: 'World timer locked to 2880s cycle.',
      confidence: 96,
      updatedAt: '2026-12-03T12:00:00.000Z',
    },
    {
      id: 'clue-same-person',
      slug: 'same-person',
      title: 'IT’S THE SAME PERSON',
      quote: "IT'S THE SAME PERSON",
      detail: '140 identical people observed.',
      category: 'CLONES',
      posX: 400,
      posY: 60,
      pinned: true,
      decrypted: false,
      cipherText: 'PED_POOL_HASH=0x1536',
      decryptedNote: 'Memory recycles PedModel_Belville_04B.',
      confidence: 98,
      updatedAt: '2026-12-03T12:00:00.000Z',
    },
  ],
  edges: [
    {
      id: 'edge-1',
      fromClueId: 'clue-its-a-simulation',
      toClueId: 'clue-same-person',
      label: '140 CLONES',
      color: '#dc2626',
    },
  ],
  artifacts: [
    {
      id: 'art-foiled-329',
      slug: 'foiled-329',
      name: 'Foiled Magazine (Issue 329)',
      locationNote: 'Found under rusted workbench.',
      inspected: false,
      decrypted: true,
      stabilityImpact: -5,
      payload: {
        issue: 329,
        pages: [
          { pageNumber: 1, title: 'COVER // ISSUE 329', kicker: 'LEONIDA', body: 'Skunk ape sightings.' },
          { pageNumber: 2, title: 'CHILIAD EYE', kicker: 'SAN ANDREAS', body: 'Mount Chiliad schematic.' },
        ],
      },
    },
    {
      id: 'art-sub-bed-meteorite',
      slug: 'sub-bed-meteorite',
      name: 'Sub-Bed Meteorite',
      locationNote: 'Shielded in foil wrap beneath the cot.',
      inspected: false,
      decrypted: true,
      stabilityImpact: -8,
      payload: {
        composition: 'Iron-Nickel Chondrite',
        dominantPeakGhz: 1.536,
        elfResonanceHz: 6.0,
        spectrumBands: [{ freqMhz: 1536, amplitude: 0.99, label: 'SIM_CLOCK_SPIKE' }],
        note: 'Oscilloscope spikes on unrendered doors.',
      },
    },
    {
      id: 'art-desk-collectible-card',
      slug: 'desk-collectible-card',
      name: 'Desk Collectible Card (#006 / 140)',
      locationNote: 'Tucked under CRT bezel.',
      inspected: false,
      decrypted: false,
      stabilityImpact: -9,
      payload: {
        serial: '#006 / 140',
        series: 'LEONIDA ENGINE DEBUG RELIC',
        cipherHex: '4A 2B 4C',
        hint: 'Checksum 1536',
        decryptedMetadata: {
          buildTag: 'LEONIDA_WORLD_ENGINE_v6.1536',
          exceptionAgents: ['SUBJECT_J (Jason)', 'SUBJECT_L (Lucia)'],
          spawnInvariant: 'T[0,0,0,0] = 0',
          garageNote: 'Standing on the observer plane.',
        },
      },
    },
  ],
  anomalies: [
    {
      id: 'anom-1',
      subject: 'SUBJECT_J',
      eventType: 'PATHFINDING_BREAK',
      district: 'Belville — Pine Needle Rd',
      coords: '34.1920°N, 80.7441°W',
      severity: 'CRITICAL',
      payload: 'Subject J vaulted fence against NavMesh spline.',
      createdAt: '2026-12-03T12:00:00.000Z',
    },
  ],
  subjects: [
    {
      subject: 'SUBJECT_J',
      codename: 'Subject J',
      suspectedIdentity: 'UNKNOWN ROAMING MALE [J?]',
      freeWillIndex: 82,
      navMeshAdherencePct: 30,
      trafficCompliancePct: 12,
      lastCoords: '34.1920°N, 80.7441°W',
      district: 'Belville — Pine Needle Rd',
      status: 'ROGUE_FREE_WILL',
    },
    {
      subject: 'SUBJECT_L',
      codename: 'Subject L',
      suspectedIdentity: 'UNKNOWN ROAMING FEMALE [L?]',
      freeWillIndex: 85,
      navMeshAdherencePct: 26,
      trafficCompliancePct: 9,
      lastCoords: '34.1604°N, 80.7192°W',
      district: 'South Leonard Hwy 6',
      status: 'ROGUE_FREE_WILL',
    },
  ],
  frequency6Transmission: {
    locked: true,
    targetFrequencyHz: 6,
    checksumLaw: '2*N^4*(N-1) = 1536',
    decodedText: null,
  },
  evidenceDigest: 'abcd1234abcd1234abcd1234abcd1234',
};

describe('ProjectBelvilleTerminal', () => {
  it('renders conspiracy corkboard, decrypts clue notes, decodes frequency 6, and opens Foiled 329 reader', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/v1/belville/state')) {
        return json(BASE_STATE);
      }
      if (url.endsWith('/v1/belville/clues/clue-its-a-simulation/decrypt')) {
        return json({
          ...BASE_STATE,
          session: { ...BASE_STATE.session, stabilityScore: 82, awakeningPct: 23 },
          clues: BASE_STATE.clues.map((c) =>
            c.id === 'clue-its-a-simulation' ? { ...c, decrypted: true } : c
          ),
        });
      }
      if (url.endsWith('/v1/belville/decode-six')) {
        return json({
          ...BASE_STATE,
          accepted: true,
          message: 'Frequency 6 Hz locked.',
          frequency6Transmission: {
            ...BASE_STATE.frequency6Transmission,
            locked: false,
            decodedText: 'SIGNAL 0x06 DECODED: J = JASON, L = LUCIA.',
          },
        });
      }
      if (url.includes('/v1/belville/artifacts/foiled-329/inspect')) {
        const inspected = BASE_STATE.artifacts.map((a) =>
          a.slug === 'foiled-329' ? { ...a, inspected: true } : a
        );
        return json({ ...BASE_STATE, artifacts: inspected, artifact: inspected[0] });
      }
      if (url.endsWith('/v1/continuum/audit')) {
        return json({
          status: 'VERIFIED',
          wholeConversationSynthesis: {
            unifiedMeaning: {
              observedSurfaces: { presentCount: 37, totalCount: 37 },
              runtimeGates: { companionOnline: true, ollamaOnline: true },
            },
            integratedOrgans: new Array(10).fill({}),
          },
        });
      }
      if (url.endsWith('/v1/house/water-sync')) {
        return json({
          status: 'VERIFIED',
          organs: [
            { id: 'brain', status: 'VERIFIED' },
            { id: 'mind', status: 'VERIFIED' },
            { id: 'soul', status: 'VERIFIED' },
          ],
          water: { stagesCount: 8 },
          projection360: {
            notation: '4×4×4×4',
            filled: 8,
            capacity: 256,
            roundTrip: { status: 'VERIFIED', lossless: true },
          },
          waterSyncDigest: '1e48174b91b5939d66cc3329eb4110fca9efd5a2970e19e09dcbf00ec206d996',
        });
      }
      if (url.endsWith('/v1/presence/bridge')) {
        return json({
          status: 'VERIFIED',
          actionId: 'brain-mind-soul-water-sync',
          hash: '8bb09aee9206281bd9d93be7c149a2e6fcac57ccc8e6ea9fd3d1d3e977fe05f2',
          output: 'Brain·Mind·Soul·Water Sync (VERIFIED): BRAIN=VERIFIED · MIND=VERIFIED · SOUL=VERIFIED',
          waterSync: {
            status: 'VERIFIED',
            organs: [
              { id: 'brain', status: 'VERIFIED' },
              { id: 'mind', status: 'VERIFIED' },
              { id: 'soul', status: 'VERIFIED' },
            ],
            water: { stagesCount: 8 },
            waterSyncDigest: '1e48174b91b5939d66cc3329eb4110fca9efd5a2970e19e09dcbf00ec206d996',
          },
        });
      }
      if (url.endsWith('/execute')) {
        return json({
          status: 'VERIFIED',
          evidence_hash: '0ca63ddb01a239ceca633ac80212ceb23debf7692474d68ce59630953b9e54f3',
          response: 'Recorded Belville observation.',
        });
      }
      void init;
      return json(BASE_STATE);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<ProjectBelvilleTerminal />);

    expect(await screen.findByText(/PROJECT BELVILLE: SIMULANT TERMINAL/i)).toBeInTheDocument();
    expect(await screen.findByTestId('clue-card-its-a-simulation')).toHaveTextContent(/IT'S A SIMULATION/i);

    const card = screen.getByTestId('clue-card-its-a-simulation');
    await user.click(within(card).getByRole('button', { name: 'Decrypt Note' }));

    await waitFor(() => {
      expect(screen.getByTestId('clue-card-its-a-simulation')).toHaveTextContent(/World timer locked to 2880s cycle/i);
    });

    await user.click(screen.getByRole('button', { name: /2\. Free-Will J & L Tracker/i }));
    await user.click(screen.getByRole('button', { name: 'Decode Frequency 6' }));
    expect(await screen.findByText(/SIGNAL 0x06 DECODED: J = JASON, L = LUCIA\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /3\. Garage Evidence/i }));
    const inspectButtons = screen.getAllByRole('button', { name: 'Inspect Artifact' });
    await user.click(inspectButtons[0]);

    const modal = await screen.findByRole('dialog', { name: /Foiled Magazine \(Issue 329\)/i });
    expect(within(modal).getByText(/COVER \/\/ ISSUE 329/i)).toBeInTheDocument();
    await user.click(within(modal).getByRole('button', { name: 'Next Page' }));
    expect(within(modal).getByText(/CHILIAD EYE/i)).toBeInTheDocument();
    await user.click(within(modal).getByRole('button', { name: 'Close Artifact' }));

    expect(await screen.findByText(/37\/37 surfaces · 10 organs/i)).toBeInTheDocument();
    expect(await screen.findByText(/brain=VERIFIED · mind=VERIFIED · soul=VERIFIED · 8-stage flow/i)).toBeInTheDocument();
    expect(screen.getByText(/360° 4⁴ 8\/256 \(VERIFIED\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sync Brain · Mind · Soul · Water/i }));
    expect(await screen.findByText(/8bb09aee9206/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Attest Discovery -> KAI Memory/i }));
    expect(await screen.findByText(/0ca63ddb01a2/i)).toBeInTheDocument();
  });

  it('refreshes ΔVRØ Water Sync automatically when /v1/stream broadcasts EXECUTE_CYCLE', async () => {
    let houseStreamSource: { onmessage: ((evt: MessageEvent) => void) | null } | null = null;
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onmessage: ((evt: MessageEvent) => void) | null = null;
      constructor(url: string) {
        if (url.endsWith('/v1/stream')) {
          houseStreamSource = this;
        }
        queueMicrotask(() => this.onopen?.());
      }
      close() {}
    }

    let waterFetchCount = 0;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/v1/house/water-sync')) {
        waterFetchCount += 1;
        return json({
          status: waterFetchCount > 1 ? 'VERIFIED' : 'UNKNOWN',
          organs: [
            { id: 'brain', status: waterFetchCount > 1 ? 'VERIFIED' : 'UNKNOWN' },
            { id: 'mind', status: 'VERIFIED' },
            { id: 'soul', status: 'VERIFIED' },
          ],
          water: { stagesCount: 8 },
          waterSyncDigest: '1e48174b91b5939d66cc3329eb4110fca9efd5a2970e19e09dcbf00ec206d996',
        });
      }
      if (url.endsWith('/v1/continuum/audit')) {
        return json({ status: 'UNKNOWN' }, 503);
      }
      return json(BASE_STATE);
    }) as unknown as typeof fetch;

    const previous = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      render(<ProjectBelvilleTerminal />);
      expect(await screen.findByText(/brain=UNKNOWN · mind=VERIFIED · soul=VERIFIED · 8-stage flow/i)).toBeInTheDocument();

      act(() => {
        houseStreamSource?.onmessage?.({
          data: JSON.stringify({
            event: 'EXECUTE_CYCLE',
            data: { status: 'VERIFIED', engine: 'local-deterministic', hashPrefix: 'abcd1234ef56' },
          }),
        } as MessageEvent);
      });

      expect(await screen.findByText(/brain=VERIFIED · mind=VERIFIED · soul=VERIFIED · 8-stage flow/i)).toBeInTheDocument();
    } finally {
      globalThis.EventSource = previous;
    }
  });

  it('handles non-JSON 502/503 proxy errors and aborts pending fetches on unmount', async () => {
    const html502 = async () => ({
      ok: false,
      status: 502,
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/v1/belville/state')) return json(BASE_STATE);
      if (url.endsWith('/v1/presence/bridge') || url.endsWith('/execute')) {
        return html502();
      }
      return html502();
    }) as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<ProjectBelvilleTerminal />);

    expect(await screen.findByText(/ΔVRØ Water Sync: UNKNOWN/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sync Brain · Mind · Soul · Water/i }));
    expect(await screen.findByText(/KAI Verdict:/i)).toHaveTextContent('UNKNOWN');

    await user.click(screen.getByRole('button', { name: /Attest Discovery -> KAI Memory/i }));
    expect(await screen.findByText(/KAI Verdict:/i)).toHaveTextContent('UNKNOWN');

    let pendingSignal: AbortSignal | undefined;
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: RequestInfo | URL, init?: RequestInit) => {
        if (!pendingSignal && init?.signal) pendingSignal = init.signal;
        return new Promise(() => {});
      },
    );
    const { unmount } = render(<ProjectBelvilleTerminal />);
    await waitFor(() => expect(pendingSignal).toBeDefined());
    unmount();
    expect(pendingSignal?.aborted).toBe(true);
  });
});
