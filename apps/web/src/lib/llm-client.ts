import { extractProbeErrorMessage, requestProbeEnvelope } from '../probe-response';

/**
 * Shared fail-closed client for `GET /v1/llm/health` used by VibeOS,
 * PresenceBridgeModal, and EchoFrame (`InvisibleComputer`).
 */

export type LlmHealthSummary = {
  status: 'VERIFIED' | 'UNKNOWN';
  detail: string;
};

type LlmHealthPayload = {
  status?: string;
  model?: string;
  detail?: string;
  error?: string;
};

export async function probeLlmHealth(url: string, signal?: AbortSignal): Promise<LlmHealthSummary> {
  try {
    const { ok, status, data: payload, parseError } = await requestProbeEnvelope<LlmHealthPayload>(
      url,
      {
        headers: { accept: 'application/json' },
        signal,
      },
    );
    if (ok && !parseError && (payload?.status === 'VERIFIED' || payload?.status === 'OBSERVED')) {
      return {
        status: 'VERIFIED',
        detail: payload.detail ?? `${payload.model ?? 'qwen2.5:0.5b'} · port 11434 active`,
      };
    }
    const structuredError = extractProbeErrorMessage(payload);
    if (structuredError) {
      return {
        status: 'UNKNOWN',
        detail: `${payload?.model ?? 'LLM'} · ${structuredError}`,
      };
    }
    if (!ok) {
      return {
        status: 'UNKNOWN',
        detail: `GET /v1/llm/health · HTTP ${status}`,
      };
    }
    if (parseError) {
      return {
        status: 'UNKNOWN',
        detail: `GET /v1/llm/health · HTTP ${status} (invalid JSON)`,
      };
    }
    return {
      status: 'UNKNOWN',
      detail: `GET /v1/llm/health · HTTP ${status}`,
    };
  } catch {
    return {
      status: 'UNKNOWN',
      detail: 'GET /v1/llm/health offline (local brain unreachable).',
    };
  }
}
