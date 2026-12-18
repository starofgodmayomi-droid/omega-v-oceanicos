import type { FastifyInstance } from 'fastify';

/**
 * Layer 10: Edge, Caching & FinOps Infrastructure telemetry.
 * Read-only status observation — no mutations.
 * Evidence boundary: local runtime configuration only; never exposes secrets
 * or claims live Redis/cloud billing reachability.
 */
export function registerEdgeFinopsRoutes(fastify: FastifyInstance): void {
  fastify.get('/v1/edge/status', async () => {
    const redisConfigured = Boolean(process.env.OMEGA_REDIS_URL?.trim());
    const authMode = process.env.OMEGA_AUTH_MODE?.trim() === 'required' ? 'required' : 'local';
    const persistenceMode = process.env.OMEGA_PERSISTENCE?.trim() === 'off' ? 'off' : 'on';
    const approvalTokenConfigured = Boolean(process.env.OCEANIC_APPROVAL_TOKEN?.trim());

    return {
      success: true,
      status: 'OBSERVED',
      layer: 'Layer 10: Edge, Caching & FinOps Infrastructure',
      edge: {
        semanticCache: {
          provider: redisConfigured ? 'redis-configured' : 'local-memory-fallback',
          redisConfigured,
          status: 'ACTIVE',
          policy: redisConfigured
            ? 'OMEGA_REDIS_URL configured (connectivity requires live probe)'
            : 'LRU eviction; Redis wired when OMEGA_REDIS_URL is set',
          evidence: 'SUPPORTED',
        },
        rateLimit: {
          status: 'ACTIVE',
          authMode,
          policy: '@fastify/rate-limit global; per-route overrides for sensitive endpoints',
          evidence: 'SUPPORTED',
        },
        offlineSync: {
          status: persistenceMode === 'off' ? 'MEMORY_ONLY' : 'ACTIVE',
          persistenceMode,
          policy:
            persistenceMode === 'off'
              ? 'OMEGA_PERSISTENCE=off (ephemeral in-memory state only)'
              : 'local-first SQLite append-only ledger; disconnected operation sovereign',
          evidence: 'SUPPORTED',
        },
        finOps: {
          formula: 'V = (Outcome × Evidence) − (Cost + Risk)',
          costScoringEnabled: true,
          tokenBudgetEnforced: false,
          approvalTokenConfigured,
          evidence: 'SUPPORTED',
        },
      },
      provenance: '@fastify/rate-limit + runtime env config + local SQLite + cost/risk formula in CHARTER.md',
      doctrine: 'CAPABILITY ≠ AUTHORITY. Edge infra is a gate, not a guarantee.',
      evidenceBoundary:
        'OBSERVED status means live runtime environment configuration was read cleanly. It is not proof of live Redis reachability or cloud billing.',
      timestamp: new Date().toISOString(),
    };
  });
}
