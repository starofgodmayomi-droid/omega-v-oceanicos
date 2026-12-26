import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const pnpmCmdSource = readFileSync(join(root, 'pnpm.cmd'), 'utf8');
const pnpmPs1Source = readFileSync(join(root, 'pnpm.ps1'), 'utf8');

test('Windows pnpm shims use call, propagate exit codes, and refuse self-recursion', () => {
  assert.match(pnpmCmdSource, /\bcall\s+"%PNPM_BIN%"\s+%\*/i);
  assert.match(pnpmCmdSource, /^exit \/b %ERRORLEVEL%\s*$/m);
  assert.doesNotMatch(pnpmCmdSource, /\(\s*[^)]*exit \/b %ERRORLEVEL%/s);
  assert.match(pnpmCmdSource, /exit \/b 127/);
  assert.match(pnpmCmdSource, /"%%~fi"=="%~f0"/i);

  assert.match(pnpmPs1Source, /^exit \$LASTEXITCODE\s*$/m);
  assert.match(pnpmPs1Source, /exit 127/);
  assert.match(pnpmPs1Source, /\$full -ine \$selfPath/);
  assert.match(pnpmPs1Source, /\$full -ine \$localCmd/);
});

test('Windows cmd.exe continues && chains after pnpm and propagates non-zero exit codes', { skip: process.platform !== 'win32' }, () => {
  const chained = spawnSync('cmd.exe', ['/d', '/c', 'pnpm --version && echo CHAIN_CONTINUED'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(chained.status, 0);
  assert.match(chained.stdout, /CHAIN_CONTINUED/);

  const failing = spawnSync('cmd.exe', ['/d', '/c', 'pnpm run __missing_order132_script__ && echo SHOULD_NOT_RUN'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.notEqual(failing.status, 0);
  assert.doesNotMatch(failing.stdout, /SHOULD_NOT_RUN/);
});

test('Windows PowerShell pnpm.ps1 propagates non-zero exit codes', { skip: process.platform !== 'win32' }, () => {
  const failing = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(root, 'pnpm.ps1'), 'run', '__missing_order132_script__'],
    { cwd: root, encoding: 'utf8' },
  );
  assert.notEqual(failing.status, 0);
});
