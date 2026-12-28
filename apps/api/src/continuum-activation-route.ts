import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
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

async function probeLocalEndpoint(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(800),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const COMPANION_SIZES = [
  { key: 'n4', n: 4, checksum: 1536 },
  { key: 'n6', n: 6, checksum: 12960 },
  { key: 'n8', n: 8, checksum: 57344 },
] as const;

type CompanionTensor = {
  n: 4 | 6 | 8;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  checksum: number | null;
  origin: number | null;
  detail: string;
};

async function readCompanionTensor(companionUrl: string, n: 4 | 6 | 8, checksum: number): Promise<CompanionTensor> {
  const width = n * n;
  const unknown = (detail: string): CompanionTensor => ({ n, status: 'UNKNOWN', checksum: null, origin: null, detail });
  try {
    const response = await fetch(`${companionUrl}/tensor/${n}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return unknown(`HTTP_${response.status}`);
    const body = await response.json() as { values?: unknown };
    const values = body.values;
    if (!Array.isArray(values) || values.length !== width) {
      return { n, status: 'DIVERGENT', checksum: null, origin: null, detail: 'shape' };
    }
    let sum = 0;
    for (let row = 0; row < width; row += 1) {
      const line = values[row];
      if (!Array.isArray(line) || line.length !== width) {
        return { n, status: 'DIVERGENT', checksum: null, origin: null, detail: 'shape' };
      }
      const i = Math.floor(row / n);
      const j = row % n;
      for (let column = 0; column < width; column += 1) {
        const cell = line[column];
        const expected = i + j + Math.floor(column / n) + (column % n);
        if (cell !== expected) {
          return { n, status: 'DIVERGENT', checksum: null, origin: null, detail: `cell ${row},${column}` };
        }
        sum += cell;
      }
    }
    const origin = Number(values[0]?.[0]);
    if (sum !== checksum || origin !== 0) {
      return { n, status: 'DIVERGENT', checksum: sum, origin, detail: 'checksum' };
    }
    return { n, status: 'VERIFIED', checksum, origin: 0, detail: `GET /tensor/${n} matched i+j+k+l` };
  } catch (error) {
    return unknown(error instanceof Error ? error.message : 'unreachable');
  }
}

type MirrorObservation = {
  status: 'OBSERVED' | 'DEGRADED' | 'UNKNOWN';
  http: number;
  surface: 'static-public' | null;
  render8k: 'NOT_EXECUTED';
  detail: string;
};

async function readMirror(mirrorUrl: string): Promise<MirrorObservation> {
  try {
    const response = await fetch(mirrorUrl, {
      headers: { accept: 'text/html' },
      signal: AbortSignal.timeout(800),
    });
    if (!response.ok) {
      return { status: 'UNKNOWN', http: response.status, surface: null, render8k: 'NOT_EXECUTED', detail: `HTTP_${response.status}. 8K render NOT_EXECUTED.` };
    }
    const html = await response.text();
    if (!html.includes('id="house-drop"')) {
      return {
        status: 'DEGRADED',
        http: response.status,
        surface: null,
        render8k: 'NOT_EXECUTED',
        detail: 'Port 3000 answered, but it was not the house page. 8K render NOT_EXECUTED.',
      };
    }
    return {
      status: 'OBSERVED',
      http: response.status,
      surface: 'static-public',
      render8k: 'NOT_EXECUTED',
      detail: 'GET / returned the static house page. 8K render NOT_EXECUTED.',
    };
  } catch (error) {
    return {
      status: 'UNKNOWN',
      http: 0,
      surface: null,
      render8k: 'NOT_EXECUTED',
      detail: `${error instanceof Error ? error.message : 'unreachable'}. 8K render NOT_EXECUTED.`,
    };
  }
}

function houseNext(
  tensors: { n4: CompanionTensor; n6: CompanionTensor; n8: CompanionTensor },
  generation: GenerationObservation,
  mirror: MirrorObservation,
): string {
  const missing = [tensors.n4, tensors.n6, tensors.n8].find((item) => item.status !== 'VERIFIED');
  if (missing) return `Companion N=${missing.n} is ${missing.status}. Do not compress past the tensor floor.`;
  if (generation.binary === 'ABSENT') return 'Ollama binary is ABSENT. Generation is NOT_EXECUTED. Do not promote Ψ.';
  if (generation.http !== 'UP') return 'Ollama binary is PRESENT. :11434 did not answer. Generation is NOT_EXECUTED. Do not promote Ψ.';
  if (mirror.status !== 'OBSERVED') return `Mirror is ${mirror.status}. 8K render stays NOT_EXECUTED. Generation is NOT_EXECUTED.`;
  return 'Ollama HTTP is up. Generation is still NOT_EXECUTED. The 8K render and the Composio mesh stay NOT_EXECUTED.';
}

export type GenerationObservation = {
  status: 'NOT_EXECUTED';
  binary: 'PRESENT' | 'ABSENT';
  http: 'UP' | 'DOWN';
  completion: null;
};

export function probeOllamaBinary(command = 'ollama'): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(command, ['--version'], { timeout: 800 }, (error) => {
      if (!error) {
        resolve(true);
        return;
      }
      resolve((error as NodeJS.ErrnoException).code !== 'ENOENT');
    });
  });
}

export function observeGeneration(httpUp: boolean, binaryPresent: boolean): GenerationObservation {
  return {
    status: 'NOT_EXECUTED',
    binary: binaryPresent ? 'PRESENT' : 'ABSENT',
    http: httpUp ? 'UP' : 'DOWN',
    completion: null,
  };
}

export function registerContinuumActivationRoutes(fastify: FastifyInstance): void {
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

    const ledger = readLiveLedgerSummary();
    const companionUrl = (process.env.OMEGA_COMPANION_URL || 'http://127.0.0.1:8088').replace(/\/$/, '');
    const llmBaseUrl = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');

    const mirrorUrl = (process.env.OMEGA_MIRROR_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
    const [n4spec, n6spec, n8spec] = COMPANION_SIZES;
    const [voiceOnline, ollamaOnline, binaryPresent, n4, n6, n8, mirror] = await Promise.all([
      probeLocalEndpoint(`${companionUrl}/voice`),
      probeLocalEndpoint(`${llmBaseUrl}/api/tags`),
      probeOllamaBinary(),
      readCompanionTensor(companionUrl, n4spec.n, n4spec.checksum),
      readCompanionTensor(companionUrl, n6spec.n, n6spec.checksum),
      readCompanionTensor(companionUrl, n8spec.n, n8spec.checksum),
      readMirror(`${mirrorUrl}/`),
    ]);
    const generation = observeGeneration(ollamaOnline, binaryPresent);
    const companionTensors = { n4, n6, n8 };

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
        status: 'UNKNOWN',
        detail: `${API_ROUTE_INVENTORY.length} route contracts are registered. Composio mesh NOT_EXECUTED. A registered route is not VERIFIED.`,
      },
      {
        layer: 4,
        symbol: 'Ψ',
        name: 'The Brain & Muscle (Local Compute)',
        status: 'UNKNOWN',
        detail: `Ollama binary ${generation.binary}. :11434 ${generation.http}. Generation NOT_EXECUTED. Companion /voice ${voiceOnline ? 'HTTP_UP' : 'DOWN'}. Companion tensor ${n4.status}/${n6.status}/${n8.status}. HTTP up is not a completion.`,
      },
      {
        layer: 5,
        symbol: 'Ω',
        name: 'The Liquid Skin (React / Vite :3000)',
        status: 'UNKNOWN',
        detail: `Mirror ${mirror.status}. ${mirror.detail}`,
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
      entityStatus: 'PARTIAL_SYNC',
      totalSync: false,
      statusScope: 'law-and-ledger',
      drop: 'Where possibility takes form. Where reality meets creativity. One house. Infinite expressions.',
      dropScope: 'name',
      companionTensor: n4,
      companionTensors,
      mirror,
      generation,
      next: houseNext(companionTensors, generation, mirror),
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
