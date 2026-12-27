import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const root = resolve(import.meta.dirname, '..');

async function waitForProcessExit(pid) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === 'ESRCH') return true;
      throw error;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
  }
  return false;
}

async function runLauncher({ houseReady }) {
  const directory = mkdtempSync(join(tmpdir(), 'oceanicos-ignite-test-'));
  const bin = join(directory, 'bin');
  const startedFile = join(directory, 'ollama-started');
  const pidFile = join(directory, 'ollama.pid');
  mkdirSync(bin);

  const command = (name, source) => {
    const path = join(bin, name);
    writeFileSync(path, source);
    chmodSync(path, 0o755);
  };

  symlinkSync(process.execPath, join(bin, 'node'));
  command('nvidia-smi', `#!/bin/sh
case "$*" in
  *memory.used*) printf '100, 8192, 8092\\n' ;;
  *) printf 'Mock GPU, 8192 MiB, 8092 MiB, mock-driver\\n' ;;
esac
`);
  command('ollama', `#!/bin/sh
[ "$1" = serve ] || exit 1
printf '%s\\n' "$$" > "$OLLAMA_PID_FILE"
exec /bin/sleep 300
`);
  command('curl', `#!/bin/sh
case "$*" in
  *api/tags*)
    if [ ! -f "$OLLAMA_STARTED_FILE" ]; then
      touch "$OLLAMA_STARTED_FILE"
      exit 7
    fi
    exit 0
    ;;
  */v1/house/body*)
    [ "$MOCK_HOUSE_READY" = true ]
    exit $?
    ;;
  *) exit 7 ;;
esac
`);
  command('pnpm', '#!/bin/sh\nexit 0\n');
  command('seq', '#!/bin/sh\nprintf "1\\n"\n');
  command('sleep', '#!/bin/sh\nexit 0\n');

  let result;
  try {
    result = await execFileAsync('bash', ['ignite-nvidia.sh'], {
      cwd: root,
      env: {
        ...process.env,
        PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
        OMEGA_LLM_MODEL: 'qwen2.5-coder:7b',
        OLLAMA_PID_FILE: pidFile,
        OLLAMA_STARTED_FILE: startedFile,
        MOCK_HOUSE_READY: String(houseReady),
      },
      timeout: 10_000,
    });
  } catch (error) {
    result = { stdout: error.stdout ?? '', error };
  }
  if (!existsSync(pidFile)) {
    rmSync(directory, { recursive: true, force: true });
    throw new Error(`Ollama stub did not start. stdout: ${result.stdout}; stderr: ${result.stderr ?? result.error?.stderr ?? ''}`);
  }
  const pid = Number(readFileSync(pidFile, 'utf8').trim());
  assert.ok(Number.isInteger(pid) && pid > 0);
  return { directory, pid, ...result, houseReady };
}

test('launcher preserves its Ollama child after successful detached House startup', {
  skip: process.platform === 'win32',
}, async () => {
  const run = await runLauncher({ houseReady: true });
  try {
    assert.equal(run.error, undefined);
    assert.match(run.stdout, /LOCAL HOUSE BODY ENDPOINT RESPONDED/);
    process.kill(run.pid, 0);
  } finally {
    try {
      process.kill(run.pid, 'SIGTERM');
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
    assert.equal(await waitForProcessExit(run.pid), true, 'test cleanup should stop the retained Ollama process');
    rmSync(run.directory, { recursive: true, force: true });
  }
});

test('launcher stops its Ollama child when House health never becomes ready', {
  skip: process.platform === 'win32',
}, async () => {
  const run = await runLauncher({ houseReady: false });
  try {
    assert.ok(run.error, 'launcher should fail when House health is unavailable');
    assert.match(run.error.message, /Command failed/);
    assert.equal(await waitForProcessExit(run.pid), true, 'failed startup should stop its Ollama process');
  } finally {
    try {
      process.kill(run.pid, 'SIGTERM');
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
    rmSync(run.directory, { recursive: true, force: true });
  }
});
