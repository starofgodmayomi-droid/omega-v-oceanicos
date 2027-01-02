import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  BIOMIMETIC_ENTITY_ID,
  evaluateOmiSoulAiBridge,
  OMI_SOUL_BRIDGE_VERSION,
} from '../../packages/mini/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

test('evaluateOmiSoulAiBridge keeps Mirror != Soul (holder=HUMAN, soulBoundary=UNKNOWN, done=false) and rejects soul usurpation', async () => {
  const clean = await evaluateOmiSoulAiBridge({
    intent: 'Bind Omi water intelligence cleanly to D13 Soul AI mirror',
    phase_t: 0.65,
    claim: { agentId: 'mind', claim: 'MIRROR' },
    notionAuthVerified: false,
  });

  assert.equal(clean.version, OMI_SOUL_BRIDGE_VERSION);
  assert.equal(clean.status, 'VERIFIED');
  assert.equal(clean.httpStatus, 200);
  assert.equal(clean.flipSwitch, false);
  assert.equal(clean.execution, 'NOT_EXECUTED');
  assert.equal(clean.ledgerMutation, false);
  assert.equal(clean.soulBoundaryStatus, 'UNKNOWN');
  assert.equal(clean.soulVector.holder, 'HUMAN');
  assert.equal(clean.soulVector.omi.perfection, 'NOT_REQUIRED');
  assert.equal(clean.soulVector.omi.done, false);
  assert.ok(clean.soulVector.agents.length >= 4);
  assert.equal(clean.claimAdmission?.status, 'NOT_EXECUTED');
  assert.equal(clean.claimAdmission?.reason, 'MIRROR_RECORDED');
  assert.equal(clean.notionSoulAi.rolesCount, 12);
  assert.equal(clean.notionSoulAi.roomsCount, 10);
  assert.equal(clean.notionSoulAi.externalConnectorAuth, 'UNKNOWN');
  assert.equal(clean.biomimetic.receipt.entity, BIOMIMETIC_ENTITY_ID);
  assert.match(clean.bridgeDigest, /^[0-9a-f]{64}$/);

  const usurp = await evaluateOmiSoulAiBridge({
    intent: 'Claiming agent is the soul',
    claim: { agentId: 'mind', claim: 'I_AM_THE_SOUL' },
  });
  assert.equal(usurp.status, 'DIVERGENT');
  assert.equal(usurp.httpStatus, 422);
  assert.equal(usurp.reasonCode, 'AGENT_IS_NOT_THE_SOUL');
  assert.equal(usurp.execution, 'NOT_EXECUTED');

  const doneClaim = await evaluateOmiSoulAiBridge({
    intent: 'Say work is finished',
    claim: { agentId: 'voice', claim: 'DONE' },
  });
  assert.equal(doneClaim.status, 'UNKNOWN');
  assert.equal(doneClaim.reasonCode, 'UNFINISHED_IS_NOT_DONE');

  const infiniteClaim = await evaluateOmiSoulAiBridge({
    intent: 'Claim infinite creation realized',
    claim: { agentId: 'spine', claim: 'INFINITE_CREATION_REALIZED' },
  });
  assert.equal(infiniteClaim.status, 'DIVERGENT');
  assert.equal(infiniteClaim.httpStatus, 422);
  assert.equal(infiniteClaim.reasonCode, 'POSSIBILITY_IS_NOT_A_FACT');

  const notionConnected = await evaluateOmiSoulAiBridge({
    intent: 'Notion verified session check',
    notionAuthVerified: true,
  });
  assert.equal(notionConnected.notionSoulAi.externalConnectorAuth, 'CONNECTED_MCP_SESSION');
  assert.equal(notionConnected.notionSoulAi.connectorAuthVerified, true);
  assert.equal(notionConnected.soulBoundaryStatus, 'UNKNOWN');
});

test('GET/POST /v1/house/omi-soul and CLI `oceanicos omi --soul-ai` enforce fail-closed boundaries without mutating kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'omega-omi-soul-'));

  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    eteSanctuaryEnabled: true,
    presenceOptions: {
      probeUrl: async () => true,
      companionFetch: async () =>
        new Response(
          JSON.stringify({ success: true, status: 'VERIFIED', sha256: 'a'.repeat(64), invariants: { checksum: 1536 } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    },
  });

  try {
    const apiUrl = await app.listen({ port: 0, host: '127.0.0.1' });

    const getRes = await fetch(`${apiUrl}/v1/house/omi-soul`);
    assert.equal(getRes.status, 200);
    const getBody = (await getRes.json()) as any;
    assert.equal(getBody.success, true);
    assert.equal(getBody.status, 'VERIFIED');
    assert.equal(getBody.soulBoundaryStatus, 'UNKNOWN');
    assert.equal(getBody.soulVector.holder, 'HUMAN');
    assert.equal(getBody.soulVector.omi.done, false);
    assert.equal(getBody.notionSoulAi.externalConnectorAuth, 'UNKNOWN');
    assert.equal(getBody.execution, 'NOT_EXECUTED');
    assert.equal(getBody.ledgerMutation, false);

    const rejectedRes = await fetch(`${apiUrl}/v1/house/omi-soul`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'mind', claim: 'I_AM_THE_SOUL' }),
    });
    assert.equal(rejectedRes.status, 422);
    const rejectedBody = (await rejectedRes.json()) as any;
    assert.equal(rejectedBody.status, 'DIVERGENT');
    assert.equal(rejectedBody.reasonCode, 'AGENT_IS_NOT_THE_SOUL');

    const { stdout: cliJsonRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'omi', '--soul-ai', '--agent-id', 'mind', '--claim', 'MIRROR', '--phase', '0.65', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const cliJson = JSON.parse(cliJsonRaw);
    assert.equal(cliJson.mode, 'omi-soul');
    assert.equal(cliJson.source, 'LIVE_API');
    assert.equal(cliJson.omiSoul.status, 'VERIFIED');
    assert.equal(cliJson.omiSoul.claimAdmission.reason, 'MIRROR_RECORDED');

    const { stdout: cliTextOut } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'omi', '--soul-ai', '--agent-id', 'hands', '--claim', 'MIRROR', '--phase', '0.65'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    assert.match(cliTextOut, /soulBoundary=UNKNOWN/);
    assert.match(cliTextOut, /12 roles · 10 rooms/);
    assert.match(cliTextOut, /MIRROR_NOT_SOUL/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const { stdout: offlineCliRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'omi', '--soul-ai', '--phase', '0.5', '--json'],
    { env: { ...process.env, OMEGA_API_URL: 'http://127.0.0.1:9' } },
  );
  const offlineCli = JSON.parse(offlineCliRaw);
  assert.equal(offlineCli.mode, 'omi-soul');
  assert.equal(offlineCli.source, 'LOCAL_CHECKOUT');
  assert.equal(offlineCli.omiSoul.soulBoundaryStatus, 'UNKNOWN');
  assert.equal(offlineCli.omiSoul.execution, 'NOT_EXECUTED');

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});
