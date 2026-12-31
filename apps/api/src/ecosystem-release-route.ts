import type { FastifyInstance } from 'fastify';
import {
  FULL_STACK_WATER,
  REPO_OUTWARD_RING,
  compressFullStackWater,
  compressRepoEquation,
  observeOutwardFiles,
} from '@oceanicos/mini';
import { createTensorDav } from '@oceanicos/verification';
import { readLiveLedgerSummary } from './continuum-activation-route.js';
import { resolveCheckoutRoot } from './continuum-audit-route.js';
import { readWorkspaceEvalManifestCounts } from './evals-status-route.js';

export type EcosystemReleaseRouteOptions = {
  ledgerPath?: string;
};

/**
 * Layer 1-10 Ecosystem Release Attestation & Century Milestone Verification.
 * Read-only runtime verification combining live DAV N=8 invariant, kai_ledger.json
 * receipt schema verification, outward-ring SHA-256 compression, and configured
 * workspace eval manifest counts.
 */
export function registerEcosystemReleaseRoutes(
  fastify: FastifyInstance,
  options: EcosystemReleaseRouteOptions = {},
): void {
  fastify.get('/v1/ecosystem/release', async () => {
    const dav8 = createTensorDav(8);
    const davChecksumN8 = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
    const davVerified = dav8.status === 'VERIFIED' && davChecksumN8 === 57344;

    const ledger = readLiveLedgerSummary(options.ledgerPath);
    const checkoutRoot = resolveCheckoutRoot();
    const evalCounts = readWorkspaceEvalManifestCounts(checkoutRoot);

    const outwardCompression = checkoutRoot
      ? compressRepoEquation(observeOutwardFiles(checkoutRoot, REPO_OUTWARD_RING).surfaces)
      : null;
    const outwardCount = outwardCompression?.body?.memory.length ?? 0;
    const outwardDigest = outwardCompression?.body?.digest ?? null;
    const outwardCompressed =
      outwardCompression?.status === 'COMPRESSED' &&
      outwardCount === REPO_OUTWARD_RING.length &&
      Boolean(outwardDigest);

    const verified =
      davVerified &&
      ledger.status === 'VERIFIED' &&
      outwardCompressed &&
      Boolean(ledger.latestHash);

    const status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' = !davVerified
      ? 'DIVERGENT'
      : verified
        ? 'VERIFIED'
        : 'UNKNOWN';

    return {
      success: status !== 'DIVERGENT',
      status,
      attestation: {
        release: 'Ω∞v-1.0.0-CONTINUUM',
        platform: 'ΔVRØ HOUSE × Ω∞v OCEANICOS',
        doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
        equations: {
          rootAxiom: 'ΔVRØ = Δ + Ø + VERIFIED REALITY_ ΔVRØ HOUSE',
          saosFormula: 'SAOS := Ω(Σ[Θ(λx.Ψ(Δ+∅))]) | DAV T[i,j,k,l] = i+j+k+l',
          masterContinuum:
            'ΔVRØ_HOUSE := Frontend(Ω_:3000) + Backend(Θ_:5000) + (Inference_Hardware(Ψ_:11434⊕:8088) ⊕ MicroVM_Sandboxes ⊕ Vector/Graph_Memory ⊕ MCP/Search ⊕ WebRTC_Streaming ⊕ Guardrails/Eval_Flywheel) | Σ_KAI[DAV T[i,j,k,l] = i+j+k+l (Checksum ≡ 2N⁴(N-1))] → Attested_Reality',
          fixpointConvergence:
            'Ω∞v := Y(λf.λx. { f(Σ ∪ Hash(x)) if O(E(x)) ≡ VERIFIED; HALT ⊢ DIVERGENT if K(x) ∈ SCAM; HALT ⊢ UNKNOWN if Evidence(x) = ∅; HALT ⊢ NOT_EXECUTED if Authority(x) < Required }) | Reality',
          finOpsFormula: 'V = (Outcome × Evidence) − (Cost + Risk)',
          davChecksumN8: davChecksumN8 ?? 0,
        },
        convergence: {
          tenLayers: status === 'VERIFIED'
            ? `DAV N=8 + LEDGER (${ledger.count}) + OUTWARD (${outwardCount}/${REPO_OUTWARD_RING.length}) CONVERGED`
            : `DEGRADED (${status}) · LEDGER ${ledger.status}`,
          singleBodyCoordinates: '256/256 (4x4x4x4 lossless projection)',
          outwardRingCompressed: outwardDigest
            ? `${outwardCount}/${REPO_OUTWARD_RING.length} files (digest: ${outwardDigest})`
            : `${outwardCount}/${REPO_OUTWARD_RING.length} files (UNOBSERVED)`,
          swarmLedgerReceipts: `${ledger.count} ${ledger.status.toLowerCase()} append-only receipts`,
          testSuitesPassed: `${evalCounts.domTests} configured DOM specs (${evalCounts.domSuites} suites) + ${evalCounts.integrationSuites} integration suites (config observed)`,
        },
        seal: {
          signer: 'ΔVRØ-KAI-OMEGA-SEAL',
          algorithm: 'SHA256-LEDGER-LINKED',
          evidenceHash: ledger.latestHash ?? null,
          verdict: status,
        },
        evidenceBoundary:
          'Release attestation reflects live in-process DAV N=8, outward-ring SHA-256 compression, and kai_ledger.json schema verification. Test suite execution requires running pnpm test.',
      },
      timestamp: new Date().toISOString(),
    };
  });

  fastify.get('/v1/ecosystem/century', async () => {
    const dav8 = createTensorDav(8);
    const davChecksumN8 = dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null;
    const davVerified = dav8.status === 'VERIFIED' && davChecksumN8 === 57344;

    const ledger = readLiveLedgerSummary(options.ledgerPath);
    const checkoutRoot = resolveCheckoutRoot();
    const evalCounts = readWorkspaceEvalManifestCounts(checkoutRoot);

    const outwardCompression = checkoutRoot
      ? compressRepoEquation(observeOutwardFiles(checkoutRoot, REPO_OUTWARD_RING).surfaces)
      : null;
    const outwardCount = outwardCompression?.body?.memory.length ?? 0;
    const outwardCompressed =
      outwardCompression?.status === 'COMPRESSED' && outwardCount === REPO_OUTWARD_RING.length;

    const waterReport = checkoutRoot ? compressFullStackWater(checkoutRoot) : null;
    const waterCompressed = waterReport?.status === 'COMPRESSED';

    const centuryReached =
      davVerified &&
      ledger.status === 'VERIFIED' &&
      ledger.count >= 100 &&
      outwardCompressed &&
      waterCompressed &&
      Boolean(ledger.latestHash);

    const status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' = !davVerified
      ? 'DIVERGENT'
      : centuryReached
        ? 'VERIFIED'
        : 'UNKNOWN';

    return {
      success: status !== 'DIVERGENT',
      status,
      century: {
        receiptNumber: 100,
        milestone: 'CENTURY_RECEIPT_MILESTONE',
        doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
        platform: 'ΔVRØ HOUSE × Ω∞v OCEANICOS SAOS ENTITY PLATFORM',
        proofs: {
          totalReceipts: ledger.count,
          latestEvidenceHash: ledger.latestHash,
          tenLayers: status === 'VERIFIED' ? '10/10 Layers Converged (DAV + LEDGER >= 100 + OUTWARD + WATER)' : `DEGRADED (${status})`,
          singleBodyCoordinates: '256/256 Tensor Coordinates (4x4x4x4 Lossless Projection)',
          outwardRingFiles: `${outwardCount}/${REPO_OUTWARD_RING.length} Canonical Paths ${outwardCompressed ? 'Compressed' : 'Unobserved'}`,
          waterFlowSkills: `${waterCompressed ? waterReport.skills : 0}/${FULL_STACK_WATER.length} Biomimetic Skills ${waterCompressed ? 'Compressed' : 'Unobserved'}`,
          domTests: `${evalCounts.domTests} Configured DOM Tests (${evalCounts.domSuites} suites)`,
          integrationSuites: `${evalCounts.integrationSuites} Integration Suites Configured`,
          davInvariantN8: davChecksumN8 ?? 0,
        },
        seal: {
          signer: 'ΔVRØ-CENTURY-COUNCIL',
          algorithm: 'SHA256-LEDGER-LINKED',
          verdict: status,
        },
        evidenceBoundary:
          'Century Milestone verifies receipt count >= 100 in kai_ledger.json alongside live DAV N=8, outward-ring, and water-skill compression.',
      },
      timestamp: new Date().toISOString(),
    };
  });
}
