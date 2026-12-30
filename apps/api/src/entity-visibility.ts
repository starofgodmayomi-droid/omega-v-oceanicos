/**
 * Entity body visibility contract.
 *
 * One body, two families:
 *   environment   — the six star-topology environments named in the stored
 *                   ΩVØØS directive (ΩVØØS/CORE/ECOSYSTEM_BODY.md, §II).
 *   runtime-layer — the seven layers the running API reports from
 *                   GET /v1/ecosystem/body.
 *
 * Every entry declares two separate facts:
 *   integration — what is actually wired in this checkout.
 *   visibility  — what the app may render:
 *                 FRONT       shown in the compressed front view
 *                 BACKGROUND  shown only in the background workspace
 *                 HIDDEN      never rendered; the reason is recorded
 *
 * This is a declaration, not an observation. A `FRONT` entry is a claim about
 * where the app should place a surface; it does not verify that surface.
 * `HIDDEN` is deliberate: a bridge the app cannot execute must not appear to
 * have executed. Nothing here changes the fixpoint or writes a ledger.
 */

export const ENTITY_VISIBILITY_CONTRACT = 'omega.entity.body.visibility.v1' as const;

export type EntityFamily = 'environment' | 'runtime-layer';

export type EntityIntegration =
  | 'INTEGRATED'
  | 'LOCAL'
  | 'OPTIONAL'
  | 'NOT_INTEGRATED';

export type EntityVisibility = 'FRONT' | 'BACKGROUND' | 'HIDDEN';

export interface EntityVisibilityEntry {
  readonly id: string;
  readonly name: string;
  readonly family: EntityFamily;
  readonly source: string;
  readonly integration: EntityIntegration;
  readonly integrationDetail: string;
  readonly visibility: EntityVisibility;
  readonly visibilityReason: string;
}

export const ENTITY_BODY: readonly EntityVisibilityEntry[] = Object.freeze([
  // ── Six environments (stored directive §II) ──────────────────────────────
  {
    id: 'environment.web',
    name: 'Web',
    family: 'environment',
    source: 'apps/web',
    integration: 'INTEGRATED',
    integrationDetail: 'The running React surface served on port 3000.',
    visibility: 'FRONT',
    visibilityReason: 'This is the surface the human is using; its state must stay visible.',
  },
  {
    id: 'environment.llm',
    name: 'LLM',
    family: 'environment',
    source: 'OMEGA_LLM_API_KEY',
    integration: 'OPTIONAL',
    integrationDetail:
      'External cognition only when a key is configured and the caller opts in; otherwise the local deterministic composer answers.',
    visibility: 'BACKGROUND',
    visibilityReason:
      'Private cognition. The app may show which composer answered, not the prompt internals.',
  },
  {
    id: 'environment.plan',
    name: 'Plan (KAI Shield)',
    family: 'environment',
    source: 'apps/api/src/invisible-computer.ts',
    integration: 'INTEGRATED',
    integrationDetail: 'scanIntent runs before any execution step.',
    visibility: 'FRONT',
    visibilityReason: 'A blocked intent must be seen before anything is executed.',
  },
  {
    id: 'environment.deploy',
    name: 'Deploy',
    family: 'environment',
    source: 'local execution environment',
    integration: 'NOT_INTEGRATED',
    integrationDetail:
      'No deploy bridge is wired. Execution stays bounded and is reported as NOT_EXECUTED.',
    visibility: 'HIDDEN',
    visibilityReason:
      'Showing a deploy surface would imply execution the app cannot perform.',
  },
  {
    id: 'environment.db',
    name: 'DB (KAI ledger)',
    family: 'environment',
    source: 'apps/api/src/sqlite.ts',
    integration: 'INTEGRATED',
    integrationDetail: 'Append-only SQLite ledger with an integrity read.',
    visibility: 'FRONT',
    visibilityReason: 'Ledger integrity is the evidence a human needs at a glance.',
  },
  {
    id: 'environment.api',
    name: 'API (external bridges)',
    family: 'environment',
    source: 'Stripe · trading · webhooks',
    integration: 'NOT_INTEGRATED',
    integrationDetail:
      'No external bridge is called. A bridge named in an intent returns NOT_EXECUTED.',
    visibility: 'HIDDEN',
    visibilityReason:
      'Bridges are not connected; surfacing them would imply money or trades moved.',
  },

  // ── Seven runtime layers (GET /v1/ecosystem/body) ────────────────────────
  {
    id: 'runtime-layer.sensory',
    name: 'Sensory runtime',
    family: 'runtime-layer',
    source: 'observer-runtime',
    integration: 'INTEGRATED',
    integrationDetail: 'ObserverEngine generates the current telemetry.',
    visibility: 'FRONT',
    visibilityReason: 'The current observation is the starting claim.',
  },
  {
    id: 'runtime-layer.verification',
    name: 'Verification receipt',
    family: 'runtime-layer',
    source: 'declarative-verification',
    integration: 'INTEGRATED',
    integrationDetail: 'DeclarativeVerificationEngine evaluates the observation.',
    visibility: 'FRONT',
    visibilityReason: 'The verdict is the claim; hiding it would leave only assertion.',
  },
  {
    id: 'runtime-layer.memory',
    name: 'Append-only ledger',
    family: 'runtime-layer',
    source: 'remember-engine',
    integration: 'INTEGRATED',
    integrationDetail: 'RememberEngine keeps the tip and verifies integrity.',
    visibility: 'FRONT',
    visibilityReason: 'Memory is not proof, but its integrity must be seen.',
  },
  {
    id: 'runtime-layer.mesh',
    name: 'Multi-region convergence',
    family: 'runtime-layer',
    source: 'mesh-convergence',
    integration: 'LOCAL',
    integrationDetail: 'Convergence is simulated locally, not a live multi-region quorum.',
    visibility: 'BACKGROUND',
    visibilityReason:
      'Simulated detail belongs in the background workspace, labelled as simulation.',
  },
  {
    id: 'runtime-layer.kernel',
    name: 'Platform capability boundary',
    family: 'runtime-layer',
    source: 'kernel-capability-snapshot',
    integration: 'INTEGRATED',
    integrationDetail: 'The kernel reports what it can and cannot do.',
    visibility: 'BACKGROUND',
    visibilityReason:
      'The front shows only the human gate; the full capability list is background detail.',
  },
  {
    id: 'runtime-layer.governance',
    name: 'Human authorization gate',
    family: 'runtime-layer',
    source: 'kernel-governance',
    integration: 'INTEGRATED',
    integrationDetail: 'Directive intents require AUTONOMOUS authority before execution.',
    visibility: 'FRONT',
    visibilityReason: 'Human approval must never be hidden from the person approving.',
  },
  {
    id: 'runtime-layer.interface',
    name: 'Public interface',
    family: 'runtime-layer',
    source: 'api-web-cli-sdk',
    integration: 'INTEGRATED',
    integrationDetail: 'The API, web, CLI and SDK are the same bounded interface.',
    visibility: 'BACKGROUND',
    visibilityReason: 'The app is the interface; its contract is background detail.',
  },
]);

export interface EntityVisibilitySummary {
  readonly total: number;
  readonly frontVisible: number;
  readonly backgroundOnly: number;
  readonly withheld: number;
  readonly needsIntegration: number;
}

export function summarizeEntityVisibility(
  entries: readonly EntityVisibilityEntry[] = ENTITY_BODY,
): EntityVisibilitySummary {
  return {
    total: entries.length,
    frontVisible: entries.filter((entry) => entry.visibility === 'FRONT').length,
    backgroundOnly: entries.filter((entry) => entry.visibility === 'BACKGROUND').length,
    withheld: entries.filter((entry) => entry.visibility === 'HIDDEN').length,
    needsIntegration: entries.filter(
      (entry) => entry.integration === 'OPTIONAL' || entry.integration === 'NOT_INTEGRATED',
    ).length,
  };
}
