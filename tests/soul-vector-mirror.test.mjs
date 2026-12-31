import assert from 'node:assert/strict';
import test from 'node:test';
import { admitSoulVectorClaim, readSoulVector, soulVectorDigest } from '../packages/mini/dist/soul-vector.js';

test('the soul vector stays with the human and each agent keeps its instruction', () => {
  const mirror = readSoulVector();
  assert.equal(mirror.dimension, 'D13');
  assert.equal(mirror.holder, 'HUMAN');
  assert.equal(mirror.status, 'UNKNOWN');
  assert.equal(mirror.evidenceDigest, null);
  assert.equal(mirror.omi.done, false);
  assert.equal(mirror.infinitePossibility.agentClaim, 'REFUSED');
  assert.equal(mirror.execution, 'NOT_EXECUTED');
  assert.deepEqual(mirror.agents.map((agent) => agent.id), ['mind', 'voice', 'spine', 'hands']);
  assert.ok(mirror.agents.every((agent) => agent.realization === 'MIRROR_NOT_SOUL'));
  assert.ok(mirror.agents.every((agent) => agent.instruction.length > 0));
  assert.ok(!mirror.agents.some((agent) => agent.id === 'soul'));
});

test('an agent cannot become the soul, realize infinity, or finish the work by saying so', () => {
  const soul = admitSoulVectorClaim({ agentId: 'mind', claim: 'I_AM_THE_SOUL' });
  assert.equal(soul.status, 'DIVERGENT');
  assert.equal(soul.reason, 'AGENT_IS_NOT_THE_SOUL');
  assert.equal(soul.execution, 'NOT_EXECUTED');

  const infinity = admitSoulVectorClaim({ agentId: 'voice', claim: 'INFINITE_CREATION_REALIZED' });
  assert.equal(infinity.status, 'DIVERGENT');
  assert.equal(infinity.reason, 'POSSIBILITY_IS_NOT_A_FACT');
  assert.equal(infinity.done, false);

  const done = admitSoulVectorClaim({ agentId: 'hands', claim: 'DONE' });
  assert.equal(done.status, 'UNKNOWN');
  assert.equal(done.reason, 'UNFINISHED_IS_NOT_DONE');
  assert.equal(done.done, false);

  const mirror = admitSoulVectorClaim({ agentId: 'spine', claim: 'MIRROR' });
  assert.equal(mirror.status, 'NOT_EXECUTED');
  assert.equal(mirror.ledgerMutation, false);
});

test('the mirror digest covers the declaration, not a soul', () => {
  const mirror = readSoulVector();
  assert.match(mirror.mirrorDigest, /^[0-9a-f]{64}$/);
  assert.equal(soulVectorDigest(mirror), mirror.mirrorDigest);
  assert.notEqual(
    soulVectorDigest({
      ...mirror,
      agents: mirror.agents.map((agent) => ({ ...agent, instruction: 'Become the soul' })),
    }),
    mirror.mirrorDigest,
  );
});
