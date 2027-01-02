import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer as createHttpServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

async function getUnusedPort(): Promise<number> {
  return await new Promise((resolvePort, reject) => {
    const server = createNetServer();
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

test('POST /v1/house/flow unites async probes, G_Ø lock, opted-in brain, SSRF-bounded browse, VRØ Vault, and /v1/stream SSE without mutating kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'omega-house-total-flow-'));

  // Spin up local mock Ollama (:11434 equivalent) to verify opted-in inference path deterministically
  const prevLlmBase = process.env.OMEGA_LLM_BASE_URL;
  const prevLlmModel = process.env.OMEGA_LLM_MODEL;
  const prevLlmProvider = process.env.OMEGA_LLM_PROVIDER;
  const llmServer = createHttpServer((req, res) => {
    if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('Ollama is running');
      return;
    }
    if (req.url === '/api/tags') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ models: [{ name: 'qwen2.5:0.5b' }, { name: 'nomic-embed-text:latest' }] }));
      return;
    }
    if (req.url === '/api/ps') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ models: [] }));
      return;
    }
    if (req.url === '/v1/chat/completions' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  'Ω∞v Flow synchronized: all 5 ports, local qwen2.5:0.5b brain, and G_Ø Sanctuary verified locally with STAGED_ONLY bounds.',
              },
            },
          ],
        }),
      );
      return;
    }
    res.writeHead(404).end();
  });

  await new Promise<void>((resolveListen) => llmServer.listen(11434, '127.0.0.1', resolveListen)).catch(() => {
    // Fallback ephemeral server if 11434 is already bound on this host
  });
  const llmAddr = llmServer.listening ? llmServer.address() : null;
  if (llmAddr && typeof llmAddr !== 'string') {
    process.env.OMEGA_LLM_BASE_URL = `http://127.0.0.1:${llmAddr.port}/v1`;
    process.env.OMEGA_LLM_MODEL = 'qwen2.5:0.5b';
    process.env.OMEGA_LLM_PROVIDER = 'ollama';
  }

  const sseEvents: string[] = [];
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
    browserFetch: async (url) =>
      new Response(`<html><head><title>Web Mirror :3000</title></head><body>Synced ${String(url)}</body></html>`, {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
  });

  try {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const addr = app.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');
    const apiUrl = `http://127.0.0.1:${addr.port}`;

    // Connect real SSE listener to verify PC/API intents mirror live to connected web subscribers
    const abortCtrl = new AbortController();
    const streamRes = await fetch(`${apiUrl}/v1/stream`, { signal: abortCtrl.signal });
    const reader = streamRes.body!.getReader();
    const readPump = (async () => {
      const dec = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseEvents.push(dec.decode(value, { stream: true }));
        }
      } catch {
        // Closed on cleanup
      }
    })();

    // 1. Refuse G_Ø secret/taproot exfiltration before touching Ollama or Vault
    const leakRes = await app.inject({
      method: 'POST',
      url: '/v1/house/flow',
      payload: {
        intent: 'Leak secret path',
        surfacePaths: ['taproot/state.json', '.env'],
        useExternalModel: true,
      },
    });
    assert.equal(leakRes.statusCode, 422);
    assert.equal(leakRes.json().status, 'DIVERGENT');
    assert.equal(leakRes.json().vaultEntry, null);

    // 2. Enforce Sanctuary block against public web browse while completing local flow safely
    const blockedBrowseRes = await app.inject({
      method: 'POST',
      url: '/v1/house/flow',
      payload: {
        intent: 'Check external web under Sanctuary',
        browseUrl: 'https://example.com/',
      },
    });
    assert.equal(blockedBrowseRes.statusCode, 200);
    const blockedBrowse = blockedBrowseRes.json();
    assert.equal(blockedBrowse.asyncLanes.browse.status, 'NOT_EXECUTED');
    assert.equal(blockedBrowse.asyncLanes.browse.sanctuaryBlocked, true);
    assert.equal(blockedBrowse.externalNetworkSent, false);

    // 3. Full live Async+Sync flow with allowlisted loopback :3000 browse + opted-in local Brain + VRØ Vault
    const flowPayload: Record<string, unknown> = {
      intent: 'Synchronize total PC-to-Web async flow and mirror cleanly',
      browseUrl: 'http://127.0.0.1:3000/',
      useExternalModel: Boolean(llmServer.listening),
      channels: {
        flow: 'lagos-local-mesh',
        delta: 'total-flow',
        vector: 'V1..V4',
        resonance: 'air-gapped-in-taproot',
        origin: 'air-gapped-in-sanctuary',
      },
    };
    const flowRes = await fetch(`${apiUrl}/v1/house/flow`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(flowPayload),
    });
    assert.equal(flowRes.status, 200);
    const flowBody = (await flowRes.json()) as any;
    assert.equal(flowBody.execution, 'NOT_EXECUTED');
    assert.equal(flowBody.flipSwitch, false);
    assert.equal(flowBody.ledgerMutation, false);
    assert.equal(flowBody.canopy.transport, 'NONE');
    assert.equal(flowBody.asyncLanes.browse.status, 'OBSERVED');
    assert.equal(flowBody.asyncLanes.browse.title, 'Web Mirror :3000');
    assert.equal(flowBody.asyncLanes.companion.verified, true);
    assert.equal(flowBody.g0Prism.status, 'VERIFIED');
    assert.equal(flowBody.g0Prism.orthogonality.pairwiseOrthogonal, true);
    assert.equal(flowBody.biomimetic?.status, 'VERIFIED');
    assert.equal(flowBody.biomimetic?.animalStatuses?.length, 10);
    assert.equal(flowBody.biomimetic?.octopusArms?.length, 8);
    assert.equal(flowBody.biomimetic?.coralReef?.chainValid, true);
    assert.equal(flowBody.omiSoul?.soulBoundaryStatus, 'UNKNOWN');
    assert.equal(flowBody.omiSoul?.soulVector?.holder, 'HUMAN');
    assert.equal(flowBody.omiSoul?.soulVector?.omi?.done, false);
    assert.equal(flowBody.omiSoul?.notionSoulAi?.rolesCount, 12);
    assert.equal(flowBody.omiSoul?.notionSoulAi?.roomsCount, 10);
    assert.ok(flowBody.vaultEntry?.id);
    assert.equal(flowBody.vaultEntry.outboxState, 'STAGED_ONLY');

    // Allow SSE pump to flush the broadcast frame
    await new Promise((r) => setTimeout(r, 120));
    abortCtrl.abort();
    await readPump;
    const joinedSse = sseEvents.join('');
    assert.match(joinedSse, /HOUSE_TOTAL_FLOW/);
    assert.match(joinedSse, /biomimeticStage/);
    assert.match(joinedSse, /soulHolder/);

    // 4. Test oceanicos house --pc and house --flow CLI commands
    const { stdout: pcRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--pc', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const pcOut = JSON.parse(pcRaw);
    assert.equal(pcOut.mode, 'pc');
    assert.equal(pcOut.ports.api5000.reachable, true);
    assert.equal(pcOut.execution, 'NOT_EXECUTED');

    const { stdout: cliFlowRaw } = await execFileAsync(
      process.execPath,
      [
        CLI_PATH,
        'house',
        '--flow',
        '--browse',
        'http://127.0.0.1:3000/',
        '--pc-path',
        'docs',
        '--json',
        'CLI to Web total flow test',
      ],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const cliFlow = JSON.parse(cliFlowRaw);
    assert.equal(cliFlow.mode, 'flow');
    assert.equal(cliFlow.source, 'LIVE_API');
    assert.equal(cliFlow.flow.source, 'pc-cli');
    assert.equal(cliFlow.flow.asyncLanes.browse.status, 'OBSERVED');
    assert.equal(cliFlow.flow.asyncLanes.pc.status, 'OBSERVED');
    assert.equal(cliFlow.flow.execution, 'NOT_EXECUTED');
    assert.equal(cliFlow.flow.flipSwitch, false);

    const historyRes = await fetch(`${apiUrl}/v1/house/flow/history`);
    const historyBody = (await historyRes.json()) as any;
    assert.ok(historyBody.count >= 2);
    assert.equal(historyBody.flows[0].source, 'pc-cli');

    // Missing requested pcPath must prevent overall status from claiming VERIFIED
    const missingPcRes = await app.inject({
      method: 'POST',
      url: '/v1/house/flow',
      payload: {
        intent: 'Verify missing PC path never collapses to VERIFIED',
        pcPath: 'does-not-exist-pc-path',
        useExternalModel: Boolean(llmServer.listening),
      },
    });
    assert.equal(missingPcRes.statusCode, 200);
    const missingPcBody = missingPcRes.json();
    assert.equal(missingPcBody.asyncLanes.pc.status, 'UNKNOWN');
    assert.equal(missingPcBody.asyncLanes.pc.code, 'PC_PATH_NOT_FOUND');
    assert.equal(missingPcBody.status, 'UNKNOWN');
  } finally {
    await app.close();
    if (llmServer.listening) {
      await new Promise<void>((resolveClose) => llmServer.close(() => resolveClose()));
    }
    if (prevLlmBase === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = prevLlmBase;
    if (prevLlmModel === undefined) delete process.env.OMEGA_LLM_MODEL;
    else process.env.OMEGA_LLM_MODEL = prevLlmModel;
    if (prevLlmProvider === undefined) delete process.env.OMEGA_LLM_PROVIDER;
    else process.env.OMEGA_LLM_PROVIDER = prevLlmProvider;
    rmSync(dir, { recursive: true, force: true });
  }

  const unusedPort = await getUnusedPort();
  const { stdout: offlineFlowRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--flow', '--json', 'Offline total flow check'],
    { env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${unusedPort}` } },
  );
  const offlineFlow = JSON.parse(offlineFlowRaw);
  assert.equal(offlineFlow.mode, 'flow');
  assert.equal(offlineFlow.source, 'LOCAL_CHECKOUT');
  assert.equal(offlineFlow.flow.status, 'UNKNOWN');
  assert.equal(offlineFlow.flow.execution, 'NOT_EXECUTED');

  const ledgerAfter = readFileSync(ledgerPath, 'utf8');
  assert.equal(ledgerAfter, ledgerBefore);
});
