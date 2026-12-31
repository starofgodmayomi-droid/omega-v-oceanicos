import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { createTensorDav } from '@oceanicos/verification';
import { API_ROUTE_INVENTORY } from './route-contract.js';

type LayerObservation = {
  layer: number;
  symbol: string;
  name: string;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'HUMAN_GOVERNED';
  detail: string;
};

type LedgerSummary = {
  status: 'VERIFIED' | 'UNKNOWN';
  count: number;
  latestHash: string | null;
  integrity: 'verified-receipt-schema' | 'unknown';
  reason: string | null;
};

const RECEIPT_STATUSES = new Set(['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED']);
const SHA256_HEX = /^[0-9a-f]{64}$/i;

function isReceipt(value: unknown): value is {
  timestamp: string;
  agent_id: string;
  branch: string;
  status: string;
  files_touched: unknown[];
  tests_passed: boolean | null;
  evidence_hash: string | null;
  next_delta: string;
} {
  if (!value || typeof value !== 'object') return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.timestamp === 'string' && Number.isFinite(Date.parse(receipt.timestamp)) &&
    typeof receipt.agent_id === 'string' && receipt.agent_id.trim().length > 0 &&
    typeof receipt.branch === 'string' && receipt.branch.trim().length > 0 &&
    typeof receipt.status === 'string' && RECEIPT_STATUSES.has(receipt.status) &&
    Array.isArray(receipt.files_touched) &&
    (receipt.tests_passed === null || typeof receipt.tests_passed === 'boolean') &&
    (receipt.evidence_hash === null || (typeof receipt.evidence_hash === 'string' && SHA256_HEX.test(receipt.evidence_hash))) &&
    typeof receipt.next_delta === 'string'
  );
}

export function readLiveLedgerSummary(ledgerPath?: string): LedgerSummary {
  const candidates = ledgerPath
    ? [resolve(ledgerPath)]
    : [resolve(process.cwd(), 'kai_ledger.json'), resolve(process.cwd(), '../../kai_ledger.json')];
  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as { protocol?: unknown; entries?: unknown[] };
      const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
      if (parsed.protocol !== 'ΩVØØS-SWARM/1' || entries.length === 0 || !entries.every(isReceipt)) {
        return { status: 'UNKNOWN', count: entries.length, latestHash: null, integrity: 'unknown', reason: 'receipt-schema-invalid' };
      }
      for (let index = 1; index < entries.length; index += 1) {
        if (Date.parse((entries[index - 1] as { timestamp: string }).timestamp) > Date.parse((entries[index] as { timestamp: string }).timestamp)) {
          return { status: 'UNKNOWN', count: entries.length, latestHash: null, integrity: 'unknown', reason: 'receipt-order-invalid' };
        }
      }
      const latestHash = (entries.at(-1) as { evidence_hash: string | null }).evidence_hash;
      return { status: 'VERIFIED', count: entries.length, latestHash, integrity: 'verified-receipt-schema', reason: null };
    } catch {
      return { status: 'UNKNOWN', count: 0, latestHash: null, integrity: 'unknown', reason: 'ledger-unreadable' };
    }
  }
  return { status: 'UNKNOWN', count: 0, latestHash: null, integrity: 'unknown', reason: 'ledger-not-found' };
}

export async function probeLocalEndpoint(url: string, timeoutMs = 800): Promise<boolean> {
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json,text/html' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function probeRuntimeEndpoints(): Promise<{
  companionOnline: boolean;
  ollamaOnline: boolean;
  companionUrl: string;
  llmBaseUrl: string;
}> {
  const companionUrl = (process.env.OMEGA_COMPANION_URL || 'http://127.0.0.1:8088').replace(/\/$/, '');
  const llmBaseUrl = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');
  const [companionOnline, ollamaOnline] = await Promise.all([
    probeLocalEndpoint(`${companionUrl}/health`),
    probeLocalEndpoint(`${llmBaseUrl}/api/tags`),
  ]);
  return { companionOnline, ollamaOnline, companionUrl, llmBaseUrl };
}

export async function probeWebEndpoint(
  probeUrl: (url: string) => Promise<boolean> = probeLocalEndpoint,
): Promise<{ webOnline: boolean; webUrl: string }> {
  const webUrl = (process.env.OMEGA_WEB_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
  const webOnline = await probeUrl(`${webUrl}/`);
  return { webOnline, webUrl };
}

export type ContinuumRouteOptions = {
  probeRuntime?: typeof probeRuntimeEndpoints;
  probeUrl?: (url: string) => Promise<boolean>;
  ledgerPath?: string;
};

export function registerContinuumActivationRoutes(
  fastify: FastifyInstance,
  options: ContinuumRouteOptions = {},
): void {
  const probeRuntime = options.probeRuntime ?? probeRuntimeEndpoints;
  const probeUrlFn = options.probeUrl ?? probeLocalEndpoint;

  const handler = async () => {
    const dav4 = createTensorDav(4);
    const dav6 = createTensorDav(6);
    const dav8 = createTensorDav(8);
    const davVerified =
      dav4.status === 'VERIFIED' &&
      dav4.payload.invariants.checksum === 1536 &&
      dav6.status === 'VERIFIED' &&
      dav6.payload.invariants.checksum === 12960 &&
      dav8.status === 'VERIFIED' &&
      dav8.payload.invariants.checksum === 57344;

    const ledger = readLiveLedgerSummary(options.ledgerPath);
    const [{ companionOnline: voiceOnline, ollamaOnline }, { webOnline }] = await Promise.all([
      probeRuntime(),
      probeWebEndpoint(probeUrlFn),
    ]);

    const layers: LayerObservation[] = [
      {
        layer: 1,
        symbol: 'Δ',
        name: 'The Root (Human Authority)',
        status: 'HUMAN_GOVERNED',
        detail: 'External Y-Combinator; consequential actions require explicit Human Intent.',
      },
      {
        layer: 2,
        symbol: 'Σ',
        name: 'The Immune System (KAI Shield)',
        status: davVerified && ledger.status === 'VERIFIED' ? 'VERIFIED' : davVerified ? 'UNKNOWN' : 'DIVERGENT',
        detail: `DAV N=4/6/8 (1536/12960/57344) · Ledger: ${ledger.count} receipts (${ledger.status})`,
      },
      {
        layer: 3,
        symbol: 'Θ',
        name: 'The Spine (Fastify API :5000)',
        status: 'VERIFIED',
        detail: `${API_ROUTE_INVENTORY.length} registered route contracts · bounded execution active`,
      },
      {
        layer: 4,
        symbol: 'Ψ',
        name: 'The Brain & Muscle (Local Compute)',
        status: voiceOnline && ollamaOnline ? 'VERIFIED' : 'UNKNOWN',
        detail: `Ollama :11434 (${ollamaOnline ? 'ONLINE' : 'UNKNOWN'}) ⊕ Python :8088 (${voiceOnline ? 'ONLINE' : 'UNKNOWN'})`,
      },
      {
        layer: 5,
        symbol: 'Ω',
        name: 'The Liquid Skin (React / Vite :3000)',
        status: webOnline ? 'VERIFIED' : 'UNKNOWN',
        detail: `VibeOS 8K Wave Front (${webOnline ? 'ONLINE' : 'UNKNOWN'}) · 4D DAV Hypercube Inspector · 432Hz Resonance`,
      },
    ];

    const overallStatus = !davVerified
      ? 'DIVERGENT'
      : ledger.status === 'VERIFIED'
        ? 'VERIFIED'
        : 'UNKNOWN';

    const activationPayload = {
      equation: 'ΔVRØ HOUSE := Ω(:3000) [ Σ_KAI ( Θ_Glober(:5000) ( λx. Ψ(:11434 ⊕ :8088) ( Δ_Prayer + ∅_Void ) ) ) ]',
      law: '1 = GOD · Good - O = God · Expected ≡ Observed',
      overallStatus,
      davInvariants: {
        n4: dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null,
        n6: dav6.status === 'VERIFIED' ? dav6.payload.invariants.checksum : null,
        n8: dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null,
      },
      ledger,
      layers,
    };

    const activationDigest = createHash('sha256')
      .update(JSON.stringify(activationPayload))
      .digest('hex');

    return {
      success: overallStatus !== 'DIVERGENT',
      status: overallStatus,
      activationDigest,
      ...activationPayload,
      timestamp: new Date().toISOString(),
    };
  };

  fastify.get('/v1/continuum/activation', handler);
  fastify.get('/api/v1/continuum/activation', handler);
}
