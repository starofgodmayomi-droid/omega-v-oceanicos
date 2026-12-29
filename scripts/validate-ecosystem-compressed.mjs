import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(process.cwd());
const MANIFEST_PATH = join(ROOT, 'ECOSYSTEM_BODY_COMPRESSED.md');

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ECOSYSTEM_BODY_COMPRESSED validation failed: ${message}`);
  }
}

export function validateEcosystemCompressed(root = ROOT) {
  const manifestFile = join(root, 'ECOSYSTEM_BODY_COMPRESSED.md');
  assert(existsSync(manifestFile), 'ECOSYSTEM_BODY_COMPRESSED.md is missing');
  const doc = readFileSync(manifestFile, 'utf8');
  assert(doc.length > 2000, 'ECOSYSTEM_BODY_COMPRESSED.md is unexpectedly short');
  assert(!doc.includes('\r'), 'ECOSYSTEM_BODY_COMPRESSED.md must use LF line endings');

  const wsYaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const wsEntries = [...wsYaml.matchAll(/^\s+-\s+["']?((?:packages|apps)\/[^"'\r\n]+?)["']?\s*$/gm)].map(
    (m) => m[1],
  );
  const wsPkgs = wsEntries.filter((p) => p.startsWith('packages/'));
  const wsApps = wsEntries.filter((p) => p.startsWith('apps/'));
  assert(wsEntries.length === 21, `Expected 21 pnpm-workspace entries, observed ${wsEntries.length}`);
  assert(wsPkgs.length === 19, `Expected 19 workspace packages, observed ${wsPkgs.length}`);
  assert(wsApps.length === 2, `Expected 2 workspace apps, observed ${wsApps.length}`);
  for (const entry of wsEntries) {
    assert(doc.includes(`\`${entry}\``), `Manifest must name workspace member \`${entry}\``);
    assert(existsSync(join(root, entry, 'package.json')), `Missing package.json for ${entry}`);
  }

  const apiPkg = JSON.parse(readFileSync(join(root, 'apps/api/package.json'), 'utf8'));
  const apiInternalDeps = Object.keys(apiPkg.dependencies || {}).filter(
    (name) => name.startsWith('@oceanicos/') || name.startsWith('@omega-v/'),
  );
  assert(
    apiInternalDeps.length === 9,
    `Expected 9 internal deps in apps/api/package.json, observed ${apiInternalDeps.length}`,
  );
  for (const dep of apiInternalDeps) {
    assert(doc.includes(`\`${dep}\``), `Manifest missing API internal dep \`${dep}\``);
  }

  const pkgDirs = readdirSync(join(root, 'packages'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert(pkgDirs.length === 75, `Expected 75 directories in packages/, observed ${pkgDirs.length}`);
  const wsSet = new Set(wsEntries);
  const nonWsDirs = pkgDirs.filter((d) => !wsSet.has(`packages/${d}`));
  const buildResidue = nonWsDirs.filter((d) => {
    const kids = readdirSync(join(root, 'packages', d));
    return !kids.includes('src') && !kids.includes('package.json');
  });
  const sourceOnly = nonWsDirs.filter((d) => !buildResidue.includes(d));
  assert(
    buildResidue.length === 5 && sourceOnly.length === 51,
    `Expected 51 source-only + 5 build-residue dirs, observed ${sourceOnly.length} + ${buildResidue.length}`,
  );
  for (const dir of [...buildResidue, ...sourceOnly]) {
    assert(doc.includes(`\`${dir}\``), `Manifest missing packages/ dir name \`${dir}\``);
  }

  const routeSrc = readFileSync(join(root, 'apps/api/src/route-contract.ts'), 'utf8');
  const routeBlock =
    routeSrc.match(/export const API_ROUTE_INVENTORY = \[([\s\S]*?)\] as const/)?.[1] || '';
  const routes = [...routeBlock.matchAll(/'((?:GET|POST)\s+[^']+)'/g)].map((m) => m[1]);
  assert(routes.length === 209, `Expected 209 API_ROUTE_INVENTORY routes, observed ${routes.length}`);
  assert(doc.includes('`209`'), 'Manifest must record exact `209` route count');

  const eqSrc = readFileSync(join(root, 'packages/mini/src/ecosystem-body-equation.ts'), 'utf8');
  const fswCount = [...eqSrc.slice(eqSrc.indexOf('FULL_STACK_WATER'), eqSrc.indexOf('EXECUTION_FLOW')).matchAll(/id:\s*'/g)].length;
  const flowCount = [...eqSrc.slice(eqSrc.indexOf('EXECUTION_FLOW'), eqSrc.indexOf('REPO_OUTWARD_RING')).matchAll(/id:\s*'/g)].length;
  const ringDirect = [...eqSrc.slice(eqSrc.indexOf('REPO_OUTWARD_RING')).matchAll(/Object\.freeze\(\{\s*id:\s*'/g)].length;
  const totalRing = fswCount + flowCount + ringDirect;
  assert(totalRing === 40, `Expected 40 REPO_OUTWARD_RING surfaces, observed ${totalRing}`);
  assert(doc.includes('`40` paths'), 'Manifest must record `40` REPO_OUTWARD_RING paths');

  const kaiSchema = JSON.parse(readFileSync(join(root, 'kai_ledger.schema.json'), 'utf8'));
  for (const field of kaiSchema.required || []) {
    assert(doc.includes(`"${field}"`), `Manifest missing kai_ledger.schema.json required field "${field}"`);
  }

  const psCore = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
  const psEte = readFileSync(join(root, 'prisma/ete-house.prisma'), 'utf8');
  for (const model of [...psCore.matchAll(/^model\s+(\w+)/gm), ...psEte.matchAll(/^model\s+(\w+)/gm)].map((m) => m[1])) {
    assert(doc.includes(`\`${model}\``), `Manifest missing Prisma model \`${model}\``);
  }

  for (const required of [
    'L1: Root',
    'L2: Immune',
    'L3: Spine',
    'L4: Compute',
    'L5: Skin',
    '[VERIFIED]',
    '[OBSERVED]',
    '[STAGED_ONLY]',
    '[UNKNOWN]',
    ':3000',
    ':3001',
    ':5000',
    ':8088',
    ':11434',
    '`HMAC-SHA256`',
    '`Ed25519`',
    '`FLIP_SWITCH=false`',
  ]) {
    assert(doc.includes(required), `Manifest missing required token ${required}`);
  }

  // Anti-hallucination guards from docs-claims + repo reality
  assert(!/ECDSA/i.test(doc), 'Manifest must never list unimplemented ECDSA signing algorithms');
  assert(!/signingKey\s*:/.test(doc), 'Manifest must never contain signingKey literal secrets');
  assert(!/\bsigned with ZKP\b/i.test(doc), 'Manifest must never claim active ZKP signing');
  assert(/`zod` count = `0`/i.test(doc), 'Manifest must explicitly deny phantom Zod usage');
  assert(/\/voice->404/.test(doc), 'Manifest must record :8088 tensor-only /voice->404 reality');

  // Every explicit single file path reference (with an extension, excluding template wildcards) must exist on disk
  const backtickPaths = [...doc.matchAll(/`([A-Za-z0-9_.\-/ΩØ]+?\.(?:md|ts|tsx|js|mjs|cjs|py|json|jsonl|yml|yaml|prisma|mq5|db))`/g)].map(
    (m) => m[1],
  );
  for (const rel of backtickPaths) {
    if (rel.includes('*') || rel.includes('{') || rel.includes('|')) continue;
    if (!rel.includes('/') && !existsSync(join(root, rel))) continue; // skip bare filename examples in code/prose unless rooted
    if (rel.startsWith('oceanicos.db')) continue; // runtime SQLite DBs may not exist on fresh CI checkouts
    assert(existsSync(join(root, rel)), `Referenced path does not exist on disk: ${rel}`);
  }

  return {
    ok: true,
    workspaceMembers: wsEntries.length,
    packagesDirs: pkgDirs.length,
    apiInternalDeps: apiInternalDeps.length,
    routes: routes.length,
    outwardRing: totalRing,
    checkedPaths: backtickPaths.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = validateEcosystemCompressed(ROOT);
  console.log(JSON.stringify(result));
}
