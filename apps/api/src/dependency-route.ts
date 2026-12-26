/**
 * Ω∞v Dependency Map — read-only, live manifest & disk scanner.
 *
 * Classifies workspace and on-disk packages under `packages/*` directly from
 * `pnpm-workspace.yaml`, `apps/api/package.json`, and each package's manifest
 * and source files:
 *   BUILT       = pnpm workspace + direct `workspace:` dependency in apps/api
 *   WORKSPACE   = pnpm workspace, not directly imported by apps/api
 *   SOURCE-ONLY = present on disk with package.json/src (>= 210 lines), off workspace
 *   STUB        = thin off-workspace directory (< 210 source lines)
 *
 * PRESENT ≠ WORKSPACE ≠ IMPORTED ≠ VERIFIED
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { resolveCheckoutRoot } from './continuum-audit-route.js';

export type PackageClassification = 'BUILT' | 'WORKSPACE' | 'SOURCE-ONLY' | 'STUB';

export interface DependencyNode {
  name: string;
  package: string;
  classification: PackageClassification;
  specRole: string;
  dependsOn: string[];
  lines: number;
  workspaceActive: boolean;
  apiImported: boolean;
}

export interface DependencyMapResponse {
  success: true;
  contract: {
    name: string;
    version: string;
    schemaVersion: string;
    migrationStep: string;
    invariant: string;
    evaluatedAt: string;
    evidence: string;
  };
  nodes: DependencyNode[];
  summary: {
    built: number;
    workspace: number;
    sourceOnly: number;
    stub: number;
    total: number;
    lowestRiskPromotions: string[];
    blockedBySdk: string[];
    archiveCandidates: number;
  };
}

const STUB_LINE_THRESHOLD = 210;
const SOURCE_EXT = /\.(?:ts|tsx|js|mjs|cjs)$/;
const IGNORED_DIRS = new Set(['node_modules', 'dist', '.next', '__tests__', 'coverage']);
const CLASSIFICATION_ORDER: Record<PackageClassification, number> = {
  BUILT: 0,
  WORKSPACE: 1,
  'SOURCE-ONLY': 2,
  STUB: 3,
};

function countSourceLines(dirPath: string): number {
  if (!existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        total += countSourceLines(join(dirPath, entry.name));
      }
      continue;
    }
    if (entry.isFile() && SOURCE_EXT.test(entry.name)) {
      const content = readFileSync(join(dirPath, entry.name), 'utf8');
      if (content.length > 0) {
        total += content.split(/\r?\n/).length;
      }
    }
  }
  return total;
}

function readJsonObject(filePath: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function inspectWorkspaceDependencyGraph(
  rootOverride?: string | null,
  now = new Date().toISOString(),
): DependencyMapResponse {
  const root = rootOverride === undefined ? resolveCheckoutRoot() : rootOverride;
  if (!root) {
    return {
      success: true,
      contract: {
        name: 'omega-v-oceanicos',
        version: '1.0.0',
        schemaVersion: '3',
        migrationStep: 'CHECKOUT_UNOBSERVED: workspace manifests unreachable',
        invariant: 'PRESENT ≠ WORKSPACE ≠ IMPORTED ≠ VERIFIED',
        evaluatedAt: now,
        evidence: 'UNOBSERVED',
      },
      nodes: [],
      summary: {
        built: 0,
        workspace: 0,
        sourceOnly: 0,
        stub: 0,
        total: 0,
        lowestRiskPromotions: [],
        blockedBySdk: [],
        archiveCandidates: 0,
      },
    };
  }

  const workspacePath = resolve(root, 'pnpm-workspace.yaml');
  const apiPkgPath = resolve(root, 'apps/api/package.json');
  const packagesRoot = resolve(root, 'packages');

  const workspaceYaml = existsSync(workspacePath) ? readFileSync(workspacePath, 'utf8') : '';
  const workspacePackages = new Set(
    Array.from(
      workspaceYaml.matchAll(/^\s*-\s*['"]?packages\/([^'"\s]+)['"]?\s*$/gm),
      (match) => match[1],
    ),
  );

  const apiManifest = existsSync(apiPkgPath) ? readJsonObject(apiPkgPath) : null;
  const apiDeps = {
    ...(apiManifest?.dependencies as Record<string, unknown> | undefined),
    ...(apiManifest?.devDependencies as Record<string, unknown> | undefined),
  };
  const apiImportedPackages = new Set(
    Object.entries(apiDeps)
      .filter(([, version]) => typeof version === 'string' && version.startsWith('workspace:'))
      .map(([name]) => name),
  );

  const nodes: DependencyNode[] = [];
  if (existsSync(packagesRoot)) {
    const dirs = readdirSync(packagesRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const dir of dirs) {
      const pkgDir = join(packagesRoot, dir);
      const pkgJsonPath = join(pkgDir, 'package.json');
      const srcDir = join(pkgDir, 'src');
      const hasManifest = existsSync(pkgJsonPath);
      const hasSrc = existsSync(srcDir);

      // Skip untracked/stale build-only dist caches with no manifest and no source tree.
      if (!hasManifest && !hasSrc) continue;

      const manifest = hasManifest ? readJsonObject(pkgJsonPath) : null;
      const packageName =
        typeof manifest?.name === 'string' && manifest.name.trim().length > 0
          ? manifest.name.trim()
          : `@omega-v/${dir}`;
      const specRole =
        typeof manifest?.description === 'string' && manifest.description.trim().length > 0
          ? manifest.description.trim()
          : `Ω∞v ${dir} module`;

      const depsMap =
        manifest?.dependencies && typeof manifest.dependencies === 'object' && !Array.isArray(manifest.dependencies)
          ? (manifest.dependencies as Record<string, unknown>)
          : {};
      const dependsOn = Object.keys(depsMap)
        .filter((dep) => dep.startsWith('@oceanicos/') || dep.startsWith('@omega-v/'))
        .sort();

      const lines = hasSrc ? countSourceLines(srcDir) : 0;
      const workspaceActive = workspacePackages.has(dir);
      const apiImported = workspaceActive && apiImportedPackages.has(packageName);

      const classification: PackageClassification = apiImported
        ? 'BUILT'
        : workspaceActive
          ? 'WORKSPACE'
          : !hasManifest || lines < STUB_LINE_THRESHOLD
            ? 'STUB'
            : 'SOURCE-ONLY';

      nodes.push({
        name: dir,
        package: packageName,
        classification,
        specRole,
        dependsOn,
        lines,
        workspaceActive,
        apiImported,
      });
    }
  }

  nodes.sort((a, b) => CLASSIFICATION_ORDER[a.classification] - CLASSIFICATION_ORDER[b.classification] || a.name.localeCompare(b.name));

  const built = nodes.filter((node) => node.classification === 'BUILT');
  const workspace = nodes.filter((node) => node.classification === 'WORKSPACE');
  const sourceOnly = nodes.filter((node) => node.classification === 'SOURCE-ONLY');
  const stub = nodes.filter((node) => node.classification === 'STUB');

  const offWorkspace = [...sourceOnly, ...stub];
  const lowestRiskPromotions = offWorkspace
    .filter((node) => node.dependsOn.every((dep) => dep === '@omega-v/types' || dep === '@oceanicos/types'))
    .map((node) => node.name);
  const blockedBySdk = offWorkspace
    .filter((node) => node.dependsOn.includes('@omega-v/sdk'))
    .map((node) => node.name);

  return {
    success: true,
    contract: {
      name: 'omega-v-oceanicos',
      version: '1.0.0',
      schemaVersion: '3',
      migrationStep: `Live disk scan reconciled against pnpm-workspace.yaml (${workspacePackages.size} packages) & apps/api (${built.length} imported)`,
      invariant: 'PRESENT ≠ WORKSPACE ≠ IMPORTED ≠ VERIFIED',
      evaluatedAt: now,
      evidence: 'live fs scan: pnpm-workspace.yaml + apps/api/package.json + packages/*/package.json + src/**',
    },
    nodes,
    summary: {
      built: built.length,
      workspace: workspace.length,
      sourceOnly: sourceOnly.length,
      stub: stub.length,
      total: nodes.length,
      lowestRiskPromotions,
      blockedBySdk,
      archiveCandidates: stub.length,
    },
  };
}

export function registerDependencyRoute(fastify: FastifyInstance): void {
  fastify.get('/v1/dependencies', async () => inspectWorkspaceDependencyGraph());
}
