#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PC_INSTALL_CONTRACT = 'omega.pc-install.v1';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

function sha256Hex(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function pickInformativeLine(stdout) {
  const lines = stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;
  return lines.find((line) => !/^warning:/i.test(line)) || lines[0];
}

function probeBinary(command, args, timeoutMs = 2500) {
  try {
    const out = execFileSync(command, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    });
    return pickInformativeLine(out) || 'installed';
  } catch {
    return null;
  }
}

function probePnpmVersion() {
  if (process.platform === 'win32') {
    return probeBinary(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'pnpm', '--version'], 2500);
  }
  return probeBinary('pnpm', ['--version'], 2500);
}

export function resolveDefaultShimDir() {
  const home = os.homedir();
  const antigravityBin = path.join(home, '.gemini', 'antigravity', 'bin');
  if (process.platform === 'win32') {
    if (existsSync(antigravityBin)) return antigravityBin;
    if (process.env.APPDATA && existsSync(path.join(process.env.APPDATA, 'npm'))) {
      return path.join(process.env.APPDATA, 'npm');
    }
    return antigravityBin;
  }
  return path.join(home, '.local', 'bin');
}

function detectDockerDesktopInstalled() {
  if (process.platform !== 'win32') return false;
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const candidates = [
    path.join(localAppData, 'Programs', 'DockerDesktop', 'Docker Desktop.exe'),
    'C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe',
  ];
  return candidates.some((candidate) => existsSync(candidate));
}

export function buildPcShimSpecs(rootDir, targetDir) {
  const normalizedRoot = path.resolve(rootDir);
  const posixRoot = normalizedRoot.replace(/\\/g, '/');
  const cliPath = path.join(normalizedRoot, 'bin', 'oceanicos.mjs');
  const desktopBat = path.join(normalizedRoot, 'launch-oceanicos-desktop.bat');

  const specs = [
    {
      name: 'oceanicos.cmd',
      path: path.join(targetDir, 'oceanicos.cmd'),
      content: `@echo off\r\nnode "${cliPath}" %*\r\n`,
      executable: false,
    },
    {
      name: 'oceanicos.ps1',
      path: path.join(targetDir, 'oceanicos.ps1'),
      content: `& node "${cliPath}" @args\n`,
      executable: false,
    },
    {
      name: 'oceanicos-app.cmd',
      path: path.join(targetDir, 'oceanicos-app.cmd'),
      content: `@echo off\r\ncall "${desktopBat}" %*\r\n`,
      executable: false,
    },
    {
      name: 'oceanicos',
      path: path.join(targetDir, 'oceanicos'),
      content: `#!/usr/bin/env sh\nexec node "${posixRoot}/bin/oceanicos.mjs" "$@"\n`,
      executable: true,
    },
  ];

  return specs.map((spec) => ({
    ...spec,
    sha256: sha256Hex(spec.content),
  }));
}

export function inspectAndInstallLocalPc(options = {}) {
  const rootDir = path.resolve(options.rootDir || DEFAULT_REPO_ROOT);
  const targetDir = path.resolve(options.targetDir || resolveDefaultShimDir());
  const apply = Boolean(options.apply);

  const cliEntrypoint = existsSync(path.join(rootDir, 'bin', 'oceanicos.mjs'));
  if (!cliEntrypoint) {
    throw new Error(`Invalid OCEANICOS repo root (missing bin/oceanicos.mjs): ${rootDir}`);
  }

  const assets = {
    cliEntrypoint,
    devServer: existsSync(path.join(rootDir, 'bin', 'dev-server.mjs')),
    desktopLauncher: existsSync(path.join(rootDir, 'launch-oceanicos-desktop.bat')),
    dockerLocalBrainCompose: existsSync(path.join(rootDir, 'docker-compose.local-brain.yml')),
    apiDistBuilt: existsSync(path.join(rootDir, 'apps', 'api', 'dist', 'index.js')),
    companionScript: existsSync(path.join(rootDir, 'companion', 'python', 'main.py')),
    belvilleBuilt: existsSync(path.join(rootDir, 'project-belville', '.next', 'BUILD_ID')),
  };

  const runtime = {
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    gitVersion: probeBinary('git', ['--version']),
    pnpmVersion: probePnpmVersion(),
    pythonVersion: probeBinary('python', ['--version']),
    ollamaVersion: probeBinary('ollama', ['--version']),
    dockerVersion: probeBinary('docker', ['--version']),
    dockerComposeVersion: probeBinary('docker', ['compose', 'version']),
    dockerDesktopInstalled: detectDockerDesktopInstalled(),
    gpuSummary: probeBinary('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader'], 3500),
  };

  const shimSpecs = buildPcShimSpecs(rootDir, targetDir);
  const shims = [];

  if (apply) {
    mkdirSync(targetDir, { recursive: true });
    for (const spec of shimSpecs) {
      writeFileSync(spec.path, spec.content, 'utf8');
      if (spec.executable && process.platform !== 'win32') {
        chmodSync(spec.path, 0o755);
      }
      shims.push({
        name: spec.name,
        path: spec.path,
        sha256: spec.sha256,
        written: true,
      });
    }
  } else {
    for (const spec of shimSpecs) {
      shims.push({
        name: spec.name,
        path: spec.path,
        sha256: spec.sha256,
        written: false,
        exists: existsSync(spec.path),
      });
    }
  }

  return {
    success: true,
    contract: PC_INSTALL_CONTRACT,
    applied: apply,
    execution: apply ? 'LOCAL_SHIMS_INSTALLED' : 'NOT_EXECUTED',
    ledgerMutation: false,
    repoRoot: rootDir,
    targetDir,
    assets,
    runtime,
    shims,
    commands: {
      pcStatus: 'oceanicos house --pc --json',
      pcBrowse: 'oceanicos house --pc-browse docs --json',
      totalFlowOllama: 'oceanicos house --flow "Sync local PC brain and Web OS mirror" --ollama --json',
      dockerLocalBrainUp: 'docker compose -f docker-compose.local-brain.yml up -d',
      devHouseAll: 'pnpm dev:house',
    },
  };
}

function parseCliArgs(argv) {
  const apply = argv.includes('--apply');
  const json = argv.includes('--json');
  let rootDir;
  let targetDir;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && i + 1 < argv.length) {
      rootDir = argv[i + 1];
      i += 1;
    } else if (argv[i] === '--target' && i + 1 < argv.length) {
      targetDir = argv[i + 1];
      i += 1;
    }
  }
  return { apply, json, rootDir, targetDir };
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const parsed = parseCliArgs(process.argv.slice(2));
  const report = inspectAndInstallLocalPc(parsed);
  if (parsed.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`OCEANICOS PC Installer (${report.contract})`);
    console.log(`Repo Root : ${report.repoRoot}`);
    console.log(`Shim Dir  : ${report.targetDir}`);
    console.log(`Applied   : ${report.applied ? 'YES (LOCAL_SHIMS_INSTALLED)' : 'NO (dry-run; pass --apply to write shims)'}`);
    console.log(`API Built : ${report.assets.apiDistBuilt} | Docker Compose Local Brain: ${report.assets.dockerLocalBrainCompose}`);
    console.log(`Tools     : node=${report.runtime.nodeVersion} ollama=${report.runtime.ollamaVersion ?? 'missing'} docker=${report.runtime.dockerVersion ?? 'missing'} gpu=${report.runtime.gpuSummary ?? 'none'}`);
  }
}
