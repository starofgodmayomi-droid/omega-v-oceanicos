import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ParallelExecutor,
  activateAdmittedWorkersAndBuilders,
  activateWorkersAndBuilders,
  activationAdmissionFromOmegaBridge,
  activationEvidenceFromExecution,
  demoExecution,
  runCoordinationEvidenceProbe,
} from '../../packages/coordination/dist/index.js';

test('ParallelExecutor and activateWorkersAndBuilders enforce valid worker|builder roles and bounded inputs', async () => {
  const executor = new ParallelExecutor({ maxConcurrency: 2, maxTasks: 4, runId: 'coord-bounds-1' });
  let ran = false;

  await assert.rejects(
    executor.execute([
      { id: 'spoof-1', role: 'admin' as unknown as 'worker', title: 'Spoofed role', run: async () => { ran = true; return 'bad'; } },
    ]),
    /task role must be worker or builder/,
  );
  assert.equal(ran, false);

  await assert.rejects(
    executor.execute([null as unknown as { id: string; role: 'worker'; title: string; run: () => Promise<string> }]),
    /task must be an object/,
  );

  await assert.rejects(
    activateWorkersAndBuilders({
      authorization: { approved: true, operatorId: 'human-1', reason: 'invalid role check' },
      tasks: [{ id: 'w-bad', role: 'root' as unknown as 'worker', title: 'Root role', run: async () => 'no' }],
    }),
    /task role must be worker or builder/,
  );

  await assert.rejects(
    activateWorkersAndBuilders(null as unknown as Parameters<typeof activateWorkersAndBuilders>[0]),
    /request must be an object/,
  );
});

test('activateAdmittedWorkersAndBuilders, bridge adapter, and execution evidence preserve fail-closed UNKNOWN boundaries', async () => {
  await assert.rejects(
    activateAdmittedWorkersAndBuilders({
      admission: undefined as unknown as Parameters<typeof activateAdmittedWorkersAndBuilders>[0]['admission'],
      authorization: { approved: true, operatorId: 'human-1', reason: 'missing admission' },
      tasks: [{ id: 'w1', role: 'worker', title: 'worker task', run: async () => 'ok' }],
    }),
    /ALLOW admission/,
  );

  const denied = activationAdmissionFromOmegaBridge({
    change: { decision: 'ALLOW', authorized: true },
    registryMatched: true,
    policyReferencesSatisfied: false,
    evidenceRequirementsSatisfied: true,
    approvalRequirementSatisfied: true,
  });

  await assert.rejects(
    activateAdmittedWorkersAndBuilders({
      admission: denied,
      authorization: { approved: true, operatorId: 'human-1', reason: 'policy missing' },
      tasks: [{ id: 'w1', role: 'worker', title: 'worker task', run: async () => 'ok' }],
    }),
    /satisfied registry\/policy\/evidence\/approval/,
  );

  const allowed = activationAdmissionFromOmegaBridge({
    change: { decision: 'ALLOW', authorized: true },
    registryMatched: true,
    policyReferencesSatisfied: true,
    evidenceRequirementsSatisfied: true,
    approvalRequirementSatisfied: true,
  });

  const result = await activateAdmittedWorkersAndBuilders({
    admission: allowed,
    authorization: { approved: true, operatorId: 'human-1', reason: 'verified bounded slice' },
    executor: { maxConcurrency: 2, runId: 'coord-admitted-ok' },
    tasks: [
      { id: 'w-ok', role: 'worker', title: 'Inspect target', run: async () => 'inspected' },
      { id: 'b-fail', role: 'builder', title: 'Failing slice', run: async () => { throw new Error('step failed'); } },
    ],
  });

  assert.equal(result.authorized, true);
  assert.deepEqual(result.roles, ['worker', 'builder']);
  assert.equal(result.execution.state, 'failed');

  const evidence = activationEvidenceFromExecution(result.execution);
  assert.equal(evidence.executed, true);
  assert.equal(evidence.realityStatus, 'UNKNOWN');
  assert.equal(evidence.succeeded, 1);
  assert.equal(evidence.failed, 1);

  const demo = await demoExecution();
  assert.equal(demo.state, 'succeeded');
  assert.equal(demo.succeeded, 3);
});

test('runCoordinationEvidenceProbe rejects whitespace-only leaseId and non-array replay responses', async () => {
  const whitespaceClient = {
    registerWorker: async () => {},
    acquireLease: async () => ({ leaseId: '   ' }),
    releaseLease: async () => true,
    replayEvents: async () => [],
  };

  await assert.rejects(
    runCoordinationEvidenceProbe({
      commandId: 'whitespace-lease-check',
      first: whitespaceClient,
      second: whitespaceClient,
      restart: async () => whitespaceClient,
    }),
    /exactly one lease winner/,
  );

  let attempt = 0;
  const badReplayClient = {
    registerWorker: async () => {},
    acquireLease: async () => {
      attempt += 1;
      return attempt === 1 ? { leaseId: 'lease-real-1' } : {};
    },
    releaseLease: async () => true,
    replayEvents: async () => null as unknown as readonly { type?: unknown; at?: unknown }[],
  };

  await assert.rejects(
    runCoordinationEvidenceProbe({
      commandId: 'non-array-replay',
      first: badReplayClient,
      second: badReplayClient,
      restart: async () => badReplayClient,
    }),
    /must return an event array/,
  );
});
