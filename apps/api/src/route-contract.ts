export type ApiRouteMethod = 'GET' | 'POST';

export type ParsedApiRouteContract = {
  method: ApiRouteMethod;
  path: string;
};

/**
 * Public HTTP contract for the API runtime.
 *
 * This inventory is intentionally independent from Fastify registration. A
 * supported module must either register every route listed here or be removed
 * from the contract and its tests/docs in the same change.
 */
export const API_ROUTE_INVENTORY = [
  'GET /health',
  'GET /tensor/:size',
  'GET /api/tensor/:size',
  'GET /tensor/:size/export',
  'GET /api/tensor/:size/export',
  'GET /v1/local-actions',
  'GET /v1/local-actions/runs',
  'GET /v1/evals/status',
  'GET /v1/edge/status',
  'GET /v1/continuum/audit',
  'GET /v1/continuum/activation',
  'GET /api/v1/continuum/activation',
  'GET /v1/ecosystem/release',
  'GET /v1/ecosystem/century',
  'GET /v1/okun/state',
  'POST /v1/okun/execute',
  'GET /v1/saos/flow',
  'GET /v1/studio/capabilities',
  'POST /v1/studio/synthesize',
  'GET /v1/reality/tools',
  'POST /v1/reality/dispatch',
  'POST /v1/reality/orchestrate',
  'POST /v1/reality/pipeline/execute',
  'GET /v1/reality/pipeline/stream',
  'GET /v1/reality/tools/status',
  'POST /v1/reality/tools/circuit-breaker',
  'POST /v1/reality/tools/failsafe',
  'GET /v1/reality/browser/presets',
  'POST /v1/reality/browser/browse',
  'POST /v1/reality/browser/intent',
  'GET /v1/presence/state',
  'POST /v1/presence/voice-synth',
  'POST /v1/presence/bridge',
  'POST /v1/presence/continuum-run',
  'GET /v1/house/body',
  'POST /v1/house/body/expand',
  'GET /v1/house/sync',
  'GET /v1/house/water-sync',
  'GET /v1/house/async',
  'GET /api/v1/house/async',
  'GET /v1/house/ete',
  'GET /api/v1/house/ete',
  'GET /v1/house/ete/consents/summary',
  'GET /v1/house/ete/consents',
  'GET /v1/house/ete/consents/:id/export',
  'POST /v1/house/ete/consents',
  'POST /v1/house/ete/consents/:id/revoke',
  'POST /v1/house/ete/consents/:id/delete',
  'POST /v1/house/ete/evaluate',
  'GET /v1/house/ete/sanctuary',
  'GET /api/v1/house/ete/sanctuary',
  'POST /v1/house/ete/sanctuary',
  'POST /api/v1/house/ete/sanctuary',
  'GET /v1/house/ete/resources/summary',
  'GET /api/v1/house/ete/resources/summary',
  'GET /v1/house/ete/resources',
  'GET /api/v1/house/ete/resources',
  'POST /v1/house/ete/resources/observe',
  'POST /api/v1/house/ete/resources/observe',
  'GET /v1/house/ete/actions/summary',
  'GET /api/v1/house/ete/actions/summary',
  'GET /v1/house/ete/actions',
  'GET /api/v1/house/ete/actions',
  'GET /v1/house/ete/actions/:id',
  'GET /api/v1/house/ete/actions/:id',
  'POST /v1/house/ete/actions',
  'POST /api/v1/house/ete/actions',
  'POST /v1/house/ete/actions/:id/approve',
  'POST /api/v1/house/ete/actions/:id/approve',
  'POST /v1/house/ete/actions/:id/override',
  'POST /api/v1/house/ete/actions/:id/override',
  'POST /v1/house/ete/actions/:id/run',
  'POST /api/v1/house/ete/actions/:id/run',
  'POST /v1/house/ete/actions/:id/recover',
  'POST /api/v1/house/ete/actions/:id/recover',
  'POST /v1/house/soul/preflight',
  'POST /api/v1/house/soul/preflight',
  'GET /v1/notion/unification',
  'POST /v1/notion/schema-sync',
  'GET /v1/belville/state',
  'POST /v1/belville/clues/:id/position',
  'POST /v1/belville/clues/:id/decrypt',
  'POST /v1/belville/edges',
  'POST /v1/belville/artifacts/:slug/inspect',
  'POST /v1/belville/decode-six',
  'POST /v1/belville/reset',
  'GET /v1/belville/stream',
  'POST /v1/companion/synthesize',
  'GET /v1/kernel/capabilities',
  'GET /v1/kernel/stats',
  'GET /v1/ecosystem/body',
  'POST /v1/ecosystem/body/expand',
  'GET /v1/ecosystem/equation',
  'POST /v1/ecosystem/equation',
  'POST /v1/ecosystem/equation/expand',
  'GET /v1/mood',
  'GET /v1/therapeutic/state',
  'POST /v1/therapeutic/transition',
  'POST /v1/mood/codex',
  'POST /v1/mood/codex/proposal',
  'GET /v1/navigator/evidence',
  'GET /v1/reality/status',
  'GET /v1/dependencies',
  'POST /v1/attest',
  'POST /v1/cycle',
  'POST /v1/pipeline',
  'GET /v1/value-navigator/proposals',
  'GET /v1/value-navigator/proposals/:proposalId',
  'POST /v1/value-navigator/proposals',
  'POST /v1/value-navigator/proposals/:proposalId/observe',
  'POST /v1/omega/commands/:id/reconciliation',
  'POST /v1/omega/connectors/observe',
  'GET /v1/omega/connectors/observations',
  'GET /v1/omega/workers',
  'POST /v1/omega/workers/register',
  'POST /v1/omega/workers/:workerId/heartbeat',
  'POST /v1/omega/workers/:workerId/lease',
  'POST /v1/omega/workers/:workerId/lease/:leaseId/release',
  'POST /v1/omega/oreade/drop',
  'POST /v1/omega/oreade/proposal',
  'POST /v1/omega/commands',
  'GET /v1/omega/commands',
  'GET /v1/omega/commands/:id',
  'GET /v1/omega/commands/:id/provenance',
  'GET /v1/omega/commands/:id/safety-boundary',
  'POST /v1/omega/commands/:id/admit',
  'POST /v1/omega/commands/:id/approve',
  'POST /v1/omega/commands/:id/execute',
  'POST /v1/omega/commands/:id/lease-execute',
  'POST /v1/omega/commands/:id/observe',
  'POST /v1/omega/commands/:id/verify-reality',
  'GET /v1/omega/divergences',
  'GET /v1/omega/events',
  'POST /v1/omega/coordination/evidence',
  'GET /v1/ecosystem/status',
  'POST /api/execute',
  'POST /execute',
  'POST /chat',
  'POST /api/chat',
  'GET /api/kai/memory',
  'GET /kai/memory',
  'GET /api/kai/memory/:id',
  'GET /kai/memory/:id',
  'POST /api/kai/memory/:id/reconcile',
  'POST /kai/memory/:id/reconcile',
  'GET /v1/block/tip',
  'GET /v1/stream',
  'POST /v1/miner/start',
  'POST /v1/miner/stop',
  'GET /v1/miner/status',
  'GET /v1/mesh/nodes',
  'GET /v1/mesh/simulate',
  'GET /v1/mesh/validate',
  'POST /v1/auth/keypair',
  'POST /v1/block/sign',
  'POST /v1/block/verify-signature',
  'GET /persistence/status',
  'POST /persistence/acknowledge',
  'POST /persistence/reencrypt',
  'GET /jobs',
  'POST /jobs',
  'GET /jobs/:jobId',
  'POST /jobs/:jobId/claim',
  'POST /jobs/:jobId/complete',
  'POST /jobs/:jobId/fail',
  'GET /attest/revocations',
  'POST /attest/revoke',
  'GET /attest/policy',
  'GET /',
  'GET /assets/*',
] as const;

export type ApiRouteContract = (typeof API_ROUTE_INVENTORY)[number];

const API_ROUTE_CONTRACT_PATTERN = /^(GET|POST) (\/[^\s]*)$/;

/**
 * Parse one inventory entry into the exact method/path pair used by Fastify.
 * Keeping this boundary strict prevents a malformed or duplicated string from
 * weakening the compiled route parity check.
 */
export function parseApiRouteContract(contract: string): ParsedApiRouteContract {
  const match = API_ROUTE_CONTRACT_PATTERN.exec(contract);
  if (!match) throw new Error(`invalid API route contract: ${contract}`);
  return { method: match[1] as ApiRouteMethod, path: match[2] };
}

export function validateApiRouteInventory(inventory: readonly string[] = API_ROUTE_INVENTORY): void {
  const seen = new Set<string>();
  for (const contract of inventory) {
    const parsed = parseApiRouteContract(contract);
    const key = `${parsed.method} ${parsed.path}`;
    if (seen.has(key)) throw new Error(`duplicate API route contract: ${key}`);
    seen.add(key);
  }
}

validateApiRouteInventory();
