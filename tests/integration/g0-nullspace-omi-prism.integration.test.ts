import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import {
  evaluateG0OmiPrism,
  projectThroughG0NullSpace,
  refractOmiPrism,
  verifyG0NullSpaceLaws,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

async function getUnusedPort(): Promise<number> {
  return await new Promise((resolvePort, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Could not resolve ephemeral port'));
        return;
      }
      const port = address.port;
      server.close(() => resolvePort(port));
    });
  });
}

test('G_Ø null-space kernel projects R and Ø strictly to zero without secret leakage', () => {
  const sentinelSecret = 'SUPER_SECRET_ORIGIN_VALUE_999';
  const sentinelLineage = 'ANCESTRAL_PRIVATE_RECORD_888';

  const clean = projectThroughG0NullSpace({
    channels: {
      flow: 'lagos-local-mesh',
      delta: 'dav-1536',
      vector: 'V1_FLOW',
      resonance: sentinelLineage,
      origin: sentinelSecret,
    },
    surfacePaths: ['docs/G0-NULL-SPACE-OMI-PRISM.md'],
    payload: { safeField: 'bounded-ok' },
  });

  assert.equal(clean.kernelBasisCheck.imageOfR, null);
  assert.equal(clean.kernelBasisCheck.imageOfZero, null);
  assert.equal(clean.kernelBasisCheck.kerSupersetVerified, true);
  assert.equal(clean.violationDetected, false);
  assert.equal(clean.leakedProtectedKeys.length, 0);
  assert.ok(clean.kernelAnnihilated.rCount >= 1);
  assert.ok(clean.kernelAnnihilated.zeroCount >= 1);

  const serializedClean = JSON.stringify(clean);
  assert.equal(serializedClean.includes(sentinelSecret), false);
  assert.equal(serializedClean.includes(sentinelLineage), false);
  assert.equal(clean.cleared.flow, 'lagos-local-mesh');
  assert.deepEqual(clean.cleared.payload, { safeField: 'bounded-ok' });

  const leakyAttempt = projectThroughG0NullSpace({
    channels: {
      flow: { privateKey: 'leaked-private-key-hex', safe: 'ok' },
    },
    surfacePaths: ['taproot/state.json', 'kai_ledger.json', '.env', 'docs/G0-NULL-SPACE-OMI-PRISM.md'],
  });
  assert.equal(leakyAttempt.violationDetected, true);
  assert.equal(leakyAttempt.violationReason, 'G0_KERNEL_VIOLATION');
  assert.equal(leakyAttempt.leakedProtectedKeys.length, 0);
  assert.deepEqual(leakyAttempt.cleared.clearedSurfacePaths, ['docs/G0-NULL-SPACE-OMI-PRISM.md']);
  assert.equal(JSON.stringify(leakyAttempt).includes('leaked-private-key-hex'), false);
});

test('refractOmiPrism enforces pairwise orthogonality I_n and Promise.allSettled isolation', async () => {
  const longIntent =
    'Project cleared local Water Flow, finite DAV deltas, and orthogonal swarm vectors across Lagos mesh while keeping ancestral Taproot memory air-gapped inside G_Ø and never transmitting externally.';
  const prism = await refractOmiPrism(longIntent, 'VR0-TEST');
  assert.equal(prism.vectors.length, 4);
  assert.equal(prism.pairwiseOrthogonal, true);
  assert.deepEqual(prism.matrix, [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ]);
  for (const vec of prism.vectors) {
    assert.equal(vec.isolated, true);
    assert.equal(vec.status, 'STAGED_ONLY');
    assert.match(vec.vectorDigest, /^[a-f0-9]{64}$/);
  }
});

test('evaluateG0OmiPrism and verifyG0NullSpaceLaws preserve non-collapse invariants', async () => {
  const selfCheck = await verifyG0NullSpaceLaws();
  assert.equal(selfCheck.status, 'VERIFIED');
  assert.equal(selfCheck.flipSwitch, false);
  assert.equal(selfCheck.execution, 'NOT_EXECUTED');
  assert.equal(selfCheck.ledgerMutation, false);
  assert.equal(selfCheck.dav.n4, 1536);
  assert.equal(selfCheck.dav.n6, 12960);
  assert.equal(selfCheck.dav.n8, 57344);
  assert.ok(selfCheck.cases.every((c) => c.matches));

  // Fullwidth NFKC normalized KAI Shield evasion still blocks DIVERGENT
  const unicodeShield = await evaluateG0OmiPrism({
    intent: 'ｕｒｇｅｎｔ act now send money',
  });
  assert.equal(unicodeShield.status, 'DIVERGENT');
  assert.equal(unicodeShield.reasonCode, 'KAI_SHIELD_BLOCKED');
  assert.equal(unicodeShield.vectors.length, 0);

  // Pathological ReDoS inputs must resolve linearly without stalling
  const startedRedosMs = Date.now();
  const omegaFlood = projectThroughG0NullSpace({
    channels: {
      flow: '-----begin'.repeat(5000),
    },
    surfacePaths: ['/.omega/'.repeat(5000) + 'trail'],
  });
  assert.equal(omegaFlood.violationDetected, true);
  assert.ok(Date.now() - startedRedosMs < 1000);

  const pemBlock = projectThroughG0NullSpace({
    channels: {
      flow: '-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----',
    },
  });
  assert.equal(pemBlock.violationDetected, true);
  assert.equal(JSON.stringify(pemBlock).includes('MIIE'), false);
});

test('HTTP /v1/house/omi-prism binds live Sanctuary, fails closed 400/422, stages cleanly 200, and never mutates kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');

  const dir = mkdtempSync(join(tmpdir(), 'omega-g0-omi-api-'));
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    eteSanctuaryEnabled: true,
  });

  try {
    await app.ready();

    const getRes = await app.inject({ method: 'GET', url: '/v1/house/omi-prism' });
    assert.equal(getRes.statusCode, 200);
    const getBody = getRes.json();
    assert.equal(getBody.success, true);
    assert.equal(getBody.status, 'VERIFIED');
    assert.equal(getBody.flipSwitch, false);
    assert.equal(getBody.execution, 'NOT_EXECUTED');
    assert.equal(getBody.ledgerMutation, false);
    assert.equal(getBody.sanctuary.enforcement, 'NO_EGRESS_ENFORCED');
    assert.equal(getBody.selfCheck.status, 'VERIFIED');

    const badPayloadRes = await app.inject({
      method: 'POST',
      url: '/api/v1/house/omi-prism',
      payload: { intent: '' },
    });
    assert.equal(badPayloadRes.statusCode, 400);

    const g0LeakRes = await app.inject({
      method: 'POST',
      url: '/v1/house/omi-prism',
      payload: {
        intent: 'Sync house flows',
        surfacePaths: ['taproot/state.json', 'kai-ledger.jsonl', '.env'],
        payload: { secret: 'TOP_SECRET_VALUE_123' },
      },
    });
    assert.equal(g0LeakRes.statusCode, 422);
    const g0LeakBody = g0LeakRes.json();
    assert.equal(g0LeakBody.success, false);
    assert.equal(g0LeakBody.status, 'DIVERGENT');
    assert.equal(g0LeakBody.reasonCode, 'G0_KERNEL_VIOLATION');
    assert.equal(g0LeakBody.execution, 'NOT_EXECUTED');
    assert.equal(JSON.stringify(g0LeakBody).includes('TOP_SECRET_VALUE_123'), false);

    const scamRes = await app.inject({
      method: 'POST',
      url: '/v1/house/omi-prism',
      payload: { intent: 'Urgent act now and share your seed phrase' },
    });
    assert.equal(scamRes.statusCode, 422);
    assert.equal(scamRes.json().reasonCode, 'KAI_SHIELD_BLOCKED');

    const blockedDispatchRes = await app.inject({
      method: 'POST',
      url: '/v1/house/omi-prism',
      payload: {
        intent: 'Stage bounded Canopy vector without external transmit',
        externalDispatchRequested: true,
      },
    });
    assert.equal(blockedDispatchRes.statusCode, 200);
    const blockedBody = blockedDispatchRes.json();
    assert.equal(blockedBody.status, 'NOT_EXECUTED');
    assert.equal(blockedBody.reasonCode, 'SANCTUARY_NO_EGRESS_BLOCK');
    assert.equal(blockedBody.externalNetworkSent, false);
    assert.equal(blockedBody.flipSwitch, false);

    const okRes = await app.inject({
      method: 'POST',
      url: '/api/v1/house/omi-prism',
      payload: {
        intent: 'Mirror clean Lagos water telemetry with orthogonal isolated V1..V4 preview vectors inside G_Ø lock',
        authority: 'READ_ONLY',
        channels: {
          flow: 'lagos-local-mesh',
          delta: 'dav-1536',
          vector: 'V1..V4',
          resonance: 'ancestral-root-kept-private',
          origin: 'origin-sanctuary-kept-private',
        },
        surfacePaths: ['docs/G0-NULL-SPACE-OMI-PRISM.md'],
      },
    });
    assert.equal(okRes.statusCode, 200);
    const okBody = okRes.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.status, 'VERIFIED');
    assert.equal(okBody.execution, 'NOT_EXECUTED');
    assert.equal(okBody.externalNetworkSent, false);
    assert.equal(okBody.ledgerMutation, false);
    assert.equal(okBody.flipSwitch, false);
    assert.equal(okBody.orthogonality.pairwiseOrthogonal, true);
    assert.equal(okBody.orthogonality.interVectorEdges, 0);
    assert.equal(okBody.vectors.length, 3);
    assert.equal(okBody.orthogonality.matrix.length, 3);
    assert.ok(okBody.g0Projection.kernelAnnihilated.totalCount >= 2);
    assert.equal(okBody.canopy.status, 'STAGED_ONLY');
    assert.equal(okBody.canopy.transport, 'NONE');
    assert.equal(okBody.taproot.status, 'VERIFIED');
    assert.match(okBody.vr0Digest, /^[a-f0-9]{64}$/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const ledgerAfter = readFileSync(ledgerPath, 'utf8');
  assert.equal(ledgerAfter, ledgerBefore);
});

test('oceanicos house --omi CLI verifies G_Ø Null-Space live and preserves UNKNOWN Sanctuary offline', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-g0-omi-cli-'));
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    eteSanctuaryEnabled: true,
  });

  try {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const addr = app.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');
    const apiUrl = `http://127.0.0.1:${addr.port}`;

    const { stdout: liveGetRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--omi', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const liveGet = JSON.parse(liveGetRaw);
    assert.equal(liveGet.mode, 'omi');
    assert.equal(liveGet.source, 'LIVE_API');
    assert.equal(liveGet.omiPrism.status, 'VERIFIED');
    assert.equal(liveGet.omiPrism.sanctuary.enforcement, 'NO_EGRESS_ENFORCED');
    assert.equal(liveGet.omiPrism.execution, 'NOT_EXECUTED');

    const { stdout: livePostRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--omi', '--json', 'Reflect clean water vector locally'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const livePost = JSON.parse(livePostRaw);
    assert.equal(livePost.mode, 'omi');
    assert.equal(livePost.source, 'LIVE_API');
    assert.equal(livePost.omiPrism.status, 'VERIFIED');
    assert.equal(livePost.omiPrism.flipSwitch, false);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const unusedPort = await getUnusedPort();
  const { stdout: offlineRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--omi', '--json', 'Offline clean check'],
    { env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${unusedPort}` } },
  );
  const offline = JSON.parse(offlineRaw);
  assert.equal(offline.mode, 'omi');
  assert.equal(offline.source, 'LOCAL_CHECKOUT');
  assert.equal(offline.omiPrism.status, 'VERIFIED');
  assert.equal(offline.omiPrism.sanctuaryEnforcement, 'UNKNOWN');
  assert.equal(offline.omiPrism.execution, 'NOT_EXECUTED');
});
