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
