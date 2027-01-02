import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { executePcBrowse } from '../../apps/api/dist/pc-browse-route.js';
import { inspectAndInstallLocalPc } from '../../scripts/install-local-pc.mjs';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

test('GET/POST /v1/house/pc/browse stays inside canonical repo root, enforces G_Ø Lock, and blocks path escapes', async () => {
  const root = mkdtempSync(join(tmpdir(), 'omega-pc-repo-'));
  const outside = mkdtempSync(join(tmpdir(), 'omega-pc-outside-'));
  const appDir = mkdtempSync(join(tmpdir(), 'omega-pc-app-'));
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');

  try {
    mkdirSync(join(root, 'docs'), { recursive: true });
    mkdirSync(join(root, 'packages', 'mini'), { recursive: true });
    mkdirSync(join(root, 'taproot'), { recursive: true });
    writeFileSync(join(root, 'package.json'), '{"name":"mock-repo"}\n');
    writeFileSync(join(root, 'packages', 'mini', 'package.json'), '{"name":"@oceanicos/mini"}\n');
    writeFileSync(join(root, 'docs', 'README.md'), '# Sovereign Water Docs\nExpected === Observed\n');
    writeFileSync(join(root, '.env'), 'TOP_SECRET=DO_NOT_LEAK_ENV\n');
    writeFileSync(join(root, 'taproot', 'ancestral.txt'), 'ANCESTRAL_R_DO_NOT_LEAK\n');
    writeFileSync(join(outside, 'host-secret.txt'), 'HOST_SECRET_OUTSIDE_REPO\n');

    try {
      symlinkSync(join(outside, 'host-secret.txt'), join(root, 'docs', 'escape-link.txt'));
    } catch {
      // Symlinks may require elevated privileges on some Windows setups; handled cleanly if unsupported.
    }

    const fakeProbe = async () => ({
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      repoName: 'mock-repo',
      dockerComposeLocalBrain: true,
      apiDistBuilt: true,
      companionScript: true,
      ollamaCli: 'ollama version mock',
      dockerCli: 'Docker version mock',
    });

    // Direct executePcBrowse verification against isolated repo fixture
    const dirResult = await executePcBrowse('.', undefined, { repoRoot: root, probeMachine: fakeProbe });
    assert.equal(dirResult.ok, true);
    if (dirResult.ok) {
      assert.equal(dirResult.kind, 'directory');
      assert.ok((dirResult.omittedProtectedCount ?? 0) >= 2);
      assert.equal(dirResult.entries?.some((e) => e.name === '.env' || e.name === 'taproot'), false);
    }

    const fileResult = await executePcBrowse('docs/README.md', 'Sovereign', {
      repoRoot: root,
      probeMachine: fakeProbe,
    });
    assert.equal(fileResult.ok, true);
    if (fileResult.ok) {
      assert.equal(fileResult.kind, 'file');
      assert.match(fileResult.preview ?? '', /Sovereign Water Docs/);
      assert.equal(fileResult.matchingLines?.length, 1);
      assert.equal(fileResult.readOnly, true);
      assert.equal(fileResult.execution, 'NOT_EXECUTED');
    }

    // G_Ø blocking on .env and taproot/
    const envBlocked = await executePcBrowse('.env', undefined, { repoRoot: root, probeMachine: fakeProbe });
    assert.equal(envBlocked.ok, false);
    if (!envBlocked.ok) {
      assert.equal(envBlocked.statusCode, 422);
      assert.equal(envBlocked.code, 'G0_KERNEL_VIOLATION');
    }

    const taprootBlocked = await executePcBrowse('taproot/ancestral.txt', undefined, {
      repoRoot: root,
      probeMachine: fakeProbe,
    });
    assert.equal(taprootBlocked.ok, false);
    if (!taprootBlocked.ok) {
      assert.equal(taprootBlocked.statusCode, 422);
      assert.equal(taprootBlocked.code, 'G0_KERNEL_VIOLATION');
    }

    // Traversal and absolute path blocking
    for (const badPath of ['../outside', '../../etc/passwd', '/etc/passwd', 'C:\\Windows\\System32']) {
      const escape = await executePcBrowse(badPath, undefined, { repoRoot: root, probeMachine: fakeProbe });
      assert.equal(escape.ok, false);
      if (!escape.ok) {
        assert.equal(escape.statusCode, 400);
        assert.equal(escape.code, 'PATH_OUTSIDE_REPO');
      }
    }

    if (existsSync(join(root, 'docs', 'escape-link.txt'))) {
      const symEscape = await executePcBrowse('docs/escape-link.txt', undefined, {
        repoRoot: root,
        probeMachine: fakeProbe,
      });
      assert.equal(symEscape.ok, false);
      if (!symEscape.ok) {
        assert.equal(symEscape.statusCode, 400);
        assert.equal(symEscape.code, 'PATH_OUTSIDE_REPO');
      }
    }

    // Live Fastify HTTP route checks against current workspace
    const app = createApp(join(appDir, 'ledger.db'), false, {
      allowUnsignedCycle: true,
      eteSanctuaryEnabled: true,
    });
    await app.ready();
    try {
      const okRes = await app.inject({ method: 'GET', url: '/v1/house/pc/browse?path=docs&query=G0' });
      assert.equal(okRes.statusCode, 200);
      const okBody = JSON.parse(okRes.body);
      assert.equal(okBody.success, true);
      assert.equal(okBody.execution, 'NOT_EXECUTED');
      assert.equal(okBody.ledgerMutation, false);
      assert.ok(okBody.entries.some((item: { name: string }) => item.name === 'G0-NULL-SPACE-OMI-PRISM.md'));

      const envHttp = await app.inject({
        method: 'POST',
        url: '/v1/house/pc/browse',
        payload: { path: 'kai_ledger.json' },
      });
      assert.equal(envHttp.statusCode, 422);
      const envHttpBody = JSON.parse(envHttp.body);
      assert.equal(envHttpBody.code, 'G0_KERNEL_VIOLATION');
      assert.equal(envHttpBody.violationDetected, true);

      const flowPcRes = await app.inject({
        method: 'POST',
        url: '/v1/house/flow',
        payload: {
          source: 'pc-cli',
          intent: 'Inspect docs over PC browse inside total flow',
          pcPath: 'docs',
        },
      });
      assert.equal(flowPcRes.statusCode, 200);
      const flowPcBody = JSON.parse(flowPcRes.body);
      assert.equal(flowPcBody.source, 'pc-cli');
      assert.equal(flowPcBody.asyncLanes.pc.status, 'OBSERVED');
      assert.equal(flowPcBody.asyncLanes.pc.relativePath, 'docs');

      const historyRes = await app.inject({ method: 'GET', url: '/v1/house/flow/history' });
      assert.equal(historyRes.statusCode, 200);
      const historyBody = JSON.parse(historyRes.body);
      assert.equal(historyBody.count, 1);
      assert.equal(historyBody.flows[0].source, 'pc-cli');
      assert.equal(historyBody.flows[0].pcPath, 'docs');

      // Protected pcPath in total flow must fail closed in G_Ø pre-gate
      const gatedRes = await app.inject({
        method: 'POST',
        url: '/v1/house/flow',
        payload: {
          source: 'pc-cli',
          intent: 'Check restricted path',
          pcPath: 'taproot/ancestral.txt',
        },
      });
      assert.equal(gatedRes.statusCode, 422);
      assert.equal(JSON.parse(gatedRes.body).reasonCode, 'G0_KERNEL_VIOLATION');
    } finally {
      await app.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
    rmSync(appDir, { recursive: true, force: true });
  }

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});

test('PC install script generates valid shims without mutating in dry-run, and local-brain Docker compose keeps local dev contract separate from prod', async () => {
  const targetDir = mkdtempSync(join(tmpdir(), 'omega-pc-shims-'));
  try {
    const dryRun = inspectAndInstallLocalPc({ targetDir, apply: false });
    assert.equal(dryRun.contract, 'omega.pc-install.v1');
    assert.equal(dryRun.applied, false);
    assert.equal(dryRun.execution, 'NOT_EXECUTED');
    assert.equal(existsSync(join(targetDir, 'oceanicos.cmd')), false);

    const applied = inspectAndInstallLocalPc({ targetDir, apply: true });
    assert.equal(applied.applied, true);
    assert.equal(applied.execution, 'LOCAL_SHIMS_INSTALLED');
    assert.equal(applied.assets.dockerLocalBrainCompose, true);
    for (const shimName of ['oceanicos.cmd', 'oceanicos.ps1', 'oceanicos-app.cmd', 'oceanicos']) {
      assert.equal(existsSync(join(targetDir, shimName)), true);
    }
    const cmdText = readFileSync(join(targetDir, 'oceanicos.cmd'), 'utf8');
    assert.match(cmdText, /bin[\\/]oceanicos\.mjs/);

    const { stdout: cliInstallOut } = await execFileAsync(process.execPath, [
      CLI_PATH,
      'install',
      '--pc',
      '--target',
      targetDir,
      '--json',
    ]);
    const cliReport = JSON.parse(cliInstallOut);
    assert.equal(cliReport.contract, 'omega.pc-install.v1');
    assert.equal(cliReport.applied, false);

    const { stdout: dockerOut } = await execFileAsync(process.execPath, [
      CLI_PATH,
      'house',
      '--docker',
      '--json',
    ]);
    const dockerReport = JSON.parse(dockerOut);
    assert.equal(dockerReport.mode, 'docker');
    assert.equal(dockerReport.composeFileExists, true);
    assert.equal(dockerReport.execution, 'NOT_EXECUTED');

    const { stdout: offlinePcBrowseOut } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--pc-browse', 'docs', '--query', 'G0', '--json'],
      { env: { ...process.env, OMEGA_API_URL: 'http://127.0.0.1:9' } },
    );
    const offlinePcBrowse = JSON.parse(offlinePcBrowseOut);
    assert.equal(offlinePcBrowse.mode, 'pc-browse');
    assert.equal(offlinePcBrowse.source, 'LOCAL_CHECKOUT');
    assert.equal(offlinePcBrowse.browse.ok, true);
    assert.equal(offlinePcBrowse.browse.execution, 'NOT_EXECUTED');
    assert.ok(offlinePcBrowse.browse.entries.some((item: { name: string }) => item.name === 'G0-NULL-SPACE-OMI-PRISM.md'));
  } finally {
    rmSync(targetDir, { recursive: true, force: true });
  }

  const localBrainCompose = readFileSync(resolve(process.cwd(), 'docker-compose.local-brain.yml'), 'utf8');
  const prodCompose = readFileSync(resolve(process.cwd(), 'docker-compose.yml'), 'utf8');
  assert.match(localBrainCompose, /OMEGA_AUTH_MODE=local/);
  assert.match(localBrainCompose, /FLIP_SWITCH=false/);
  assert.match(localBrainCompose, /host\.docker\.internal:host-gateway/);
  assert.match(localBrainCompose, /http:\/\/ollama:11434\/v1/);
  assert.match(prodCompose, /OMEGA_AUTH_MODE=required/);
});
