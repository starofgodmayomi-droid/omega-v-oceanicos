/**
 * An observation is a claim about the state of the system
 * It includes metadata that makes it verifiable and traceable
 */
export interface Observation {
  /** Unique identifier for this observation */
  id: string;
  /** The claim being made */
  claim: {
    statement: string;
    category: string;
  };
  /** Information about where this observation came from */
  source: {
    system: string;
    version: string;
    environment: string;
  };
  /** When was this observed? */
  timestamp: string;
  observedBy: string;
  /** Additional data supporting the observation */
  metadata: Record<string, unknown>;
  /** How confident are we in this observation? (0-1) */
  confidence: number;
  confidenceReason: string;
  /** Optional immediate predecessor in the evidence lineage */
  parentId?: string;
  /** Optional bounded lineage of predecessor observation identifiers */
  lineage?: string[];
  /** Status of the observation */
  status: 'normalized' | 'verified' | 'failed';
}

/**
 * A verification rule defines how to test an observation
 */
export interface VerificationRule {
  /** Unique name of this rule */
  name: string;
  /** Version for tracking rule evolution */
  version: string;
  /** Which observation categories does this apply to? */
  appliesTo: string[];
  /** The rule definition (high-level) */
  definition: string;
  /** Compiled bytecode (if applicable) */
  bytecode?: string;
  /** Human-readable description */
  description: string;
  /** When was this rule created? */
  createdAt: string;
  /** Is this rule currently active? */
  active: boolean;
}

/**
 * A single step in the evidence path showing how verification was done
 */
export interface EvidenceStep {
  /** Step number in the verification sequence */
  step: number;
  /** Which rule produced this step? */
  rule: string;
  /** The condition being tested */
  condition: string;
  /** What was the actual value? */
  value: unknown;
  /** What was expected? */
  expected?: unknown;
  /** Did this step pass? */
  passed: boolean;
  /**
   * Did the engine actually run this rule?
   *
   * `passed: false` covers two facts that are not the same: the rule ran
   * and the claim did not hold, and the rule could not be run at all. Both
   * must deny an action — an unevaluated rule is never a passing rule —
   * but a reader acts differently on each. One says the system checked and
   * found something wrong; the other says the system did not check.
   *
   * Optional so evidence recorded before this field existed stays readable.
   * Absent means unknown, and unknown must not be rendered as evaluated:
   * treating a missing signal as the favourable one is the defect this
   * whole field exists to expose.
   */
  evaluated?: boolean;
  /** Human-readable explanation */
  reasoning: string;
  /** How severe is a failure? (if failed) */
  severity?: 'info' | 'warning' | 'critical';
}

/**
 * DissentRecord: Explicit disagreement representation (Pillar 21)
 * Do not manufacture consensus. Do not suppress minority results.
 */
export interface DissentRecord {
  id: string;
  claimId: string;
  interpretations: DissentInterpretation[];
  status: 'OPEN' | 'RESOLVED' | 'ACCEPTED';
  recordedAt: string;
}

/**
 * A memory record is what the MINI kernel 🧠 stores after observe + verify.
 * It is the smallest durable unit of verified experience.
 */
export interface MemoryRecord {
  /** Unique identifier for this memory */
  id: string;
  /** Linked observation id */
  observationId: string;
  /** Linked verification id */
  verificationId: string;
  /** Did verification pass? */
  verified: boolean;
  /** Confidence carried from verification */
  confidence: number;
  /** Optional human-readable summary */
  summary?: string;
  /** When this memory was formed */
  rememberedAt: string;
}

/**
 * A recorded event in the immutable event log
 * The system maintains an append-only log of all observations, verifications, and attestations
 *
 * In the MINI kernel (Observe → Verify → Remember), memory entries are
 * OBSERVATION and VERIFICATION only. ATTESTATION is an earned expansion.
 */
export interface EventLogEntry {
  /** Sequential ID in the event log */
  id: number;
  /** Type of event */
  type: 'OBSERVATION' | 'VERIFICATION' | 'ATTESTATION' | 'MEMORY';
  /** The actual data */
  data: Observation | VerificationResult | Attestation | MemoryRecord;
  /** When was this recorded? */
  recordedAt: string;
  /** Immutable hash for integrity checking */
  hash: string;
  /** Hash of the previous entry (creating a chain) */
  previousHash: string;
}

/**
 * Result of one MINI kernel cycle: Observe → Verify → Remember
 */
export interface MiniCycleResult {
  /** Normalized observation */
  observation: Observation;
  /** Verification evidence */
  verification: VerificationResult;
  /** Durable memory of the cycle */
  memory: MemoryRecord;
  /** Append-only log entries written during this cycle */
  entries?: EventLogEntry[];
  /** Did the full cycle pass? */
  passed: boolean;
  /** Cycle confidence */
  confidence: number;
  /** Timestamp of cycle completion */
  completedAt: string;
}

export interface DissentInterpretation {
  position: string;
  source: string;
  evidence: string[];
  confidence: number;
}

/**
 * OmegaTotalManifest: Output of OmegaTotal compression
 * Proves that a MINI cycle achieved verified totality
 */
export interface OmegaTotalManifest {
  /** State root (always 'Ø' — the empty axiom) */
  stateRoot: 'Ø';
  /** The stewardship axiom */
  stewardshipAxiom: 'TOOLS_FOR_EVOLUTION_NOT_WAR';
  /** The MINI cycle that was compressed */
  cycleResult: MiniCycleResult;
  /** Memory integrity at time of compression */
  memoryIntegrityValid: boolean;
  /** Total entries in memory at time of compression */
  memorySize: number;
  /** When was totality locked? */
  lockedAt: string;
}

export interface IObservation {
  readonly uuid: string;
  readonly timestamp: string;
  readonly siliconYield: number;
  readonly gridLoadMegawatts: number;
  readonly acceleratorInventory: number;
}

export interface IEvidence {
  readonly status: 'PASS' | 'FAIL' | 'DIVERGENT';
  readonly lawRoute: string;
  readonly timestamp: string;
  readonly observationUuid: string;
  readonly signatureProof: string;
}

export interface IMiniBlock {
  readonly index: number;
  readonly timestamp: string;
  readonly observation: IObservation;
  readonly evidence: IEvidence;
  readonly previousHash: string;
  readonly hash: string;
  readonly nonce: number;
}

/**
 * Independent ledger-chain verification evidence.
 * Observation of a tip (`getTip`) is not this result.
 */
export type LedgerIntegrityReason =
  | 'HASH_MISMATCH'
  | 'PREVIOUS_HASH_MISMATCH'
  | 'POW_INVALID'
  | 'INDEX_GAP'
  | 'GENESIS_MISMATCH'
  | 'PARSE_FAILURE';

export interface LedgerIntegrity {
  readonly valid: boolean;
  readonly height: number;
  readonly genesisHash: string | null;
  readonly tipHash: string | null;
  readonly brokenAt?: number;
  readonly reason?: LedgerIntegrityReason;
}

export interface VerificationResultSummary {
  readonly passed: boolean;
  readonly confidence: number;
  /** Confidence the observation asserted about itself; never verification evidence. */
  readonly claimedConfidence?: number;
  readonly rulesApplied?: number;
  readonly rulesPassed?: number;
  readonly rulesFailed?: number;
}

export interface VerificationResult {
  readonly id: string;
  readonly observationId: string;
  readonly timestamp?: string;
  readonly summary: VerificationResultSummary;
  /** Results from each rule */
  readonly rules?: ReadonlyArray<{
    name: string;
    passed: boolean;
    confidence: number;
    details?: string;
  }>;
  /** Complete evidence showing the reasoning */
  readonly evidencePath?: readonly EvidenceStep[];
  readonly ruleVersions?: Record<string, string>;
  readonly status?: 'pending' | 'completed' | 'failed';
  /** Preserved dissent record if rules disagree */
  readonly dissent?: DissentRecord;
}

export interface Attestation {
  id: string;
  verificationId: string;
  observationId: string;
  verified: boolean;
  confidence: number;
  signature: string;
  signingKey: string;
  keyVersion: string;
  signingAlgorithm: string;
  attestedAt: string;
  attestedBy: string;
  ruleVersions?: Record<string, string>;
  verifyingPublicKey?: string;
  status: 'signed' | 'revoked' | 'expired';
}

/**
 * Decision made about whether a candidate change is admissible.
 *
 * This is intentionally a data contract only. It does not grant authority,
 * execute a transition, or claim that a resulting state exists.
 */
export type ChangeDecision = 'ALLOW' | 'DENY' | 'REVIEW';

/**
 * Independent lifecycle evidence state. `UNKNOWN` is intentional: absence of
 * an observation must never be upgraded to a positive claim.
 */
export type OmegaLifecycleStatus = 'YES' | 'NO' | 'UNKNOWN';

/**
 * Status vector for a consequential change. These fields are deliberately
 * separate so local implementation or execution cannot imply deployment or
 * health.
 */
export interface OmegaStatusVector {
  readonly declared: OmegaLifecycleStatus;
  readonly represented: OmegaLifecycleStatus;
  readonly implemented: OmegaLifecycleStatus;
  readonly tested: OmegaLifecycleStatus;
  readonly admitted: OmegaLifecycleStatus;
  readonly executed: OmegaLifecycleStatus;
  readonly observed: OmegaLifecycleStatus;
  readonly verified: OmegaLifecycleStatus;
  readonly attested: OmegaLifecycleStatus;
  readonly deployed: OmegaLifecycleStatus;
  readonly healthy: OmegaLifecycleStatus;
}

/**
 * Minimal Ω∞v change/decision record binding existing observation,
 * verification, authority, policy, transition, attestation, and provenance.
 */
export interface OmegaChangeRecord {
  readonly id: string;
  readonly subject: string;
  readonly intent: string;
  readonly stateBefore: string;
  readonly evidence: readonly string[];
  readonly authority: string | null;
  readonly policy: string | null;
  readonly context?: Record<string, unknown>;
  readonly decision: ChangeDecision;
  readonly authorized: boolean;
  readonly transition?: string;
  readonly stateAfter?: string;
  readonly consequence?: string;
  readonly attestationId?: string;
  readonly provenance: {
    readonly source: string;
    readonly observedAt: string;
    readonly attributedTo: string | null;
    readonly lineage?: readonly string[];
  };
  readonly createdAt: string;
}

/** Machine-readable reality state for declarative verification receipts. */
export type RealityStatus = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export interface ObservationEnvelope<T = unknown> {
  readonly id: string;
  readonly timestamp: string;
  readonly subject: string;
  readonly payload: T;
  readonly confidence: number;
  readonly provenanceSignature: string;
}

export interface VerificationPredicate {
  readonly ruleId: string;
  readonly expression: string;
  readonly evaluatedTrue: boolean;
  readonly evidencePath: string;
}

export interface VerificationReceipt {
  readonly observationId: string;
  readonly verifiedAt: string;
  readonly status: RealityStatus;
  readonly passedPredicates: readonly VerificationPredicate[];
  readonly failedPredicates: readonly VerificationPredicate[];
  readonly digest: string;
}

export interface ChangeTransaction {
  readonly stateBefore: Record<string, unknown>;
  readonly intent: string;
  readonly evidenceHash: string;
  readonly authoritySignature: string;
  readonly policyId: string;
  readonly decision: ChangeDecision;
  readonly stateAfter: Record<string, unknown>;
  readonly attestationToken?: string;
}

export * from './omega-ir.js';
export * from './change-calculus.js';
export * from './worker-registry.js';
export * from './omega-command.js';
export * from './scene.js';
export * from './navigator-contract.js';
export * from './water-flow.js';

export type SceneState =
  | 'darkness'
  | 'possibility'
  | 'ocean'
  | 'star'
  | 'water-form'
  | 'many-forms'
  | 'loneliness'
  | 'human-form'
  | 'misrecognition'
  | 'boundary'
  | 'question'
  | 'forest'
  | 'return';

export type SceneSimulationInput = {
  seed?: string;
  steps?: number;
  branches?: number;
};

export type SceneTrace = Array<{
  sequence: number;
  state: SceneState;
  from: SceneState | null;
  to: SceneState;
  transition: 'origin' | 'advance';
  status: 'observed' | 'verified';
  evidence: string;
}>;

export type SceneBranch = {
  id: string;
  index: number;
  perspective: string;
  states: SceneState[];
  terminalState: SceneState;
  trace: SceneTrace;
  divergenceEvidence: string;
};

export interface SceneSimulation {
  id: string;
  seed: string;
  equation: string;
  states: SceneState[];
  terminalState: SceneState;
  trace: SceneTrace;
  branches: SceneBranch[];
  branchCount: number;
  continuation: 'bounded-sample-of-infinite-potential';
  provenance: {
    source: 'local-simulation';
    ruleVersion: 'scene-equation.v2';
    deterministic: true;
    verified: false;
    note: string;
  };
  createdAt: string;
}

export * from './network-intelligence.js';
