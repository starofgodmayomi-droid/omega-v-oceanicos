/**
 * Shared fail-closed client for `GET /v1/llm/health` used by VibeOS,
 * PresenceBridgeModal, and EchoFrame (`InvisibleComputer`).
 */

export type LlmHealthSummary = {
  status: 'VERIFIED' | 'UNKNOWN';
  detail: string;
};

export async function probeLlmHealth(url: string, signal?: AbortSignal): Promise<LlmHealthSummary> {
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal,
    });
    const payload = (await response.json().catch(() => null)) as {
      status?: string;
      model?: string;
      detail?: string;
      error?: string;
    } | null;
    if (response.ok && (payload?.status === 'VERIFIED' || payload?.status === 'OBSERVED')) {
      return {
        status: 'VERIFIED',
        detail: payload.detail ?? `${payload.model ?? 'qwen2.5:0.5b'} · port 11434 active`,
      };
    }
    return {
      status: 'UNKNOWN',
      detail: payload?.error
        ? `${payload?.model ?? 'LLM'} · ${payload.error}`
        : `GET /v1/llm/health · HTTP ${response.status}`,
    };
  } catch {
    return {
      status: 'UNKNOWN',
      detail: 'GET /v1/llm/health offline (local brain unreachable).',
    };
  }
}
