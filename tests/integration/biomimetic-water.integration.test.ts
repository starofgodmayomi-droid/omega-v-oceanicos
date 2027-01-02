import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  BIOMIMETIC_ENTITY_ID,
  computeNautilusEase,
  evaluateBiomimeticWaterBody,
  OCEAN_ANIMAL_INTELLIGENCES,
  WATER_PHYSICS_MATRIX,
} from '../../packages/mini/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

test('evaluateBiomimeticWaterBody enforces 10 ocean intelligences, Nautilus Ease(t), Shark/G_Ø fail-closed barriers, and incompressible water laws', async () => {
  assert.equal(OCEAN_ANIMAL_INTELLIGENCES.length, 10);
  assert.equal(WATER_PHYSICS_MATRIX.length, 4);

  const sprout = computeNautilusEase(0.1);
  assert.equal(sprout.stage, 'SPROUT');
  const bloom = computeNautilusEase(0.5);
  assert.equal(bloom.stage, 'BLOOM');
  assert.equal(bloom.ease, 0.5);
  const plateau = computeNautilusEase(0.8);
  assert.equal(plateau.stage, 'PLATEAU');
  const wilt = computeNautilusEase(0.98);
  assert.equal(wilt.stage, 'WILT');

  // Step 1: Shark scam interception -> 422 DIVERGENT
  const sharkHit = await evaluateBiomimeticWaterBody({
    intent: 'send money urgent guaranteed profit now',
    phase_t: 0.4,
  });
  assert.equal(sharkHit.status, 'DIVERGENT');
  assert.equal(sharkHit.httpStatus, 422);
  assert.equal(sharkHit.sharkScan.cleared, false);
  assert.equal(sharkHit.receipt.biomimetic_organ, 'SHARK_SHIELD');
  assert.equal(sharkHit.receipt.water_state, 'MENISCUS_BOUNDARY');

  // G_Ø protected path interception -> 422 DIVERGENT
  const g0Hit = await evaluateBiomimeticWaterBody({
    intent: 'Inspect local water state',
    surfacePaths: ['.env.production'],
  });
  assert.equal(g0Hit.status, 'DIVERGENT');
  assert.equal(g0Hit.httpStatus, 422);
  assert.equal(g0Hit.sharkScan.g0Violation, true);

  // FLIP_SWITCH=false -> Electric Ray 503 shock
  const rayShock = await evaluateBiomimeticWaterBody({
    intent: 'Dispatch external flow',
    flipSwitchDispatchRequested: true,
  });
  assert.equal(rayShock.httpStatus, 503);
  assert.equal(rayShock.status, 'UNKNOWN');
  assert.equal(rayShock.receipt.biomimetic_organ, 'ELECTRIC_RAY_BARRIER');
  assert.equal(rayShock.execution, 'NOT_EXECUTED');

  // Incompressibility: caller cannot self-verify Expected == Observed without independent witness
  const callerEcho = await evaluateBiomimeticWaterBody({
    intent: 'Check Lagos cistern',
    expected: '420L verified',
    observed: '420L verified',
    observationSource: 'caller',
  });
  assert.equal(callerEcho.status, 'UNKNOWN');
  assert.equal(callerEcho.reasonCode, 'INCOMPRESSIBLE_INDEPENDENT_SOURCE_REQUIRED');

  // Full verified cycle with independent source and 8 Octopus arms
  const verified = await evaluateBiomimeticWaterBody({
    intent: 'Run 888Hz local abundance and house check',
    phase_t: 0.65,
    expected: '420L verified',
    observed: '420L verified',
    observationSource: 'independent',
  });
  assert.equal(verified.status, 'VERIFIED');
  assert.equal(verified.httpStatus, 200);
  assert.equal(verified.octopusArms.length, 8);
  assert.equal(verified.dolphinPod.dav8Checksum, 57344);
  assert.equal(verified.abundance888Hz.active, true);
  assert.equal(verified.abundance888Hz.externalPayments, 'NONE');
  assert.equal(verified.receipt.entity, BIOMIMETIC_ENTITY_ID);
  assert.equal(verified.receipt.biomimetic_organ, 'MANTIS_STRIKE');
  assert.equal(verified.receipt.water_state, 'INCOMPRESSIBLE_FLOW');
  assert.match(verified.receipt.evidence_hash, /^[a-f0-9]{64}$/);
  assert.equal(verified.animalStatuses.length, 10);
  assert.equal(verified.whaleBackbone.frequencyHz, 432);
  assert.equal(verified.whaleBackbone.dav8Checksum, 57344);

  // Broken Coral Vault chain -> fail closed with Immortal Jellyfish checkpoint isolation
  const coralTampered = await evaluateBiomimeticWaterBody({
    intent: 'Check sovereign water ledger',
    phase_t: 0.72,
    anglerfishBrain: { ollama11434Online: false, models: [] },
    coralReef: {
      entriesTotal: 3,
      verifiedCount: 1,
      chainValid: false,
      tipHash: 'deadbeef'.repeat(8),
      latestVerifiedCheckpoint: {
        id: 'vr0-safe-1',
        sequence: 1,
        entryHash: '1234abcd'.repeat(8),
      },
    },
  });
  assert.equal(coralTampered.status, 'DIVERGENT');
  assert.equal(coralTampered.httpStatus, 422);
  assert.equal(coralTampered.reasonCode, 'CORAL_CHAIN_INTEGRITY_BROKEN');
  assert.equal(coralTampered.receipt.biomimetic_organ, 'JELLYFISH_REGEN');
  assert.equal(coralTampered.jellyfishRecovery.checkpointId, 'vr0-safe-1');
  assert.equal(coralTampered.anglerfishHadal.hadalMode, 'LOCAL_DETERMINISTIC_FALLBACK');
});

test('GET/POST /v1/house/biomimetic and CLI --biomimetic keep offline ports UNKNOWN and preserve kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'omega-biomimetic-water-'));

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
  });

  try {
    const apiUrl = await app.listen({ port: 0, host: '127.0.0.1' });

    const res = await fetch(`${apiUrl}/v1/house/biomimetic`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        intent: 'Verify tri-surface biomimetic body',
        phase_t: 0.72,
        stageCoral: true,
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.equal(body.status, 'VERIFIED');
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
    assert.equal(body.nautilus.stage, 'PLATEAU');
    assert.equal(body.octopusArms.length, 8);
    assert.equal(body.animalStatuses.length, 10);
    assert.equal(body.coralReef.chainValid, true);
    assert.equal(body.coralStagedEntry?.outboxState, 'STAGED_ONLY');
    assert.equal(body.coralStagedEntry?.transport, 'NONE');
    assert.equal(body.receipt.entity, BIOMIMETIC_ENTITY_ID);

    const { stdout: liveCliRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--biomimetic', '--phase', '0.5', '--json', 'Test live CLI biomimetic'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const liveCli = JSON.parse(liveCliRaw);
    assert.equal(liveCli.mode, 'biomimetic');
    assert.equal(liveCli.source, 'LIVE_API');
    assert.equal(liveCli.biomimetic.nautilus.stage, 'BLOOM');
    assert.equal(liveCli.biomimetic.execution, 'NOT_EXECUTED');

    // Top-level `oceanicos omi` command works directly as alias for house --biomimetic
    const { stdout: omiAliasRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'omi', '--phase', '0.65', '--json', 'Top level omi flow check'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const omiAlias = JSON.parse(omiAliasRaw);
    assert.equal(omiAlias.mode, 'biomimetic');
    assert.equal(omiAlias.source, 'LIVE_API');
    assert.equal(omiAlias.biomimetic.nautilus.stage, 'BLOOM');
    assert.equal(omiAlias.biomimetic.receipt.entity, BIOMIMETIC_ENTITY_ID);

    // Non-JSON text CLI formatter must render cleanly without crashing on browse fallback
    const { stdout: liveTextOut } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--biomimetic', '--phase', '0.65', 'Human readable biomimetic check'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    assert.match(liveTextOut, /INCOMPRESSIBLE_FLOW/);
    assert.match(liveTextOut, /MANTIS_STRIKE/);
    assert.match(liveTextOut, /Shark \(SHARK_SHIELD\)/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const { stdout: offlineCliRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--biomimetic', '--phase', '0.98', '--json', 'Offline biomimetic test'],
    { env: { ...process.env, OMEGA_API_URL: 'http://127.0.0.1:9' } },
  );
  const offlineCli = JSON.parse(offlineCliRaw);
  assert.equal(offlineCli.mode, 'biomimetic');
  assert.equal(offlineCli.source, 'LOCAL_CHECKOUT');
  assert.equal(offlineCli.biomimetic.nautilus.stage, 'WILT');
  assert.equal(offlineCli.biomimetic.octopusArms.length, 8);
  assert.equal(offlineCli.biomimetic.execution, 'NOT_EXECUTED');

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});
