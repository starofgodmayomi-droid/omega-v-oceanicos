import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const probeScript = path.join(repoRoot, 'scripts', 'taproot-drop.mjs');

function listen() {
  return new Promise((resolve) => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end('{"ok":true}');
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

async function deadUrl() {
  const { server, url } = await listen();
  await close(server);
  return url;
}

function withTempCwd() {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'omega-taproot-drop-test-'));
  return {
    cwd,
    cleanup: () => rmSync(cwd, { recursive: true, force: true }),
  };
}

function probeEnv(urls) {
  return {
    TAPROOT_SPINE_URL: urls.spine,
    TAPROOT_WEB_URL: urls.web,
    TAPROOT_OLLAMA_URL: urls.ollama,
    TAPROOT_COMPANION_URL: urls.companion,
  };
}

async function runProbe(cwd, env, args = []) {
  const options = { cwd, env: { ...process.env, ...env } };
  try {
    const { stdout } = await execFileAsync(process.execPath, [probeScript, ...args], options);
    return { status: 0, report: JSON.parse(stdout) };
  } catch (error) {
    assert.equal(typeof error.code, 'number', `probe did not exit cleanly: ${error.message}`);
    return { status: error.code, report: JSON.parse(error.stdout) };
  }
}

test('all reachable targets report VERIFIED without writing a ledger', async () => {
  const { cwd, cleanup } = withTempCwd();
  const targets = await Promise.all([listen(), listen(), listen(), listen()]);
  try {
    const urls = {
      spine: targets[0].url,
      web: targets[1].url,
      ollama: targets[2].url,
      companion: targets[3].url,
    };
    const { status, report } = await runProbe(cwd, probeEnv(urls));
    assert.equal(status, 0);
    assert.equal(report.kind, 'taproot-drop');
    assert.equal(report.status, 'VERIFIED');
    assert.equal(report.execution, 'NOT_EXECUTED');
    assert.equal(report.committed, false);
    assert.deepEqual(
      report.probes.map((entry) => entry.name).sort(),
      ['companion', 'ollama', 'spine', 'web']
    );
    assert.ok(report.probes.every((entry) => entry.reachable === true));
    assert.equal(existsSync(path.join(cwd, 'kai-ledger.jsonl')), false);
  } finally {
    await Promise.all(targets.map(({ server }) => close(server)));
    cleanup();
  }
});

test('an unreachable spine reports UNKNOWN and exits non-zero', async () => {
  const { cwd, cleanup } = withTempCwd();
  const targets = await Promise.all([listen(), listen(), listen()]);
  try {
    const urls = {
      spine: await deadUrl(),
      web: targets[0].url,
      ollama: targets[1].url,
      companion: targets[2].url,
    };
    const { status, report } = await runProbe(cwd, probeEnv(urls));
    assert.equal(status, 1);
    assert.equal(report.status, 'UNKNOWN');
    assert.equal(report.execution, 'NOT_EXECUTED');
    assert.equal(report.committed, false);
    const spine = report.probes.find((entry) => entry.name === 'spine');
    assert.equal(spine.reachable, false);
    assert.equal(spine.error, 'UNREACHABLE');
    assert.equal(existsSync(path.join(cwd, 'kai-ledger.jsonl')), false);
  } finally {
    await Promise.all(targets.map(({ server }) => close(server)));
    cleanup();
  }
});

test('the spine decides the drop status; other targets are reported without gating it', async () => {
  const spine = await listen();
  const { cwd, cleanup } = withTempCwd();
  try {
    const urls = {
      spine: spine.url,
      web: await deadUrl(),
      ollama: await deadUrl(),
      companion: await deadUrl(),
    };
    const { status, report } = await runProbe(cwd, probeEnv(urls));
    assert.equal(status, 0);
    assert.equal(report.status, 'VERIFIED');
    assert.equal(report.probes.filter((entry) => entry.reachable).length, 1);
  } finally {
    await close(spine.server);
    cleanup();
  }
});

test('--commit appends one JSON receipt per run to kai-ledger.jsonl', async () => {
  const { cwd, cleanup } = withTempCwd();
  const targets = await Promise.all([listen(), listen(), listen(), listen()]);
  try {
    const urls = {
      spine: targets[0].url,
      web: targets[1].url,
      ollama: targets[2].url,
      companion: targets[3].url,
    };
    const first = await runProbe(cwd, probeEnv(urls), ['--commit']);
    assert.equal(first.status, 0);
    assert.equal(first.report.committed, true);
    assert.equal(first.report.ledgerPath, path.join(cwd, 'kai-ledger.jsonl'));

    const second = await runProbe(cwd, probeEnv(urls), ['--commit']);
    assert.equal(second.status, 0);

    const lines = readFileSync(path.join(cwd, 'kai-ledger.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 2);
    const receipt = JSON.parse(lines[0]);
    assert.equal(receipt.kind, 'taproot-drop');
    assert.equal(receipt.committed, true);
    assert.equal(receipt.execution, 'NOT_EXECUTED');
  } finally {
    await Promise.all(targets.map(({ server }) => close(server)));
    cleanup();
  }
});
