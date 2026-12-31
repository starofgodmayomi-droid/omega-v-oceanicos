import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  OKUN_ARTIFACT_KINDS,
  OKUN_BASINS,
  OKUN_DOMAINS,
  OKUN_ENTITY_NAMES,
  OKUN_MODES,
  OKUN_OS_CONTRACT,
  OKUN_PARITY_AXIOM,
  OKUN_TRILINGUAL_PARITY,
  compressOkunWaterAndOil,
  evaluateOkunCycle,
  compressDeclaredWaterAndOil,
  isOkunArtifactKind,
  isOkunBasin,
  isOkunDomain,
  isOkunImpact,
  isOkunMode,
  type OkunCycleResult,
} from '@oceanicos/mini';
import { createTensorDav } from '@oceanicos/verification';
import { openDatabase, type SqliteDb } from './sqlite.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function tokensMatchTimingSafe(provided: string, expected: string): boolean {
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

function readSingleHeader(
  request: { headers: Record<string, unknown>; raw?: { rawHeaders?: string[] } },
  headerName: string,
): { ok: true; value: string } | { ok: false } {
  const target = headerName.toLowerCase();
  const rawHeaders = request.raw?.rawHeaders;
  if (Array.isArray(rawHeaders)) {
    let seen = 0;
    for (let i = 0; i < rawHeaders.length; i += 2) {
      if (typeof rawHeaders[i] === 'string' && rawHeaders[i].toLowerCase() === target) {
        seen += 1;
        if (seen > 1) {
          return { ok: false };
        }
      }
    }
  }
  const raw = request.headers[target];
  if (raw === undefined) {
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false };
  }
  return { ok: true, value: raw.trim() };
}

function parseIdempotencyPayload(rawJson: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export class OlokunMemoryStore {
  private readonly db: SqliteDb;

  constructor(dbPath: string) {
    this.db = openDatabase(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS okun_memory (
        id TEXT PRIMARY KEY,
        memory_tier TEXT NOT NULL CHECK (memory_tier IN ('working', 'episodic', 'semantic')),
        basin TEXT NOT NULL,
        domain TEXT NOT NULL,
        mode TEXT NOT NULL,
        intent_sanitized TEXT NOT NULL,
        artifact_kind TEXT,
        status TEXT NOT NULL,
        digest TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS okun_idempotency (
        idempotency_key TEXT PRIMARY KEY,
        request_hash TEXT NOT NULL,
        status_code INTEGER NOT NULL,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS okun_ledger_entries (
        id TEXT PRIMARY KEY,
        cycle_id TEXT NOT NULL,
        basin TEXT NOT NULL,
        domain TEXT NOT NULL,
        account TEXT NOT NULL,
        debit_minor INTEGER NOT NULL CHECK (debit_minor >= 0),
        credit_minor INTEGER NOT NULL CHECK (credit_minor >= 0),
        currency TEXT NOT NULL,
        digest TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  findIdempotency(key: string): {
    requestHash: string;
    statusCode: number;
    responseJson: string;
  } | null {
    const row = this.db
      .prepare('SELECT request_hash, status_code, response_json FROM okun_idempotency WHERE idempotency_key = ?')
      .get(key) as
      | { request_hash: string; status_code: number; response_json: string }
      | undefined;
    if (!row) return null;
    return {
      requestHash: row.request_hash,
      statusCode: row.status_code,
      responseJson: row.response_json,
    };
  }

  saveIdempotency(key: string, requestHash: string, statusCode: number, payload: unknown, createdAt: string): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO okun_idempotency (idempotency_key, request_hash, status_code, response_json, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(key, requestHash, statusCode, JSON.stringify(payload), createdAt);
  }

  recordCycle(result: OkunCycleResult): string {
    const cycleId = randomUUID();
    const episodicId = `epi_${cycleId}`;
    this.db
      .prepare(
        `INSERT INTO okun_memory (
          id, memory_tier, basin, domain, mode, intent_sanitized, artifact_kind, status, digest, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        episodicId,
        'episodic',
        result.basin,
        result.domain,
        result.mode,
        result.sanitizedIntent,
        result.artifact?.kind ?? null,
        result.status,
        result.cycleDigest,
        result.timestamp,
      );

    if (result.cycleDigest && (result.status === 'VERIFIED' || result.status === 'OBSERVED')) {
      for (let index = 0; index < result.ledger.entries.length; index += 1) {
        const entry = result.ledger.entries[index];
        this.db
          .prepare(
            `INSERT INTO okun_ledger_entries (
              id, cycle_id, basin, domain, account, debit_minor, credit_minor, currency, digest, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            `${cycleId}_entry_${index}`,
            cycleId,
            result.basin,
            result.domain,
            entry.account,
            entry.debit_minor,
            entry.credit_minor,
            entry.currency,
            result.cycleDigest,
            result.timestamp,
          );
      }
    }

    return cycleId;
  }

  summarize(): {
    memoryCount: number;
    ledgerEntryCount: number;
    idempotencyCount: number;
    recentMemory: Array<{
      id: string;
      tier: string;
      basin: string;
      domain: string;
      mode: string;
      status: string;
      digest: string | null;
      createdAt: string;
    }>;
  } {
    const memRow = this.db.prepare('SELECT COUNT(*) AS count FROM okun_memory').get() as { count: number };
    const ledgerRow = this.db.prepare('SELECT COUNT(*) AS count FROM okun_ledger_entries').get() as { count: number };
    const idemRow = this.db.prepare('SELECT COUNT(*) AS count FROM okun_idempotency').get() as { count: number };
    const recentRows = this.db
      .prepare(
        `SELECT id, memory_tier, basin, domain, mode, status, digest, created_at
         FROM okun_memory ORDER BY rowid DESC LIMIT 10`,
      )
      .all() as Array<{
      id: string;
      memory_tier: string;
      basin: string;
      domain: string;
      mode: string;
      status: string;
      digest: string | null;
      created_at: string;
    }>;

    return {
      memoryCount: Number(memRow?.count ?? 0),
      ledgerEntryCount: Number(ledgerRow?.count ?? 0),
      idempotencyCount: Number(idemRow?.count ?? 0),
      recentMemory: recentRows.map((row) => ({
        id: row.id,
        tier: row.memory_tier,
        basin: row.basin,
        domain: row.domain,
        mode: row.mode,
        status: row.status,
        digest: row.digest,
        createdAt: row.created_at,
      })),
    };
  }

  close(): void {
    this.db.close?.();
  }
}

export type OkunRouteOptions = {
  approvalTokenResolver?: () => string | undefined;
};

export function registerOkunRoutes(
  fastify: FastifyInstance,
  store: OlokunMemoryStore,
  jsonError: JsonError,
  options: OkunRouteOptions = {},
): void {
  const resolveApprovalToken =
    options.approvalTokenResolver ?? (() => process.env.OCEANIC_APPROVAL_TOKEN);

  fastify.get('/v1/okun/state', async () => {
    const expectedToken = resolveApprovalToken()?.trim() ?? '';
    const dav4 = createTensorDav(4);
    const checksumN4 = dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null;
    const summary = store.summarize();
    return {
      success: true,
      status: checksumN4 === 1536 ? 'OBSERVED' : 'DIVERGENT',
      kernel: {
        contract: OKUN_OS_CONTRACT,
        entities: OKUN_ENTITY_NAMES,
        trilingualParity: OKUN_TRILINGUAL_PARITY,
        axiom: OKUN_PARITY_AXIOM,
        basins: OKUN_BASINS,
        domains: OKUN_DOMAINS,
        modes: OKUN_MODES,
        artifacts: OKUN_ARTIFACT_KINDS,
        loop: ['Sync.Wu', 'Sync/Kai', 'Sync/Compress', 'Sync/Drop'],
        active_ui_cards: 0,
        approvalTokenConfigured: Boolean(expectedToken),
        tensorChecksumN4: checksumN4,
      },
      criticalCompression: compressDeclaredWaterAndOil(),
      olokunMemory: summary,
      evidenceBoundary:
        'STATE_OBSERVED_ONLY: Òkun.OS telemetry reports runtime capabilities and SQLite OlokunMemory counts; live_gated mutations remain blocked without a matching X-Approval-Token.',
      timestamp: new Date().toISOString(),
    };
  });

  const compressHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    if (query.intent !== undefined && typeof query.intent !== 'string') {
      return jsonError(reply, 400, 'INVALID_OKUN_QUERY', {
        status: 'DIVERGENT',
        field: 'intent',
      });
    }
    const expectedToken = resolveApprovalToken()?.trim() ?? '';
    const summary = store.summarize();
    const compression = compressOkunWaterAndOil({
      intent: typeof query.intent === 'string' ? query.intent : undefined,
      approvalTokenConfigured: Boolean(expectedToken),
      expectedApprovalToken: expectedToken || undefined,
      recentRecords: summary.recentMemory,
    });
    return reply.status(compression.status === 'DIVERGENT' ? 503 : 200).send({
      success: compression.status !== 'DIVERGENT',
      ...compression,
    });
  };

  for (const path of ['/v1/okun/compress', '/api/v1/okun/compress']) {
    fastify.get(path, compressHandler);
  }

  fastify.post('/v1/okun/execute', async (request, reply) => {
    const rawBody = request.body;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return jsonError(reply, 400, 'INVALID_OKUN_BODY');
    }
    const body = rawBody as Record<string, unknown>;

    if (typeof body.intent !== 'string') {
      return jsonError(reply, 400, 'INTENT_REQUIRED');
    }
    if (body.basin !== undefined && !isOkunBasin(body.basin)) {
      return jsonError(reply, 400, 'INVALID_OKUN_BASIN', { allowed: OKUN_BASINS });
    }
    if (body.domain !== undefined && !isOkunDomain(body.domain)) {
      return jsonError(reply, 400, 'INVALID_OKUN_DOMAIN', { allowed: OKUN_DOMAINS });
    }
    if (body.mode !== undefined && !isOkunMode(body.mode)) {
      return jsonError(reply, 400, 'INVALID_OKUN_MODE', { allowed: OKUN_MODES });
    }
    if (body.artifactKind !== undefined && !isOkunArtifactKind(body.artifactKind)) {
      return jsonError(reply, 400, 'INVALID_OKUN_ARTIFACT_KIND', { allowed: OKUN_ARTIFACT_KINDS });
    }
    if (body.impact !== undefined && !isOkunImpact(body.impact)) {
      return jsonError(reply, 400, 'INVALID_OKUN_IMPACT');
    }
    if (body.externalMutation !== undefined && typeof body.externalMutation !== 'boolean') {
      return jsonError(reply, 400, 'INVALID_EXTERNAL_MUTATION', {
        status: 'DIVERGENT',
        allowed: 'boolean',
      });
    }

    const idempotencyHeader = readSingleHeader(request, 'idempotency-key');
    if (!idempotencyHeader.ok) {
      return jsonError(reply, 400, 'INVALID_IDEMPOTENCY_KEY', { status: 'DIVERGENT' });
    }
    const idempotencyKey = idempotencyHeader.value.length > 0 ? idempotencyHeader.value.slice(0, 128) : null;

    const approvalHeader = readSingleHeader(request, 'x-approval-token');
    if (!approvalHeader.ok) {
      return jsonError(reply, 400, 'INVALID_APPROVAL_TOKEN', { status: 'DIVERGENT' });
    }
    const providedApprovalToken = approvalHeader.value || undefined;
    const expectedApprovalToken = resolveApprovalToken()?.trim() ?? '';

    const result = evaluateOkunCycle(
      {
        intent: body.intent,
        basin: body.basin,
        domain: body.domain,
        mode: body.mode,
        impact: body.impact,
        externalMutation: body.externalMutation === true,
        artifactKind: body.artifactKind,
        ledgerEntries: body.ledgerEntries as any,
      },
      {
        providedApprovalToken,
        expectedApprovalToken: expectedApprovalToken || undefined,
      },
    );

    // Bind idempotency keys to a digest of the exact approval credential, never just its presence.
    const approvalTokenDigest = providedApprovalToken ? sha256Hex(providedApprovalToken) : null;
    const requestHash = sha256Hex(
      JSON.stringify({
        requestDigest: result.requestDigest,
        approvalTokenDigest,
      }),
    );

    if (idempotencyKey) {
      const existing = store.findIdempotency(idempotencyKey);
      if (existing) {
        if (existing.requestHash !== requestHash) {
          return jsonError(reply, 409, 'IDEMPOTENCY_CONFLICT', {
            status: 'DIVERGENT',
            idempotencyKey,
          });
        }
        const parsed = parseIdempotencyPayload(existing.responseJson);
        if (!parsed) {
          return jsonError(reply, 500, 'IDEMPOTENCY_CORRUPT', {
            status: 'DIVERGENT',
            idempotencyKey,
          });
        }
        if (
          parsed.approvalRequired === true &&
          parsed.status === 'VERIFIED' &&
          (!providedApprovalToken ||
            !expectedApprovalToken ||
            !tokensMatchTimingSafe(providedApprovalToken, expectedApprovalToken))
        ) {
          return jsonError(reply, 403, 'APPROVAL_TOKEN_STALE', {
            status: 'NOT_EXECUTED',
            idempotencyKey,
          });
        }
        return reply.status(existing.statusCode).send({ ...parsed, replayed: true });
      }
    }

    let cycleId: string | null = null;
    if (result.status === 'VERIFIED' || result.status === 'OBSERVED') {
      cycleId = store.recordCycle(result);
    }

    const responsePayload = {
      success: result.status === 'VERIFIED' || result.status === 'OBSERVED',
      replayed: false,
      cycleId,
      ...result,
    };

    if (idempotencyKey) {
      store.saveIdempotency(idempotencyKey, requestHash, 200, responsePayload, result.timestamp);
    }

    return reply.status(200).send(responsePayload);
  });
}
