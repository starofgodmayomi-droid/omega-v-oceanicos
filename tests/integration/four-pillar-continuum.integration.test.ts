import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  compressFourPillarContinuum,
  expandFourPillarContinuum,
  FOUR_PILLAR_CONTINUUM_VERSION,
} from '../../packages/mini/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

test('compressFourPillarContinuum and expandFourPillarContinuum unify Meaning, Omi Souls, Notion Soul AI, and Oceanicos losslessly and refuse tampering', async () => {
  const report = await compressFourPillarContinuum({
    intent: 'Compress conversation waves into four pillars cleanly',
    checkoutRoot: process.cwd(),
    sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
    runtime: {
      activePortsCount: 4,
      totalPorts: 5,
      ollamaOnline: true,
      companionOnline: true,
      webOnline: true,
      dockerDaemonStatus: 'UNKNOWN',
      vaultEntriesCount: 1,
      vaultChainValid: true,
    },
    notion: {
      connectorAuthVerified: false,
      externalConnectorAuth: 'UNKNOWN',
    },
  });

  assert.equal(report.version, FOUR_PILLAR_CONTINUUM_VERSION);
  assert.equal(report.status, 'COMPRESSED');
  assert.equal(report.execution, 'NOT_EXECUTED');
  assert.equal(report.ledgerMutation, false);
  assert.equal(report.flipSwitch, false);
  assert.equal(report.matrix.roundTripStatus, 'VERIFIED');
  assert.equal(report.pillars.meaning.outwardStatus, 'COMPRESSED');
  assert.equal(report.pillars.meaning.waterStatus, 'COMPRESSED');
  assert.equal(report.pillars.notionSoulAi.externalConnectorAuth, 'UNKNOWN');
  assert.equal(report.pillars.oceanicos.dockerDaemonStatus, 'UNKNOWN');
  assert.ok(report.compression);

  const expanded = expandFourPillarContinuum({ compression: report.compression });
  assert.equal(expanded.status, 'EXPANDED');
  if (expanded.status === 'EXPANDED') {
    assert.equal(expanded.digestMatches, true);
    assert.equal(expanded.execution, 'NOT_EXECUTED');
    assert.equal(expanded.grouped.pillars.length, 4);
    assert.equal(expanded.grouped.conversationWaves.length, 10);
    assert.ok(expanded.grouped.soulAgents.length >= 4);
  }

  // Tamper test -> fail closed
  const tampered = JSON.parse(JSON.stringify(report.compression));
  tampered.digest = '0'.repeat(64);
  const badExpand = expandFourPillarContinuum({ compression: tampered });
  assert.equal(badExpand.status, 'INVALID');

  // Protected {R, Ø} leak in surfacePaths -> fail closed DIVERGENT
  const leaked = await compressFourPillarContinuum({
    intent: 'Inspect secret key path',
    surfacePaths: ['taproot/ancestral.key'],
  });
  assert.equal(leaked.status, 'DIVERGENT');
  assert.equal(leaked.compression, null);
});

test('GET/POST /v1/house/continuum/compress, POST /v1/house/continuum/expand, and CLI --compress work end-to-end without mutating kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'omega-four-pillar-'));

  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    eteSanctuaryEnabled: true,
    presenceOptions: {
      probeUrl: async () => false,
    },
  });

  try {
    const apiUrl = await app.listen({ port: 0, host: '127.0.0.1' });

    const compressRes = await fetch(`${apiUrl}/v1/house/continuum/compress`);
    assert.equal(compressRes.status, 200);
    const compressBody = (await compressRes.json()) as any;
    assert.equal(compressBody.success, true);
    assert.equal(compressBody.status, 'COMPRESSED');
    assert.equal(compressBody.execution, 'NOT_EXECUTED');
    assert.equal(compressBody.ledgerMutation, false);
    assert.equal(compressBody.matrix.roundTripStatus, 'VERIFIED');
    assert.equal(compressBody.pillars.notionSoulAi.externalConnectorAuth, 'UNKNOWN');
    assert.ok(compressBody.compression);

    const expandRes = await fetch(`${apiUrl}/v1/house/continuum/expand`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ compression: compressBody.compression }),
    });
    assert.equal(expandRes.status, 200);
    const expandBody = (await expandRes.json()) as any;
    assert.equal(expandBody.status, 'EXPANDED');
    assert.equal(expandBody.digestMatches, true);
    assert.equal(expandBody.grouped.pillars.length, 4);

    // Tampered compression must fail closed HTTP 400
    const tampered = JSON.parse(JSON.stringify(compressBody.compression));
    tampered.digest = 'f'.repeat(64);
    const badRes = await fetch(`${apiUrl}/v1/house/continuum/expand`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ compression: tampered }),
    });
    assert.equal(badRes.status, 400);

    // CLI live compress + expand-body
    const { stdout: liveCliRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--compress', '--expand-body', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const liveCli = JSON.parse(liveCliRaw);
    assert.equal(liveCli.mode, 'compress');
    assert.equal(liveCli.source, 'LIVE_API');
    assert.equal(liveCli.report.status, 'COMPRESSED');
    assert.equal(liveCli.expansion.status, 'EXPANDED');
    assert.equal(liveCli.expansion.digestMatches, true);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  // CLI offline fallback
  const { stdout: offlineCliRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--compress', '--expand-body', '--json'],
    { env: { ...process.env, OMEGA_API_URL: 'http://127.0.0.1:9' } },
  );
  const offlineCli = JSON.parse(offlineCliRaw);
  assert.equal(offlineCli.mode, 'compress');
  assert.equal(offlineCli.source, 'LOCAL_CHECKOUT');
  assert.equal(offlineCli.report.status, 'COMPRESSED');
  assert.equal(offlineCli.report.pillars.meaning.outwardStatus, 'COMPRESSED');
  assert.equal(offlineCli.expansion.status, 'EXPANDED');

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});
