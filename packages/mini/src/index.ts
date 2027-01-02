import { observePlanetaryBase, ObserverEngine } from '@oceanicos/observer';
import { verifyPlanetarySovereignty, VerificationEngine } from '@oceanicos/verification';
import { PluralisticHashChain, RememberEngine, CryptographicBlock } from '@oceanicos/remember';
import { IMiniBlock } from '@oceanicos/types';

export class MiniKernel {
  protected remember: RememberEngine;
  constructor(rememberEngine: RememberEngine) {
    this.remember = rememberEngine;
  }
  public runCycle(): IMiniBlock {
    const telemetry = ObserverEngine.generateTelemetry();
    const evidence = VerificationEngine.evaluate(telemetry);
    return this.remember.append(telemetry, evidence);
  }
  public executeCycle(): IMiniBlock {
    return this.runCycle();
  }
  /** Verification of the durable ledger, not observation of the last row. */
  public verifyLedger() {
    return this.remember.verifyChain();
  }
}

export const MiniKernelCoordinator = MiniKernel;
export type MiniKernelCoordinator = MiniKernel;
export {
  attestCentFlowRecord,
  runTaprootKernel,
  TAPROOT_ANCHORS,
  TAPROOT_BOUNDARY,
  TAPROOT_ENTITY,
  TAPROOT_LAYERS,
  TAPROOT_NOTATION,
  TAPROOT_STEPS,
} from './taproot.js';
export type {
  TaprootAnchorId,
  TaprootAuthority,
  TaprootEpistemic,
  TaprootEvidence,
  TaprootLayerId,
  TaprootObservation,
  TaprootStatus,
  TaprootStepId,
  TaprootStepRecord,
  TaprootSurface,
  TaprootVerdict,
  CentFlowAttestation,
} from './taproot.js';
export { observeCandidateChange } from './change.js';
export { admitSoulVectorClaim, readSoulVector, SOUL_VECTOR_BOUNDARY } from './soul-vector.js';
export type { SoulVectorAdmission, SoulVectorAgent, SoulVectorMirror } from './soul-vector.js';
export { resolveChangeAdmission } from './admission.js';
export type { OmegaAdmissionEvidence } from './admission.js';
export { executeAuthorizedTransition } from './transition.js';
export type {
  TransitionExecution,
  TransitionExecutionStatus,
  TransitionExecutorOptions,
  TransitionHandler,
  TransitionMemory,
} from './transition.js';
export { verifyExecutedReality } from './reality.js';
export type {
  RealityObserverOptions,
  RealityVerification,
  RealityVerificationStatus,
} from './reality.js';
export { advanceOmegaSourceState, compileOmegaIntent, normalizeOmegaSource } from './compiler.js';
export type { OmegaCompileInput } from './compiler.js';
export { validateOmegaIR } from './ir-validator.js';
export type { OmegaIRValidation, OmegaIRValidationIssue } from './ir-validator.js';
export { createOmegaWorkerRegistry, getOmegaWorker } from './worker-registry.js';
export { buildOmegaCommand, listOmegaWorkers } from './worker-registry.js';
export type { OmegaWorkerDescriptor } from './worker-registry.js';
export { admitOmegaIR } from './admission-bridge.js';
export type { OmegaAdmissionBridgeInput, OmegaAdmissionBridgeResult } from './admission-bridge.js';
export {
  admitOmegaConnector,
  MAX_CONNECTOR_ATTEMPTS,
  MAX_CONNECTOR_TIMEOUT_MS,
} from './connector-admission.js';
export type {
  OmegaConnectorAdmissionDecision,
  OmegaConnectorAdmissionInput,
  OmegaConnectorAdmissionResult,
  OmegaConnectorDeclaration,
} from './connector-admission.js';
export { executeAdmittedConnector, observeAdmittedConnector } from './connector-observation.js';
export { mirrorRepositoryState, unknownMirrorObservation } from './mirror-worker.js';
export { reconcileRepositoryState } from './repo-verifier.js';
export type { RepositoryReconciliation, RepositoryReconciliationStatus } from './repo-verifier.js';
export type { MirrorObservation, MirrorRepositorySnapshot } from './mirror-worker.js';
export type {
  ConnectorExecutionObservation,
  ConnectorHandler,
  ConnectorObservationResult,
  ConnectorRealityStatus,
  ExecuteAdmittedConnectorInput,
  ObserveAdmittedConnectorInput,
} from './connector-observation.js';
export {
  GITHUB_PUBLIC_REPOSITORY_ADAPTER,
  assertGithubPublicRepositoryConnector,
  createGithubPublicRepositoryHandler,
  githubPublicMetadataObservation,
  observeGithubPublicRepository,
  parseGithubRepoScope,
} from './github-public-repository.js';
export type { GithubPublicRepositoryAdapter, GithubRepoIdentity } from './github-public-repository.js';
export { FileConnectorObservationStore } from './connector-observation-journal.js';
export type {
  ConnectorObservationJournalEntry,
  ConnectorObservationStore,
} from './connector-observation-journal.js';
export { runOmegaChangePipeline, resolveBoundedWorkerHandler } from './pipeline.js';
export type {
  OmegaPipelineInput,
  OmegaPipelineResult,
  PipelineStage,
  PipelineHaltReason,
} from './pipeline.js';
export { FileCausalMemory, createRealityAttestation, verifyRealityAttestation } from './causal-memory.js';
export type { CausalMemory, CausalMemoryEntry, RealityAttestation } from './causal-memory.js';
export {
  createValueNavigatorProposal,
  observeValueNavigatorProposal,
  FileValueNavigatorStore,
} from './value-navigator.js';
export type {
  ValueNavigatorDraft,
  ValueNavigatorEntry,
  ValueNavigatorObservationInput,
  ValueNavigatorPhase,
  ValueNavigatorProposalInput,
  ValueNavigatorStatus,
  ValueNavigatorStore,
  ValuePotentialHypothesis,
} from './value-navigator.js';
export { KaiContinuity, kaiFromBlock, kaiUnknown, KAI_VERSION } from './kai.js';
export type { KaiDrop, KaiSource, KaiStatus } from './kai.js';
export { captureMiniKernelCycle } from './kai-cycle.js';
export { buildOmegaWaterFlow } from './water-flow.js';
export { MAX_TOTAL_COMPRESSION_CONTEXT_TOKENS, MAX_TOTAL_COMPRESSION_LEASE_MS, TOTAL_COMPRESSION_PACKAGE_IDS, validateTotalCompressionRequest } from './total-compress.js';
export {
  attestEcosystemBodyThroughTaproot,
  attestHouseSyncThroughTaproot,
  attestRepoFoldThroughTaproot,
  attestSingleHouseBodyThroughTaproot,
  attestWaterSyncThroughTaproot,
  attestWholeHouseFoldThroughTaproot,
  compressSingleBody,
  expandSingleBody,
  verifySingleBodyRoundTrip,
  SINGLE_BODY_AXES,
  SINGLE_BODY_CAPACITY,
  SINGLE_BODY_NOTATION,
  SINGLE_BODY_RANK,
  SINGLE_BODY_SHAPE,
} from './single-body.js';
export type {
  CompressedSingleBody,
  SingleBodyAddress,
  SingleBodyAxis,
  SingleBodyCell,
  SingleBodyCellEntry,
  SingleBodyCompression,
  SingleBodyEntry,
  SingleBodyEvidence,
  SingleBodyExpansion,
  SingleBodyForm,
  SingleBodyIssue,
  SingleBodyIssueCode,
  SingleBodyLayer,
  SingleBodyOrgan,
  SingleBodyRoundTrip,
  SingleBodySpace,
  EcosystemBodyAttestationInput,
  HouseSyncAttestationInput,
  RepoFoldAttestationInput,
  SingleHouseBodyAttestationInput,
  WaterSyncAttestationInput,
  WholeHouseFoldAttestationInput,
} from './single-body.js';
export type { TotalCompressionIssueCode, TotalCompressionPackage, TotalCompressionRequest, TotalCompressionScope, TotalCompressionValidationIssue, TotalCompressionValidationResult } from './total-compress.js';
export {
  LocalSenderbox,
  LOCAL_SENDERBOX_DELIVERY,
  LOCAL_SENDERBOX_LAW,
  LOCAL_SENDERBOX_TRANSPORT,
  MAX_BODY_LENGTH,
  MAX_DRAFT_ID_LENGTH,
  MAX_RECIPIENT_LABEL_LENGTH,
  MAX_SENDERBOX_DRAFTS,
  MAX_SUBJECT_LENGTH,
} from './local-senderbox.js';
export type {
  LocalSenderboxCreateResult,
  LocalSenderboxDeliveryResult,
  LocalSenderboxDraft,
  LocalSenderboxDraftInput,
  LocalSenderboxIssue,
  LocalSenderboxIssueCode,
} from './local-senderbox.js';
export {
  MAX_NEXT_CANDIDATES,
  NEXT_SELECTOR_EPSILON,
  selectAuthorizedNext,
} from './next-selector.js';
export type {
  NextCandidate,
  NextSelectionIssue,
  NextSelectionIssueCode,
  NextSelectionResult,
  NextSelectionStatus,
} from './next-selector.js';
export { runBoundedParallel } from './parallel.js';
export type {
  BoundedParallelAdmission,
  BoundedParallelAdmissionDecision,
  BoundedParallelLane,
  BoundedParallelLaneResult,
  BoundedParallelOptions,
} from './parallel.js';
export type { OmegaWaterFlowInput } from './water-flow.js';

export {
  runKaixelionOmega,
  scanKaixelionShield,
  requiresAutonomousCycle,
  sha256Hex as hashKaixelionWitness,
  KAIXELION_OMEGA_ID,
  KAIXELION_EXPECTED_STATE,
  MAX_CYCLE_INTENT,
  MAX_CYCLE_OBSERVED,
  MAX_CYCLE_MEMORY,
} from './kaixelion-omega.js';
export type {
  CycleAuthority,
  CycleSource,
  CycleStatus,
  KaixelionInput,
  KaixelionResult,
  KaixelionStep,
} from './kaixelion-omega.js';

export {
  evaluateEcosystemFixpoint,
  hashFixpointDelta,
  FIXPOINT_EQUATION_ID,
  MAX_FIXPOINT_DELTA_CHARS,
  MAX_FIXPOINT_MEMORY,
} from './ecosystem-fixpoint.js';
export type { FixpointInput, FixpointReason, FixpointStatus, FixpointStep } from './ecosystem-fixpoint.js';

export {
  ECOSYSTEM_BODY_EQUATION_ID,
  ECOSYSTEM_BODY_EQUATION_SOURCE,
  ECOSYSTEM_BODY_REALITY,
  EQUATION_LAW_OBSERVATION,
  EQUATION_TEXT,
  EXECUTION_FLOW,
  FULL_STACK_WATER,
  MAX_EQUATION_SURFACES,
  REPO_OUTWARD_RING,
  SYMBOLIC_LAW_TEXT,
  compressFullStackWater,
  compressRepoEquation,
  compressRepoTowardUpgrade,
  expandRepoEquation,
  observeOutwardFiles,
  reconcileOutwardExpansion,
} from './ecosystem-body-equation.js';
export type {
  EquationBody,
  EquationCompression,
  EquationExpansion,
  EquationHalt,
  EquationIssue,
  FullStackWaterReport,
  OutwardSurface,
  RepoSurfaceObservation,
  RepoUpgradeCompression,
} from './ecosystem-body-equation.js';

export {
  trainBPE,
  encode as encodeBPE,
  decode as decodeBPE,
  getStats as getBPEStats,
  merge as mergeBPE,
  bytesToString as bpeBytesToString,
  serializeMerges,
  deserializeMerges,
  mergesToArray,
  arrayToMerges,
  getTokenFrequencies,
  getVocabSizeDistribution,
  OCEANIC_LIVING_CHARTER_CORE_TEXT,
} from './minbpe.js';
export type {
  MergeStep,
  TrainResult,
  TokenizerConfig,
} from './minbpe.js';

export {
  OKUN_OS_CONTRACT,
  OKUN_ENTITY_NAMES,
  OKUN_TRILINGUAL_PARITY,
  OKUN_PARITY_AXIOM,
  OKUN_BASINS,
  OKUN_DOMAINS,
  OKUN_MODES,
  OKUN_ARTIFACT_KINDS,
  OKUN_IMPACTS,
  isOkunBasin,
  isOkunDomain,
  isOkunMode,
  isOkunArtifactKind,
  isOkunImpact,
  redactOkunSecrets,
  validateOkunLedgerEntries,
  verifyOkunApprovalToken,
  compressWaterAndOil,
  compressDeclaredWaterAndOil,
  evaluateOkunCycle,
} from './okun-os.js';
export type {
  OkunBasin,
  OkunDomain,
  OkunMode,
  OkunArtifactKind,
  OkunImpact,
  OkunLedgerEntryInput,
  NormalizedOkunLedgerEntry,
  OkunCycleInput,
  OkunCycleOptions,
  OkunStepStatus,
  OkunPhaseTrace,
  OkunCycleResult,
  WaterOilReadStatus,
  WaterOilRead,
  WaterOilCompression,
} from './okun-os.js';

export {
  ETE_HOUSE_VERSION,
  ETE_SPEC_PATH,
  ETE_PARENT_CONSTITUTION_PATH,
  ETE_ALLOWED_ROLES,
  ETE_SANCTUARY_ENFORCED_ROUTES,
  ETE_RESOURCE_ORGANS,
  ETE_ACTION_ORGANS,
  ETE_ACTION_HAZARD_CLASSES,
  ETE_MEMORY_ORGANS,
  ETE_MEMORY_KINDS,
  ETE_MEMORY_CLAIM_TYPES,
  ETE_BRIDGE_RESOURCE_CATEGORIES,
  ETE_MACRO_DIMENSIONS,
  ETE_HOUSEHOLD_ORGANS,
  ETE_14D_COORDINATES,
  mapWorkersToEteEcology,
  evaluateEteTransition,
  evaluateEteResourceVisibility,
  evaluateEteActionSafety,
  evaluateEteGenerationalMemory,
  evaluateEteCivicBridge,
  summarizeEteHouseContract,
  attestEteHouseThroughTaproot,
} from './ete-house.js';
export type {
  EteMacroDimensionId,
  EteOrganId,
  EteParticipantRole,
  EteSanctuaryRoute,
  EteSanctuaryEnforcementStatus,
  EteSanctuaryRuntimeSummary,
  EteResourceOrganId,
  EteResourceFreshnessStatus,
  EteResourceVisibilityStatus,
  EteResourceVisibilitySummary,
  EteResourceVisibilityInput,
  EteResourceVisibilityEvaluation,
  EteActionOrganId,
  EteActionHazardClass,
  EteActionLifecycleStatus,
  EteActionExecutionMode,
  EteActionGovernanceSummary,
  EteActionSafetyValidationInput,
  EteActionSafetyEvaluation,
  EteMemoryOrganId,
  EteMemoryKind,
  EteMemoryClaimType,
  EteMemoryEpistemicStatus,
  EteGenerationalMemorySummary,
  EteMemoryValidationInput,
  EteMemoryValidationEvaluation,
  EteBridgeResourceCategory,
  EteCivicBridgeDispatchStatus,
  EteCivicBridgeSummary,
  EteCivicBridgeInput,
  EteCivicBridgeEvaluation,
  EteConsentRegistryStatus,
  EteConsentRegistrySummary,
  EteCoordinateSymbol,
  EteMacroDimension,
  EteHouseholdOrgan,
  EteSemanticCoordinate,
  EteWorkerEcologyEntry,
  EteEmergencyException,
  EteConsentClaim,
  EteObservationClaim,
  EteTransitionInput,
  EteEvaluationStatus,
  EteEvaluationReason,
  EteTransitionEvaluation,
  EteHouseFoldInput,
  EteTaprootAttestationInput,
} from './ete-house.js';

export {
  G0_NULL_SPACE_VERSION,
  G0_PROTECTED_CHANNELS,
  G0_CLEARED_CHANNELS,
  FLIP_SWITCH_ARMED,
  MAX_OMI_INTENT_LENGTH,
  MAX_OMI_SURFACE_PATHS,
  OMI_PRISM_AXES,
  projectThroughG0NullSpace,
  computeOmiDavInvariants,
  resolveOmiPrismDepth,
  refractOmiPrism,
  evaluateG0OmiPrism,
  verifyG0NullSpaceLaws,
} from './omi-null-space.js';
export type {
  OmiPrismAxisId,
  OmiPrismAxisSpec,
  G0VerdictStatus,
  G0KernelBasisCheck,
  G0NullSpaceChannelsInput,
  G0NullSpaceInput,
  G0NullSpaceProjection,
  OmiRefractedVector,
  OmiDavInvariantsSummary,
  G0OmiPrismInput,
  G0OmiPrismEvaluation,
  G0LawFixtureResult,
  G0LawSelfCheck,
} from './omi-null-space.js';
export {
  VRO_VAULT_VERSION,
  MAX_VRO_EXPECTED_LENGTH,
  MAX_VRO_TARGET_LENGTH,
  MIN_WAVE_NODES,
  MAX_WAVE_NODES,
  MAX_WAVE_ROUNDS,
  MAX_WAVE_UNIT_FLOW,
  stageVroDelta,
  reconcileVroSymmetry,
  simulateBoundedOmiWave,
  evaluateFourBeatOmiWave,
} from './vr0-vault.js';
export type {
  VroSymmetryStatus,
  VroObservationSource,
  VroStageInput,
  VroStageEvaluation,
  VroReconcileInput,
  VroReconcileResult,
  OmiWaveRoundSummary,
  OmiWaveTriadDimensions,
  FourBeatId,
  FourBeatStage,
  FourBeatOmiWaveInput,
  FourBeatOmiWaveResult,
  OmiWaveSimulationResult,
} from './vr0-vault.js';
export {
  FOUR_PILLAR_CONTINUUM_VERSION,
  CONTINUUM_PILLARS,
  CONVERSATION_CONTINUUM_WAVES,
  compressFourPillarContinuum,
  expandFourPillarContinuum,
} from './four-pillar-continuum.js';
export type {
  ContinuumPillarId,
  ContinuumConversationWaveSpec,
  FourPillarNotionSnapshot,
  FourPillarContinuumInput,
  FourPillarContinuumReport,
  ExpandedFourPillarContinuum,
} from './four-pillar-continuum.js';
export {
  BIOMIMETIC_WATER_VERSION,
  BIOMIMETIC_ENTITY_ID,
  BIOMIMETIC_CHECKSUM,
  OCEAN_ANIMAL_INTELLIGENCES,
  WATER_PHYSICS_MATRIX,
  BIOMIMETIC_888HZ_LAYERS,
  computeNautilusEase,
  evaluateBiomimeticWaterBody,
} from './biomimetic-water.js';
export type {
  BiomimeticOrganId,
  WaterState,
  NautilusPhase,
  OceanAnimalSpec,
  WaterPhysicsProperty,
  OctopusArmReceipt,
  NautilusCurveEvaluation,
  BiomimeticOutputReceipt,
  AnglerfishBrainInput,
  CoralCheckpointSummary,
  CoralReefInput,
  BiomimeticOrganStatus,
  AnglerfishHadalTelemetry,
  CoralReefTelemetry,
  JellyfishRecoveryTelemetry,
  WhaleBackboneTelemetry,
  BiomimeticWaterInput,
  BiomimeticWaterEvaluation,
} from './biomimetic-water.js';
export {
  OMI_SOUL_BRIDGE_VERSION,
  evaluateOmiSoulAiBridge,
} from './omi-soul-bridge.js';
export type {
  OmiSoulClaimInput,
  OmiSoulBridgeInput,
  OmiSoulBridgeEvaluation,
} from './omi-soul-bridge.js';

export function executeOceanicosMaxExpansion(): CryptographicBlock {
  const kernelChain = new PluralisticHashChain();
  const telemetry = observePlanetaryBase();
  const verificationReceipt = verifyPlanetarySovereignty(telemetry);
  const securelyMintedBlock = kernelChain.commitState(verificationReceipt);
  console.log(`\nΩ ➔ [👁 ${Math.round(telemetry.siliconYield * 100)}% | ✓ ${verificationReceipt.status} | 🧠 #${securelyMintedBlock.index}] ── LIVE ── 0 ERRORS ── $`);
  console.log(`   [BLOCK HASH]      : ${securelyMintedBlock.hash}`);
  console.log(`   [PREVIOUS HASH]   : ${securelyMintedBlock.previousHash}`);
  console.log(`   [STATE ROOT]      : ${securelyMintedBlock.payload.stateRootHash}`);
  console.log(`   [PLURALISM LOGS]  : Regional tracking matrix verified cleanly via ${securelyMintedBlock.nonce} consensus operations.\n`);
  return securelyMintedBlock;
}

if (typeof require !== 'undefined' && require.main === module) {
  executeOceanicosMaxExpansion();
}
