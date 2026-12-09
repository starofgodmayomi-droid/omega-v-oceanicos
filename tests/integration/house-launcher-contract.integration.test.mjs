import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(path, 'utf8');
const posix = read('ignite-water.sh');
const windows = read('ignite-water.bat');
const desktop = read('launch-oceanicos-desktop.bat');
const corePosix = read('start-all.sh');
const coreWindows = read('start-all.bat');
const compression = read('docs/AVRO-HOUSE-MAXIMUM-COMPRESSION.md');

test('POSIX house launcher keeps optional services opt-in', () => {
  assert.match(posix, /--with-companion/);
  assert.match(posix, /--with-ollama/);
  assert.match(posix, /WITH_COMPANION=false/);
  assert.match(posix, /WITH_OLLAMA=false/);
  assert.match(posix, /Python Companion skipped/);
  assert.match(posix, /Ollama skipped/);
  assert.match(posix, /Startup is not a health or verification claim/);
});

test('Windows house launcher keeps optional services opt-in', () => {
  assert.match(windows, /--with-companion/);
  assert.match(windows, /--with-ollama/);
  assert.match(windows, /WITH_COMPANION=false/);
  assert.match(windows, /WITH_OLLAMA=false/);
  assert.match(windows, /Python Companion skipped/);
  assert.match(windows, /Ollama skipped/);
  assert.match(windows, /Startup is not a health or verification claim/);
});

test('Windows desktop launcher keeps optional services opt-in', () => {
  assert.match(desktop, /--with-companion/);
  assert.match(desktop, /--with-ollama/);
  assert.match(desktop, /WITH_COMPANION=false/);
  assert.match(desktop, /WITH_OLLAMA=false/);
  assert.match(desktop, /Python Companion skipped/);
  assert.match(desktop, /Ollama skipped/);
  assert.match(desktop, /Startup is not a health or verification claim/);
});

test('POSIX core launcher keeps Ollama optional', () => {
  assert.match(corePosix, /--with-ollama/);
  assert.match(corePosix, /WITH_OLLAMA=0/);
  assert.match(corePosix, /OMEGA_LLM_PROVIDER=ollama/);
  assert.match(corePosix, /Ollama:    UNKNOWN \(optional; not enabled\)/);
});

test('Windows core launcher keeps Ollama optional', () => {
  assert.match(coreWindows, /--with-ollama/);
  assert.match(coreWindows, /WITH_OLLAMA=false/);
  assert.match(coreWindows, /if \/I "%WITH_OLLAMA%"=="true"/);
  assert.match(coreWindows, /Ollama:    UNKNOWN \^\(optional; not enabled\^\)/);
});

test('maximum-compression documentation uses the current bounded boot contract', () => {
  assert.doesNotMatch(compression, /python -m uvicorn/);
  assert.match(compression, /pnpm build && pnpm dev/);
  assert.match(compression, /pnpm build && pnpm dev:house/);
  assert.match(compression, /Ordinary tensor GET requests do not write the ledger/);
  assert.match(compression, /Startup is an execution step, not proof/);
});
