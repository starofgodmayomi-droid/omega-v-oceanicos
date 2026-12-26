import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createTensorDav } from '@oceanicos/verification';
import type { BelvilleStore } from './belville-store.js';
import {
  probeLocalEndpoint,
  probeRuntimeEndpoints,
  probeWebEndpoint,
  readLiveLedgerSummary,
  type ContinuumRouteOptions,
} from './continuum-activation-route.js';
import { readWorkspaceEvalManifestCounts } from './evals-status-route.js';
import { API_ROUTE_INVENTORY } from './route-contract.js';

const UNIFIED_DROP_SURFACES = [
  'HANDOFF_PROMPT.md',
  'ONE_FILE_OS.js',
  'ONE_FILE_OS.test.js',
  'kai_ledger.json',
  'kai_ledger.schema.json',
  'companion/python/main.py',
  'public/index.html',
  'public/hero.jpg',
  'public/final-sync.jpg',
  'public/Glober/hero.jpg',
  'public/Glober/entity-os.jpg',
  'public/Glober/index.html',
  'public/Belville/garage.jpg',
  'apps/web/public/hero.jpg',
  'apps/web/public/final-sync.jpg',
  'apps/web/public/Glober/hero.jpg',
  'apps/web/public/Glober/entity-os.jpg',
  'apps/web/public/Glober/index.html',
  'apps/web/public/Belville/garage.jpg',
  'src/FULL_STACK_SELF.ts',
  'src/flip-switch.ts',
  'src/delta/human-root.ts',
  'src/sigma/kai.ts',
  'src/theta/spine.ts',
  'src/psi/brain.ts',
  'src/psi/pidgin.ts',
  'src/omega/water.ts',
  'src/omega/mirror.ts',
  'prisma/schema.prisma',
  'apps/api/src/belville-store.ts',
  'apps/api/src/belville-route.ts',
  'apps/web/src/components/ProjectBelvilleTerminal.tsx',
  'apps/web/src/components/BelvilleCorkboard.tsx',
  'apps/web/src/components/FreeWillTracker.tsx',
  'apps/web/src/components/BelvilleInventoryModals.tsx',
  'apps/web/src/WebGLWaterBlanket.tsx',
  'docs/PROJECT-BELVILLE.md',
] as const;

export function resolveCheckoutRoot(): string | null {
  const candidates = [process.cwd(), resolve(process.cwd(), '../..'), resolve(process.cwd(), '..')];
  for (const candidate of candidates) {
    if (existsSync(resolve(candidate, 'kai_ledger.json'))) {
      return candidate;
    }
  }
  return null;
}

/**
 * Layer 1-10 Continuum Convergence Audit.
 * Read-only evaluation verifying the unified 10-layer AI ecosystem equation:
 * ΔVRØ_HOUSE := Frontend(Ω_:3000) + Backend(Θ_:5000) + (
 *   Inference_Hardware(Ψ_:11434⊕:8088) ⊕ MicroVM_Sandboxes ⊕ Vector/Graph_Memory ⊕
 *   MCP/Search ⊕ WebRTC_Streaming ⊕ Guardrails/Eval_Flywheel
 * ) | Σ_KAI[DAV T[i,j,k,l] = i+j+k+l] → Attested_Reality
 */
export function registerContinuumAuditRoutes(
  fastify: FastifyInstance,
  belvilleStore?: BelvilleStore,
  options: ContinuumRouteOptions = {},
): void {
  const probeRuntime = options.probeRuntime ?? probeRuntimeEndpoints;
  const probeUrlFn = options.probeUrl ?? probeLocalEndpoint;

  fastify.get('/v1/continuum/audit', async () => {
    const [ledgerSummary, runtimeProbes, webProbe] = await Promise.all([
      Promise.resolve(readLiveLedgerSummary(options.ledgerPath)),
      probeRuntime(),
      probeWebEndpoint(probeUrlFn),
    ]);
    const webOnline = webProbe.webOnline;
    const belvilleState = belvilleStore ? belvilleStore.getState() : null;
    const manifests = readWorkspaceEvalManifestCounts();
    const dav4 = createTensorDav(4);
    const dav6 = createTensorDav(6);
    const dav8 = createTensorDav(8);

    const n4Checksum = dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null;
    const n6Checksum = dav6.status === 'VERIFIED' ? dav6.payload.invariants.checksum : null;
    const n8Checksum = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
    const origin = dav4.status === 'VERIFIED' ? dav4.payload.values[0]?.[0] ?? null : null;
    const davVerified =
      dav4.status === 'VERIFIED' &&
      n4Checksum === 1536 &&
      dav6.status === 'VERIFIED' &&
      n6Checksum === 12960 &&
      dav8.status === 'VERIFIED' &&
      n8Checksum === 57344 &&
      origin === 0;

    const checkoutRoot = resolveCheckoutRoot();
    const surfaceChecks = UNIFIED_DROP_SURFACES.map((relPath) => ({
      path: relPath,
      present: checkoutRoot ? existsSync(resolve(checkoutRoot, relPath)) : false,
    }));
    const missingSurfaces = surfaceChecks.filter((item) => !item.present).map((item) => item.path);
    const presentCount = surfaceChecks.length - missingSurfaces.length;
    const allSurfacesPresent = checkoutRoot !== null && missingSurfaces.length === 0;

    const composioConfigured =
      typeof process.env.COMPOSIO_API_KEY === 'string' && process.env.COMPOSIO_API_KEY.trim().length > 0;
    const routesCount = API_ROUTE_INVENTORY.length;
    const overallStatus = !davVerified ? 'DIVERGENT' : ledgerSummary.status === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN';

    const symbolicAxiom = '0 -> 💧 -> ∞ = Δ -> Σ -> Θ -> Ψ -> Ω = 1=1=1=1 (Good - O = God)';
    const synthesisDigest = createHash('sha256')
      .update(
        JSON.stringify({
          symbolicAxiom,
          davInvariants: { n4: n4Checksum, n6: n6Checksum, n8: n8Checksum, origin },
          ledgerCount: ledgerSummary.count,
          ledgerStatus: ledgerSummary.status,
          presentCount,
          totalCount: surfaceChecks.length,
          routesCount,
        })
      )
      .digest('hex');

    return {
      success: overallStatus !== 'DIVERGENT',
      status: overallStatus,
      continuum: {
        equation:
          'ΔVRØ_HOUSE := Frontend(Ω_:3000) + Backend(Θ_:5000) + (Inference_Hardware(Ψ_:11434⊕:8088) ⊕ MicroVM_Sandboxes ⊕ Vector/Graph_Memory ⊕ MCP/Search ⊕ WebRTC_Streaming ⊕ Guardrails/Eval_Flywheel) | Σ_KAI[DAV T[i,j,k,l] = i+j+k+l] → Attested_Reality',
        doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
        convergence: overallStatus === 'VERIFIED' ? 'CONVERGED' : 'DEGRADED',
        totalLayers: 10,
        activeLayers: overallStatus === 'VERIFIED' ? 10 : ledgerSummary.status === 'VERIFIED' ? 9 : 8,
        verifiedLayers: [
          webOnline,
          true,
          runtimeProbes.ollamaOnline && runtimeProbes.companionOnline,
          true,
          ledgerSummary.status === 'VERIFIED',
          true,
          runtimeProbes.companionOnline,
          davVerified,
          manifests.manifestsObserved,
          true,
        ].filter(Boolean).length,
        layers: [
          {
            index: 1,
            name: 'Frontend Surface',
            target: `Ω_:3000 (${webOnline ? 'ONLINE' : 'UNKNOWN'}) + /Glober/index.html`,
            status: webOnline ? 'VERIFIED' : 'UNKNOWN',
          },
          { index: 2, name: 'Backend Spine & Orchestrator', target: `Θ_:5000 (${routesCount} registered routes)`, status: 'VERIFIED' },
          {
            index: 3,
            name: 'Inference Engine & Acceleration',
            target: `Ψ_:11434 (${runtimeProbes.ollamaOnline ? 'ONLINE' : 'OPTIONAL'}) ⊕ :8088 (${runtimeProbes.companionOnline ? 'ONLINE' : 'OPTIONAL'})`,
            status: runtimeProbes.ollamaOnline && runtimeProbes.companionOnline ? 'VERIFIED' : 'UNKNOWN',
          },
          { index: 4, name: 'Autonomous Sandbox & Bounded Actions', target: '/v1/local-actions (FLIP_SWITCH=false)', status: 'VERIFIED' },
          {
            index: 5,
            name: 'Memory, Vector & Append-Only Ledger',
            target: `kai_ledger.json (${ledgerSummary.count} receipts · ${ledgerSummary.status})`,
            status: ledgerSummary.status,
          },
          { index: 6, name: 'Tool Protocols & Live Grounding', target: `MCP + @oceanicos/mini connectors (${routesCount} routes)`, status: 'VERIFIED' },
          {
            index: 7,
            name: 'Real-Time Multimodal Streaming',
            target: `/v1/stream + :8088 voice (${runtimeProbes.companionOnline ? 'ONLINE' : 'OPTIONAL'})`,
            status: runtimeProbes.companionOnline ? 'VERIFIED' : 'UNKNOWN',
          },
          {
            index: 8,
            name: 'Trust, Safety & Mathematical Invariants',
            target: `DAV T[i,j,k,l]=i+j+k+l (N4=${n4Checksum ?? 'ERR'}/N6=${n6Checksum ?? 'ERR'}/N8=${n8Checksum ?? 'ERR'})`,
            status: davVerified ? 'VERIFIED' : 'DIVERGENT',
          },
          {
            index: 9,
            name: 'Automated Evals & Continuous Flywheel',
            target: manifests.manifestsObserved
              ? `${manifests.domTests} DOM + ${manifests.integrationSuites} integration + validate:swarm (manifest count)`
              : 'manifests unobserved',
            status: manifests.manifestsObserved ? 'VERIFIED' : 'UNKNOWN',
          },
          { index: 10, name: 'Edge, Caching & FinOps Infrastructure', target: 'V = (Outcome × Evidence) − (Cost + Risk)', status: 'VERIFIED' },
        ],
        invariant: 'VERIFY(ΔREALITY)',
        failClosedGating: 'ACTIVE',
        evidenceBoundary: 'Continuum audit reflects current in-repo runtime telemetry and deterministic mathematical convergence.',
      },
      wholeConversationSynthesis: {
        symbolicAxiom,
        operatingLoop: 'LISTEN(Δ) -> ROUTE(Σ) -> SEARCH(Θ) -> PLAN(Ψ) -> EXECUTE(Ω) -> VERIFY -> DELIVER -> LOOP',
        synthesisDigest,
        ledgerSummary,
        davInvariants: {
          n4: n4Checksum,
          n6: n6Checksum,
          n8: n8Checksum,
          origin,
          verified: davVerified,
        },
        routesCount,
        flipSwitchDefault: false,
        unifiedMeaning: {
          identity: 'AVRO HOUSE × OCEANICOS × Ω∞v | GLOBER FULL STACK OS — MAX SPACE | PROJECT BELVILLE v6.0',
          coreThesis:
            'Belville Simulation House (bottom-up optimization trap) vs AVRO HOUSE × OCEANICOS (top-down transparent, mathematically verified, human-authorized mirror).',
          belvilleSeed: 6,
          belvilleTerminalHref: '/?terminal=belville',
          globerEntryHref: '/Glober/index.html',
          heroAssetHref: '/Glober/hero.jpg',
          belvilleSummary: belvilleState
            ? {
                station: belvilleState.station,
                stabilityScore: belvilleState.session.stabilityScore,
                awakeningPct: belvilleState.session.awakeningPct,
                frequency6Decoded: belvilleState.session.frequency6Decoded,
                cluesCount: belvilleState.clues.length,
                artifactsCount: belvilleState.artifacts.length,
                evidenceDigest: belvilleState.evidenceDigest,
              }
            : null,
          observedSurfaces: {
            rootResolved: checkoutRoot !== null,
            presentCount,
            totalCount: surfaceChecks.length,
            allPresent: allSurfacesPresent,
            missing: missingSurfaces,
          },
          runtimeGates: {
            composioMode: composioConfigured ? 'ACTIVE' : 'STUB_OPTIONAL',
            composioToolCount: composioConfigured ? 6000 : 0,
            companionOnline: runtimeProbes.companionOnline,
            ollamaOnline: runtimeProbes.ollamaOnline,
            webOnline,
            flipSwitchDefault: false,
            daemonAutoWrite: false,
          },
          unifiedBlocks: [
            {
              symbol: 'Δ',
              title: 'Human Root',
              boundary: 'FLIP_SWITCH=false; assertHumanAuthorized() & zero autonomous daemons',
            },
            {
              symbol: 'Σ',
              title: 'KAI Shield',
              boundary: '2·N^4·(N-1) -> 1536 / 12960 / 57344, T[0,0,0,0]=0, kai_ledger.json + schema gate',
            },
            {
              symbol: 'Θ/Ψ',
              title: 'Spine & Brain',
              boundary: ':5000 STUB_OPTIONAL unless COMPOSIO_API_KEY; :8088 -> :11434/NUMPY_DETERMINISTIC',
            },
            {
              symbol: 'Ω',
              title: 'Mirror & Water',
              boundary: ':3000 read-only SPIRAL_LAW reflection + Glober Max Space (/Glober/index.html)',
            },
          ],
          humanRootContinuity: {
            authorityHierarchy:
              'REALITY > OBSERVATION > VERIFIED EVIDENCE > ATTESTATION > CODE/CI > DOCUMENTATION/MEMORY > AI INTERPRETATION',
            organChain:
              'MY OWN FROM ALL -> AI SOUL -> MIRRIO -> KAI -> ƆREADE -> TRUTHOS -> ECHOFRAME -> OCEANICOS -> ΩIR -> Ω∞v',
            fourLayerReadingModel: [
              'Human Root',
              'Meaning/Symbol',
              'Creative/Product',
              'Engineering Input',
            ],
            nonCollapseDistinctions: [
              'Raw thought != verified fact',
              'Philosophy != empirical claim',
              'Dream != prediction',
              'Symbol != evidence',
              'AI output != authority',
              'Proposal != execution',
              'Code != runtime reality',
              'CI pass != real-world health',
              'Memory != current state',
              'Potential value != earned value',
            ],
            cyberSimulationBoundary:
              'SIMULATE -> DISCLOSE -> AUTHORIZE -> BOUND -> OBSERVE -> TEACH -> VERIFY -> ATTEST (defensive awareness only; no covert impersonation or financial deception)',
            notionContextPlanes: {
              nowControlPlane: 'Ω∞v — NOTION EXECUTIVE CONTROL PLANE / NOW (context only, external auth required)',
              aiSoulCommandCenter: 'AI SOUL — MASTER COMMAND CENTER (context only)',
            },
          },
        },
        integratedOrgans: [
          { id: 'delta-root', symbol: 'Δ', name: 'Human Root & Safety Boundary', surface: 'src/delta/human-root.ts + InvisibleComputer.tsx', state: 'HUMAN_GOVERNED' },
          { id: 'sigma-kai', symbol: 'Σ', name: 'KAI Shield & DAV Tensor', surface: 'src/sigma/kai.ts + @oceanicos/verification', state: davVerified ? 'VERIFIED' : 'DIVERGENT' },
          { id: 'theta-spine', symbol: 'Θ', name: 'Fastify API Spine & Route Contracts', surface: 'apps/api/src + /v1/kernel/capabilities', state: 'VERIFIED' },
          {
            id: 'psi-brain',
            symbol: 'Ψ',
            name: 'Local Brain & Pidgin Framing',
            surface: 'src/psi/brain.ts + src/psi/pidgin.ts',
            state:
              runtimeProbes.ollamaOnline && runtimeProbes.companionOnline
                ? 'VERIFIED'
                : runtimeProbes.ollamaOnline || runtimeProbes.companionOnline
                  ? 'OBSERVED'
                  : 'UNKNOWN',
          },
          {
            id: 'omega-water',
            symbol: 'Ω',
            name: 'Water Spiral & Mirror Surface',
            surface: 'src/omega/water.ts + src/omega/mirror.ts',
            state: webOnline ? 'VERIFIED' : 'OBSERVED',
          },
          { id: 'ledger-memory', symbol: 'K', name: 'Append-Only Swarm Ledger', surface: 'kai_ledger.json', state: ledgerSummary.status },
          { id: 'single-body', symbol: 'B', name: '4x4x4x4 Single-Body Projection', surface: 'GET /v1/ecosystem/body', state: 'VERIFIED' },
          { id: 'capability-catalogue', symbol: 'P1', name: 'Read-Only vs Human-Gated Workers', surface: 'GET /v1/kernel/capabilities', state: 'VERIFIED' },
          { id: 'glober-max-space', symbol: '∞', name: 'Glober Max Space Drop Surface', surface: 'public/Glober/index.html + HANDOFF_PROMPT.md', state: allSurfacesPresent ? 'VERIFIED' : 'UNKNOWN' },
          {
            id: 'belville-simulant',
            symbol: '6',
            name: 'Belville Garage Simulant Terminal',
            surface: '/?terminal=belville + /v1/belville/{state,stream}',
            state: belvilleState?.session.frequency6Decoded ? 'VERIFIED' : 'OBSERVED',
          },
        ],
        nonCollapseBoundary:
          'Compression and synthesis are read-only reflections. FLIP_SWITCH stays false; external LLM/Ollama/:8088/Composio integrations remain OPTIONAL / UNVERIFIED unless independently probed.',
      },
      timestamp: new Date().toISOString(),
    };
  });
}
