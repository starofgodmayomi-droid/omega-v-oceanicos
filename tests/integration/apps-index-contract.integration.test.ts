import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import viteConfig from '../../apps/web/vite.config.ts';

const root = process.cwd();
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const index = read('apps/README.md');
const rootPackage = JSON.parse(read('package.json')) as {
  engines: { node: string; pnpm: string };
  scripts: Record<string, string>;
};
const apiPackage = JSON.parse(read('apps/api/package.json')) as { name: string };
const webPackage = JSON.parse(read('apps/web/package.json')) as { name: string };
const apiSource = read('apps/api/src/index.ts');
const devServer = read('bin/dev-server.mjs');
const startAll = read('start-all.sh');
const dockerfile = read('Dockerfile');
const compose = read('docker-compose.yml');
const productionEnvironment = read('.env.production.example');
const verificationWorkflow = read('.github/workflows/verify.yml');
const dockerStagingWorkflow = read('.github/workflows/docker-staging-verification.yml');

test('applications index describes the actual app packages and canonical guides', () => {
  assert.equal(apiPackage.name, 'api');
  assert.equal(webPackage.name, 'web');
  assert.ok(
    index.includes(
      '| `apps/api` | Fastify HTTP API | `http://localhost:5000` | [API README](api/README.md) |'
    )
  );
  assert.ok(
    index.includes(
      '| `apps/web` | React dashboard served by Vite | `http://localhost:3000` | [Web README](web/README.md) |'
    )
  );
  assert.doesNotMatch(index, /Express/);
});

test('Glober public and Web mirrors expose read-only live evidence probes', () => {
  const rootGlober = read('public/Glober/index.html');
  const webGlober = read('apps/web/public/Glober/index.html');
  // Pictures live only in apps/web/public, so the unserved root page reaches across to them.
  assert.match(rootGlober, /<img src="\.\.\/\.\.\/apps\/web\/public\/Glober\/hero\.jpg"/);
  assert.equal(
    rootGlober
      .replaceAll('../../apps/web/public/Glober/', './')
      .replaceAll('../../apps/web/public/', '../'),
    webGlober
  );
  assert.match(rootGlober, /Live House Evidence/);
  assert.match(rootGlober, /Refresh local evidence/);
  assert.match(rootGlober, /\/api\$\{path\}/);
  assert.match(rootGlober, /\/v1\/llm\/health/);
  assert.match(rootGlober, /\/v1\/house\/async/);
  assert.match(rootGlober, /\/v1\/brain\/rag\/status/);
  assert.match(rootGlober, /no execution or ledger mutation/);
});

test('documented app URLs and API proxy match source configuration', () => {
  assert.match(apiSource, /process\.env\.PORT\s*\?\?\s*process\.env\.API_PORT\s*\?\?\s*5000/);
  assert.equal(viteConfig.server?.port, 3000);
  assert.equal(
    viteConfig.server?.proxy?.['/api']?.target,
    process.env.VITE_API_PROXY_TARGET || 'http://localhost:5000'
  );
  assert.match(index, /`VITE_API_PROXY_TARGET`/);
  assert.match(devServer, /API server on http:\/\/localhost:5000/);
  assert.match(devServer, /Web dev server on http:\/\/localhost:3000/);
  assert.match(startAll, /set -euo pipefail/);
  assert.match(startAll, /exec pnpm dev "\$@"/);
  assert.doesNotMatch(startAll, /companion\/python|npx vite|OLLAMA_LLM_PROVIDER/);
});

test('documented root setup commands exist and stale setup claims stay out', () => {
  assert.match(rootPackage.engines.node, />=22/);
  assert.equal(rootPackage.engines.pnpm, '10.34.5');
  for (const command of ['dev', 'build', 'test', 'verify:full']) {
    assert.ok(rootPackage.scripts[command], `root script ${command} must exist`);
  }
  assert.match(index, /pnpm install --frozen-lockfile/);
  assert.match(index, /pnpm dev\b/);
  assert.match(index, /pnpm build\b/);
  assert.match(index, /pnpm test\b/);
  assert.match(index, /pnpm verify:full\b/);
  assert.doesNotMatch(index, /\bnpm (?:install|run)|\bJest\b|localhost:3001|API_PORT=3000/);
});

test('deployment manifests preserve the production readiness contract', () => {
  assert.match(dockerfile, /FROM node:22-alpine AS builder/);
  assert.match(dockerfile, /RUN pnpm install --frozen-lockfile/);
  assert.match(dockerfile, /FROM node:22-alpine AS api/);
  assert.match(dockerfile, /FROM node:22-alpine AS web/);
  assert.match(dockerfile, /CMD \["node", "apps\/api\/dist\/index\.js"\]/);
  assert.match(dockerfile, /CMD \["serve", "-s", "dist", "-l", "3000"\]/);
  assert.match(dockerfile, /COPY packages\/\s+packages\/\n\n# 2\. Install dependencies[\s\S]*RUN pnpm install --frozen-lockfile/);

  for (const variable of [
    'OMEGA_SIGNING_KEY',
    'OMEGA_PERSISTENCE_KEY',
    'OMEGA_READ_TOKEN',
    'OMEGA_ADMIN_TOKEN',
  ]) {
    assert.match(compose, new RegExp(`${variable}=\\$\\{${variable}:\\?`));
    assert.match(productionEnvironment, new RegExp(`^${variable}=`, 'm'));
  }

  assert.match(compose, /OMEGA_AUTH_MODE=required/);
  assert.match(compose, /OMEGA_PERSISTENCE=on/);
  assert.match(productionEnvironment, /^OMEGA_PERSISTENCE=on$/m);
  assert.match(verificationWorkflow, /OMEGA_PERSISTENCE_KEY: ci-compose-persistence-key-not-for-production-2026-strong/);
  assert.match(verificationWorkflow, /-e OMEGA_PERSISTENCE_KEY=ci-smoke-persistence-key-not-for-production-2026-strong/);
  assert.match(verificationWorkflow, /for \(let attempt = 0; attempt < 12; attempt \+= 1\)/);
  assert.match(verificationWorkflow, /await sleep\(5000\)/);
  assert.match(dockerStagingWorkflow, /name: Docker staging encryption verification/);
  assert.match(dockerStagingWorkflow, /docker build --target api/);
  assert.match(dockerStagingWorkflow, /docker build --target web/);
  assert.match(dockerStagingWorkflow, /PERSISTENCE_KEY: ci-staging-persistence-key-not-for-production-2026-strong/);
  assert.match(dockerStagingWorkflow, /-e OMEGA_ALLOW_UNSIGNED_CYCLE=true/);
  assert.match(dockerStagingWorkflow, /persistenceEncryption !== 'aes-256-gcm'/);
  assert.match(dockerStagingWorkflow, /runtime-snapshot/);
  assert.match(dockerStagingWorkflow, /event-log/);
  assert.match(dockerStagingWorkflow, /surface\?\.encryption !== 'aes-256-gcm'/);
  assert.match(dockerStagingWorkflow, /persistence\.enabled !== true/);
  assert.match(dockerStagingWorkflow, /snapshot\.source/);
  assert.match(dockerStagingWorkflow, /eventLog\.source/);
  assert.doesNotMatch(dockerStagingWorkflow, /persistence\.snapshot\.encryption/);
  assert.doesNotMatch(dockerStagingWorkflow, /persistence\.eventLog\.encryption/);
  assert.match(dockerStagingWorkflow, /snapshot key source is invalid before first write/);
  assert.match(dockerStagingWorkflow, /event log key source is invalid before first write/);
  assert.doesNotMatch(dockerStagingWorkflow, /surface\?\.keySource !== 'current'/);
  assert.match(dockerStagingWorkflow, /checks\?\.memory\?\.integrity !== true/);
  assert.doesNotMatch(dockerStagingWorkflow, /checks\?\.memory\?\.encryption !== 'aes-256-gcm'/);
  assert.match(dockerStagingWorkflow, /docker restart "\$API_CONTAINER"/);
  assert.match(dockerStagingWorkflow, /WRONG_PERSISTENCE_KEY/);
  assert.match(dockerStagingWorkflow, /docker exec -i "\$API_CONTAINER" node --input-type=module/);
  assert.match(dockerStagingWorkflow, /saveSnapshot/);
  assert.match(dockerStagingWorkflow, /appendEvent/);
  assert.match(dockerStagingWorkflow, /grep -q '\^omega-v1:'/);
  assert.match(dockerStagingWorkflow, /docker volume rm "\$DATA_VOLUME"/);
  assert.match(dockerStagingWorkflow, /if: always\(\)/);
  assert.match(compose, /test: \["CMD", "wget", "--spider", "-q", "http:\/\/localhost:5000\/health"\]/);
  assert.match(compose, /condition: service_healthy/);
});
