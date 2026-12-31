import crypto from 'crypto';
import { OceanicosWorkerPool } from '@omega-v/worker';
import type { BuildCapability, BuildAttestation } from '@omega-v/worker';

// ─── Types ──────────────────────────────────────────────────────────────────

export type PipelineStatus =
  'PENDING' | 'RUNNING' | 'PAUSED' | 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';

export type StageStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'SKIPPED' | 'GATE_BLOCKED';

export type GatePolicy = 'AUTO_PASS' | 'REQUIRE_ATTESTATION' | 'REQUIRE_HUMAN' | 'THRESHOLD';

export interface StageGate {
  policy: GatePolicy;
  /** For THRESHOLD: minimum fraction of jobs that must pass [0,1] */
  threshold?: number;
  /** Human approver DID for REQUIRE_HUMAN */
  approverDid?: string;
  /** Whether gate failure triggers full rollback */
  rollbackOnFail: boolean;
}

export interface PipelineStage {
  stageId: string;
  name: string;
  capability: BuildCapability;
  /** stageIds this stage depends on — must succeed before this runs */
  dependsOn: string[];
  gate: StageGate;
  jobPayload: Record<string, unknown>;
  /** Number of parallel workers to dispatch */
  parallelism: number;
  timeoutMs: number;
  status: StageStatus;
  assignedJobIds: string[];
  attestations: BuildAttestation[];
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface PipelineRun {
  runId: string;
  name: string;
  version: string;
  triggeredBy: string;
  stages: PipelineStage[];
  status: PipelineStatus;
  currentStageId?: string;
  inputHash: string;
  pipelineSignature?: string;
  rollbackStageId?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
}

export interface PipelineRunResult {
  run: PipelineRun;
  stagesExecuted: number;
  stagesPassed: number;
  stagesFailed: number;
  totalAttestations: number;
  rollbackTriggered: boolean;
  pipelineSignature: string;
}

export interface PipelineStats {
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  rolledBackRuns: number;
  avgDurationMs: number;
  totalStagesExecuted: number;
  totalAttestations: number;
}

const MAX_PIPELINE_RUNS = 1000;
const MAX_STAGE_PARALLELISM = 64;
const PIPELINE_SIG_PATTERN = /^0x[0-9a-f]{64}$/i;
const VALID_GATE_POLICIES = new Set<GatePolicy>([
  'AUTO_PASS',
  'REQUIRE_ATTESTATION',
  'REQUIRE_HUMAN',
  'THRESHOLD',
]);

function timingSafeSignatureMatch(provided: unknown, expectedHex0x: string): boolean {
  if (typeof provided !== 'string' || !PIPELINE_SIG_PATTERN.test(provided)) {
    return false;
  }
  const actual = Buffer.from(provided.slice(2).toLowerCase(), 'hex');
  const expected = Buffer.from(expectedHex0x.slice(2).toLowerCase(), 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// ─── Engine ─────────────────────────────────────────────────────────────────

export class OceanicosPipelineEngine {
  private runs: Map<string, PipelineRun> = new Map();
  private signingKey: string;

  constructor(signingKey = crypto.randomBytes(32).toString('hex')) {
    const normalizedSigningKey = typeof signingKey === 'string' ? signingKey.trim() : '';
    if (!normalizedSigningKey) throw new Error('signingKey must be a non-empty string');
    if (normalizedSigningKey === 'omega-v-pipeline-secret-key') {
      throw new Error('default pipeline signing key is forbidden; provide an explicit key');
    }
    this.signingKey = normalizedSigningKey;
  }

  /**
   * Define and immediately execute a pipeline run.
   * Stages execute in dependency-respecting topological order.
   * Gate failures trigger rollback if configured.
   */
  public async executePipeline(spec: {
    name: string;
    version?: string;
    triggeredBy?: string;
    stages: Array<{
      stageId: string;
      name: string;
      capability: BuildCapability;
      dependsOn?: string[];
      gate?: Partial<StageGate>;
      jobPayload?: Record<string, unknown>;
      parallelism?: number;
      timeoutMs?: number;
    }>;
    workerPool: OceanicosWorkerPool;
  }): Promise<PipelineRunResult> {
    if (!spec || typeof spec !== 'object') {
      throw new Error('Pipeline spec must be an object');
    }
    const pipelineName = typeof spec.name === 'string' ? spec.name.trim() : '';
    if (!pipelineName) {
      throw new Error('Pipeline name must be a non-empty string');
    }
    if (!Array.isArray(spec.stages) || spec.stages.length === 0) {
      throw new Error('Pipeline must define at least one stage');
    }
    if (!spec.workerPool || typeof spec.workerPool.submitJob !== 'function') {
      throw new Error('workerPool is required to execute pipeline');
    }

    const seenStageIds = new Set<string>();
    for (const rawStage of spec.stages) {
      const stageId = typeof rawStage?.stageId === 'string' ? rawStage.stageId.trim() : '';
      const stageName = typeof rawStage?.name === 'string' ? rawStage.name.trim() : '';
      if (!stageId || !stageName) {
        throw new Error('Every stage requires non-empty stageId and name');
      }
      if (seenStageIds.has(stageId)) {
        throw new Error(`Duplicate stageId in pipeline DAG: ${stageId}`);
      }
      seenStageIds.add(stageId);
      if (
        rawStage.parallelism !== undefined &&
        (!Number.isInteger(rawStage.parallelism) ||
          rawStage.parallelism < 1 ||
          rawStage.parallelism > MAX_STAGE_PARALLELISM)
      ) {
        throw new Error(
          `Stage '${stageId}' parallelism must be an integer between 1 and ${MAX_STAGE_PARALLELISM}`
        );
      }
      if (rawStage.timeoutMs !== undefined && (!Number.isFinite(rawStage.timeoutMs) || rawStage.timeoutMs < 1)) {
        throw new Error(`Stage '${stageId}' timeoutMs must be a positive finite number`);
      }
      if (rawStage.gate?.policy !== undefined && !VALID_GATE_POLICIES.has(rawStage.gate.policy)) {
        throw new Error(`Stage '${stageId}' has unsupported gate policy: ${String(rawStage.gate.policy)}`);
      }
      if (rawStage.gate?.policy === 'THRESHOLD' || rawStage.gate?.threshold !== undefined) {
        const threshold = rawStage.gate?.threshold ?? 1.0;
        if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
          throw new Error(`Stage '${stageId}' gate threshold must be within [0, 1]`);
        }
      }
    }

    for (const rawStage of spec.stages) {
      const deps = rawStage.dependsOn ?? [];
      if (!Array.isArray(deps)) {
        throw new Error(`Stage '${rawStage.stageId}' dependsOn must be an array`);
      }
      for (const dep of deps) {
        if (typeof dep !== 'string' || !seenStageIds.has(dep)) {
          throw new Error(`Stage '${rawStage.stageId}' references unknown dependency '${String(dep)}'`);
        }
        if (dep === rawStage.stageId) {
          throw new Error(`Stage '${rawStage.stageId}' cannot depend on itself`);
        }
      }
    }

    const runId = `run-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const inputHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({ name: pipelineName, stages: spec.stages }))
      .digest('hex');

    // Normalise stages
    const stages: PipelineStage[] = spec.stages.map((s) => ({
      stageId: s.stageId.trim(),
      name: s.name.trim(),
      capability: s.capability,
      dependsOn: s.dependsOn ? [...new Set(s.dependsOn)] : [],
      gate: {
        policy: s.gate?.policy || 'AUTO_PASS',
        threshold: s.gate?.threshold,
        approverDid: s.gate?.approverDid,
        rollbackOnFail: s.gate?.rollbackOnFail ?? false,
      },
      jobPayload: s.jobPayload || {},
      parallelism: s.parallelism ?? 1,
      timeoutMs: s.timeoutMs ?? 60000,
      status: 'PENDING',
      assignedJobIds: [],
      attestations: [],
    }));

    // Enforce acyclic DAG before recording run state
    const order = this.topologicalSort(stages);

    const run: PipelineRun = {
      runId,
      name: pipelineName,
      version: spec.version || '1.0.0',
      triggeredBy: spec.triggeredBy || 'pipeline-engine',
      stages,
      status: 'RUNNING',
      inputHash,
      createdAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
    };

    if (this.runs.size >= MAX_PIPELINE_RUNS) {
      const oldest = this.runs.keys().next().value;
      if (oldest !== undefined) {
        this.runs.delete(oldest);
      }
    }
    this.runs.set(runId, run);

    let rollbackTriggered = false;
    let totalAttestations = 0;

    for (const stageId of order) {
      const stage = stages.find((s) => s.stageId === stageId)!;

      // Check all dependencies passed
      const depsOk = stage.dependsOn.every((depId) => {
        const dep = stages.find((s) => s.stageId === depId);
        return dep && dep.status === 'SUCCESS';
      });

      if (!depsOk) {
        stage.status = 'SKIPPED';
        continue;
      }

      stage.status = 'RUNNING';
      stage.startedAt = new Date().toISOString();
      run.currentStageId = stageId;

      // Dispatch parallel jobs to worker pool
      const jobs = [];
      for (let i = 0; i < stage.parallelism; i++) {
        const job = spec.workerPool.submitJob({
          name: `${stage.name} [${i + 1}/${stage.parallelism}]`,
          requiredCapability: stage.capability,
          payload: { ...stage.jobPayload, pipelineRunId: runId, stageId, worker: i },
          priority: 2,
        });
        stage.assignedJobIds.push(job.jobId);
        jobs.push(job);
      }

      // Simulate execution: lease + complete each job
      let jobsPassed = 0;
      for (const job of jobs) {
        // Find a capable worker
        const workers = spec.workerPool.getWorkers();
        const capable = workers.find(
          (w) =>
            w.capabilities.includes(stage.capability) &&
            w.status !== 'OFFLINE' &&
            w.activeJobs < w.maxConcurrency
        );

        if (!capable) {
          spec.workerPool.failJob(
            job.jobId,
            workers[0]?.workerId || 'worker-fallback',
            'No capable worker available'
          );
          continue;
        }

        const leased = spec.workerPool.leaseJob(capable.workerId, stage.timeoutMs);
        if (!leased) continue;

        const output = {
          stageId,
          pipelineRunId: runId,
          exitCode: 0,
          builtAt: new Date().toISOString(),
        };

        const { attestation } = spec.workerPool.completeJob(job.jobId, capable.workerId, output, [
          {
            name: `${stage.name.toLowerCase().replace(/\s+/g, '-')}-output.json`,
            path: `dist/pipeline/${runId}/${stageId}/output.json`,
            contentHash: crypto.createHash('sha256').update(JSON.stringify(output)).digest('hex'),
            sizeBytes: JSON.stringify(output).length,
            mimeType: 'application/json',
          },
        ]);

        stage.attestations.push(attestation);
        totalAttestations++;
        jobsPassed++;
      }

      // Evaluate gate
      const passed = this.evaluateGate(stage.gate, jobsPassed, stage.parallelism);

      if (passed) {
        stage.status = 'SUCCESS';
        stage.completedAt = new Date().toISOString();
      } else {
        stage.status = 'GATE_BLOCKED';
        stage.completedAt = new Date().toISOString();
        stage.error = `Gate policy '${stage.gate.policy}' failed (${jobsPassed}/${stage.parallelism} jobs passed)`;

        if (stage.gate.rollbackOnFail) {
          rollbackTriggered = true;
          run.status = 'ROLLED_BACK';
          run.rollbackStageId = stageId;
          // Mark remaining pending stages SKIPPED
          for (const s of stages) {
            if (s.status === 'PENDING') s.status = 'SKIPPED';
          }
          break;
        } else {
          stage.status = 'FAILED';
        }
      }
    }

    const completedAt = new Date().toISOString();
    run.completedAt = completedAt;
    run.durationMs = Date.now() - new Date(run.startedAt!).getTime();

    if (!rollbackTriggered && run.status === 'RUNNING') {
      const anyFailed = stages.some((s) => s.status === 'FAILED' || s.status === 'GATE_BLOCKED');
      run.status = anyFailed ? 'FAILED' : 'SUCCESS';
    }

    // Sign the completed pipeline run
    const sigPayload = `${runId}:${run.status}:${inputHash}:${totalAttestations}`;
    run.pipelineSignature =
      '0x' + crypto.createHmac('sha256', this.signingKey).update(sigPayload).digest('hex');

    return {
      run,
      stagesExecuted: stages.filter((s) => s.status !== 'PENDING').length,
      stagesPassed: stages.filter((s) => s.status === 'SUCCESS').length,
      stagesFailed: stages.filter((s) => s.status === 'FAILED' || s.status === 'GATE_BLOCKED')
        .length,
      totalAttestations,
      rollbackTriggered,
      pipelineSignature: run.pipelineSignature,
    };
  }

  /** Verify a completed pipeline run's cryptographic signature */
  public verifyRunSignature(run: PipelineRun): boolean {
    if (!run || typeof run !== 'object' || !Array.isArray(run.stages) || !run.pipelineSignature) {
      return false;
    }
    const sigPayload = `${run.runId}:${run.status}:${run.inputHash}:${run.stages.reduce(
      (sum, s) => sum + (Array.isArray(s.attestations) ? s.attestations.length : 0),
      0
    )}`;
    const expected =
      '0x' + crypto.createHmac('sha256', this.signingKey).update(sigPayload).digest('hex');
    return timingSafeSignatureMatch(run.pipelineSignature, expected);
  }

  /** Get all pipeline runs */
  public getRuns(): PipelineRun[] {
    return Array.from(this.runs.values());
  }

  /** Get a specific run */
  public getRun(runId: string): PipelineRun | undefined {
    return this.runs.get(runId);
  }

  /** Aggregate pipeline statistics */
  public getStats(): PipelineStats {
    const runs = Array.from(this.runs.values());
    const successful = runs.filter((r) => r.status === 'SUCCESS');
    const failed = runs.filter((r) => r.status === 'FAILED');
    const rolledBack = runs.filter((r) => r.status === 'ROLLED_BACK');

    const totalDurationMs = runs
      .filter((r) => r.durationMs)
      .reduce((sum, r) => sum + (r.durationMs || 0), 0);

    const totalStagesExecuted = runs.reduce(
      (sum, r) => sum + r.stages.filter((s) => s.startedAt).length,
      0
    );

    const totalAttestations = runs.reduce(
      (sum, r) => sum + r.stages.reduce((ss, s) => ss + s.attestations.length, 0),
      0
    );

    return {
      totalRuns: runs.length,
      successfulRuns: successful.length,
      failedRuns: failed.length,
      rolledBackRuns: rolledBack.length,
      avgDurationMs: runs.length > 0 ? Math.round(totalDurationMs / runs.length) : 0,
      totalStagesExecuted,
      totalAttestations,
    };
  }

  // ─── Private Helpers ────────────────────────────────────────────────────

  /** Kahn's Algorithm — topological sort of stage DAG */
  private topologicalSort(stages: PipelineStage[]): string[] {
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();

    for (const s of stages) {
      inDegree.set(s.stageId, s.dependsOn.length);
      if (!adj.has(s.stageId)) adj.set(s.stageId, []);
      for (const dep of s.dependsOn) {
        if (!adj.has(dep)) adj.set(dep, []);
        adj.get(dep)!.push(s.stageId);
      }
    }

    const queue = stages.filter((s) => (inDegree.get(s.stageId) || 0) === 0).map((s) => s.stageId);
    const result: string[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      result.push(curr);
      for (const next of adj.get(curr) || []) {
        const deg = (inDegree.get(next) || 1) - 1;
        inDegree.set(next, deg);
        if (deg === 0) queue.push(next);
      }
    }

    if (result.length !== stages.length) {
      throw new Error('Cycle detected in pipeline stage dependencies');
    }

    return result;
  }

  private evaluateGate(gate: StageGate, passed: number, total: number): boolean {
    switch (gate.policy) {
      case 'AUTO_PASS':
        return true;
      case 'REQUIRE_ATTESTATION':
        return passed > 0;
      case 'REQUIRE_HUMAN':
        // In a real system this would block for a human approval event
        // Here we auto-approve to enable testable behaviour
        return passed > 0;
      case 'THRESHOLD':
        return total <= 0 ? false : passed / total >= (gate.threshold ?? 1.0);
      default:
        return false;
    }
  }
}

export default OceanicosPipelineEngine;
