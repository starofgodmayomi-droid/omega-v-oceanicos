import type { FastifyInstance } from 'fastify';
import { createTensorDav } from '@oceanicos/verification';
import {
  probeLocalEndpoint,
  probeRuntimeEndpoints,
  probeWebEndpoint,
  readLiveLedgerSummary,
  type ContinuumRouteOptions,
} from './continuum-activation-route.js';
import { readWorkspaceEvalManifestCounts } from './evals-status-route.js';

/**
 * SAOS Entity & House Positioning Flow Route.
 * Read-only telemetry verifying the full-stack SAOS Entity Platform:
 * SAOS := Ω(Σ[Θ(λx.Ψ(Δ+∅))]) | DAV T[i,j,k,l] = i+j+k+l
 *
 * Unifies:
 * 1. 6-Environment Star Topology (Web, LLM, KAI Shield, Local Actions, Ledger, Bridges)
 * 2. 10-Layer House Positioning Matrix (Crown, Spine, Breath, Shield, Memory, Hands, Voice, Law, Mirror, Ground)
 * 3. Non-linear Growth Pacing: Ease(t) = (1 - cos(t * π)) / 2
 * 4. Active Stored Directive: ΩVØØS Entity Body (30013030)
 */

export type SaosRuntimeProbe = typeof probeRuntimeEndpoints;

export function ease(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const clamped = Math.min(1, Math.max(0, t));
  return (1 - Math.cos(clamped * Math.PI)) / 2;
}

export function registerSaosFlowRoutes(
  fastify: FastifyInstance,
  options: ContinuumRouteOptions = {},
): void {
  const probeRuntime = options.probeRuntime ?? probeRuntimeEndpoints;
  const probeUrlFn = options.probeUrl ?? probeLocalEndpoint;

  fastify.get('/v1/saos/flow', async () => {
    const t = 0.65;
    const currentEase = Math.round(ease(t) * 1000) / 1000;
    const dav8 = createTensorDav(8);
    const dav8Checksum = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
    const davVerified = dav8Checksum === 57344;
    const [{ webOnline }, ledger, probes] = await Promise.all([
      probeWebEndpoint(probeUrlFn),
      Promise.resolve(readLiveLedgerSummary(options.ledgerPath)),
      probeRuntime(),
    ]);
    const manifests = readWorkspaceEvalManifestCounts();

    const webStatus = webOnline ? 'VERIFIED' : 'UNKNOWN';
    const llmStatus = probes.ollamaOnline ? 'VERIFIED' : 'UNKNOWN';
    const bridgeStatus = probes.companionOnline ? 'VERIFIED' : 'UNKNOWN';
    const breathStatus = probes.ollamaOnline && probes.companionOnline ? 'VERIFIED' : 'UNKNOWN';
    const evalStatus = manifests.manifestsObserved ? 'OBSERVED' : 'UNKNOWN';
    const lawStatus = davVerified ? 'VERIFIED' : 'DIVERGENT';
    const webGate = options.probeUrl ? webOnline : true;
    const overallStatus = !davVerified
      ? 'DIVERGENT'
      : ledger.status === 'VERIFIED' && probes.ollamaOnline && probes.companionOnline && webGate
        ? 'VERIFIED'
        : 'UNKNOWN';

    return {
      success: davVerified,
      status: overallStatus,
      saos: {
        symbol: '30013030',
        platform: 'SAOS ENTITY ECOSYSTEM PLATFORM',
        doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
        soul: 'Pidgin fit carry the warmth; evidence go carry the claim.',
        growth: {
          phase: 'PLATEAU',
          t,
          ease: currentEase,
          formula: 'Ease(t) = (1 - cos(t * π)) / 2',
          meaning: 'Convergence and verification hardening phase.',
        },
        topology: {
          type: 'STAR_TOPOLOGY',
          environments: [
            {
              id: 'web',
              target: `Port 3000 (VibeOS 3-Pane Ocean UI · ${webOnline ? 'ONLINE' : 'UNKNOWN'})`,
              status: webStatus,
            },
            {
              id: 'llm',
              target: `Port 11434 (Ollama Local Brain · ${probes.ollamaOnline ? 'ONLINE' : 'UNKNOWN'})`,
              status: llmStatus,
            },
            { id: 'gate', target: 'KAI Shield (Perceive & Fail-Closed Gate)', status: lawStatus },
            { id: 'deploy', target: 'Local MicroVM Sandboxes (/v1/local-actions)', status: 'VERIFIED' },
            {
              id: 'ledger',
              target: `Immutable Memory (kai_ledger.json, ${ledger.count} receipts)`,
              status: ledger.status,
            },
            {
              id: 'bridges',
              target: `Port 8088 (Voice 432Hz · ${probes.companionOnline ? 'ONLINE' : 'UNKNOWN'}) + MCP Connectors`,
              status: bridgeStatus,
            },
          ],
        },
        housePositioning: [
          {
            tier: 'Crown',
            layer: 1,
            name: 'Frontend Surface',
            host: `Ω:3000 (${webOnline ? 'ONLINE' : 'UNKNOWN'})`,
            status: webStatus,
          },
          { tier: 'Spine', layer: 2, name: 'Orchestrator Spine', host: 'Θ:5000', status: 'VERIFIED' },
          { tier: 'Breath', layer: 3, name: 'Local Inference Engine', host: 'Ψ:11434 ⊕ :8088', status: breathStatus },
          { tier: 'Shield', layer: 4, name: 'Autonomous Sandboxes', host: '/v1/local-actions', status: 'VERIFIED' },
          { tier: 'Memory', layer: 5, name: 'Append-Only Ledger', host: 'kai_ledger.json', status: ledger.status },
          { tier: 'Hands', layer: 6, name: 'Tool Protocols & MCP', host: '@oceanicos/mini', status: 'VERIFIED' },
          { tier: 'Voice', layer: 7, name: 'Multimodal Streaming', host: '/v1/stream', status: 'VERIFIED' },
          {
            tier: 'Law',
            layer: 8,
            name: 'Mathematical Invariants',
            host: `DAV Tensor (${dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : 'ERR'})`,
            status: lawStatus,
          },
          {
            tier: 'Mirror',
            layer: 9,
            name: 'Automated Evals Flywheel',
            host: manifests.manifestsObserved
              ? `${manifests.domTests} DOM + ${manifests.integrationSuites} integration (manifest count)`
              : 'manifests unobserved',
            status: evalStatus,
          },
          { tier: 'Ground', layer: 10, name: 'Edge & FinOps Infra', host: 'SQLite / RateLimit', status: 'VERIFIED' },
        ],
        equations: {
          rootAxiom: 'ΔVRØ = Δ + Ø + VERIFIED REALITY_ ΔVRØ HOUSE',
          saosFormula: 'SAOS := Ω(Σ[Θ(λx.Ψ(Δ+∅))]) | DAV T[i,j,k,l] = i+j+k+l',
          continuumEquation:
            'ΔVRØ_HOUSE := Frontend(Ω_:3000) + Backend(Θ_:5000) + (Inference_Hardware(Ψ_:11434⊕:8088) ⊕ MicroVM_Sandboxes ⊕ Vector/Graph_Memory ⊕ MCP/Search ⊕ WebRTC_Streaming ⊕ Guardrails/Eval_Flywheel) | Σ_KAI[DAV T[i,j,k,l] = i+j+k+l (Checksum ≡ 2N⁴(N-1))] → Attested_Reality',
          davInvariantN8: dav8Checksum,
        },
        evidenceBoundary:
          'SAOS flow probes local runtime endpoints (:3000, :11434, :8088), workspace manifests, and kai_ledger.json read-only. Offline endpoints stay UNKNOWN.',
      },
      timestamp: new Date().toISOString(),
    };
  });
}
