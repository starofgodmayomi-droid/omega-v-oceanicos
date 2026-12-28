import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';

/*
 * The allowlisted local-action runner.
 *
 * CAPABILITY != AUTHORITY: this module can start a process, so it stays behind
 * three separate gates — an explicit `OMEGA_LOCAL_ACTIONS=on` opt-in, a bearer
 * token, and a fixed allowlist. A caller never supplies a command, an argument,
 * or a working directory; the only input is one id from the list below.
 */

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

export type LocalActionId = 'repo-status' | 'web-build' | 'web-tests';

export type LocalActionStatus = 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT' | 'OUTPUT_LIMIT';

export type LocalActionDefinition = {
  id: LocalActionId;
  label: string;
  command: string;
  args: string[];
  /** Relative to the repository root; never taken from the request. */
  cwd: string;
};

export type LocalActionRun = {
  id: string;
  actionId: LocalActionId;
  label: string;
  status: LocalActionStatus;
  durationMs: number;
  exitCode: number | null;
  output: string;
  outputTruncated: boolean;
};

export const LOCAL_ACTIONS: readonly LocalActionDefinition[] = [
  {
    id: 'repo-status',
    label: 'Check Status',
    command: 'git',
    args: ['status', '--short', '--branch'],
    cwd: '.',
  },
  { id: 'web-build', label: 'Build Web', command: 'npm', args: ['run', 'build'], cwd: 'apps/web' },
  { id: 'web-tests', label: 'Run Web Tests', command: 'npm', args: ['test'], cwd: 'apps/web' },
];

export const LOCAL_ACTION_TIMEOUT_MS = 120_000;
export const LOCAL_ACTION_OUTPUT_LIMIT = 64 * 1024;
const RECENT_RUNS = 20;

const localActionToken = (): string =>
  (process.env.OMEGA_LOCAL_ACTIONS_TOKEN?.trim() || process.env.OMEGA_ADMIN_TOKEN?.trim() || '');

/**
 * Enabled only when a human opted in *and* a token exists to authorize a run.
 * The opt-in is read per request so the surface cannot be enabled by accident.
 */
export const localActionsEnabled = (): boolean =>
  process.env.OMEGA_LOCAL_ACTIONS?.trim() === 'on' && Boolean(localActionToken());

type ExecutionOutcome = Pick<LocalActionRun, 'status' | 'exitCode' | 'output' | 'outputTruncated'>;

export function executeLocalAction(
  action: LocalActionDefinition,
  repoRoot: string,
  timeoutMs: number,
  outputLimit: number
): Promise<ExecutionOutcome> {
  return new Promise((settle) => {
    const child = spawn(action.command, action.args, {
      cwd: resolve(repoRoot, action.cwd),
      env: process.env,
      shell: false,
    });

    let output = '';
    let outputTruncated = false;
    let timedOut = false;

    const collect = (chunk: Buffer) => {
      if (outputTruncated) return;
      output += chunk.toString('utf8');
      if (output.length > outputLimit) {
        output = output.slice(0, outputLimit);
        outputTruncated = true;
        child.kill('SIGKILL');
      }
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.on('error', (error) => {
      clearTimeout(timer);
      settle({
        status: 'FAILED',
        exitCode: null,
        output: `${output}${error.message}`,
        outputTruncated,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      const status: LocalActionStatus = timedOut
        ? 'TIMED_OUT'
        : outputTruncated
          ? 'OUTPUT_LIMIT'
          : code === 0
            ? 'SUCCEEDED'
            : 'FAILED';
      settle({ status, exitCode: code, output, outputTruncated });
    });
  });
}

export class LocalActionRunner {
  private runs: LocalActionRun[] = [];
  private active: LocalActionId | null = null;
  private readonly repoRoot: string;
  private readonly timeoutMs: number;
  private readonly outputLimit: number;

  constructor(
    repoRoot: string = process.cwd(),
    timeoutMs: number = LOCAL_ACTION_TIMEOUT_MS,
    outputLimit: number = LOCAL_ACTION_OUTPUT_LIMIT
  ) {
    this.repoRoot = repoRoot;
    this.timeoutMs = timeoutMs;
    this.outputLimit = outputLimit;
  }

  recent(): LocalActionRun[] {
    return this.runs;
  }

  async run(actionId: string): Promise<{ run?: LocalActionRun; error?: 'UNKNOWN_ACTION' | 'BUSY' }> {
    const action = LOCAL_ACTIONS.find((candidate) => candidate.id === actionId);
    if (!action) return { error: 'UNKNOWN_ACTION' };
    if (this.active) return { error: 'BUSY' };

    this.active = action.id;
    const startedAt = Date.now();
    try {
      const outcome = await executeLocalAction(
        action,
        this.repoRoot,
        this.timeoutMs,
        this.outputLimit
      );
      const run: LocalActionRun = {
        id: randomUUID(),
        actionId: action.id,
        label: action.label,
        durationMs: Date.now() - startedAt,
        ...outcome,
      };
      this.runs = [run, ...this.runs].slice(0, RECENT_RUNS);
      return { run };
    } finally {
      this.active = null;
    }
  }
}

const bearer = (authorization?: string): string =>
  authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';

export function registerLocalActionRoutes(
  fastify: FastifyInstance,
  jsonError: JsonError,
  runner: LocalActionRunner = new LocalActionRunner()
): void {
  const describe = async () => ({
    success: true,
    enabled: localActionsEnabled(),
    actions: localActionsEnabled()
      ? LOCAL_ACTIONS.map((action) => ({ id: action.id, label: action.label }))
      : [],
    limitation:
      'Fixed allowlist. No caller-supplied command, argument, or working directory is accepted, and a run is not proof of correctness.',
  });

  const recentRuns = async () => ({ success: true, runs: runner.recent() });

  const runAction = async (request: any, reply: any) => {
    if (!localActionsEnabled()) return jsonError(reply, 403, 'LOCAL_ACTIONS_DISABLED');
    if (bearer(request.headers.authorization) !== localActionToken()) {
      return jsonError(reply, 401, 'ADMIN_ACCESS_REQUIRED');
    }
    const outcome = await runner.run(String(request.params?.id ?? ''));
    if (outcome.error === 'UNKNOWN_ACTION') return jsonError(reply, 404, 'UNKNOWN_LOCAL_ACTION');
    if (outcome.error === 'BUSY') return jsonError(reply, 409, 'LOCAL_ACTION_BUSY');
    return { success: true, run: outcome.run };
  };

  for (const prefix of ['/v1/local-actions', '/api/v1/local-actions']) {
    fastify.get(prefix, describe);
    fastify.get(`${prefix}/runs`, recentRuns);
    fastify.post(`${prefix}/:id/run`, runAction);
  }
}
