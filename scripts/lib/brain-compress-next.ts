/**
 * Ask the local brain what the House should compress next.
 *
 * The House reads its own compression state first — how many tracked paths the
 * whole-House fold can carry, and which paths sit above the observation ceiling
 * (`MAX_OBSERVED_FILE_BYTES`) and were therefore named, not folded. That state is
 * the question. The local brain (`:11434` Ollama) answers it; the NumPy companion
 * (`:8088`) is a floor, not a talker, so it is not asked.
 *
 * An answer is not evidence and not permission. `verified` stays false, the
 * boundary stays `READ_ONLY`, and `permission` stays `NOT_EXECUTED`: the House
 * names the candidates its own observation supports whether or not a brain is
 * running, and nothing here folds, writes, or upgrades anything.
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_OBSERVED_FILE_BYTES, listTrackedFiles, roleFor, sha256FileSync } from './whole-house.ts';

export { MAX_OBSERVED_FILE_BYTES };

export type BrainAskStatus = 'ANSWERED' | 'UNREACHABLE' | 'MODEL_MISSING' | 'EMPTY_ANSWER';

export type BrainAnswer = {
  readonly status: BrainAskStatus;
  readonly provenance: 'LOCAL_OLLAMA' | 'NONE';
  readonly endpoint: string;
  readonly model: string | null;
  readonly installedModels: string[];
  readonly answer: string | null;
  readonly error: string | null;
  readonly verified: false;
  readonly permission: 'NOT_EXECUTED';
};

export type NextCompressionCandidate = {
  readonly path: string;
  readonly bytes: number;
  readonly role: string;
  /** Streamed sha256 of the named bytes, so an answer points at observed bytes, not a bare name. */
  readonly digest: string;
};

export type HouseCompressionState = {
  readonly tracked: number;
  readonly ceilingBytes: number;
  readonly overCeiling: NextCompressionCandidate[];
  readonly unreadable: Array<{ path: string; reason: string }>;
};

export type BrainCompressNextReport = {
  readonly question: string;
  readonly house: HouseCompressionState;
  readonly candidates: NextCompressionCandidate[];
  readonly brain: BrainAnswer;
  readonly boundary: string;
  readonly observedAt: string;
};

export const DEFAULT_BRAIN_URL = 'http://127.0.0.1:11434';
export const DEFAULT_BRAIN_MODEL = 'qwen2.5:0.5b';

/** Read what the House already knows about its own next compression. */
export function observeHouseCompressionState(root: string): HouseCompressionState {
  const paths = listTrackedFiles(root);
  const overCeiling: NextCompressionCandidate[] = [];
  const unreadable: Array<{ path: string; reason: string }> = [];
  for (const path of paths) {
    let bytes = 0;
    try {
      bytes = statSync(join(root, path)).size;
    } catch {
      unreadable.push({ path, reason: 'missing' });
      continue;
    }
    if (bytes < 1) {
      unreadable.push({ path, reason: 'empty' });
      continue;
    }
    if (bytes > MAX_OBSERVED_FILE_BYTES) {
      try {
        overCeiling.push({ path, bytes, role: roleFor(path), digest: sha256FileSync(join(root, path)) });
      } catch {
        unreadable.push({ path, reason: 'unreadable' });
      }
    }
  }
  overCeiling.sort((a, b) => b.bytes - a.bytes || (a.path < b.path ? -1 : 1));
  return { tracked: paths.length, ceilingBytes: MAX_OBSERVED_FILE_BYTES, overCeiling, unreadable };
}

/** The bounded question put to the local brain: state first, then one ask. */
export function buildCompressNextQuestion(state: HouseCompressionState): string {
  const ceilingKb = Math.round(state.ceilingBytes / 1024);
  const named = state.overCeiling
    .slice(0, 24)
    .map((entry) => `- ${entry.path} (${Math.round(entry.bytes / 1024)} KB, ${entry.role})`)
    .join('\n');
  return [
    'You are the local brain of the Ω∞v Oceanicos repository (the House).',
    `The House is compressed into one body from its tracked paths: ${state.tracked} tracked, ` +
      `${state.overCeiling.length} named but not folded because each is above the ${ceilingKb} KB observation ceiling.`,
    named ? `Named, not folded:\n${named}` : 'Nothing sits above the observation ceiling.',
    'Question: which one should the House compress next, and why?',
    'Answer in at most three sentences. Name only paths from the list. Do not claim that anything was compressed, changed, committed, or executed.',
  ].join('\n');
}

const readTags = async (
  endpoint: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ ok: boolean; models: string[]; error: string | null }> => {
  try {
    const response = await fetchImpl(`${endpoint}/api/tags`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return { ok: false, models: [], error: `HTTP_${response.status}` };
    const body = (await response.json()) as { models?: Array<{ name?: unknown; model?: unknown }> };
    const models = (body.models ?? [])
      .map((entry) => (typeof entry.name === 'string' ? entry.name : typeof entry.model === 'string' ? entry.model : ''))
      .filter(Boolean);
    return { ok: true, models, error: null };
  } catch (error) {
    const code =
      error instanceof Error
        ? typeof error.cause === 'object' && error.cause && 'code' in error.cause
          ? String((error.cause as { code?: unknown }).code)
          : error.message
        : 'PROBE_FAILED';
    return { ok: false, models: [], error: code };
  }
};

/** Ask the local brain one bounded question. Never marks the answer verified. */
export async function askLocalBrain(
  question: string,
  options: { brainUrl?: string; model?: string; timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<BrainAnswer> {
  const endpoint = (options.brainUrl ?? process.env.OLLAMA_URL ?? DEFAULT_BRAIN_URL).replace(/\/$/, '');
  const requested = options.model ?? process.env.OMEGA_LLM_MODEL ?? DEFAULT_BRAIN_MODEL;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const fetchImpl = options.fetchImpl ?? fetch;
  const tags = await readTags(endpoint, fetchImpl, Math.min(timeoutMs, 2_500));
  if (!tags.ok) {
    return {
      status: 'UNREACHABLE',
      provenance: 'NONE',
      endpoint,
      model: null,
      installedModels: [],
      answer: null,
      error: tags.error,
      verified: false,
      permission: 'NOT_EXECUTED',
    };
  }
  const model = tags.models.includes(requested) ? requested : tags.models[0] ?? null;
  if (!model) {
    return {
      status: 'MODEL_MISSING',
      provenance: 'NONE',
      endpoint,
      model: null,
      installedModels: tags.models,
      answer: null,
      error: 'NO_MODEL_INSTALLED',
      verified: false,
      permission: 'NOT_EXECUTED',
    };
  }
  try {
    const response = await fetchImpl(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: question,
        stream: false,
        options: { temperature: 0, num_predict: 220 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return {
        status: 'UNREACHABLE',
        provenance: 'NONE',
        endpoint,
        model,
        installedModels: tags.models,
        answer: null,
        error: `HTTP_${response.status}`,
        verified: false,
        permission: 'NOT_EXECUTED',
      };
    }
    const body = (await response.json()) as { response?: unknown };
    const answer = typeof body.response === 'string' ? body.response.trim() : '';
    return {
      status: answer ? 'ANSWERED' : 'EMPTY_ANSWER',
      provenance: answer ? 'LOCAL_OLLAMA' : 'NONE',
      endpoint,
      model,
      installedModels: tags.models,
      answer: answer || null,
      error: answer ? null : 'EMPTY_GENERATION',
      verified: false,
      permission: 'NOT_EXECUTED',
    };
  } catch (error) {
    return {
      status: 'UNREACHABLE',
      provenance: 'NONE',
      endpoint,
      model,
      installedModels: tags.models,
      answer: null,
      error: error instanceof Error ? error.message : 'GENERATION_FAILED',
      verified: false,
      permission: 'NOT_EXECUTED',
    };
  }
}

export async function askBrainForNextCompression(
  options: { root: string; brainUrl?: string; model?: string; timeoutMs?: number; fetchImpl?: typeof fetch },
): Promise<BrainCompressNextReport> {
  const house = observeHouseCompressionState(options.root);
  const question = buildCompressNextQuestion(house);
  const brain = await askLocalBrain(question, options);
  return {
    question,
    house,
    candidates: house.overCeiling,
    brain,
    boundary:
      'The brain\'s answer is an opinion, not evidence: verified=false, permission=NOT_EXECUTED. The candidates are what the House\'s own observation names (tracked paths above the observation ceiling, named with a streamed digest, never folded). Compression is not permission.',
    observedAt: new Date().toISOString(),
  };
}
