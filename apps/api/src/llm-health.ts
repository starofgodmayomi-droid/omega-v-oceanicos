import { getLastModelObservation, type ModelObservation } from './invisible-computer.js';

export type LlmHealthPayload = {
  success: boolean;
  status: 'VERIFIED' | 'UNKNOWN';
  provider?: 'ollama' | 'external' | 'external-disabled';
  baseUrl?: string;
  model?: string;
  modelPresent?: boolean | null;
  runnerLoaded?: boolean | null;
  installedModels?: string[];
  warmModels?: string[];
  lastObservation: ModelObservation | null;
  detail?: string;
  error?: string;
};

export async function extractOllamaModelNames(url: string, timeoutMs: number): Promise<string[] | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const models = (data as { models?: unknown } | null)?.models;
    if (!Array.isArray(models)) return null;
    return models
      .map((entry) => {
        const record = entry as { name?: unknown; model?: unknown } | null;
        if (typeof record?.name === 'string' && record.name.trim()) return record.name.trim();
        if (typeof record?.model === 'string' && record.model.trim()) return record.model.trim();
        return null;
      })
      .filter((name): name is string => Boolean(name));
  } catch {
    return null;
  }
}

export function matchesOllamaModel(models: string[], target: string): boolean {
  const normalizedTarget = target.trim().toLowerCase();
  if (!normalizedTarget) return false;
  return models.some((candidate) => {
    const lower = candidate.toLowerCase();
    return lower === normalizedTarget || (!normalizedTarget.includes(':') && lower === `${normalizedTarget}:latest`);
  });
}

export function resolveConfiguredLlm(): {
  isLocalOllama: boolean;
  baseUrl: string;
  model: string;
  ollamaOrigin: string;
  probeUrl: string;
} {
  const configuredBaseUrl = process.env.OMEGA_LLM_BASE_URL?.trim();
  const configuredProvider = process.env.OMEGA_LLM_PROVIDER?.trim();
  const requestedBaseUrl = configuredBaseUrl || (configuredProvider === 'ollama' ? 'http://127.0.0.1:11434/v1' : '');
  let parsedBaseUrl: URL | null = null;
  try {
    parsedBaseUrl = requestedBaseUrl ? new URL(requestedBaseUrl) : null;
  } catch {
    parsedBaseUrl = null;
  }
  const isLocalOllama = Boolean(
    parsedBaseUrl &&
    parsedBaseUrl.port === '11434' &&
    ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsedBaseUrl.hostname)
  );
  const baseUrl = (requestedBaseUrl || 'http://127.0.0.1:11434/v1').replace(/\/$/, '');
  const model = process.env.OMEGA_LLM_MODEL?.trim() || (isLocalOllama ? 'qwen2.5:0.5b' : 'gpt-4o-mini');
  const ollamaOrigin = baseUrl.replace(/\/v1$/, '') || 'http://127.0.0.1:11434';
  const probeUrl = isLocalOllama ? ollamaOrigin : `${baseUrl}/models`;
  return { isLocalOllama, baseUrl, model, ollamaOrigin, probeUrl };
}

/**
 * Inspect local Ollama (`/api/tags`, `/api/ps`, root probe) or external LLM readiness
 * plus the most recent opted-in inference diagnostic without mutating state.
 */
export async function inspectLlmHealth(): Promise<{ httpStatus: number; payload: LlmHealthPayload }> {
  const { isLocalOllama, baseUrl, model, ollamaOrigin, probeUrl } = resolveConfiguredLlm();
  const latest = getLastModelObservation();
  const relevantObservation = latest?.engine === `llm:${model}` ? latest : null;

  if (!isLocalOllama) {
    return {
      httpStatus: 503,
      payload: {
        success: false,
        status: 'UNKNOWN',
        provider: 'external-disabled',
        model,
        lastObservation: relevantObservation,
        error: 'EXTERNAL_MODEL_DISABLED',
      },
    };
  }

  try {
    const response = await fetch(probeUrl, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      return {
        httpStatus: 503,
        payload: {
          success: false,
          status: 'UNKNOWN',
          provider: 'ollama',
          baseUrl,
          model,
          error: `LLM service returned status ${response.status}`,
          lastObservation: relevantObservation,
        },
      };
    }

    const [installedModels, warmModels] = await Promise.all([
      extractOllamaModelNames(`${ollamaOrigin}/api/tags`, 1500),
      extractOllamaModelNames(`${ollamaOrigin}/api/ps`, 1500),
    ]);
    const modelPresent = installedModels === null ? null : matchesOllamaModel(installedModels, model);
    const runnerLoaded = warmModels === null ? null : matchesOllamaModel(warmModels, model);

    if (modelPresent === null) {
      return {
        httpStatus: 503,
        payload: {
          success: false,
          status: 'UNKNOWN',
          provider: 'ollama',
          baseUrl,
          model,
          modelPresent: null,
          runnerLoaded,
          installedModels: [],
          warmModels: warmModels ?? [],
          lastObservation: relevantObservation,
          error: 'MODEL_INVENTORY_UNAVAILABLE',
        },
      };
    }

    if (modelPresent === false) {
      return {
        httpStatus: 503,
        payload: {
          success: false,
          status: 'UNKNOWN',
          provider: 'ollama',
          baseUrl,
          model,
          modelPresent: false,
          runnerLoaded: Boolean(runnerLoaded),
          installedModels: installedModels ?? [],
          warmModels: warmModels ?? [],
          lastObservation: relevantObservation,
          error: 'MODEL_NOT_INSTALLED',
        },
      };
    }

    const runnerLabel = runnerLoaded === true ? 'warm runner' : runnerLoaded === false ? 'cold runner' : 'runner unprobed';
    const errorNote = relevantObservation?.error ? ` · last run: ${relevantObservation.error}` : '';
    return {
      httpStatus: 200,
      payload: {
        success: true,
        status: 'VERIFIED',
        provider: 'ollama',
        baseUrl,
        model,
        modelPresent,
        runnerLoaded,
        installedModels: installedModels ?? [],
        warmModels: warmModels ?? [],
        lastObservation: relevantObservation,
        detail: `${model} · port 11434 active (${runnerLabel})${errorNote}`,
      },
    };
  } catch (err) {
    return {
      httpStatus: 503,
      payload: {
        success: false,
        status: 'UNKNOWN',
        provider: 'ollama',
        baseUrl,
        model,
        error: err instanceof Error ? err.message : 'LLM offline',
        lastObservation: relevantObservation,
      },
    };
  }
}
