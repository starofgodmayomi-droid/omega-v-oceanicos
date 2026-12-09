#!/usr/bin/env node
/**
 * Ω∞v Oceanicos — Concurrent Dev Server Orchestrator
 *
 * Default (`pnpm dev`): starts the Fastify API (:5000) and Vite Web dev server (:3000).
 * Full House (`pnpm dev:house` / `--all`): also launches Python Companion (:8088) when Python
 * is present, Project Belville (:3001) when built, and probes local Ollama (:11434).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

export function houseBootPlan(repoRoot, options = {}) {
  const exists = options.exists ?? existsSync;
  const apiDist = path.join(repoRoot, 'apps', 'api', 'dist', 'index.js');
  return {
    apiDist,
    needsApiBuild: !exists(apiDist),
    fullHouse: Boolean(options.fullHouse),
    execution: 'NOT_EXECUTED',
  };
}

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
  for (const candidate of ['python', 'python3']) {
    const res = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (res.status === 0) return candidate;
  }
  return null;
}

const houseApiEnv = (fullHouseMode) =>
  fullHouseMode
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
    : {};

function ensureApiDist(plan) {
  if (!plan.needsApiBuild) return 0;
  console.log(`${ANSI.yellow}▸ API dist missing. Building @oceanicos api before :5000 starts.${ANSI.reset}`);
  const built = spawnSync(pnpm, ['--filter', 'api...', 'run', 'build'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  return built.status ?? 1;
}

function startHouse(fullHouseMode) {
  console.log(`
${ANSI.cyan}${ANSI.bold}╔══════════════════════════════════════════════════════════════╗
║     Ω∞v OCEANICOS DEV SERVER — CONCURRENT ORCHESTRATOR      ║
╚══════════════════════════════════════════════════════════════╝${ANSI.reset}
`);

  const plan = houseBootPlan(root, { fullHouse: fullHouseMode });
  if (process.argv.includes('--dry-run')) {
    console.log(JSON.stringify({ ...plan, apiDist: path.relative(root, plan.apiDist) }));
    return;
  }
  const buildStatus = ensureApiDist(plan);
  if (buildStatus !== 0) {
    console.error(`${ANSI.yellow}▸ API build failed (${buildStatus}). :5000 was not started.${ANSI.reset}`);
    process.exit(buildStatus);
  }

  console.log(`${ANSI.green}▸ Starting API server on http://localhost:5000${ANSI.reset}`);
  console.log(`${ANSI.magenta}▸ Starting Web dev server on http://localhost:3000 (/?presence=1 · /?browser=1)${ANSI.reset}`);

  spawnProcess('API ', ANSI.green, pnpm, ['--filter', 'api', 'run', 'start'], root, houseApiEnv(fullHouseMode), process.platform === 'win32');
  spawnProcess('WEB ', ANSI.magenta, pnpm, ['--filter', 'web', 'run', 'dev'], root, {}, process.platform === 'win32');

  if (fullHouseMode) {
    const pythonBin = detectPythonExecutable();
    const companionScript = path.join(root, 'companion', 'python', 'main.py');
    if (pythonBin && existsSync(companionScript)) {
      console.log(`${ANSI.cyan}▸ Starting Python Voice & DAV Companion on http://127.0.0.1:8088${ANSI.reset}`);
      spawnProcess('8088', ANSI.cyan, pythonBin, [companionScript], root, { PORT: '8088' }, false);
    } else {
      console.log(`${ANSI.yellow}▸ Companion :8088 skipped (python executable not found; Web Audio fallback remains active)${ANSI.reset}`);
    }

    const belvilleDir = path.join(root, 'project-belville');
    const belvilleBuildId = path.join(belvilleDir, '.next', 'BUILD_ID');
    if (existsSync(belvilleBuildId)) {
      console.log(`${ANSI.blue}▸ Starting Project Belville on http://127.0.0.1:3001${ANSI.reset}`);
      spawnProcess(
        '3001',
        ANSI.blue,
        pnpm,
        ['exec', 'next', 'start', '-H', '127.0.0.1', '-p', '3001'],
        belvilleDir,
        {},
        process.platform === 'win32',
      );
    } else {
      console.log(`${ANSI.yellow}▸ Project Belville :3001 skipped (build with pnpm --filter project-belville build)${ANSI.reset}`);
    }

    const llmBase = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');
    fetch(`${llmBase}/api/tags`, { signal: AbortSignal.timeout(1200) })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const tags = await res.json();
        const names = Array.isArray(tags?.models) ? tags.models.map((m) => m?.name).filter(Boolean).join(', ') : '';
        console.log(`${ANSI.green}▸ Ollama :11434 ONLINE${names ? ` (${names})` : ''}${ANSI.reset}`);
      })
      .catch(() => {
        console.log(`${ANSI.yellow}▸ Ollama :11434 OFFLINE (deterministic House Intelligence active)${ANSI.reset}`);
      });
  }

  console.log(`${ANSI.dim}Press Ctrl+C to stop running servers.${ANSI.reset}\n`);

  function shutdown() {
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
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  startHouse(process.argv.includes('--all') || process.env.OMEGA_HOUSE_ALL === 'true');
}
