#!/usr/bin/env node
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const http = require('node:http');
const net = require('node:net');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const apiRoot = resolve(root, 'apps/api');
const requestedPort = Number(process.env.SMOKE_API_PORT || 0);
// Hermetic smoke only: never inherit or commit a reusable production signing secret.
const smokeSigningKey = randomBytes(32).toString('hex');
const sanitizeLogText = (value) => String(value ?? '').replace(/[\r\n\x00-\x1f\x7f]/g, ' ');
const streamErrorCode = (error) =>
  error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? error.code
    : 'STREAM_ERROR';

const reservePort = (preferred) => new Promise((resolvePort, rejectPort) => {
  const probe = net.createServer();
  probe.once('error', (error) => {
    if (error.code === 'EADDRINUSE' && preferred !== 0) {
      probe.close(() => reservePort(0).then(resolvePort, rejectPort));
      return;
    }
    rejectPort(error);
  });
  probe.listen({ host: '127.0.0.1', port: preferred }, () => {
    const address = probe.address();
    const port = address && typeof address !== 'string' ? address.port : 0;
    probe.close(() => resolvePort(port));
  });
});

const wait = (milliseconds) => new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));

(async () => {
  let api;
  let output = '';
  let port;
  const stop = (code) => {
    if (api && !api.killed) api.kill('SIGTERM');
    setTimeout(() => process.exit(code), 100);
  };
  try {
    port = await reservePort(requestedPort);
    api = spawn(process.execPath, ['dist/index.js'], {
      cwd: apiRoot,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(port),
        API_PORT: String(port),
        OMEGA_DB_PATH: ':memory:',
        OMEGA_AUTH_MODE: 'local',
        OMEGA_ALLOW_UNSIGNED_CYCLE: 'true',
        OMEGA_SIGNING_KEY: smokeSigningKey,
        OMEGA_PERSISTENCE: 'off',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    api.stdout.on('data', (chunk) => { output += chunk.toString(); });
    api.stderr.on('data', (chunk) => { output += chunk.toString(); });

    const request = (method, path, body) => new Promise((resolveRequest, rejectRequest) => {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: payload ? { 'content-type': 'application/json' } : {},
      }, (res) => {
        let response = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { response += chunk; });
        res.on('end', () => {
          try {
            resolveRequest({ status: res.statusCode, headers: res.headers, body: JSON.parse(response) });
          } catch {
            rejectRequest(new Error(`Invalid JSON from ${path}: ${response}`));
          }
        });
      });
      req.on('error', rejectRequest);
      if (payload) req.write(payload);
      req.end();
    });

    const waitForHealth = async () => {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        try {
          const health = await request('GET', '/health');
          if (health.status === 200) return health;
        } catch {
          // The compiled process may still be binding its reserved port.
        }
        await wait(250);
      }
      throw new Error(`API did not become healthy on port ${port}. Output:\n${output}`);
    };

    const openStream = () => new Promise((resolveStream, rejectStream) => {
      const req = http.request({ hostname: '127.0.0.1', port, path: '/v1/stream', method: 'GET' }, (res) => {
        if (res.statusCode !== 200 || !String(res.headers['content-type']).includes('text/event-stream')) {
          rejectStream(new Error(`SSE contract failed: HTTP ${res.statusCode}`));
          return;
        }
        let buffer = '';
        const events = [];
        const timer = setTimeout(() => {
          req.destroy();
          rejectStream(new Error(`Timed out waiting for SSE events: ${events.join(', ')}`));
        }, 3500);
        const finish = () => {
          if (events.includes('TIP') && events.includes('BLOCK_MINTED')) {
            clearTimeout(timer);
            req.destroy();
            resolveStream(events);
          }
        };
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          buffer += chunk;
          const frames = buffer.split('\n\n');
          buffer = frames.pop();
          for (const frame of frames) {
            const line = frame.split('\n').find((entry) => entry.startsWith('data: '));
            if (!line) continue;
            try {
              events.push(JSON.parse(line.slice(6)).event);
              finish();
            } catch {
              clearTimeout(timer);
              rejectStream(new Error('Invalid SSE frame payload'));
            }
          }
        });
        res.on('error', (error) => {
          clearTimeout(timer);
          rejectStream(new Error(`SSE response error: ${streamErrorCode(error)}`));
        });
      });
      req.on('error', (error) => {
        if (error?.code !== 'ECONNRESET') {
          rejectStream(new Error(`SSE request error: ${streamErrorCode(error)}`));
        }
      });
      req.end();
    });

    const health = await waitForHealth();
    if (health.body.status !== 'ok' || health.body.service !== 'omega-v-oceanicos-api') {
      throw new Error('Health contract did not report the expected API service');
    }
    const firstCycle = await request('POST', '/v1/cycle', {});
    if (firstCycle.status !== 200 || firstCycle.body.success !== true) {
      throw new Error(`Initial cycle failed with HTTP ${firstCycle.status}`);
    }
    const tip = await request('GET', '/v1/block/tip');
    if (tip.status !== 200 || tip.body.status !== 'ONLINE') {
      throw new Error(`Ledger tip contract failed with HTTP ${tip.status}`);
    }
    const body = await request('GET', '/v1/ecosystem/body');
    if (body.status !== 200 || body.body.success !== true || body.body.bodyVersion !== 'omega.fullstack.body.v1') {
      throw new Error(`Unified ecosystem body contract failed with HTTP ${body.status}`);
    }
    const expectedLayers = ['sensory', 'verification', 'memory', 'mesh', 'kernel', 'governance', 'interface'];
    if (!expectedLayers.every((layer) => body.body.layers?.[layer])) {
      throw new Error('Unified ecosystem body omitted one or more required layers');
    }
    if (body.body.expansion?.readOnly !== true || body.body.expansion?.bounded !== true || body.body.expansion?.appendOnly !== true) {
      throw new Error('Unified ecosystem body invariants were not preserved');
    }
    const mood = await request('GET', '/v1/mood');
    if (mood.status !== 200 || mood.body.status !== 'MAX GOOD-O') {
      throw new Error(`Mood contract failed with HTTP ${mood.status}`);
    }
    const continuumAudit = await request('GET', '/v1/continuum/audit');
    if (
      continuumAudit.status !== 200 ||
      continuumAudit.body.status !== 'VERIFIED' ||
      continuumAudit.body.wholeConversationSynthesis?.unifiedMeaning?.observedSurfaces?.allPresent !== true ||
      continuumAudit.body.wholeConversationSynthesis?.davInvariants?.n4 !== 1536
    ) {
      throw new Error(`Continuum audit contract failed with HTTP ${continuumAudit.status}`);
    }
    const taprootState = await request('GET', '/v1/taproot/state');
    if (
      taprootState.status !== 200 ||
      taprootState.body.status !== 'VERIFIED' ||
      taprootState.body.state_hash_verified !== true ||
      taprootState.body.recomputed_hash !== taprootState.body.state_hash ||
      taprootState.body.kernel !== '🌊ΔVRØ_Ω∞v' ||
      taprootState.body.bus?.mode !== 'SYNC' ||
      taprootState.body.bus?.peer !== 'STAROFGODMAYOMI-DROID' ||
      taprootState.body.execution !== 'NOT_EXECUTED' ||
      taprootState.body.ledgerMutation !== false
    ) {
      throw new Error(`Taproot handoff state contract failed with HTTP ${taprootState.status}`);
    }
    const taprootCentFlow = await request('GET', '/api/v1/taproot/cent-flow');
    if (
      taprootCentFlow.status !== 200 ||
      taprootCentFlow.body.status !== 'VERIFIED' ||
      taprootCentFlow.body.fileState !== 'OBSERVED' ||
      taprootCentFlow.body.handoff?.status !== 'VERIFIED' ||
      taprootCentFlow.body.execution !== 'NOT_EXECUTED' ||
      taprootCentFlow.body.ledgerMutation !== false ||
      taprootCentFlow.body.orderExecution !== 'NOT_EXECUTED'
    ) {
      throw new Error(`Taproot cent-flow route contract failed with HTTP ${taprootCentFlow.status}`);
    }
    const streamEvents = openStream();
    await wait(150);
    const secondCycle = await request('POST', '/v1/cycle', {});
    if (secondCycle.status !== 200 || secondCycle.body.success !== true) {
      throw new Error(`Streaming cycle failed with HTTP ${secondCycle.status}`);
    }
    const events = await streamEvents;
    console.log(JSON.stringify({
      health: health.body.status,
      ledger: tip.body.status,
      mood: mood.body.status,
      ecosystemBody: { version: body.body.bodyVersion, status: body.body.status, layers: expectedLayers },
      continuumAudit: {
        status: continuumAudit.body.status,
        surfaces: continuumAudit.body.wholeConversationSynthesis.unifiedMeaning.observedSurfaces,
        runtimeGates: continuumAudit.body.wholeConversationSynthesis.unifiedMeaning.runtimeGates,
      },
      taproot: {
        state: taprootState.body.status,
        centFlow: taprootCentFlow.body.status,
        activeVector: taprootState.body.active_vector,
        execution: taprootState.body.execution,
        ledgerMutation: taprootState.body.ledgerMutation,
      },
      telemetry: { endpoint: '/v1/stream', events },
      verified: true,
    }, null, 2));
    stop(0);
  } catch (error) {
    console.error(sanitizeLogText(error instanceof Error ? error.message : error));
    console.error(sanitizeLogText(output));
    stop(1);
  }
  api?.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`API exited with code ${Number(code)}. ${sanitizeLogText(output)}`);
      process.exitCode = 1;
    }
  });
})();
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));
