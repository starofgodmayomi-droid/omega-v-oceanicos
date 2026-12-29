export interface ProbeJsonResult<T = Record<string, unknown>> {
  data: T | null;
  parseError: Error | null;
}

export interface ProbeEnvelope<T = Record<string, unknown>> extends ProbeJsonResult<T> {
  ok: boolean;
  status: number;
}

type ProbeResponseLike = {
  ok: boolean;
  status: number;
  text?: () => Promise<string>;
  json?: () => Promise<unknown>;
};

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function extractProbeErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (typeof record.error === 'string' && record.error.trim().length > 0) {
    return record.error;
  }
  if (typeof record.message === 'string' && record.message.trim().length > 0) {
    return record.message;
  }
  return null;
}

/**
 * Safely parses JSON bodies from fetch responses (or minimal test mocks)
 * without crashing on HTML/plain-text gateway errors before checking response.ok.
 */
export async function readProbeJsonPayload<T = Record<string, unknown>>(
  response: ProbeResponseLike,
): Promise<ProbeJsonResult<T>> {
  if (typeof response.text === 'function') {
    const raw = await response.text();
    if (!raw.trim()) {
      return { data: null, parseError: null };
    }
    try {
      return { data: JSON.parse(raw) as T, parseError: null };
    } catch (cause) {
      return {
        data: null,
        parseError: cause instanceof Error ? cause : new Error('Invalid JSON response'),
      };
    }
  }

  if (typeof response.json === 'function') {
    try {
      return { data: (await response.json()) as T, parseError: null };
    } catch (cause) {
      return {
        data: null,
        parseError: cause instanceof Error ? cause : new Error('Invalid JSON response'),
      };
    }
  }

  return { data: null, parseError: null };
}

/**
 * Executes a fetch request and reads its JSON payload safely without crashing on
 * non-JSON gateway/proxy responses, returning `{ ok, status, data, parseError }`.
 */
export async function requestProbeEnvelope<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit,
): Promise<ProbeEnvelope<T>> {
  const response = await fetch(url, init);
  const { data, parseError } = await readProbeJsonPayload<T>(response);
  return { ok: response.ok, status: response.status, data, parseError };
}

/**
 * Fetches JSON from a panel probe endpoint while extracting structured error messages
 * before JSON parsing crashes on non-JSON gateway/proxy responses.
 */
export async function fetchProbeJson<T = Record<string, unknown>>(
  url: string,
  options: {
    init?: RequestInit;
    formatHttpError?: (status: number) => string;
  } = {},
): Promise<T | null> {
  const { ok, status, data, parseError } = await requestProbeEnvelope<T>(url, options.init);
  if (!ok) {
    const message =
      extractProbeErrorMessage(data) ||
      (options.formatHttpError ? options.formatHttpError(status) : `HTTP ${status}`);
    throw new Error(message);
  }
  if (parseError) throw parseError;
  return data;
}

/**
 * Posts a JSON body through the shared probe envelope, refusing HTML/plain-text
 * gateway responses and extracting structured API errors cleanly.
 */
export async function postProbeJson<T = Record<string, unknown>>(
  url: string,
  body: unknown,
  options: {
    signal?: AbortSignal;
    headers?: Record<string, string>;
    formatHttpError?: (status: number) => string;
  } = {},
): Promise<T | null> {
  return fetchProbeJson<T>(url, {
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...options.headers },
      body: JSON.stringify(body),
      ...(options.signal ? { signal: options.signal } : {}),
    },
    formatHttpError: options.formatHttpError,
  });
}
