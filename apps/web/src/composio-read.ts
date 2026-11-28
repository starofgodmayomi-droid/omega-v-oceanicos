/**
 * Browser contract for the read-only Composio gateway.
 * The client may name a fixed tool and bounded arguments only.
 * Credentials, account ids, toolkit versions, and endpoints stay on the server.
 */

export type ComposioToolkit = 'github' | 'notion';
export type ComposioStatus = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export interface ComposioReadTool {
  readonly slug: string;
  readonly toolkit: ComposioToolkit;
  readonly label: string;
  readonly fields: readonly string[];
}

export const COMPOSIO_READ_TOOLS: readonly ComposioReadTool[] = Object.freeze([
  { slug: 'GITHUB_GET_A_REPOSITORY', toolkit: 'github', label: 'GitHub · repository', fields: ['owner', 'repo'] },
  { slug: 'GITHUB_GET_A_BRANCH', toolkit: 'github', label: 'GitHub · branch', fields: ['owner', 'repo', 'branch'] },
  { slug: 'GITHUB_GET_REPOSITORY_CONTENT', toolkit: 'github', label: 'GitHub · file content', fields: ['owner', 'repo', 'path'] },
  { slug: 'GITHUB_LIST_BRANCHES', toolkit: 'github', label: 'GitHub · branches', fields: ['owner', 'repo'] },
  { slug: 'GITHUB_LIST_COMMITS', toolkit: 'github', label: 'GitHub · commits', fields: ['owner', 'repo'] },
  { slug: 'NOTION_SEARCH_NOTION_PAGE', toolkit: 'notion', label: 'Notion · search', fields: ['query'] },
  { slug: 'NOTION_RETRIEVE_PAGE', toolkit: 'notion', label: 'Notion · page', fields: ['page_id'] },
  { slug: 'NOTION_FETCH_DATABASE', toolkit: 'notion', label: 'Notion · database', fields: ['database_id'] },
  { slug: 'NOTION_GET_PAGE_MARKDOWN', toolkit: 'notion', label: 'Notion · markdown', fields: ['page_id'] },
  { slug: 'NOTION_FETCH_BLOCK_CONTENTS', toolkit: 'notion', label: 'Notion · block children', fields: ['block_id'] },
  { slug: 'NOTION_FETCH_ALL_BLOCK_CONTENTS', toolkit: 'notion', label: 'Notion · bounded block tree', fields: ['block_id'] },
  { slug: 'NOTION_FETCH_ROW', toolkit: 'notion', label: 'Notion · row', fields: ['page_id'] },
  { slug: 'NOTION_QUERY_DATABASE_WITH_FILTER', toolkit: 'notion', label: 'Notion · query database', fields: ['database_id'] },
]);

const TOOL_BY_SLUG = new Map(COMPOSIO_READ_TOOLS.map((tool) => [tool.slug, tool]));
const SECRET_FIELD = /(token|api.?key|authorization|password|secret|cookie|credential)/i;
const STATUSES: readonly ComposioStatus[] = ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'];

export const COMPOSIO_READ_PATH = '/v1/omega/composio/read';

export function composioReadTool(slug: string): ComposioReadTool | null {
  return TOOL_BY_SLUG.get(slug) ?? null;
}

export function composeComposioReadBody(
  slug: string,
  fieldValues: Readonly<Record<string, string>>,
): { toolSlug: string; arguments: Record<string, string> } {
  const tool = composioReadTool(slug);
  if (!tool) throw new Error('COMPOSIO_TOOL_NOT_ALLOWLISTED');
  const args: Record<string, string> = {};
  for (const key of Object.keys(fieldValues)) {
    if (!tool.fields.includes(key)) throw new Error('ARGUMENT_NOT_IN_TOOL_SHAPE');
    if (SECRET_FIELD.test(key)) throw new Error('SECRET_OR_UNSAFE_ARGUMENT_FIELD');
  }
  for (const key of tool.fields) {
    const value = (fieldValues[key] ?? '').trim();
    if (!value) throw new Error('ARGUMENT_REQUIRED_' + key.toUpperCase());
    if (value.length > 512) throw new Error('ARGUMENT_STRING_TOO_LONG');
    if (SECRET_FIELD.test(value) && value.length > 80) throw new Error('SECRET_OR_UNSAFE_ARGUMENT_FIELD');
    args[key] = value;
  }
  return { toolSlug: tool.slug, arguments: args };
}

export interface ComposioJournalView {
  readonly sequence: number | null;
  readonly hash: string | null;
  readonly limitation: string | null;
}

export interface ComposioReadView {
  readonly phase: 'idle' | 'loading' | 'denied' | 'timeout' | 'not-configured' | 'provider-error' | 'observed';
  readonly status: ComposioStatus | null;
  readonly detail: string;
  readonly toolSlug: string | null;
  readonly toolkit: string | null;
  readonly evidenceHash: string | null;
  readonly journal: ComposioJournalView | null;
  readonly resultText: string | null;
  readonly limitation: string;
}

const LIMITATION =
  'A provider payload is an observation only. This surface does not promote UNKNOWN to VERIFIED and does not authorize writes.';

function asStatus(value: unknown): ComposioStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
    ? (value as ComposioStatus)
    : 'UNKNOWN';
}

function journalOf(body: Record<string, unknown> | null): ComposioJournalView | null {
  const journal = body?.journal;
  if (!journal || typeof journal !== 'object' || Array.isArray(journal)) return null;
  const record = journal as Record<string, unknown>;
  return {
    sequence: typeof record.sequence === 'number' ? record.sequence : null,
    hash: typeof record.hash === 'string' ? record.hash : null,
    limitation: typeof record.limitation === 'string' ? record.limitation : null,
  };
}

export function presentComposioRead(input: {
  ok: boolean;
  httpStatus: number;
  body: unknown;
  networkError?: string | null;
  aborted?: boolean;
}): ComposioReadView {
  const base = {
    toolSlug: null as string | null,
    toolkit: null as string | null,
    evidenceHash: null as string | null,
    journal: null as ComposioJournalView | null,
    resultText: null as string | null,
    limitation: LIMITATION,
  };
  if (input.aborted || /timeout|aborted/i.test(input.networkError ?? '')) {
    return { ...base, phase: 'timeout', status: 'UNKNOWN', detail: 'The read timed out. No provider result is treated as verified.' };
  }
  if (input.networkError) {
    return {
      ...base,
      phase: 'provider-error',
      status: 'UNKNOWN',
      detail: 'The OceanicOS proxy did not answer. No direct provider call was made from the browser.',
    };
  }
  const body = input.body && typeof input.body === 'object' && !Array.isArray(input.body)
    ? (input.body as Record<string, unknown>)
    : null;
  const errorCode = typeof body?.error === 'string' ? body.error : '';
  if (!input.ok) {
    if (input.httpStatus === 408 || input.httpStatus === 504 || errorCode === 'COMPOSIO_TIMEOUT') {
      return { ...base, phase: 'timeout', status: 'UNKNOWN', detail: 'Gateway timeout. Status stays UNKNOWN.' };
    }
    if (
      input.httpStatus === 400 ||
      input.httpStatus === 401 ||
      input.httpStatus === 403 ||
      errorCode === 'COMPOSIO_TOOL_NOT_ALLOWLISTED' ||
      errorCode === 'INVALID_COMPOSIO_ARGUMENTS' ||
      errorCode === 'INVALID_COMPOSIO_READ_REQUEST'
    ) {
      return {
        ...base,
        phase: 'denied',
        status: 'NOT_EXECUTED',
        detail: errorCode || `Read denied · HTTP ${input.httpStatus}`,
      };
    }
    return {
      ...base,
      phase: 'provider-error',
      status: 'UNKNOWN',
      detail: errorCode || `Proxy error · HTTP ${input.httpStatus}`,
    };
  }
  const status = asStatus(body?.status);
  const toolSlug = typeof body?.toolSlug === 'string' ? body.toolSlug : null;
  const toolkit = typeof body?.toolkit === 'string' ? body.toolkit : null;
  const evidenceHash = typeof body?.evidenceHash === 'string' ? body.evidenceHash : null;
  const journal = journalOf(body);
  const issues = Array.isArray((body?.observation as { issues?: unknown } | undefined)?.issues)
    ? ((body?.observation as { issues: unknown[] }).issues.filter((item) => typeof item === 'string') as string[])
    : [];
  const providerIssue = issues.find((issue) => issue.startsWith('COMPOSIO_'));
  const shared = { ...base, toolSlug, toolkit, evidenceHash, journal };
  if (status === 'NOT_EXECUTED') {
    return {
      ...shared,
      phase: 'not-configured',
      status,
      detail: providerIssue || 'NOT_EXECUTED · credentials, admission, or configuration did not allow a provider call.',
    };
  }
  if (providerIssue) {
    return {
      ...shared,
      phase: 'provider-error',
      status: status === 'VERIFIED' ? 'UNKNOWN' : status,
      detail: `${providerIssue}. Provider failures stay unverified.`,
    };
  }
  let resultText: string | null = null;
  if (body && 'result' in body && body.result != null) {
    try {
      resultText = JSON.stringify(body.result, null, 2);
    } catch {
      resultText = null;
    }
  }
  if (!resultText) {
    return {
      ...shared,
      phase: 'observed',
      status,
      detail: status === 'UNKNOWN' ? 'Empty observation. Nothing was promoted to VERIFIED.' : `Server status ${status}.`,
      resultText: null,
    };
  }
  return {
    ...shared,
    phase: 'observed',
    status,
    detail:
      status === 'VERIFIED'
        ? 'The server marked this VERIFIED. The UI did not upgrade it.'
        : 'Unverified observation. A successful read is not a verified world-state.',
    resultText,
  };
}

export async function requestComposioRead(
  apiBase: string,
  slug: string,
  fieldValues: Readonly<Record<string, string>>,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<ComposioReadView> {
  let body: { toolSlug: string; arguments: Record<string, string> };
  try {
    body = composeComposioReadBody(slug, fieldValues);
  } catch (error) {
    return presentComposioRead({
      ok: false,
      httpStatus: 400,
      body: { error: error instanceof Error ? error.message : 'INVALID_COMPOSIO_ARGUMENTS' },
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const response = await fetcher(`${apiBase.replace(/\/$/, '')}${COMPOSIO_READ_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      return presentComposioRead({
        ok: false,
        httpStatus: response.status,
        body: { error: 'PROXY_RESPONSE_NOT_JSON' },
      });
    }
    return presentComposioRead({ ok: response.ok, httpStatus: response.status, body: payload });
  } catch (error) {
    const aborted = controller.signal.aborted || (error instanceof Error && error.name === 'AbortError');
    return presentComposioRead({
      ok: false,
      httpStatus: 0,
      body: null,
      aborted,
      networkError: error instanceof Error ? error.message : 'NETWORK',
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
