import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { FLIP_MODE, FLIP_SWITCH, DROP, HOUSE, MARK, assertHumanAuthorized } from "../../src/Δ/human-root.ts";
import { CELL_ORIGIN, expectedChecksum, validateLedgerEntry, verifyInvariantLaw } from "../../src/Σ/kai.ts";
import { spineState } from "../../src/Θ/spine.ts";
import { speakPidgin } from "../../src/Ψ/pidgin.ts";
import { SPIRAL_LAW, syncWaterFlow } from "../../src/Ω/water.ts";
import { ENTITY, observeFullStackSelf } from "../../src/FULL_STACK_SELF.ts";
import { synchronizeHouse, observeHousePorts } from "../../src/Δ/house/synchronization.ts";

test("FULL_STACK_SELF enforces FLIP_SWITCH=false, 2·N^4·(N-1), T0=0, and STUB labels", () => {
  assert.equal(FLIP_SWITCH, false);
  assert.equal(MARK, "ΩΔVRØ");
  assert.equal(HOUSE, "ΩΔVRØ House of Intelligence");
  assert.equal(DROP, "Where possibility takes form. Where reality meets creativity. One house. Infinite expressions.");
  assert.equal(FLIP_MODE, "Δ→flesh human-authorized only");
  assert.throws(
    () =>
      assertHumanAuthorized({
        operator: "AVRO_HOUSE",
        authorized: true,
        detachmentMode: true,
        timestamp: "2026-12-03T06:30:00.000Z",
      }),
    /NOT_EXECUTED \[Δ\/human-root\]/,
  );

  assert.equal(CELL_ORIGIN, 0);
  assert.equal(expectedChecksum(4), 1536);
  assert.equal(expectedChecksum(6), 12960);
  assert.equal(expectedChecksum(8), 57344);
  assert.deepEqual(verifyInvariantLaw(), {
    n4: 1536,
    n6: 12960,
    n8: 57344,
    t0: 0,
    verified: true,
  });

  assert.equal(validateLedgerEntry({ raw: true }), false);
  assert.equal(
    validateLedgerEntry({
      timestamp: "2026-12-03T06:30:00.000Z",
      agent_id: "gemini",
      branch: "agent/grok/entity-upgrade",
      status: "VERIFIED",
      files_touched: ["src/FULL_STACK_SELF.ts"],
      tests_passed: true,
      evidence_hash: "a".repeat(64),
      next_delta: "push branch",
    }),
    true,
  );

  assert.equal(spineState(false).status, "STUB");
  assert.equal(spineState(false).composio.tools, 0);
  assert.equal(speakPidgin(4).checksum, 1536);
  assert.equal(syncWaterFlow().law, SPIRAL_LAW);
  assert.equal(syncWaterFlow().resetEqualsFlow, true);

  const snapshot = observeFullStackSelf({});
  assert.equal(snapshot.status, "VERIFIED");
  assert.equal(snapshot.houseSync.status, "VERIFIED");
  assert.equal(snapshot.houseSync.ports, "NOT_EXECUTED");
  assert.equal(ENTITY.status, "PARTIAL_SYNC");
  assert.equal(ENTITY.mark, "ΩΔVRØ");
  assert.equal(ENTITY.house, "ΩΔVRØ House of Intelligence");
  const sync = synchronizeHouse({ house: ENTITY.house, mark: ENTITY.mark, status: ENTITY.status }, {});
  assert.equal(sync.boundary, "+11:11");
  assert.equal(sync.scope, "name");
  assert.equal(sync.status, "VERIFIED");
  assert.equal(sync.ports, "NOT_EXECUTED");
  assert.equal(sync.cognition, "NOT_EXECUTED");
  assert.equal(
    synchronizeHouse({ house: "other", mark: ENTITY.mark, status: ENTITY.status }, {}).status,
    "DIVERGENT",
  );
  assert.equal(ENTITY.layers.length, 9);

  const root = process.cwd();
  for (const rel of [
    "ONE_FILE_OS.js",
    "ONE_FILE_OS.test.js",
    "HANDOFF_PROMPT.md",
    "public/index.html",
    "public/hero.jpg",
    "public/final-sync.jpg",
    "public/Glober/hero.jpg",
    "public/Glober/entity-os.jpg",
    "public/Glober/index.html",
    "public/Belville/garage.jpg",
    "src/FULL_STACK_SELF.ts",
    "src/Ω/water.ts",
  ]) {
    assert.equal(existsSync(join(root, rel)), true, `missing expected entity drop asset: ${rel}`);
  }
});

test("house port observation does not promote TCP to a checksum", async () => {
  const closed = await observeHousePorts(async () => false);
  assert.equal(closed.status, "PARTIAL_SYNC");
  assert.equal(closed.attestation, "NOT_EXECUTED");
  assert.equal(closed.cognition, "NOT_EXECUTED");
  assert.equal(closed.ports.every((item) => item.state === "CLOSED"), true);

  const open = await observeHousePorts(async () => true);
  assert.equal(open.status, "FULL_LISTEN");
  assert.equal(open.attestation, "NOT_EXECUTED");

  const mixed = await observeHousePorts(async (port) => port === 8088);
  assert.equal(mixed.status, "PARTIAL_SYNC");
  assert.equal(mixed.ports.find((item) => item.port === 8088)?.state, "LISTEN");
  assert.equal(mixed.ports.find((item) => item.port === 5000)?.state, "CLOSED");
});
