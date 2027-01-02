import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import https from 'node:https';
import http from 'node:http';
import { isIP } from 'node:net';
import type { FastifyInstance } from 'fastify';
import {
  authoritySatisfies,
  compressTowardUpgrade,
  deriveAuthorityLevel,
  executeElion,
  expectedOutcomeFor,
  requiredAuthorityFor,
  scanIntent,
  sha256Hex,
  verifyOmega,
} from './invisible-computer.js';
import type { KaiMemoryStore } from './kai-memory.js';
import { runRealityPipeline } from './reality-tools-route.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

const ALLOWED_LOCAL_PORTS = new Set([3000, 3001, 5000, 8088, 11434]);
const MAX_RESPONSE_BYTES = 65_536;
const MAX_EXCERPT_CHARS = 3_000;
const MAX_LINKS = 25;
const MAX_HISTORY_ENTRIES = 50;
const FETCH_TIMEOUT_MS = 8_000;

export interface RealityBrowserPreset {
  id: string;
  label: string;
  url: string;
  scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
  mode: 'iframe-or-inspect' | 'reader';
  description: string;
}

export interface BrowserHistoryEntry {
  id: string;
  url: string;
  scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
  httpStatus: number;
  title: string;
  contentType: string;
  bytes: number;
  contentHash: string;
  elapsedMs: number;
  observedAt: string;
}

import type { EteOutboundCheckResult } from './ete-consent-store.js';

export interface RealityBrowserOptions {
  readonly browserFetch?: typeof fetch;
  readonly kaiMemory?: KaiMemoryStore;
  readonly onEvent?: (event: string, data: Record<string, unknown>) => void;
  readonly checkSanctuaryEgress?: (input: {
    route: 'reality-browser-public-web';
    host: string;
    url?: string;
  }) => EteOutboundCheckResult;
}

const BROWSER_PRESETS: readonly RealityBrowserPreset[] = [
  {
    id: 'vibe-os',
    label: 'VibeOS (:3000)',
    url: 'http://127.0.0.1:3000/',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Primary Ω∞v OCEANICOS VibeOS & Verification Console',
  },
  {
    id: 'belville-terminal',
    label: 'Belville Terminal (:3000)',
    url: 'http://127.0.0.1:3000/?terminal=belville',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Project Belville Simulant Terminal in Web OS',
  },
  {
    id: 'belville-next',
    label: 'Project Belville (:3001)',
    url: 'http://127.0.0.1:3001/',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'iframe-or-inspect',
    description: 'Next.js 16.5.0 Project Belville Corkboard & Telemetry UI',
  },
  {
    id: 'continuum-audit',
    label: 'Continuum Audit (:5000)',
    url: 'http://127.0.0.1:5000/v1/continuum/audit',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'Fastify API 37/37 Drop Surface & 10-Organ Spine Telemetry',
  },
  {
    id: 'companion-tensor',
    label: 'Python Companion (:8088)',
    url: 'http://127.0.0.1:8088/tensor/4',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'NumPy Tensor DAV Checksum Engine on Port 8088',
  },
  {
    id: 'ollama-models',
    label: 'Ollama Models (:11434)',
    url: 'http://127.0.0.1:11434/api/tags',
    scope: 'LOCAL_ECOSYSTEM',
    mode: 'reader',
    description: 'Local Ollama Neural Runtime Model Registry',
  },
  {
    id: 'github-repo',
    label: 'GitHub Repo API',
    url: 'https://api.github.com/repos/starofgodmayomi-droid/omega-v-oceanicos',
    scope: 'PUBLIC_WEB',
    mode: 'reader',
    description: 'Live GitHub repository metadata via verified HTTPS proxy',
  },
  {
    id: 'example-web',
    label: 'example.com',
    url: 'https://example.com/',
    scope: 'PUBLIC_WEB',
    mode: 'reader',
    description: 'Public HTTPS reference web document test',
  },
];

function stripInlineTags(value: string): string {
  let out = '';
  let inTag = false;
  for (let idx = 0; idx < value.length; idx += 1) {
    const ch = value[idx];
    if (ch === '<') {
      inTag = true;
      out += ' ';
    } else if (ch === '>' && inTag) {
      inTag = false;
    } else if (!inTag) {
      out += ch;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function isPrivateOrReservedIp(address: string): boolean {
  const ip = address.trim().toLowerCase();
  const ver = isIP(ip);
  if (ver === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (ver === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) return isPrivateOrReservedIp(ip.slice(7));
    if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80') || ip.startsWith('ff')) return true;
    return false;
  }
  return true;
}

/**
 * Linear O(n) HTML text & title/link extractor avoiding backtracking regexes.
 */
export function extractHtmlDocument(raw: string, baseUrl: string): {
  title: string;
  excerpt: string;
  links: Array<{ href: string; label: string }>;
} {
  const lower = raw.toLowerCase();
  let title = '';
  const titleOpen = lower.indexOf('<title');
  if (titleOpen >= 0) {
    const gt = raw.indexOf('>', titleOpen);
    const titleClose = gt >= 0 ? lower.indexOf('</title>', gt + 1) : -1;
    if (gt >= 0 && titleClose > gt) {
      title = raw.slice(gt + 1, titleClose).replace(/\s+/g, ' ').trim().slice(0, 180);
    }
  }

  // Extract visible plain text while skipping script/style/noscript elements linearly
  const chunks: string[] = [];
  let i = 0;
  let hiddenDepth = 0;
  while (i < raw.length && chunks.join('').length < MAX_EXCERPT_CHARS * 2) {
    if (raw[i] === '<') {
      const close = raw.indexOf('>', i + 1);
      if (close < 0) break;
      const tag = lower.slice(i + 1, close).trim();
      if (tag.startsWith('script') || tag.startsWith('style') || tag.startsWith('noscript')) {
        hiddenDepth += 1;
      } else if (
        hiddenDepth > 0 &&
        (tag.startsWith('/script') || tag.startsWith('/style') || tag.startsWith('/noscript'))
      ) {
        hiddenDepth = Math.max(0, hiddenDepth - 1);
      }
      chunks.push(' ');
      i = close + 1;
    } else {
      const nextTag = raw.indexOf('<', i);
      const end = nextTag < 0 ? raw.length : nextTag;
      if (hiddenDepth === 0) {
        chunks.push(raw.slice(i, end));
      }
      i = end;
    }
  }
  const excerpt = chunks.join('').replace(/\s+/g, ' ').trim().slice(0, MAX_EXCERPT_CHARS);

  // Extract anchored links cleanly via index scanning (no ReDoS)
  const links: Array<{ href: string; label: string }> = [];
  let cursor = 0;
  while (cursor < lower.length && links.length < MAX_LINKS) {
    const aStart = lower.indexOf('<a ', cursor);
    if (aStart < 0) break;
    const tagEnd = raw.indexOf('>', aStart);
    if (tagEnd < 0) break;
    const tagText = raw.slice(aStart, tagEnd + 1);
    const tagLower = tagText.toLowerCase();
    const hrefIdx = tagLower.indexOf('href=');
    if (hrefIdx >= 0) {
      const q = tagText[hrefIdx + 5];
      let rawHref = '';
      if (q === '"' || q === "'") {
        const endQ = tagText.indexOf(q, hrefIdx + 6);
        if (endQ > hrefIdx + 6) rawHref = tagText.slice(hrefIdx + 6, endQ).trim();
      } else {
        const sp = tagText.slice(hrefIdx + 5).search(/[\s>]/);
        rawHref = (sp >= 0 ? tagText.slice(hrefIdx + 5, hrefIdx + 5 + sp) : tagText.slice(hrefIdx + 5)).trim();
      }
      if (rawHref && !rawHref.startsWith('#')) {
        try {
          const resolved = new URL(rawHref, baseUrl);
          if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
            const closeA = lower.indexOf('</a>', tagEnd + 1);
            const inner = closeA > tagEnd ? raw.slice(tagEnd + 1, closeA) : '';
            const label = stripInlineTags(inner).slice(0, 80) || resolved.href;
            links.push({ href: resolved.href, label });
          }
        } catch {
          // ignore malformed href
        }
      }
    }
    cursor = tagEnd + 1;
  }

  return { title, excerpt, links };
}

type ValidatedTarget =
  | { ok: true; scope: 'LOCAL_ECOSYSTEM'; port: number; pathAndQuery: string; displayUrl: string }
  | { ok: true; scope: 'PUBLIC_WEB'; parsed: URL; resolvedIp?: string }
  | { ok: false; code: string; reason: string };

async function validateBrowseTarget(
  rawUrl: string,
  resolveDns: boolean,
  checkSanctuaryEgress?: RealityBrowserOptions['checkSanctuaryEgress'],
): Promise<ValidatedTarget> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, code: 'INVALID_URL', reason: 'URL could not be parsed.' };
  }

  const shield = scanIntent(parsed.href);
  if (shield.blocked) {
    return {
      ok: false,
      code: 'KAI_SHIELD_BLOCKED',
      reason: `KAI Shield blocked URL (${shield.matchedLabels.join(', ')}).`,
    };
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (parsed.protocol === 'http:') {
    if (hostLower !== '127.0.0.1' && hostLower !== 'localhost') {
      return {
        ok: false,
        code: 'HTTPS_REQUIRED',
        reason: 'External web requests require https:// (only declared local ecosystem ports allow http:// loopback).',
      };
    }
    const port = parsed.port ? Number(parsed.port) : 80;
    if (!ALLOWED_LOCAL_PORTS.has(port)) {
      return {
        ok: false,
        code: 'PORT_NOT_ALLOWLISTED',
        reason: `Loopback browse is restricted to declared ecosystem ports (${[...ALLOWED_LOCAL_PORTS].join(', ')}).`,
      };
    }
    const pathAndQuery = `${parsed.pathname || '/'}${parsed.search || ''}`;
    if (pathAndQuery.includes('..')) {
      return { ok: false, code: 'PATH_TRAVERSAL_BLOCKED', reason: 'Path traversal segments are not permitted.' };
    }
    return {
      ok: true,
      scope: 'LOCAL_ECOSYSTEM',
      port,
      pathAndQuery,
      displayUrl: `http://127.0.0.1:${port}${pathAndQuery}`,
    };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, code: 'UNSUPPORTED_PROTOCOL', reason: 'Only https:// external URLs and allowlisted local http:// ports are supported.' };
  }

  if (hostLower === 'localhost' || hostLower.endsWith('.local') || hostLower.endsWith('.internal')) {
    return { ok: false, code: 'BLOCKED_INTERNAL_HOST', reason: 'Private or internal hostnames cannot be browsed via HTTPS.' };
  }

  if (isIP(hostLower) && isPrivateOrReservedIp(hostLower)) {
    return { ok: false, code: 'BLOCKED_PRIVATE_IP', reason: 'Private, loopback, or metadata IP addresses are blocked.' };
  }

  if (checkSanctuaryEgress) {
    const sanctuary = checkSanctuaryEgress({
      route: 'reality-browser-public-web',
      host: hostLower,
      url: parsed.href,
    });
    if (!sanctuary.allowed) {
      return {
        ok: false,
        code: 'SANCTUARY_NO_EGRESS_BLOCK',
        reason: sanctuary.detail,
      };
    }
  }

  if (!resolveDns) {
    return { ok: true, scope: 'PUBLIC_WEB', parsed };
  }

  try {
    const records = await lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, code: 'DNS_NO_RECORDS', reason: 'Hostname resolved to no IP addresses.' };
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return {
          ok: false,
          code: 'BLOCKED_RESOLVED_PRIVATE_IP',
          reason: `DNS resolved ${parsed.hostname} to a restricted address range.`,
        };
      }
    }
    return { ok: true, scope: 'PUBLIC_WEB', parsed, resolvedIp: records[0].address };
  } catch {
    return { ok: false, code: 'DNS_LOOKUP_FAILED', reason: `Could not resolve hostname ${parsed.hostname}.` };
  }
}

async function readBoundedResponse(
  stream: NodeJS.ReadableStream,
): Promise<{ text: string; bytes: number; truncated: boolean }> {
  return await new Promise((resolveStream, rejectStream) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let truncated = false;
    stream.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (total >= MAX_RESPONSE_BYTES) {
        truncated = true;
        return;
      }
      const remaining = MAX_RESPONSE_BYTES - total;
      if (buf.length > remaining) {
        chunks.push(buf.subarray(0, remaining));
        total += remaining;
        truncated = true;
      } else {
        chunks.push(buf);
        total += buf.length;
      }
    });
    stream.on('end', () => {
      resolveStream({
        text: Buffer.concat(chunks).toString('utf8'),
        bytes: total,
        truncated,
      });
    });
    stream.on('error', (err) => rejectStream(err));
  });
}

function executePinnedLocalHttp(port: number, pathAndQuery: string): Promise<{
  status: number;
  contentType: string;
  body: string;
  bytes: number;
  truncated: boolean;
}> {
  return new Promise((resolveReq, rejectReq) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathAndQuery,
        method: 'GET',
        headers: { accept: 'text/html,application/json,text/plain,*/*' },
        timeout: FETCH_TIMEOUT_MS,
      },
      async (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          rejectReq(new Error('REDIRECT_BLOCKED'));
          return;
        }
        try {
          const contentType = String(res.headers['content-type'] ?? 'text/plain');
          const { text, bytes, truncated } = await readBoundedResponse(res);
          resolveReq({ status, contentType, body: text, bytes, truncated });
        } catch (err) {
          rejectReq(err);
        }
      },
    );
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')));
    req.on('error', (err) => rejectReq(err));
    req.end();
  });
}

function executePinnedPublicHttps(
  parsed: URL,
  resolvedIp: string,
): Promise<{
  status: number;
  contentType: string;
  body: string;
  bytes: number;
  truncated: boolean;
}> {
  return new Promise((resolveReq, rejectReq) => {
    const port = parsed.port ? Number(parsed.port) : 443;
    const req = https.request(
      {
        host: resolvedIp,
        port,
        path: `${parsed.pathname || '/'}${parsed.search || ''}`,
        method: 'GET',
        servername: parsed.hostname,
        headers: {
          host: parsed.host,
          'user-agent': 'OmegaV-Oceanicos-RealityBrowser/1.0',
          accept: 'text/html,application/json,text/plain;q=0.9,*/*;q=0.8',
        },
        timeout: FETCH_TIMEOUT_MS,
      },
      async (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          rejectReq(new Error('REDIRECT_BLOCKED'));
          return;
        }
        try {
          const contentType = String(res.headers['content-type'] ?? 'text/plain');
          const { text, bytes, truncated } = await readBoundedResponse(res);
          resolveReq({ status, contentType, body: text, bytes, truncated });
        } catch (err) {
          rejectReq(err);
        }
      },
    );
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')));
    req.on('error', (err) => rejectReq(err));
    req.end();
  });
}

function parseObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export type BoundedBrowseResult =
  | {
      ok: true;
      scope: 'LOCAL_ECOSYSTEM' | 'PUBLIC_WEB';
      entry: BrowserHistoryEntry;
      title: string;
      excerpt: string;
      links: Array<{ href: string; label: string }>;
      truncated: boolean;
    }
  | {
      ok: false;
      statusCode: number;
      code: string;
      message: string;
      sanctuaryBlocked?: boolean;
    };

/**
 * Executes one SSRF-hardened, Sanctuary-gated, 64 KB-bounded GET observation
 * against either an allowlisted local House port or a public HTTPS endpoint.
 */
export async function executeBoundedBrowse(
  rawUrl: string,
  options: Pick<RealityBrowserOptions, 'browserFetch' | 'checkSanctuaryEgress'> = {},
): Promise<BoundedBrowseResult> {
  const cleanUrl = rawUrl.trim();
  if (!cleanUrl || cleanUrl.length > 2048) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_BROWSER_URL',
      message: 'Browser URL must be non-empty and at most 2048 characters.',
    };
  }

  const useInjectedFetcher = Boolean(options.browserFetch);
  const target = await validateBrowseTarget(cleanUrl, !useInjectedFetcher, options.checkSanctuaryEgress);
  if (!target.ok) {
    const statusCode =
      target.code === 'KAI_SHIELD_BLOCKED' || target.code === 'SANCTUARY_NO_EGRESS_BLOCK' ? 403 : 400;
    return {
      ok: false,
      statusCode,
      code: target.code,
      message: target.reason,
      ...(target.code === 'SANCTUARY_NO_EGRESS_BLOCK' ? { sanctuaryBlocked: true } : {}),
    };
  }

  const startedAt = Date.now();
  try {
    let status: number;
    let contentType: string;
    let text: string;
    let bytes: number;
    let truncated: boolean;

    if (useInjectedFetcher && options.browserFetch) {
      const targetHref = target.scope === 'LOCAL_ECOSYSTEM' ? target.displayUrl : target.parsed.href;
      const response = await options.browserFetch(targetHref, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      status = response.status;
      if (status >= 300 && status < 400) {
        return {
          ok: false,
          statusCode: 400,
          code: 'REDIRECT_BLOCKED',
          message: 'Redirects are disabled on bounded reality browse requests.',
        };
      }
      contentType = response.headers.get('content-type') ?? 'text/plain';
      const rawText = await response.text();
      const buf = Buffer.from(rawText, 'utf8');
      truncated = buf.length > MAX_RESPONSE_BYTES;
      const sliced = truncated ? buf.subarray(0, MAX_RESPONSE_BYTES) : buf;
      bytes = sliced.length;
      text = sliced.toString('utf8');
    } else if (target.scope === 'LOCAL_ECOSYSTEM') {
      const res = await executePinnedLocalHttp(target.port, target.pathAndQuery);
      status = res.status;
      contentType = res.contentType;
      text = res.body;
      bytes = res.bytes;
      truncated = res.truncated;
    } else {
      const res = await executePinnedPublicHttps(target.parsed, target.resolvedIp!);
      status = res.status;
      contentType = res.contentType;
      text = res.body;
      bytes = res.bytes;
      truncated = res.truncated;
    }

    const elapsedMs = Date.now() - startedAt;
    const finalUrl = target.scope === 'LOCAL_ECOSYSTEM' ? target.displayUrl : target.parsed.href;
    const isHtml = contentType.toLowerCase().includes('text/html');
    const isJson = contentType.toLowerCase().includes('json');

    let title = finalUrl;
    let excerpt = text.slice(0, MAX_EXCERPT_CHARS);
    let links: Array<{ href: string; label: string }> = [];

    if (isHtml) {
      const extracted = extractHtmlDocument(text, finalUrl);
      title = extracted.title || finalUrl;
      excerpt = extracted.excerpt || '[Empty HTML document body]';
      links = extracted.links;
    } else if (isJson) {
      try {
        excerpt = JSON.stringify(JSON.parse(text), null, 2).slice(0, MAX_EXCERPT_CHARS);
      } catch {
        excerpt = text.slice(0, MAX_EXCERPT_CHARS);
      }
    }

    const contentHash = sha256Hex(text);
    const entry: BrowserHistoryEntry = {
      id: `brw-${randomUUID()}`,
      url: finalUrl,
      scope: target.scope,
      httpStatus: status,
      title,
      contentType,
      bytes,
      contentHash,
      elapsedMs,
      observedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      scope: target.scope,
      entry,
      title,
      excerpt,
      links,
      truncated,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'BROWSE_FETCH_FAILED';
    const code = message === 'REDIRECT_BLOCKED' ? 'REDIRECT_BLOCKED' : 'BROWSE_FETCH_FAILED';
    return {
      ok: false,
      statusCode: code === 'REDIRECT_BLOCKED' ? 400 : 502,
      code,
      message:
        code === 'REDIRECT_BLOCKED'
          ? 'Redirects are blocked to prevent SSRF bypass.'
          : `Failed to fetch target: ${message}`,
    };
  }
}

export function registerRealityBrowserRoutes(
  fastify: FastifyInstance,
  jsonError: JsonError,
  options: RealityBrowserOptions = {},
): void {
  const history: BrowserHistoryEntry[] = [];

  fastify.get('/v1/reality/browser/presets', async () => ({
    success: true,
    presets: BROWSER_PRESETS,
    history: [...history],
    securityBoundary: {
      ssrfProtected: true,
      dnsPinning: true,
      redirectPolicy: 'manual-reject',
      maxBodyBytes: MAX_RESPONSE_BYTES,
      externalProtocol: 'https-only',
      allowedLocalPorts: [...ALLOWED_LOCAL_PORTS],
    },
    doctrine: 'OBSERVE WITH BOUNDS · EXECUTE ONLY AFTER KAI SHIELD & AUTHORITY CHECK.',
  }));

  fastify.post('/v1/reality/browser/browse', async (request, reply) => {
    const body = parseObject(request.body);
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    const result = await executeBoundedBrowse(rawUrl, options);
    if (!result.ok) {
      if (result.code === 'INVALID_BROWSER_URL') {
        return jsonError(reply, 400, 'INVALID_BROWSER_URL');
      }
      return jsonError(reply, result.statusCode, result.code, {
        message: result.message,
        ...(result.sanctuaryBlocked
          ? {
              sanctuaryBlocked: true,
              sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
              status: 'NOT_EXECUTED',
              execution: 'NOT_EXECUTED',
            }
          : {}),
      });
    }

    history.unshift(result.entry);
    if (history.length > MAX_HISTORY_ENTRIES) history.length = MAX_HISTORY_ENTRIES;
    options.onEvent?.('REALITY_BROWSE', {
      scope: result.scope,
      httpStatus: result.entry.httpStatus,
      bytes: result.entry.bytes,
      hashPrefix: result.entry.contentHash.slice(0, 12),
    });

    return {
      success: true,
      entry: result.entry,
      title: result.title,
      excerpt: result.excerpt,
      links: result.links,
      truncated: result.truncated,
      verificationScope: 'bounded-server-browse-observation',
    };
  });

  fastify.post('/v1/reality/browser/intent', async (request, reply) => {
    const body = parseObject(request.body);
    const intent = typeof body?.intent === 'string' ? body.intent.trim() : '';
    if (!intent || intent.length > 2000) {
      return jsonError(reply, 400, 'INVALID_INTENT');
    }

    const url = typeof body?.url === 'string' ? body.url.trim().slice(0, 2048) : '';
    const pageTitle = typeof body?.pageTitle === 'string' ? body.pageTitle.trim().slice(0, 200) : '';
    const pageDigest = typeof body?.pageDigest === 'string' && /^[0-9a-f]{64}$/.test(body.pageDigest.trim())
      ? body.pageDigest.trim()
      : null;
    const pageExcerpt = typeof body?.pageExcerpt === 'string' ? body.pageExcerpt.trim().slice(0, 1200) : '';
    const toolId = typeof body?.toolId === 'string' ? body.toolId.trim() : '';
    const useExternalModel = body?.useExternalModel === true;
    const authorityLevel = deriveAuthorityLevel(body?.authorityLevel);

    const steps: Array<{
      actor: 'KAI' | 'ELION' | 'TOOL' | 'OMEGA';
      phase: string;
      status: string;
      detail: string;
      at: string;
    }> = [];

    const shield = scanIntent(`${intent} ${url}`);
    if (shield.blocked) {
      steps.push({
        actor: 'KAI',
        phase: 'SHIELD',
        status: 'DIVERGENT',
        detail: `KAI Shield blocked browser intent (${shield.matchedLabels.join(', ')})`,
        at: new Date().toISOString(),
      });
      return {
        success: true,
        status: 'DIVERGENT',
        verified: false,
        authorityLevel,
        steps,
        output: `Blocked by KAI Shield: ${shield.matchedLabels.join(', ')}.`,
        evidenceHash: null,
        contractId: null,
        toolRun: null,
        upgrade: compressTowardUpgrade({
          cycleStatus: 'DIVERGENT',
          evidenceHash: null,
        }),
      };
    }

    steps.push({
      actor: 'KAI',
      phase: 'OBSERVE',
      status: 'PASSED',
      detail: url ? `Observed target ${url}${pageDigest ? ` (sha256:${pageDigest.slice(0, 12)})` : ''}` : 'Intent clear',
      at: new Date().toISOString(),
    });

    const requiredAuthority = requiredAuthorityFor(intent);
    if (!authoritySatisfies(authorityLevel, requiredAuthority)) {
      steps.push({
        actor: 'KAI',
        phase: 'AUTHORITY',
        status: 'NOT_EXECUTED',
        detail: `Requires ${requiredAuthority} authority; granted ${authorityLevel}`,
        at: new Date().toISOString(),
      });
      return {
        success: true,
        status: 'NOT_EXECUTED',
        verified: false,
        authorityLevel,
        requiredAuthority,
        steps,
        output: `Halted NOT_EXECUTED: directive intent requires ${requiredAuthority} authority.`,
        evidenceHash: null,
        contractId: null,
        toolRun: null,
        upgrade: compressTowardUpgrade({
          cycleStatus: 'NOT_EXECUTED',
          evidenceHash: null,
        }),
      };
    }

    let toolRun: ReturnType<typeof runRealityPipeline> | null = null;
    if (toolId && toolId !== 'none') {
      toolRun = runRealityPipeline(`browser-${Date.now()}`, [
        {
          toolId,
          params: {
            url,
            pageTitle,
            pageDigest,
            intent: intent.slice(0, 240),
          },
        },
      ]);
      steps.push({
        actor: 'TOOL',
        phase: 'DISPATCH',
        status: toolRun.ok ? 'VERIFIED' : 'UNKNOWN',
        detail: toolRun.ok
          ? `Executed ${toolId} (seal ${toolRun.execution.bundleSeal.slice(0, 12)})`
          : toolRun.error,
        at: new Date().toISOString(),
      });
      if (!toolRun.ok) {
        return {
          success: true,
          status: 'UNKNOWN',
          verified: false,
          authorityLevel,
          steps,
          output: toolRun.error,
          evidenceHash: null,
          contractId: null,
          toolRun,
          upgrade: compressTowardUpgrade({
            cycleStatus: 'UNKNOWN',
            evidenceHash: null,
          }),
        };
      }
    }

    const enrichedPrompt = url
      ? `[Reality Browser Target: ${url} | Title: ${pageTitle || 'N/A'} | Digest: ${pageDigest ?? 'none'}]\nExcerpt: ${pageExcerpt || '(none)'}\n\nIntent: ${intent}`
      : intent;

    const elion = await executeElion(enrichedPrompt, authorityLevel, useExternalModel);

    steps.push({
      actor: 'ELION',
      phase: 'EXECUTE',
      status: elion.output.trim() ? 'COMPLETED' : 'EMPTY',
      detail: `${elion.provenance} (${elion.engine})`,
      at: new Date().toISOString(),
    });

    const expectedOutcome = expectedOutcomeFor(authorityLevel);
    const boundedIntent = `[BROWSER] ${intent}${url ? ` @ ${url}` : ''}`.slice(0, 500);
    const contract = options.kaiMemory?.createContract({
      intent: boundedIntent,
      authorityLevel,
      expectedOutcome,
    }) ?? null;

    const evidenceHash = sha256Hex(elion.output);
    const omega = verifyOmega({
      output: elion.output,
      evidenceHash,
      authorityLevel,
    });
    const verifiedHash = omega.status === 'VERIFIED' ? evidenceHash : null;

    steps.push({
      actor: 'OMEGA',
      phase: 'VERIFY',
      status: omega.status,
      detail: omega.status === 'VERIFIED' ? `SHA-256 verified (${evidenceHash.slice(0, 12)})` : omega.reason ?? 'UNVERIFIED',
      at: new Date().toISOString(),
    });

    let contractId: string | null = contract?.id ?? null;
    if (omega.status === 'VERIFIED' && options.kaiMemory && contract) {
      const remembered = options.kaiMemory.remember({
        intent: boundedIntent,
        evidenceHash,
        status: omega.status,
        contractId: contract.id,
      });
      contractId = remembered.contract_id;
      steps.push({
        actor: 'KAI',
        phase: 'REMEMBER',
        status: 'RECORDED',
        detail: `KAI Memory record ${remembered.id}`,
        at: new Date().toISOString(),
      });
    }

    options.onEvent?.('REALITY_INTENT', {
      status: omega.status,
      engine: elion.engine,
      hashPrefix: verifiedHash ? verifiedHash.slice(0, 12) : null,
    });

    return {
      success: true,
      status: omega.status,
      verified: omega.status === 'VERIFIED',
      authorityLevel,
      engine: elion.engine,
      provenance: elion.provenance,
      output: elion.output,
      evidenceHash: verifiedHash,
      contractId,
      toolRun,
      steps,
      upgrade: compressTowardUpgrade({
        cycleStatus: omega.status,
        evidenceHash: verifiedHash,
      }),
    };
  });
}
