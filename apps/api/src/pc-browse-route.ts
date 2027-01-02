/**
 * Bounded Sovereign PC Workspace Browse Route (`GET|POST /v1/house/pc/browse`)
 *
 * Exposes read-only inspection of the pinned repository checkout and local PC runtime
 * capabilities without traversing outside the canonical repo root or revealing G_Ø
 * protected channels ({R, Ø}: taproot/, kai_ledger*, .env*, .omega/, *.pem/*.key/*.db).
 */
import { execFile } from 'node:child_process';
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readdirSync,
  readSync,
  realpathSync,
} from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { FastifyInstance } from 'fastify';
import { projectThroughG0NullSpace } from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import { sha256Hex } from './invisible-computer.js';

const execFileAsync = promisify(execFile);

export const PC_BROWSE_VERSION = 'omega.pc-browse.v1' as const;
export const MAX_PC_PATH_LENGTH = 260;
export const MAX_PC_QUERY_LENGTH = 120;
export const MAX_PC_ENTRIES = 80;
export const MAX_PC_FILE_READ_BYTES = 16_384;

export type PcMachineSummary = {
  readonly platform: string;
  readonly arch: string;
  readonly nodeVersion: string;
  readonly repoName: string;
  readonly dockerComposeLocalBrain: boolean;
  readonly apiDistBuilt: boolean;
  readonly companionScript: boolean;
  readonly ollamaCli: string | null;
  readonly dockerCli: string | null;
};

export type PcBrowseDirectoryEntry = {
  readonly name: string;
  readonly path: string;
  readonly type: 'file' | 'directory';
  readonly sizeBytes: number | null;
};

export type PcBrowseSuccess = {
  readonly ok: true;
  readonly version: typeof PC_BROWSE_VERSION;
  readonly kind: 'directory' | 'file';
  readonly relativePath: string;
  readonly query: string | null;
  readonly machine: PcMachineSummary;
  readonly entries?: readonly PcBrowseDirectoryEntry[];
  readonly totalEntries?: number;
  readonly omittedProtectedCount?: number;
  readonly sizeBytes?: number;
  readonly truncated?: boolean;
  readonly binary?: boolean;
  readonly contentHash?: string;
  readonly preview?: string | null;
  readonly matchingLines?: readonly { readonly line: number; readonly text: string }[];
  readonly g0Filter: 'ker(G_0) >= {R, 0} enforced';
  readonly readOnly: true;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly observedAt: string;
};

export type PcBrowseFailure = {
  readonly ok: false;
  readonly statusCode: 400 | 404 | 422;
  readonly code:
    | 'INVALID_PC_BROWSE_PATH'
    | 'INVALID_PC_QUERY'
    | 'PATH_OUTSIDE_REPO'
    | 'G0_KERNEL_VIOLATION'
    | 'PC_PATH_NOT_FOUND';
  readonly message: string;
  readonly g0Violation?: boolean;
};

export type PcBrowseResult = PcBrowseSuccess | PcBrowseFailure;

export type PcBrowseRouteOptions = {
  repoRoot?: string;
  probeMachine?: (canonicalRoot: string) => Promise<PcMachineSummary>;
};

const INTERNAL_SKIP_SEGMENTS = new Set(['.git', 'node_modules', '.omega', 'taproot']);
const INTERNAL_SKIP_FILE_RE =
  /^(?:\.env(?:\..*)?|kai_ledger\.json|kai-ledger\.jsonl|.*\.(?:db|db-shm|db-wal|sqlite|sqlite3|pem|key|p12|pfx|embeddings\.jsonl))$/i;

function toPosix(relPath: string): string {
  return relPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

export function resolveWorkspaceRoot(startDir: string = process.cwd()): string {
  let cursor = path.resolve(startDir);
  for (let depth = 0; depth < 6; depth += 1) {
    if (
      existsSync(path.join(cursor, 'package.json')) &&
      existsSync(path.join(cursor, 'packages', 'mini', 'package.json'))
    ) {
      return realpathSync(cursor);
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  return realpathSync(path.resolve(startDir));
}

async function isG0OrInternalPath(relPosix: string): Promise<boolean> {
  if (!relPosix || relPosix === '.') return false;
  const parts = relPosix.split('/').filter(Boolean);
  for (const part of parts) {
    if (INTERNAL_SKIP_SEGMENTS.has(part.toLowerCase())) return true;
    if (part.toLowerCase().startsWith('.env')) return true;
    if (INTERNAL_SKIP_FILE_RE.test(part)) return true;
  }
  const projection = await projectThroughG0NullSpace({ surfacePaths: [relPosix] });
  return projection.violationDetected;
}

async function probeCliVersion(command: 'ollama' | 'docker'): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(command, ['--version'], {
      timeout: 1500,
      windowsHide: true,
    });
    const lines = stdout
      .trim()
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return lines.find((line) => !/^warning:/i.test(line)) ?? lines[0] ?? 'installed';
  } catch {
    return null;
  }
}

export async function collectLocalPcMachineSummary(canonicalRoot: string): Promise<PcMachineSummary> {
  const [ollamaCli, dockerCli] = await Promise.all([
    probeCliVersion('ollama'),
    probeCliVersion('docker'),
  ]);
  return {
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    repoName: path.basename(canonicalRoot),
    dockerComposeLocalBrain: existsSync(path.join(canonicalRoot, 'docker-compose.local-brain.yml')),
    apiDistBuilt: existsSync(path.join(canonicalRoot, 'apps', 'api', 'dist', 'index.js')),
    companionScript: existsSync(path.join(canonicalRoot, 'companion', 'python', 'main.py')),
    ollamaCli,
    dockerCli,
  };
}

export async function executePcBrowse(
  rawPathInput: unknown,
  rawQueryInput?: unknown,
  options: PcBrowseRouteOptions = {},
): Promise<PcBrowseResult> {
  if (rawPathInput !== undefined && rawPathInput !== null && typeof rawPathInput !== 'string') {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PC_BROWSE_PATH',
      message: 'path must be a string relative to the repository root.',
    };
  }
  if (rawQueryInput !== undefined && rawQueryInput !== null && typeof rawQueryInput !== 'string') {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PC_QUERY',
      message: 'query must be a string.',
    };
  }

  const rawPath = (rawPathInput ?? '.').trim();
  const query = typeof rawQueryInput === 'string' ? rawQueryInput.trim() : '';

  if (rawPath.length > MAX_PC_PATH_LENGTH || rawPath.includes('\0')) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PC_BROWSE_PATH',
      message: `path must be at most ${MAX_PC_PATH_LENGTH} characters without NUL bytes.`,
    };
  }
  if (query.length > MAX_PC_QUERY_LENGTH || query.includes('\0')) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_PC_QUERY',
      message: `query must be at most ${MAX_PC_QUERY_LENGTH} characters.`,
    };
  }

  if (
    rawPath.startsWith('/') ||
    rawPath.startsWith('\\') ||
    /^[a-zA-Z]:/.test(rawPath) ||
    rawPath.startsWith('~')
  ) {
    return {
      ok: false,
      statusCode: 400,
      code: 'PATH_OUTSIDE_REPO',
      message: 'Absolute, home, UNC, and drive-prefixed paths are blocked; use a relative repository path.',
    };
  }

  const canonicalRoot = options.repoRoot
    ? realpathSync(path.resolve(options.repoRoot))
    : resolveWorkspaceRoot(process.cwd());

  const candidatePath = path.resolve(canonicalRoot, rawPath || '.');
  const logicalRel = path.relative(canonicalRoot, candidatePath);
  if (logicalRel.startsWith('..') || path.isAbsolute(logicalRel)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'PATH_OUTSIDE_REPO',
      message: 'Path traversal outside the canonical repository root is blocked.',
    };
  }

  const logicalRelPosix = toPosix(logicalRel) || '.';
  if (await isG0OrInternalPath(logicalRelPosix)) {
    return {
      ok: false,
      statusCode: 422,
      code: 'G0_KERNEL_VIOLATION',
      message: 'Blocked by G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}).',
      g0Violation: true,
    };
  }

  let realTarget: string;
  try {
    realTarget = realpathSync(candidatePath);
  } catch (err: any) {
    if (err?.code === 'ENOENT' || err?.code === 'ENOTDIR') {
      return {
        ok: false,
        statusCode: 404,
        code: 'PC_PATH_NOT_FOUND',
        message: 'Requested relative path does not exist inside the repository.',
      };
    }
    throw err;
  }

  const realRel = path.relative(canonicalRoot, realTarget);
  if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'PATH_OUTSIDE_REPO',
      message: 'Resolved path escapes the canonical repository root.',
    };
  }

  const relPosix = toPosix(realRel) || '.';
  if (await isG0OrInternalPath(relPosix)) {
    return {
      ok: false,
      statusCode: 422,
      code: 'G0_KERNEL_VIOLATION',
      message: 'Resolved target violates G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}).',
      g0Violation: true,
    };
  }

  const machine = options.probeMachine
    ? await options.probeMachine(canonicalRoot)
    : await collectLocalPcMachineSummary(canonicalRoot);

  const queryLower = query.toLowerCase();
  let fd: number | null = null;
  let isDir = false;
  try {
    fd = openSync(realTarget, constants.O_RDONLY);
  } catch (err: any) {
    if (err?.code === 'ENOENT' || err?.code === 'ENOTDIR') {
      return {
        ok: false,
        statusCode: 404,
        code: 'PC_PATH_NOT_FOUND',
        message: 'Requested relative path does not exist inside the repository.',
      };
    }
    if (err?.code === 'EISDIR' || err?.code === 'EPERM' || err?.code === 'EACCES') {
      isDir = true;
    } else {
      throw err;
    }
  }

  if (fd !== null) {
    try {
      const stats = fstatSync(fd);
      if (stats.isDirectory()) {
        isDir = true;
      } else {
        const readLen = Math.min(stats.size, MAX_PC_FILE_READ_BYTES);
        const buffer = Buffer.alloc(readLen);
        readSync(fd, buffer, 0, readLen, 0);

        const binary = buffer.includes(0);
        const preview = binary ? null : buffer.toString('utf8');
        const matchingLines =
          preview && queryLower
            ? preview
                .split(/\r?\n/)
                .map((lineText, idx) => ({ line: idx + 1, text: lineText.slice(0, 200) }))
                .filter((item) => item.text.toLowerCase().includes(queryLower))
                .slice(0, 20)
            : undefined;

        return {
          ok: true,
          version: PC_BROWSE_VERSION,
          kind: 'file',
          relativePath: relPosix,
          query: query || null,
          machine,
          sizeBytes: stats.size,
          truncated: stats.size > MAX_PC_FILE_READ_BYTES,
          binary,
          contentHash: sha256Hex(buffer.toString('base64')),
          preview,
          ...(matchingLines ? { matchingLines } : {}),
          g0Filter: 'ker(G_0) >= {R, 0} enforced',
          readOnly: true,
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
          observedAt: new Date().toISOString(),
        };
      }
    } finally {
      closeSync(fd);
    }
  }

  if (!isDir) {
    return {
      ok: false,
      statusCode: 404,
      code: 'PC_PATH_NOT_FOUND',
      message: 'Requested relative path does not exist inside the repository.',
    };
  }

  const dirEntries = readdirSync(realTarget, { withFileTypes: true });
  const visible: PcBrowseDirectoryEntry[] = [];
  let omittedProtectedCount = 0;

  for (const dirent of dirEntries) {
    const childRel = relPosix === '.' ? dirent.name : `${relPosix}/${dirent.name}`;
    if (await isG0OrInternalPath(childRel)) {
      omittedProtectedCount += 1;
      continue;
    }
    if (queryLower && !childRel.toLowerCase().includes(queryLower)) {
      continue;
    }
    const childIsDir = dirent.isDirectory();
    let sizeBytes: number | null = null;
    if (!childIsDir && !dirent.isSymbolicLink()) {
      try {
        sizeBytes = lstatSync(path.join(realTarget, dirent.name)).size;
      } catch {
        sizeBytes = null;
      }
    }
    visible.push({
      name: dirent.name,
      path: childRel,
      type: childIsDir ? 'directory' : 'file',
      sizeBytes,
    });
  }

  visible.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    ok: true,
    version: PC_BROWSE_VERSION,
    kind: 'directory',
    relativePath: relPosix,
    query: query || null,
    machine,
    entries: visible.slice(0, MAX_PC_ENTRIES),
    totalEntries: visible.length,
    omittedProtectedCount,
    g0Filter: 'ker(G_0) >= {R, 0} enforced',
    readOnly: true,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    observedAt: new Date().toISOString(),
  };
}

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

export function registerPcBrowseRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: PcBrowseRouteOptions = {},
): void {
  const handleBrowse = async (request: any, reply: any, input: { path?: unknown; query?: unknown }) => {
    const sanctuary = consentStore.getSanctuaryStatus();
    const result = await executePcBrowse(input.path, input.query, options);
    if (!result.ok) {
      if (result.statusCode === 422) {
        return reply.status(422).send({
          success: false,
          version: PC_BROWSE_VERSION,
          status: 'DIVERGENT',
          code: result.code,
          violationDetected: true,
          sanctuary,
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
          error: result.message,
        });
      }
      return jsonError(reply, result.statusCode, result.code, {
        detail: result.message,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
      });
    }

    return reply.status(200).send({
      success: true,
      sanctuary,
      ...result,
    });
  };

  for (const routePath of ['/v1/house/pc/browse', '/api/v1/house/pc/browse']) {
    fastify.get(routePath, async (request: any, reply) => {
      const queryObj = (request.query ?? {}) as Record<string, unknown>;
      return handleBrowse(request, reply, {
        path: queryObj.path,
        query: queryObj.query,
      });
    });

    fastify.post(routePath, async (request: any, reply) => {
      const body = request.body;
      if (body !== undefined && (typeof body !== 'object' || body === null || Array.isArray(body))) {
        return jsonError(reply, 400, 'INVALID_PC_BROWSE_PAYLOAD', {
          detail: 'JSON object body required.',
        });
      }
      const record = (body ?? {}) as Record<string, unknown>;
      return handleBrowse(request, reply, {
        path: record.path,
        query: record.query,
      });
    });
  }
}
