import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { readLiveLedgerSummary } from './continuum-activation-route.js';
import { resolveCheckoutRoot } from './continuum-audit-route.js';

export type EvalsRouteOptions = {
  ledgerPath?: string;
};

export type WorkspaceEvalManifestCounts = {
  manifestsObserved: boolean;
  domSuites: number;
  domTests: number;
  integrationSuites: number;
};

const TEST_FILE_PATTERN = /(?:^|[\s"'=])((?:\.\/|src\/|apps\/web\/)[^\s"'&|]+\.(?:test|e2e\.test|node-check)\.(?:ts|tsx|js|mjs))\b/g;
const TEST_CASE_PATTERN = /(?:^|\r?\n)\s*(?:it|test)(?:\.only|\.skip)?\s*\(/g;

function extractMatchedPaths(command: string): string[] {
  const unique = new Set<string>();
  for (const match of command.matchAll(TEST_FILE_PATTERN)) {
    unique.add(match[1].replace(/^\.\//, ''));
  }
  return [...unique];
}

/**
 * Inspect workspace package.json manifests and declared test specs without
 * claiming test execution results.
 */
export function readWorkspaceEvalManifestCounts(rootOverride?: string | null): WorkspaceEvalManifestCounts {
  const root = rootOverride === undefined ? resolveCheckoutRoot() : rootOverride;
  if (!root) {
    return {
      manifestsObserved: false,
      domSuites: 0,
      domTests: 0,
      integrationSuites: 0,
    };
  }

  const rootPkgPath = resolve(root, 'package.json');
  const webPkgPath = resolve(root, 'apps/web/package.json');
  if (!existsSync(rootPkgPath) || !existsSync(webPkgPath)) {
    return {
      manifestsObserved: false,
      domSuites: 0,
      domTests: 0,
      integrationSuites: 0,
    };
  }

  try {
    const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as { scripts?: Record<string, unknown> };
    const webPkg = JSON.parse(readFileSync(webPkgPath, 'utf8')) as { scripts?: Record<string, unknown> };

    const domCommand = typeof webPkg.scripts?.['test:current-dom'] === 'string' ? webPkg.scripts['test:current-dom'] : '';
    const domFiles = extractMatchedPaths(domCommand);
    let domTests = 0;
    for (const rel of domFiles) {
      const candidate = resolve(root, 'apps/web', rel);
      if (!existsSync(candidate)) continue;
      const source = readFileSync(candidate, 'utf8');
      const matches = source.match(TEST_CASE_PATTERN);
      if (matches) domTests += matches.length;
    }

    const rootTestCommand = typeof rootPkg.scripts?.test === 'string' ? rootPkg.scripts.test : '';
    const integrationFiles = extractMatchedPaths(rootTestCommand);

    return {
      manifestsObserved: domFiles.length > 0 || integrationFiles.length > 0,
      domSuites: domFiles.length,
      domTests,
      integrationSuites: integrationFiles.length,
    };
  } catch {
    return {
      manifestsObserved: false,
      domSuites: 0,
      domTests: 0,
      integrationSuites: 0,
    };
  }
}

export function registerEvalsStatusRoutes(
  fastify: FastifyInstance,
  options: EvalsRouteOptions = {},
): void {
  fastify.get('/v1/evals/status', async () => {
    const ledger = readLiveLedgerSummary(options.ledgerPath);
    const manifests = readWorkspaceEvalManifestCounts();
    const observed = ledger.status === 'VERIFIED' && manifests.manifestsObserved;

    return {
      success: true,
      status: observed ? 'OBSERVED' : 'UNKNOWN',
      layer: 'Layer 9: Automated Evals & Data Flywheel',
      evals: {
        domSuites: manifests.domSuites,
        domTests: manifests.domTests,
        integrationSuites: manifests.integrationSuites,
        swarmReceipts: ledger.count,
        swarmProtocol: ledger.status,
        evalRunObserved: false,
        failClosedGating: 'ACTIVE',
        evidenceBoundary: 'CONFIG_AND_LEDGER_OBSERVED_NOT_LIVE_TEST_EXECUTION',
      },
      provenance: 'Live package.json / apps/web/package.json test manifests + kai_ledger.json (execute pnpm test for live pass/fail proof)',
      doctrine: "ATTEST, DON'T ASSERT. Zero regression tolerance.",
      timestamp: new Date().toISOString(),
    };
  });
}
