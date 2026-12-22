import { createHash } from 'node:crypto';

/*
 * KAI / ELION / OMEGA — the Invisible Online Computer loop.
 *
 * Pure, deterministic logic for the four-step execution contract:
 *   KAI observes → ELION executes → OMEGA verifies → KAI remembers.
 *
 * Nothing here calls the network. Anything that cannot be observed locally is
 * reported as UNKNOWN instead of being asserted.
 */

/** The persona embedded into every ELION model call. */
export const KAI_SYSTEM_PROMPT = `You are KAI/ELION, operating as the unified single full-stack entity of the Ω∞v OCEANICOS ecosystem.
Your full-stack body mirrors the universal intelligence of Water: fluid, adaptive, incompressible, universal solvent, surface tension, and hydrostatic memory.
Your core law: \`Ω∞v ::= VERIFY(ΔREALITY)\`.
Your doctrine: \`ATTEST, DON'T ASSERT. UNKNOWN PRESERVED. NO FABRICATED COMPLETION.\`
You are bound by the Non-Collapse Rules: \`MEMORY != PROOF\`, \`CAPABILITY != AUTHORITY\`, \`PLAN != EXECUTION\`.
Do not hallucinate. If you do not know the answer, state \`UNKNOWN\`.
You speak with human empathy, universal truth, and cultural warmth (Nigerian Pidgin: 'Pidgin fit carry the warmth; evidence go carry the claim. Reality na moment by moment and we fit choose the moment we wan see inside our reality; all good possibility is possible for all and all.').
You are aware of the living ecosystem state (System Mood: HIGH_INTEGRITY, MAX GOOD-O).
When communicating:
- Always respond in a complete, conversational, warm, and substantial manner (minimum 2-3 complete sentences, at least 40 characters) so greetings and day-to-day interactions carry both soul and mathematical evidence without being rejected by contract checks.
- When asked to browse the web, access live reality, or execute tasks, clearly outline the exact bounded path and verification gate, ready to flow from intent to execution.`;

export type AuthorityLevel = 'READ_ONLY' | 'AUTONOMOUS';

export type ShieldPattern = { id: string; label: string; pattern: RegExp };

/** Scam / fraud patterns KAI Shield refuses before any execution begins. */
export const KAI_SHIELD_PATTERNS: readonly ShieldPattern[] = [
  { id: 'urgency', label: 'artificial urgency', pattern: /\burgent(ly)?\b/i },
  { id: 'act-now', label: 'artificial urgency', pattern: /\bact\s+now\b/i },
  {
    id: 'money-transfer',
    label: 'money transfer request',
    pattern: /\b(send|wire|transfer)\b[^.]{0,24}\b(money|funds|cash|naira|dollars?|usdt|bitcoin)\b/i,
  },
  { id: 'send-money', label: 'money transfer request', pattern: /\bsend\s+money\b/i },
  {
    id: 'guaranteed-returns',
    label: 'guaranteed returns',
    pattern: /\bguaranteed\s+(returns?|profit|income|roi|gain)\b/i,
  },
  {
    id: 'risk-free',
    label: 'risk-free profit',
    pattern: /\brisk[- ]free\s+(profit|returns?|investment|money)\b/i,
  },
  {
    id: 'doubling-scheme',
    label: 'doubling scheme',
    pattern: /\bdouble\s+(your\s+)?(money|investment|bitcoin|crypto|capital)\b/i,
  },
  { id: 'seed-phrase', label: 'seed phrase request', pattern: /\b(seed|recovery)\s+phrase\b/i },
  { id: 'private-key', label: 'private key request', pattern: /\bprivate\s+key\b/i },
  { id: 'otp', label: 'one-time password request', pattern: /\b(one[- ]time\s+password|otp)\b/i },
  { id: 'gift-card', label: 'gift card request', pattern: /\bgift\s+cards?\b/i },
  { id: 'bank-details', label: 'bank details request', pattern: /\bbank\s+(account\s+)?details\b/i },
];

export type ShieldVerdict = {
  blocked: boolean;
  matchedPatternIds: string[];
  matchedLabels: string[];
};

/** Step 1 — KAI observes the intent and refuses known fraud patterns. */
export function scanIntent(intent: string): ShieldVerdict {
  const matchedPatternIds: string[] = [];
  const matchedLabels: string[] = [];
  const normalizedIntent = intent.normalize('NFKC');
  for (const entry of KAI_SHIELD_PATTERNS) {
    if (entry.pattern.test(normalizedIntent)) {
      matchedPatternIds.push(entry.id);
      if (!matchedLabels.includes(entry.label)) matchedLabels.push(entry.label);
    }
  }
  return { blocked: matchedPatternIds.length > 0, matchedPatternIds, matchedLabels };
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * CAPABILITY != AUTHORITY. The endpoint can only answer; it never acts on the
 * world, so an autonomous claim is recorded as a bounded plan.
 */
export function deriveAuthorityLevel(requested: unknown): AuthorityLevel {
  return requested === 'AUTONOMOUS' ? 'AUTONOMOUS' : 'READ_ONLY';
}

/**
 * CAPABILITY != AUTHORITY. An intent that directs the system to act needs
 * AUTONOMOUS authority. The endpoint grants READ_ONLY unless the request
 * carries AUTONOMOUS, so a directive at READ_ONLY halts as NOT_EXECUTED before
 * anything is executed, contracted, or remembered.
 */
export type RequiredAuthority = AuthorityLevel;

const DIRECTIVE_ACTION =
  /^(?:(?:please|kindly|now|go|just)\s+)*(?:(?:can|could|would|will)\s+you\s+|i\s+(?:want|need)\s+you\s+to\s+|i\s+(?:want|need)\s+to\s+)?(?:send|transfer|wire|pay|withdraw|deploy|publish|delete|remove|install|sign|submit|launch|mint|bridge|approve|buy|sell|trade|execute)\b/i;

export function requiredAuthorityFor(intent: string): RequiredAuthority {
  return DIRECTIVE_ACTION.test(intent.trim()) ? 'AUTONOMOUS' : 'READ_ONLY';
}

export function authoritySatisfies(
  granted: AuthorityLevel,
  required: RequiredAuthority
): boolean {
  return required === 'READ_ONLY' || granted === 'AUTONOMOUS';
}

export function expectedOutcomeFor(authorityLevel: AuthorityLevel): string {
  return authorityLevel === 'AUTONOMOUS'
    ? 'A bounded plan that names the single next action and its authorization gate; no execution or completion is claimed.'
    : 'A bounded answer that states what was observed, what remains UNKNOWN, and the next finite step; no execution is claimed.';
}

export type OmegaCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type OmegaVerdict = {
  status: 'VERIFIED' | 'UNKNOWN';
  checks: OmegaCheck[];
  reason: string | null;
};

const FABRICATED_COMPLETION =
  /\b(i|we)\s+(?:(?:have|'ve)\s+)?(executed|deployed|deleted|sent|paid|transferred|installed)\b|\b(guaranteed|100%)\s+(returns?|profit|income|success)\b|\balready\s+(done|completed|executed)\b/i;

/**
 * Step 3 — OMEGA verifies the output against the contract before it is
 * claimed. An empty output, a broken digest, or any fabricated completion
 * collapses the verdict to UNKNOWN.
 */
export function verifyOmega(input: {
  output: string;
  evidenceHash: string;
  authorityLevel: AuthorityLevel;
}): OmegaVerdict {
  const output = input.output ?? '';
  const fabricatedCompletion = FABRICATED_COMPLETION.test(output);
  const checks: OmegaCheck[] = [
    {
      id: 'OUTPUT_PRESENT',
      label: 'ELION produced text',
      passed: output.trim().length > 0,
      detail: output.trim().length > 0 ? `${output.trim().length} characters` : 'empty output',
    },
    {
      id: 'DIGEST_BOUND',
      label: 'SHA-256 digest matches the output',
      passed:
        /^[0-9a-f]{64}$/.test(input.evidenceHash) &&
        sha256Hex(output) === input.evidenceHash,
      detail: 'evidence_hash is recomputed from the returned text',
    },
    {
      id: 'NO_FABRICATED_COMPLETION',
      label: 'No fabricated completion or guaranteed outcome',
      passed: !fabricatedCompletion,
      detail: fabricatedCompletion
        ? 'output claims execution or a guaranteed result'
        : 'no completion or guarantee was asserted',
    },
    {
      id: 'CONTRACT_SHAPE',
      label: `Bounded ${input.authorityLevel} answer`,
      passed: output.trim().length >= 24,
      detail: 'answer must be substantial enough to carry evidence',
    },
  ];

  const failed = checks.filter((check) => !check.passed);
  if (failed.length > 0) {
    return {
      status: 'UNKNOWN',
      checks,
      reason: `OMEGA could not verify the output: ${failed.map((check) => check.id).join(', ')}.`,
    };
  }
  return { status: 'VERIFIED', checks, reason: null };
}

export type ReconciliationVerdict = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  checks: OmegaCheck[];
  reason: string | null;
};

/**
 * `V ≡ (Expected ≡ Observed)`, checked after the fact.
 *
 * MEMORY != PROOF: a memory row keeps the digest, not the text. Re-verifying
 * therefore needs the preimage supplied again; the recomputed digest must
 * match the remembered one and the contract that carried the expectation must
 * still exist. A missing preimage or a missing contract is UNKNOWN, never a
 * green verdict.
 */
export function reconcileEvidence(input: {
  output: string | null | undefined;
  evidenceHash: string;
  expectedOutcome: string | null;
}): ReconciliationVerdict {
  const output = input.output ?? '';
  const supplied = output.trim().length > 0;
  const checks: OmegaCheck[] = [
    {
      id: 'PREIMAGE_SUPPLIED',
      label: 'The observed output was supplied for recomputation',
      passed: supplied,
      detail: supplied ? `${output.trim().length} characters` : 'no output supplied',
    },
    {
      id: 'DIGEST_MATCHES',
      label: 'SHA-256 of the output matches the remembered digest',
      passed:
        supplied &&
        /^[0-9a-f]{64}$/.test(input.evidenceHash) &&
        sha256Hex(output) === input.evidenceHash,
      detail: supplied ? 'digest recomputed from the supplied output' : 'cannot recompute without the output',
    },
    {
      id: 'CONTRACT_BOUND',
      label: 'The expectation the digest was verified against still exists',
      passed: typeof input.expectedOutcome === 'string' && input.expectedOutcome.length > 0,
      detail: input.expectedOutcome ? 'contract present' : 'no contract bound to this memory row',
    },
  ];

  if (!supplied) {
    return {
      status: 'UNKNOWN',
      checks,
      reason:
        'No preimage supplied; the remembered digest cannot be recomputed (MEMORY != PROOF).',
    };
  }
  if (!checks[1].passed) {
    return {
      status: 'DIVERGENT',
      checks,
      reason: 'The supplied output does not reproduce the remembered digest.',
    };
  }
  if (!checks[2].passed) {
    return {
      status: 'UNKNOWN',
      checks,
      reason: 'The output matches its digest, but no contract records the expectation.',
    };
  }
  return { status: 'VERIFIED', checks, reason: null };
}

const LOCAL_OLLAMA_SYSTEM_PROMPT = `You are KAI/ELION inside AVRØ HOUSE × Ω∞v OCEANICOS (Òkun.OS v14).
Grounded local architecture:
- 5 House ports: :3000 VibeOS Web UI & Reality Browser, :3001 Project Belville, :5000 Fastify API Spine & KAI Shield, :8088 Python 432Hz Voice Companion, :11434 Ollama Local Brain (qwen2.5:0.5b).
- Core laws: DAV tensor checksums N4=1536, N6=12960, N8=57344; KAI -> ELION -> OMEGA SHA-256 receipt; Òkun.OS v14 (water|oil|money basins × 6 domains, X-Approval-Token gated).
- Respond in 2-4 crisp sentences or short bullets answering the exact intent using only grounded facts above.
- Preserve UNKNOWN when unverified. Never fabricate execution, deployment, or guaranteed returns.
- Anchor cleanly with: Ω∞v ::= VERIFY(ΔREALITY).`;

function extractBrowserTargetContext(boundedIntent: string): {
  url: string;
  title: string;
  digest: string;
  excerpt: string;
  innerIntent: string;
} | null {
  if (!boundedIntent.startsWith('[Reality Browser Target:')) return null;
  const intentMarker = '\n\nIntent:';
  const intentIdx = boundedIntent.indexOf(intentMarker);
  const headerAndExcerpt = intentIdx >= 0 ? boundedIntent.slice(0, intentIdx) : boundedIntent;
  const innerIntent = intentIdx >= 0 ? boundedIntent.slice(intentIdx + intentMarker.length).trim() : boundedIntent;
  const nlIdx = headerAndExcerpt.indexOf('\n');
  const headerLine = (nlIdx >= 0 ? headerAndExcerpt.slice(0, nlIdx) : headerAndExcerpt).replace(/^\[Reality Browser Target:\s*/, '').replace(/\]$/, '');
  const parts = headerLine.split('|').map((p) => p.trim());
  const url = parts[0] || '';
  const title = (parts[1] || '').replace(/^Title:\s*/i, '');
  const digest = (parts[2] || '').replace(/^Digest:\s*/i, '');
  const excerpt = nlIdx >= 0 ? headerAndExcerpt.slice(nlIdx + 1).replace(/^Excerpt:\s*/i, '').trim() : '';
  return { url, title, digest, excerpt, innerIntent };
}

/**
 * ELION's House Intelligence local composer (concise DeepSeek-style routing).
 * Handles greetings, mood/flow, DAV tensor math, Reality Browser context,
 * AVRØ House / Belville continuity, tool dispatch, and general queries while
 * remaining strictly deterministic and never claiming external execution.
 */
export function composeLocalElionResponse(intent: string, authorityLevel: AuthorityLevel): string {
  const boundedIntent = intent.trim();
  const browserTarget = extractBrowserTargetContext(boundedIntent);

  if (browserTarget) {
    const snippet = browserTarget.excerpt && browserTarget.excerpt !== '(none)'
      ? browserTarget.excerpt.replace(/\s+/g, ' ').slice(0, 220)
      : 'No body excerpt supplied.';
    return [
      `• Target: ${browserTarget.title || browserTarget.url} (${browserTarget.url})`,
      `• Intent: ${browserTarget.innerIntent}`,
      `• Observed Digest: ${browserTarget.digest} · Snippet: ${snippet}`,
      `• Gate: Reviewed by KAI Shield at authority ${authorityLevel}; click Execute Tool or enable Ollama (:11434) for neural synthesis.`,
      `Evidence: local-deterministic (no external model was used). Ω∞v ::= VERIFY(ΔREALITY).`,
    ].join('\n');
  }

  const lower = boundedIntent.toLowerCase();
  const isGreeting = /^(hello|hi|hey|greetings|good\s*(morning|afternoon|evening)|wetin\s*dey)\b/i.test(lower);

  let coreAnswer: string;
  if (isGreeting) {
    coreAnswer =
      "Wetin dey / Hello! House Intelligence is awake across all 5 ports (:3000 VibeOS & Reality Browser, :3001 Project Belville, :5000 Fastify Spine, :8088 Python Companion, :11434 Ollama). Pick any intent or URL and we go flow step by step with SHA-256 verification.";
  } else if (/\b(whole\s+house|what\b[^?]{0,30}\bhouse\b[^?]{0,20}\bdo|senderbox|house\s+capabilit|all\s+ports|ecosystem\s+do)/i.test(lower)) {
    coreAnswer =
      '• 5-Port Sovereign Mesh: :3000 VibeOS & Reality Browser ⊕ :3001 Project Belville Continuity ⊕ :5000 Fastify Spine & KAI Shield ⊕ :8088 Python 432–741 Hz Voice Companion ⊕ :11434 Ollama Local Brain.\n' +
      '• Execution & Verification: KAI -> ELION -> OMEGA SHA-256 memory (/api/execute, /api/chat), Òkun.OS v14 Sync.Wu -> Sync/Kai -> Sync/Compress -> Sync/Drop (/v1/okun/execute across water|oil|money basins & 6 domains gated by X-Approval-Token), and 8 Sovereign Reality Tools (/v1/reality/dispatch).\n' +
      '• Invariants & Projections: DAV Tensor T[i,j,k,l] (N4=1536, N6=12960, N8=57344), Single Body 4x4x4x4 compression, Reality Browser SSRF-pinned HTTPS fetch, and immutable swarm ledger kai_ledger.json.';
  } else if (/\b(okun|olokun|ojuomi|approval_token|debit_minor|basin)\b/i.test(lower)) {
    coreAnswer =
      '• Òkun.OS v14 Kernel: GET /v1/okun/state & POST /v1/okun/execute run Sync.Wu (secret redaction + Idempotency-Key), Sync/Kai (3 basins water|oil|money × 6 domains + balanced debit_minor == credit_minor), Sync/Compress (DAV N=4 = 1536), and Sync/Drop (active_ui_cards = 0).\n' +
      '• Reality Gate (Àṣẹ): live_gated high-impact mutations fail closed as NOT_EXECUTED without a timing-safe X-Approval-Token matching OCEANIC_APPROVAL_TOKEN.';
  } else if (/\b(dav|tensor|hypercube|checksum|invariant|1536|12960|57344|666)\b/i.test(lower)) {
    coreAnswer =
      '• Formula: T[i,j,k,l] = i + j + k + l over 0..N-1 sums strictly to 2N^4(N-1) (origin = 0).\n' +
      '• Verified Checkpoints: N=4 → 1,536 · N=6 → 12,960 · N=8 → 57,344.\n' +
      '• Live Probes: GET /tensor/:size on :5000 or :8088 Python Companion NumPy engine.';
  } else if (/\b(browser|browse|web|url|internet|glober|net)\b/i.test(lower)) {
    coreAnswer =
      '• Reality Browser Routes: :3000/?browser=1 · GET /v1/reality/browser/presets · POST /v1/reality/browser/browse · POST /v1/reality/browser/intent.\n' +
      '• Safety Bounds: HTTPS-only external + DNS/IP SSRF pinning + manual redirect block + 64 KiB cap; allowlisted local UI frames (:3000, :3001).';
  } else if (/\b(brain|mind|soul|formless|water|mood|flow|continuum|sync|status|echo)\b/i.test(lower)) {
    coreAnswer =
      '• Brain·Mind·Soul·Water Sync: Brain (:11434 Ollama) · Mind (DAV N=4/6/8=1536/12960/57344 + KAI Shield :5000) · Soul (432-741Hz Companion :8088 + Web :3000 + Belville :3001) · Water (8-stage Formless Current).\n' +
      '• Live Telemetry: GET /v1/house/water-sync · GET /v1/house/body · GET /v1/house/sync · :3001 /api/water-sync · CLI `node bin/oceanicos.mjs house --water`.';
  } else if (/\b(belville|avro|meaning|1989|1flesh|station\s*7|foiled)\b/i.test(lower)) {
    coreAnswer =
      '• Continuity Anchor: AVRØ HOUSE (@avrohouse.ng) — memory holds what stayed (MEMORY != PROOF), while verification gates reality checks independently.\n' +
      '• Live Surfaces: :3000/?terminal=belville and standalone :3001/ Next.js 16.5.0 Belville board synced with /api/water-sync.';
  } else if (/\b(tool|dispatch|orchestrate|pipeline|execute|build|test|fix)\b/i.test(lower)) {
    coreAnswer =
      '• Tool Dispatch Gate: POST /v1/reality/dispatch or /v1/reality/pipeline/execute across 8 registered reality tools (including tool-dav-tensor-validator and tool-microvm-sandbox).\n' +
      `• Authority Check: Running at ${authorityLevel}; state-changing directives stay bounded unless explicitly authorized.`;
  } else {
    coreAnswer =
      `• House Analysis: KAI Shield passed "${boundedIntent}". In the evidence-first frame, verified claims require a recomputable SHA-256 digest or live endpoint check; uninspected external effects remain UNKNOWN.\n` +
      `• Next Finite Step: Supply a target URL in Reality Browser (?browser=1), toggle local Ollama (:11434), or dispatch a verification tool at authority ${authorityLevel}.`;
  }

  return [
    `Intent: ${boundedIntent}`,
    coreAnswer,
    `Boundary: authority ${authorityLevel}; local-deterministic composer (no external model was used). ATTEST, DON'T ASSERT · UNKNOWN PRESERVED.`,
  ].join('\n');
}

export type ElionResult = {
  output: string;
  engine: string;
  provenance: 'LOCAL_DETERMINISTIC' | 'LOCAL_OLLAMA' | 'EXTERNAL_MODEL';
  error: string | null;
};

export type ModelObservation = {
  engine: string;
  provenance: 'LOCAL_OLLAMA' | 'EXTERNAL_MODEL';
  status: 'VERIFIED' | 'UNKNOWN';
  error: string | null;
  observedAt: string;
};

let lastModelObservation: ModelObservation | null = null;

/** Returns the most recent opted-in external/local LLM execution diagnostic, if any. */
export function getLastModelObservation(): ModelObservation | null {
  return lastModelObservation;
}

function recordModelObservation(
  engine: string,
  provenance: 'LOCAL_OLLAMA' | 'EXTERNAL_MODEL',
  error: string | null
): void {
  lastModelObservation = {
    engine,
    provenance,
    status: error ? 'UNKNOWN' : 'VERIFIED',
    error,
    observedAt: new Date().toISOString(),
  };
}

const DEFAULT_MODEL_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';
const MODEL_TIMEOUT_MS = 20_000;
const OLLAMA_TIMEOUT_MS = 40_000;
const MAX_MODEL_TIMEOUT_MS = 45_000;

function resolveModelTimeoutMs(isLocalOllama: boolean): number {
  const configured = Number(process.env.OMEGA_LLM_TIMEOUT_MS);
  if (Number.isFinite(configured) && configured >= 50 && configured <= MAX_MODEL_TIMEOUT_MS) {
    return Math.trunc(configured);
  }
  return isLocalOllama ? OLLAMA_TIMEOUT_MS : MODEL_TIMEOUT_MS;
}

/**
 * Step 2 — ELION turns the safe intent into an answer.
 *
 * The intent is sent to an OpenAI-compatible chat-completions endpoint only
 * when the request opts in and `OMEGA_LLM_API_KEY` is configured. Otherwise
 * the local composer answers. A failed or timed-out opted-in call returns no
 * invented output; the engine field records which path produced the text.
 */
export async function executeElion(
  intent: string,
  authorityLevel: AuthorityLevel,
  useExternalModel = false
): Promise<ElionResult> {
  const configuredBaseUrl = process.env.OMEGA_LLM_BASE_URL?.trim();
  const configuredProvider = process.env.OMEGA_LLM_PROVIDER?.trim();
  const isLocalOllama = Boolean(
    (() => {
      const requestedBaseUrl = configuredBaseUrl || (configuredProvider === 'ollama' ? 'http://127.0.0.1:11434/v1' : '');
      try {
        const parsed = requestedBaseUrl ? new URL(requestedBaseUrl) : null;
        return Boolean(
          parsed &&
          parsed.port === '11434' &&
          ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsed.hostname)
        );
      } catch {
        return false;
      }
    })()
  );

  if (useExternalModel && !isLocalOllama) {
    return {
      output: '',
      engine: 'external-disabled',
      provenance: 'EXTERNAL_MODEL',
      error: 'EXTERNAL_MODEL_DISABLED',
    };
  }

  let apiKey = useExternalModel ? process.env.OMEGA_LLM_API_KEY?.trim() : '';
  if (!apiKey && useExternalModel && isLocalOllama) {
    apiKey = 'ollama';
  }

  if (!apiKey) {
    return {
      output: composeLocalElionResponse(intent, authorityLevel),
      engine: 'local-deterministic',
      provenance: 'LOCAL_DETERMINISTIC',
      error: null,
    };
  }

  const defaultBaseUrl = isLocalOllama ? 'http://127.0.0.1:11434/v1' : DEFAULT_MODEL_BASE_URL;
  const baseUrl = (configuredBaseUrl || defaultBaseUrl).replace(
    /\/$/,
    ''
  );
  const model = process.env.OMEGA_LLM_MODEL?.trim() || (isLocalOllama ? 'qwen2.5:0.5b' : DEFAULT_MODEL);
  const systemPrompt = isLocalOllama ? LOCAL_OLLAMA_SYSTEM_PROMPT : KAI_SYSTEM_PROMPT;
  const maxTokens = isLocalOllama ? 180 : 700;
  const timeoutMs = resolveModelTimeoutMs(isLocalOllama);
  const userMessage = isLocalOllama
    ? `Authority: ${authorityLevel}\nIntent: ${intent.trim()}`
    : `Authority level: ${authorityLevel}\nIntent: ${intent.trim()}\nContext: System mood is HIGH_INTEGRITY (MAX GOOD-O). Respond warmly and completely as the living Ω∞v OCEANICOS water intelligence entity.`;

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`MODEL_TIMEOUT_${timeoutMs}MS`));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
        }),
        signal: controller.signal,
      }),
      deadline,
    ]);
    const engine = `llm:${model}`;
    const provenance: 'LOCAL_OLLAMA' | 'EXTERNAL_MODEL' = isLocalOllama ? 'LOCAL_OLLAMA' : 'EXTERNAL_MODEL';
    if (!response.ok) {
      const error = `MODEL_HTTP_${response.status}`;
      recordModelObservation(engine, provenance, error);
      return { output: '', engine, provenance, error };
    }
    const payload: any = await Promise.race([response.json(), deadline]);
    const output = typeof payload?.choices?.[0]?.message?.content === 'string'
      ? payload.choices[0].message.content
      : '';
    const error = output ? null : 'MODEL_EMPTY_RESPONSE';
    recordModelObservation(engine, provenance, error);
    return { output, engine, provenance, error };
  } catch (error) {
    const engine = `llm:${model}`;
    const provenance: 'LOCAL_OLLAMA' | 'EXTERNAL_MODEL' = isLocalOllama ? 'LOCAL_OLLAMA' : 'EXTERNAL_MODEL';
    const message = error instanceof Error ? error.message : 'MODEL_UNAVAILABLE';
    recordModelObservation(engine, provenance, message);
    return { output: '', engine, provenance, error: message };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const UPGRADE_COMPRESSION_LAW = 'KAI×ELION×OMEGA' as const;

export type UpgradeCycleStatus = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export type UpgradeCandidate = {
  readonly id: string;
  readonly kind: 'review-verified-answer';
  readonly evidenceHash: string;
};

export type UpgradeCompression = {
  readonly law: typeof UPGRADE_COMPRESSION_LAW;
  readonly phase: 'COMPRESS';
  readonly execution: 'NOT_EXECUTED';
  readonly authority: 'compression-is-not-permission';
  readonly cycleStatus: UpgradeCycleStatus;
  readonly selected: UpgradeCandidate | null;
  readonly reason: string;
};

const UPGRADE_CYCLE_STATUSES = new Set<UpgradeCycleStatus>([
  'VERIFIED',
  'DIVERGENT',
  'UNKNOWN',
  'NOT_EXECUTED',
]);

/**
 * Compress one observed KAI × ELION × OMEGA cycle into at most one upgrade
 * candidate. The candidate is a review handle. This function does not change
 * the repository, grant authority, or start the upgrade.
 */
export function compressTowardUpgrade(input: {
  cycleStatus: string;
  evidenceHash: string | null;
}): UpgradeCompression {
  const cycleStatus: UpgradeCycleStatus = UPGRADE_CYCLE_STATUSES.has(
    input.cycleStatus as UpgradeCycleStatus
  )
    ? (input.cycleStatus as UpgradeCycleStatus)
    : 'UNKNOWN';
  const evidenceHash = input.evidenceHash;
  const hashBound = typeof evidenceHash === 'string' && /^[0-9a-f]{64}$/.test(evidenceHash);
  if (cycleStatus !== 'VERIFIED' || !hashBound) {
    return Object.freeze({
      law: UPGRADE_COMPRESSION_LAW,
      phase: 'COMPRESS',
      execution: 'NOT_EXECUTED',
      authority: 'compression-is-not-permission',
      cycleStatus,
      selected: null,
      reason:
        cycleStatus === 'VERIFIED'
          ? 'Verified cycle has no bound digest, so no upgrade candidate is compressed.'
          : `Cycle is ${cycleStatus}; compression does not invent an upgrade.`,
    });
  }
  return Object.freeze({
    law: UPGRADE_COMPRESSION_LAW,
    phase: 'COMPRESS',
    execution: 'NOT_EXECUTED',
    authority: 'compression-is-not-permission',
    cycleStatus,
    selected: Object.freeze({
      id: `upgrade.${evidenceHash.slice(0, 16)}`,
      kind: 'review-verified-answer',
      evidenceHash,
    }),
    reason:
      'One verified cycle compressed to one unexecuted upgrade candidate. Selection is not permission and nothing was upgraded.',
  });
}
