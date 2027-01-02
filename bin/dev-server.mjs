#!/usr/bin/env node
/**
 * Ω∞v Oceanicos — Concurrent Dev Server Orchestrator
 *
 * Default (`pnpm dev`): starts the Fastify API (:5000) and Vite Web dev server (:3000).
 * Full House (`pnpm dev:house` / `--all`): also launches Python Companion (:8088) when Python
 * is present, Project Belville (:3001) when built, and probes local Ollama (:11434).
 *
 * Extra flags:
 * - `--detach`: spawn background OS processes (survives closing this terminal) and exit after readiness check
 * - `--status`: report HTTP status for :3000, :3001, :5000, :8088, :11434 without mutating processes
 * - `--stop`: terminate detached House PIDs recorded in logs/house-pids.json
 */
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fullHouseMode = process.argv.includes('--all') || process.env.OMEGA_HOUSE_ALL === 'true';
const detachMode = process.argv.includes('--detach');
const statusMode = process.argv.includes('--status');
const stopMode = process.argv.includes('--stop');
const pidsFile = path.join(root, 'logs', 'house-pids.json');

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
  dim: '\x1b[2m',
};

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const children = [];

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolvePort) => {
    const socket = net.createConnection({ port, host });
    const done = (listening) => {
      socket.removeAllListeners();
      try {
        socket.destroy();
      } catch {
        // Ignore cleanup errors
      }
      resolvePort(listening);
    };
    socket.setTimeout(600);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function probeHttpReady(url) {
  try {
    const res = await fetch(url, {
      headers: { accept: 'text/html,application/json,*/*' },
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForUrl(url, attempts = 30) {
  for (let i = 0; i < attempts; i += 1) {
    if (await probeHttpReady(url)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function spawnDetachedService(label, color, command, args, cwd, extraEnv = {}, useShell = false) {
  const logsDir = path.join(root, 'logs');
  mkdirSync(logsDir, { recursive: true });
  const slug = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const outFd = openSync(path.join(logsDir, `house-${slug}.log`), 'a');
  const errFd = openSync(path.join(logsDir, `house-${slug}.err.log`), 'a');
  try {
    const child = spawn(command, args, {
      cwd,
      shell: useShell,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', outFd, errFd],
      env: { ...process.env, FORCE_COLOR: '0', ...extraEnv },
    });
    child.unref();
    console.log(`${color}[${label}]${ANSI.reset} Detached PID ${child.pid} -> logs/house-${slug}.log`);
    return child.pid;
  } finally {
    closeSync(outFd);
    closeSync(errFd);
  }
}

function spawnProcess(label, color, command, args, cwd, extraEnv = {}, useShell = false) {
  const prefix = `${color}[${label}]${ANSI.reset}`;
  const child = spawn(command, args, {
    cwd,
    shell: useShell,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1', ...extraEnv },
  });

  child.stdout.on('data', (data) => {
    const lines = data.toString().split('\n').filter(Boolean);
    for (const line of lines) {
      console.log(`${prefix} ${line}`);
    }
  });

  child.stderr.on('data', (data) => {
    const lines = data.toString().split('\n').filter(Boolean);
    for (const line of lines) {
      console.error(`${prefix} ${ANSI.dim}${line}${ANSI.reset}`);
    }
  });

  child.on('exit', (code) => {
    console.log(`${prefix} Process exited with code ${code}`);
  });

  children.push(child);
  return child;
}

function detectPythonExecutable() {
  const venvPython =
    process.platform === 'win32'
      ? path.join(root, '.venv', 'Scripts', 'python.exe')
      : path.join(root, '.venv', 'bin', 'python');
  const candidates = [...(existsSync(venvPython) ? [venvPython] : []), 'python', 'python3'];
  for (const candidate of candidates) {
    const res = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (res.status === 0) return candidate;
  }
  return null;
}

function nvidiaAvailable() {
  if (process.platform === 'win32') {
    const res = spawnSync('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], { stdio: 'ignore' });
    return res.status === 0;
  }
  const res = spawnSync('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], { stdio: 'ignore' });
  return res.status === 0;
}

function localBrainEnv() {
  const gpuAvailable = nvidiaAvailable();
  return {
    OLLAMA_FLASH_ATTENTION: '1',
    OLLAMA_KEEP_ALIVE: process.env.OLLAMA_KEEP_ALIVE || '30m',
    OLLAMA_HOST: process.env.OLLAMA_HOST || '127.0.0.1:11434',
    ...(gpuAvailable
      ? { CUDA_VISIBLE_DEVICES: process.env.CUDA_VISIBLE_DEVICES || '0', NVIDIA_VISIBLE_DEVICES: 'all' }
      : {}),
  };
}

const runtimeDbPath = path.join(root, 'logs', 'oceanicos.db');

function detectOllamaExecutable() {
  if (process.platform === 'win32') {
    const localAppOllama = path.join(
      process.env.LOCALAPPDATA || '',
      'Programs',
      'Ollama',
      'ollama.exe',
    );
    if (localAppOllama && existsSync(localAppOllama)) return localAppOllama;
    return 'ollama.exe';
  }
  return 'ollama';
}

const houseApiEnv = {
  OMEGA_DB_PATH: process.env.OMEGA_DB_PATH || runtimeDbPath,
  ...(fullHouseMode
    ? {
        NODE_ENV: process.env.NODE_ENV || 'development',
        PORT: process.env.PORT || '5000',
        API_PORT: process.env.API_PORT || '5000',
        OMEGA_AUTH_MODE: process.env.OMEGA_AUTH_MODE || 'local',
        OMEGA_ALLOW_UNSIGNED_CYCLE: process.env.OMEGA_ALLOW_UNSIGNED_CYCLE || 'true',
        OMEGA_LLM_PROVIDER: process.env.OMEGA_LLM_PROVIDER || 'ollama',
        OMEGA_LLM_BASE_URL: process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1',
        OMEGA_LLM_MODEL: process.env.OMEGA_LLM_MODEL || 'qwen2.5:0.5b',
      }
    : {}),
};

async function printHouseStatus() {
  const checks = await Promise.all([
    probeHttpReady('http://127.0.0.1:3000/'),
    probeHttpReady('http://127.0.0.1:3001/'),
    probeHttpReady('http://127.0.0.1:5000/health'),
    probeHttpReady('http://127.0.0.1:8088/health'),
    probeHttpReady('http://127.0.0.1:11434/api/tags'),
  ]);
  const summary = {
    web3000: checks[0],
    belville3001: checks[1],
    api5000: checks[2],
    companion8088: checks[3],
    ollama11434: checks[4],
    nvidiaAvailable: nvidiaAvailable(),
    activeCount: checks.filter(Boolean).length,
    totalPorts: checks.length,
  };
  console.log(JSON.stringify(summary, null, 2));
}

function stopDetachedHouse() {
  if (!existsSync(pidsFile)) {
    console.log('No detached house PID file found at logs/house-pids.json.');
    return;
  }
  const saved = JSON.parse(readFileSync(pidsFile, 'utf8'));
  const entries = Array.isArray(saved?.pids) ? saved.pids : [];
  for (const item of entries) {
    if (!item || typeof item.pid !== 'number') continue;
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(item.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        process.kill(-item.pid, 'SIGTERM');
      }
      console.log(`Stopped ${item.label} (PID ${item.pid})`);
    } catch {
      // Ignore already exited process
    }
  }
  rmSync(pidsFile, { force: true });
}

async function run() {
  if (statusMode) {
    await printHouseStatus();
    return;
  }
  if (stopMode) {
    stopDetachedHouse();
    return;
  }

  console.log(`
${ANSI.cyan}${ANSI.bold}╔══════════════════════════════════════════════════════════════╗
║     Ω∞v OCEANICOS DEV SERVER — CONCURRENT ORCHESTRATOR      ║
╚══════════════════════════════════════════════════════════════╝${ANSI.reset}
`);

  const spawnTarget = detachMode ? spawnDetachedService : spawnProcess;
  const detachedPids = [];
  if (fullHouseMode) {
    const ollamaAlreadyUp = await isPortListening(11434);
    if (ollamaAlreadyUp) {
      console.log(`${ANSI.green}▸ Ollama Brain on http://127.0.0.1:11434 already active${ANSI.reset}`);
    } else {
      console.log(`${ANSI.green}▸ Starting Ollama Brain on http://127.0.0.1:11434${ANSI.reset}`);
      const ollamaCommand = detectOllamaExecutable();
      const pid = spawnTarget(
        '11434',
        ANSI.green,
        ollamaCommand,
        ['serve'],
        root,
        localBrainEnv(),
        false,
      );
      if (detachMode && typeof pid === 'number') detachedPids.push({ label: 'ollama-11434', port: 11434, pid });
      await waitForUrl('http://127.0.0.1:11434/api/tags', 30);
    }
  }
  const apiAlreadyUp = detachMode ? await isPortListening(5000) : false;
  const webAlreadyUp = detachMode ? await isPortListening(3000) : false;

  if (apiAlreadyUp) {
    console.log(`${ANSI.green}▸ Fastify API server on http://localhost:5000 already active${ANSI.reset}`);
  } else {
    console.log(`${ANSI.green}▸ Starting API server on http://localhost:5000${ANSI.reset}`);
    mkdirSync(path.dirname(runtimeDbPath), { recursive: true });
    const pid = spawnTarget(
      'API ',
      ANSI.green,
      process.execPath,
      ['apps/api/dist/index.js'],
      root,
      houseApiEnv,
      false,
    );
    if (detachMode && typeof pid === 'number') detachedPids.push({ label: 'api-5000', port: 5000, pid });
  }

  if (webAlreadyUp) {
    console.log(`${ANSI.magenta}▸ Web dev server on http://localhost:3000 already active${ANSI.reset}`);
  } else {
    console.log(`${ANSI.magenta}▸ Starting Web dev server on http://localhost:3000 (/?presence=1 · /?browser=1)${ANSI.reset}`);
    const viteEntry = path.join(root, 'apps', 'web', 'node_modules', 'vite', 'bin', 'vite.js');
    const webArgs = existsSync(viteEntry)
      ? [viteEntry, '--port', '3000', '--host']
      : null;
    const pid = webArgs
      ? spawnTarget('WEB ', ANSI.magenta, process.execPath, webArgs, path.join(root, 'apps', 'web'), {}, false)
      : spawnTarget('WEB ', ANSI.magenta, pnpm, ['--filter', 'web', 'run', 'dev'], root, {}, process.platform === 'win32');
    if (detachMode && typeof pid === 'number') detachedPids.push({ label: 'web-3000', port: 3000, pid });
  }

  if (fullHouseMode) {
    const companionAlreadyUp = detachMode ? await isPortListening(8088) : false;
    const pythonBin = detectPythonExecutable();
    const companionScript = path.join(root, 'companion', 'python', 'main.py');
    if (companionAlreadyUp) {
      console.log(`${ANSI.cyan}▸ Python DAV Companion on http://127.0.0.1:8088 already active${ANSI.reset}`);
    } else if (pythonBin && existsSync(companionScript)) {
      console.log(`${ANSI.cyan}▸ Starting Python Voice & DAV Companion on http://127.0.0.1:8088 (${pythonBin})${ANSI.reset}`);
      const pid = spawnTarget('8088', ANSI.cyan, pythonBin, [companionScript], root, { PORT: '8088' }, false);
      if (detachMode && typeof pid === 'number') detachedPids.push({ label: 'companion-8088', port: 8088, pid });
    } else {
      console.log(`${ANSI.yellow}▸ Companion :8088 skipped (python executable not found; Web Audio fallback remains active)${ANSI.reset}`);
    }

    const belvilleAlreadyUp = detachMode ? await isPortListening(3001) : false;
    const belvilleDir = path.join(root, 'project-belville');
    const belvilleBuildId = path.join(belvilleDir, '.next', 'BUILD_ID');
    const belvilleNextEntry = path.join(belvilleDir, 'node_modules', 'next', 'dist', 'bin', 'next');
    const belvilleNextBin = path.join(
      belvilleDir,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'next.cmd' : 'next',
    );
    if (belvilleAlreadyUp) {
      console.log(`${ANSI.blue}▸ Project Belville on http://127.0.0.1:3001 already active${ANSI.reset}`);
    } else if (existsSync(belvilleBuildId)) {
      console.log(`${ANSI.blue}▸ Starting Project Belville on http://127.0.0.1:3001${ANSI.reset}`);
      let pid;
      if (existsSync(belvilleNextEntry)) {
        pid = spawnTarget(
          '3001',
          ANSI.blue,
          process.execPath,
          [belvilleNextEntry, 'start', '-H', '127.0.0.1', '-p', '3001'],
          belvilleDir,
          {},
          false,
        );
      } else if (existsSync(belvilleNextBin)) {
        pid = spawnTarget(
          '3001',
          ANSI.blue,
          `node_modules/.bin/${process.platform === 'win32' ? 'next.cmd' : 'next'}`,
          ['start', '-H', '127.0.0.1', '-p', '3001'],
          belvilleDir,
          {},
          process.platform === 'win32',
        );
      } else {
        pid = spawnTarget(
          '3001',
          ANSI.blue,
          pnpm,
          ['exec', 'next', 'start', '-H', '127.0.0.1', '-p', '3001'],
          belvilleDir,
          {},
          process.platform === 'win32',
        );
      }
      if (detachMode && typeof pid === 'number') detachedPids.push({ label: 'belville-3001', port: 3001, pid });
    } else {
      console.log(`${ANSI.yellow}▸ Project Belville :3001 skipped (build with pnpm --filter project-belville build)${ANSI.reset}`);
    }

    const llmBase = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');
    try {
      const res = await fetch(`${llmBase}/api/tags`, { signal: AbortSignal.timeout(1200) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const tags = await res.json();
      const names = Array.isArray(tags?.models) ? tags.models.map((m) => m?.name).filter(Boolean).join(', ') : '';
      console.log(`${ANSI.green}▸ Ollama :11434 ONLINE${names ? ` (${names})` : ''}${ANSI.reset}`);
    } catch {
      console.log(`${ANSI.yellow}▸ Ollama :11434 OFFLINE (deterministic House Intelligence active)${ANSI.reset}`);
    }
  }

  if (detachMode) {
    mkdirSync(path.dirname(pidsFile), { recursive: true });
    writeFileSync(
      pidsFile,
      JSON.stringify({ startedAt: new Date().toISOString(), root, pids: detachedPids }, null, 2),
      'utf8',
    );
    const [apiOk, webOk, compOk, belOk] = await Promise.all([
      waitForUrl('http://127.0.0.1:5000/health'),
      waitForUrl('http://127.0.0.1:3000/'),
      fullHouseMode ? waitForUrl('http://127.0.0.1:8088/health') : Promise.resolve(false),
      fullHouseMode ? waitForUrl('http://127.0.0.1:3001/') : Promise.resolve(false),
    ]);
    console.log(
      `\n▸ Detached readiness: API(:5000)=${apiOk} · Web(:3000)=${webOk} · Companion(:8088)=${compOk} · Belville(:3001)=${belOk}`,
    );
    if (!apiOk || !webOk) {
      process.exitCode = 1;
    }
    return;
  }

  console.log(`${ANSI.dim}Press Ctrl+C to stop running servers.${ANSI.reset}\n`);
}

function shutdown() {
  if (detachMode || statusMode || stopMode) return;
  console.log(`\n${ANSI.yellow}Shutting down House servers...${ANSI.reset}`);
  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // Ignore already exited children
    }
  }
  setTimeout(() => process.exit(0), 1500);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
