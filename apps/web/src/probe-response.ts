export interface ProbeJsonResult<T = Record<string, unknown>> {
  data: T | null;
  parseError: Error | null;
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
  const response = await fetch(url, options.init);
  const { data, parseError } = await readProbeJsonPayload<T>(response);
  if (!response.ok) {
    const message =
      extractProbeErrorMessage(data) ||
      (options.formatHttpError ? options.formatHttpError(response.status) : `HTTP ${response.status}`);
    throw new Error(message);
  }
  if (parseError) throw parseError;
  return data;
}
