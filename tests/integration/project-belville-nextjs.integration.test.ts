import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getBoardState, nextSimulatedTelemetryEvent, updateClue } from '../../project-belville/src/lib/belvilleDb.ts';

test('Project Belville Next.js SQLite store seeds simulated graph, enforces idempotent decryption, and emits bounded telemetry', () => {
  const initial = getBoardState();
  assert.equal(initial.simulated, true);
  assert.equal(initial.clues.length, 6);
  assert.equal(initial.connections.length, 5);
  assert.equal(initial.artifacts.length, 3);

  const firstId = initial.clues[0].id;
  const badCoord = updateClue(firstId, { x: Number.NaN });
  assert.equal(badCoord.ok, false);
  if (!badCoord.ok) assert.equal(badCoord.status, 400);

  const moved = updateClue(firstId, { x: 180, y: 120 });
  assert.equal(moved.ok, true);
  if (moved.ok) {
    assert.equal(moved.clue.x, 180);
    assert.equal(moved.clue.y, 120);
  }

  const startStability = initial.simulation.stability;
  const startAwakening = initial.simulation.awakening;
  const wasDecrypted = initial.clues[0].decrypted;

  const decryptedOnce = updateClue(firstId, { decrypted: true });
  assert.equal(decryptedOnce.ok, true);
  if (decryptedOnce.ok && !wasDecrypted) {
    assert.equal(decryptedOnce.simulation.stability, Math.max(5, startStability - 7));
    assert.equal(decryptedOnce.simulation.awakening, Math.min(100, startAwakening + 10));
  }

  // Repeat decrypt must be idempotent and not double-subtract stability
  const decryptedTwice = updateClue(firstId, { decrypted: true });
  assert.equal(decryptedTwice.ok, true);
  if (decryptedTwice.ok && decryptedOnce.ok) {
    assert.equal(decryptedTwice.alreadyDecrypted, true);
    assert.equal(decryptedTwice.simulation.stability, decryptedOnce.simulation.stability);
  }

  const telemetry = nextSimulatedTelemetryEvent();
  assert.equal(telemetry.simulated, true);
  assert.ok(['pathfinding_anomaly', 'boundary_reset', 'frequency_tick'].includes(telemetry.eventType));
});

test('House launchers prefer project-belville local Next entrypoint before pnpm exec fallback', () => {
  const root = process.cwd();
  const devServer = readFileSync(join(root, 'bin', 'dev-server.mjs'), 'utf8');
  const batLauncher = readFileSync(join(root, 'launch-oceanicos-desktop.bat'), 'utf8');

  assert.match(devServer, /'node_modules',\s*'next',\s*'dist',\s*'bin',\s*'next'/);
  assert.match(devServer, /existsSync\(belvilleNextEntry\)/);
  assert.match(devServer, /process\.execPath/);
  assert.match(batLauncher, /project-belville\\node_modules\\next\\dist\\bin\\next/);
  assert.match(devServer, /pnpm --dir project-belville install && pnpm --dir project-belville run build/);
  assert.doesNotMatch(devServer, /--filter project-belville/);
  assert.match(batLauncher, /pnpm --dir project-belville install/);
  assert.doesNotMatch(batLauncher, /--filter project-belville/);
});
