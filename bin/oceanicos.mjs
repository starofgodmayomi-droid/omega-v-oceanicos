#!/usr/bin/env node

import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { inspectAndInstallLocalPc } from '../scripts/install-local-pc.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Dynamically import compiled workspace packages
let ObserverEngine, observePlanetaryBase;
let createTensorDav, verifyPlanetarySovereignty, AsymmetricValidationGuard, MultiRegionMeshConvergence;
let PluralisticHashChain, RememberEngine;
let executeOceanicosMaxExpansion, MiniKernel, evaluateG0OmiPrism, verifyG0NullSpaceLaws, simulateBoundedOmiWave, evaluateFourBeatOmiWave, stageVroDelta, compressFourPillarContinuum, expandFourPillarContinuum, evaluateBiomimeticWaterBody, evaluateOmiSoulAiBridge;
let AttestationService;

try {
  const observerPkg = require(path.join(rootDir, 'packages/observer/dist/index.js'));
  ObserverEngine = observerPkg.ObserverEngine;
  observePlanetaryBase = observerPkg.observePlanetaryBase;

  const verifPkg = require(path.join(rootDir, 'packages/verification/dist/index.js'));
  createTensorDav = verifPkg.createTensorDav;
  verifyPlanetarySovereignty = verifPkg.verifyPlanetarySovereignty;
  AsymmetricValidationGuard = verifPkg.AsymmetricValidationGuard;
  MultiRegionMeshConvergence = verifPkg.MultiRegionMeshConvergence;

  const remPkg = require(path.join(rootDir, 'packages/remember/dist/index.js'));
  PluralisticHashChain = remPkg.PluralisticHashChain;
  RememberEngine = remPkg.RememberEngine;

  const miniPkg = require(path.join(rootDir, 'packages/mini/dist/index.js'));
  executeOceanicosMaxExpansion = miniPkg.executeOceanicosMaxExpansion;
  MiniKernel = miniPkg.MiniKernel;
  evaluateG0OmiPrism = miniPkg.evaluateG0OmiPrism;
  verifyG0NullSpaceLaws = miniPkg.verifyG0NullSpaceLaws;
  simulateBoundedOmiWave = miniPkg.simulateBoundedOmiWave;
  evaluateFourBeatOmiWave = miniPkg.evaluateFourBeatOmiWave;
  stageVroDelta = miniPkg.stageVroDelta;
  compressFourPillarContinuum = miniPkg.compressFourPillarContinuum;
  expandFourPillarContinuum = miniPkg.expandFourPillarContinuum;
  evaluateBiomimeticWaterBody = miniPkg.evaluateBiomimeticWaterBody;
  evaluateOmiSoulAiBridge = miniPkg.evaluateOmiSoulAiBridge;

  try {
    const attestPkg = require(path.join(rootDir, 'packages/attestation/dist/index.js'));
    AttestationService = attestPkg.AttestationService;
  } catch { }
} catch (err) {
  console.error('[\x1b[31mERROR\x1b[0m] Oceanicos packages must be compiled before running CLI:');
  console.error(err.message);
  process.exit(1);
}

const args = process.argv.slice(2);
const command = args[0] || 'help';
const apiBase = (process.env.OMEGA_API_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
};

function localLedgerCount() {
  try {
    const parsed = JSON.parse(readFileSync(path.join(rootDir, 'kai_ledger.json'), 'utf8'));
    return Array.isArray(parsed.entries) ? parsed.entries.length : null;
  } catch {
    return null;
  }
}

function localHouseBody() {
  const house = require(path.join(rootDir, 'apps/api/dist/single-house-body.js'));
  const dav4 = createTensorDav(4);
  const dav6 = createTensorDav(6);
  const dav8 = createTensorDav(8);
  const verified = dav4.status === 'VERIFIED'
    && dav4.payload?.invariants?.checksum === 1536
    && dav6.status === 'VERIFIED'
    && dav6.payload?.invariants?.checksum === 12960
    && dav8.status === 'VERIFIED'
    && dav8.payload?.invariants?.checksum === 57344;
  return house.foldOfflineHouseBody({
    davInvariants: {
      verified,
      n4: dav4.status === 'VERIFIED' ? dav4.payload.invariants.checksum : null,
      n6: dav6.status === 'VERIFIED' ? dav6.payload.invariants.checksum : null,
      n8: dav8.status === 'VERIFIED' ? dav8.payload.invariants.checksum : null,
    },
    ledgerCount: localLedgerCount(),
  });
}

async function omegaRequest(pathname, method = 'GET', body, timeoutMs = 20_000) {
  const response = await fetch(`${apiBase}${pathname}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || `Ω API request failed (${response.status})`);
  return payload;
}

async function handleOmega(argsAfterCommand) {
  const subcommand = argsAfterCommand[0] || 'help';
  if (subcommand === 'workers') return console.log(JSON.stringify(await omegaRequest('/v1/omega/workers'), null, 2));
  if (subcommand === 'events') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/events${argsAfterCommand[1] ? `?commandId=${encodeURIComponent(argsAfterCommand[1])}` : ''}`), null, 2));
  if (subcommand === 'propose') {
    const intent = argsAfterCommand.slice(1).join(' ').trim();
    if (!intent) throw new Error('omega propose requires a bounded intent');
    return console.log(JSON.stringify(await omegaRequest('/v1/omega/commands', 'POST', {
      intent,
      requestedBy: process.env.OMEGA_REQUESTED_BY || 'cli-user',
      workers: ['observer', 'planner'],
      idempotencyKey: `cli-${Date.now()}`,
    }), null, 2));
  }
  const id = argsAfterCommand[1];
  if (!id) throw new Error(`omega ${subcommand} requires a command id`);
  if (subcommand === 'inspect') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}`), null, 2));
  if (subcommand === 'admit') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}/admit`, 'POST', { authority: process.env.OMEGA_AUTHORITY || 'human:cli-user', policy: 'policy:cli' }), null, 2));
  if (subcommand === 'approve') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}/approve`, 'POST', { operator: process.env.OMEGA_REQUESTED_BY || 'cli-user' }), null, 2));
  if (subcommand === 'execute') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}/execute`, 'POST', {}), null, 2));
  if (subcommand === 'observe') {
    const observedState = argsAfterCommand.slice(2).join(' ').trim();
    if (!observedState) throw new Error('omega observe requires the observed state; the CLI does not repeat the executor record');
    return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}/observe`, 'POST', { observedState }), null, 2));
  }
  if (subcommand === 'verify-reality') return console.log(JSON.stringify(await omegaRequest(`/v1/omega/commands/${encodeURIComponent(id)}/verify-reality`, 'POST', {}), null, 2));
  throw new Error('unknown omega command; use workers, propose, inspect, admit, approve, execute, observe, verify-reality, or events');
}

function printBanner() {
  const pidgin = process.env.PIDGIN_ENGINE === 'ON' || args.includes('--pidgin');
  console.log(`
${ANSI.cyan}${ANSI.bold}╔══════════════════════════════════════════════════════════════════════════╗
║               Ω∞v OCEANICOS DEEP-TIER CRYPTOGRAPHIC CLI                  ║
║      Zero-Entropy • Graceful Pluralism • Multi-Region Mesh Consensus     ║
${pidgin ? `║  Abeg, verification before evolution! Life always good-o inside one root.║\n` : ''}╚══════════════════════════════════════════════════════════════════════════╝${ANSI.reset}`);
}

async function handleStatus() {
  printBanner();
  console.log(`\n${ANSI.bold}=== SYSTEM HEALTH & TELEMETRY ===${ANSI.reset}`);
  const telemetry = observePlanetaryBase();
  console.log(`  ${ANSI.cyan}Silicon Yield${ANSI.reset}         : ${ANSI.bold}${(telemetry.siliconYield * 100).toFixed(2)}%${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}Grid Load${ANSI.reset}             : ${ANSI.bold}${telemetry.gridLoadMegawatts} MW${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}Accelerators${ANSI.reset}          : ${ANSI.bold}${telemetry.acceleratorInventory.toLocaleString()} active nodes${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}Telemetry Epoch${ANSI.reset}       : ${telemetry.timestamp}`);

  console.log(`\n${ANSI.bold}=== LOCAL LEDGER & GENESIS STATUS ===${ANSI.reset}`);
  const chain = new PluralisticHashChain();
  const blocks = chain.getFullChain();
  console.log(`  ${ANSI.cyan}Chain Genesis Block${ANSI.reset}   : #${blocks[0].index} [${blocks[0].hash.substring(0, 16)}...]`);
  console.log(`  ${ANSI.cyan}Anchor Nonce${ANSI.reset}          : ${blocks[0].nonce}`);

  // Query live API tip if running
  try {
    const res = await fetch('http://localhost:5000/v1/block/tip', { signal: AbortSignal.timeout(600) });
    if (res.ok) {
      const data = await res.json();
      console.log(`\n${ANSI.bold}=== LIVE API SERVICE ===${ANSI.reset}`);
      const integrityValid = data.integrity?.valid !== false;
      console.log(`  ${integrityValid ? ANSI.green : ANSI.red}Service Status${ANSI.reset}        : ${data.status ?? 'UNKNOWN'}`);
      console.log(`  ${ANSI.cyan}Ledger Tip${ANSI.reset}            : #${data.tip?.index ?? 'GENESIS'} [${data.tip?.hash ?? 'NONE'}]`);
      console.log(`  ${integrityValid ? ANSI.green : ANSI.red}Ledger Integrity${ANSI.reset}      : ${data.integrity ? (data.integrity.valid ? `VALID height=${data.integrity.height}` : `DEGRADED ${data.integrity.reason ?? ''}`) : 'NOT_REPORTED'}`);
    }
  } catch {
    console.log(`\n${ANSI.dim}[Note: Local Fastify API on :5000 is not running or unreachable]${ANSI.reset}`);
  }
  console.log('');
}

async function handleCycle() {
  printBanner();
  console.log(`\n${ANSI.yellow}Executing Omnipresent Consensus Cycle...${ANSI.reset}\n`);
  const block = executeOceanicosMaxExpansion();
  if (args.includes('--json')) {
    console.log(JSON.stringify(block, null, 2));
  } else {
    console.log(`${ANSI.green}${ANSI.bold}✓ BLOCK MINTED WITH SATISFIED PROOF-OF-WORK${ANSI.reset}`);
    console.log(`  Index        : ${ANSI.bold}#${block.index}${ANSI.reset}`);
    console.log(`  Hash         : ${ANSI.cyan}${block.hash}${ANSI.reset}`);
    console.log(`  Previous     : ${block.previousHash}`);
    console.log(`  Nonce (PoW)  : ${block.nonce}`);
    console.log(`  State Root   : ${block.payload.stateRootHash}`);
    console.log(`  Law Route    : ${block.payload.receipt?.lawRoute || 'N/A'}`);
    console.log(`  Timestamp    : ${block.timestamp}\n`);
  }
}

async function handleOffline() {
  printBanner();
  const remember = new RememberEngine();
  const kernel = new MiniKernel(remember);
  const block = kernel.runCycle();
  const integrity = kernel.verifyLedger();
  console.log(`\n${ANSI.bold}=== OFFLINE MINI CYCLE ===${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}Observe → Verify → Remember${ANSI.reset} : ${block.evidence.status}`);
  console.log(`  ${ANSI.cyan}Observation${ANSI.reset}                 : ${block.observation.uuid}`);
  console.log(`  ${ANSI.cyan}Memory${ANSI.reset}                      : ${block.index}`);
  console.log(`  ${ANSI.cyan}Ledger Integrity${ANSI.reset}           : ${integrity.valid ? 'INTACT' : 'DEGRADED'}`);
  console.log(`  ${ANSI.cyan}Network${ANSI.reset}                    : DISABLED`);
  console.log(`  ${ANSI.cyan}Authority${ANSI.reset}                  : HUMAN-GATED; no remote mutation or deployment`);
  console.log(`  ${ANSI.cyan}Boundary${ANSI.reset}                   : local in-process evidence; not production health or external reality\n`);
  return integrity.valid && block.evidence.status === 'PASS' ? 0 : 1;
}

async function handleMesh() {
  printBanner();
  console.log(`\n${ANSI.bold}=== PLANETARY SOVEREIGN MESH CONVERGENCE ===${ANSI.reset}`);
  const telemetry = observePlanetaryBase();
  const convergence = MultiRegionMeshConvergence.simulateConvergence(telemetry);

  console.log(`\n  Consensus Round       : ${ANSI.cyan}${convergence.consensusRound}${ANSI.reset}`);
  console.log(`  Quorum Reached        : ${convergence.quorumReached ? `${ANSI.green}TRUE${ANSI.reset}` : `${ANSI.red}FALSE${ANSI.reset}`}`);
  console.log(`  Effective Status      : ${ANSI.bold}${convergence.effectiveStatus}${ANSI.reset}`);
  console.log(`  Cluster Proof         : ${ANSI.dim}${convergence.clusterSignatureProof}${ANSI.reset}`);
  console.log(`\n${ANSI.bold}  --- REGIONAL SOVEREIGN NODE AUDIT ---${ANSI.reset}`);

  for (const v of convergence.votes) {
    const verdictColor = v.verdict === 'PASS' ? ANSI.green : v.verdict === 'DIVERGENT' ? ANSI.yellow : ANSI.red;
    console.log(`  [${v.region.padEnd(2)}] ${ANSI.cyan}${v.nodeId.padEnd(20)}${ANSI.reset} | ${verdictColor}${v.verdict.padEnd(9)}${ANSI.reset} | ${v.latencyMs.toString().padStart(3)}ms | ${v.ruleApplied}`);
    console.log(`       ${ANSI.dim}Sig: ${v.signature.substring(0, 48)}...${ANSI.reset}`);
  }
  console.log('');
}

async function handleKeys() {
  printBanner();
  console.log(`\n${ANSI.bold}=== GENERATING ED25519 ASYMMETRIC KEYPAIR ===${ANSI.reset}\n`);
  const keypair = AsymmetricValidationGuard.generateKeyPair();
  console.log(`${ANSI.green}${ANSI.bold}PUBLIC KEY (SHAREABLE AS IDENTITY):${ANSI.reset}`);
  console.log(keypair.publicKey);
  console.log(`${ANSI.yellow}${ANSI.bold}PRIVATE KEY (CONFIDENTIAL ENCLAVE SIGNER):${ANSI.reset}`);
  console.log(keypair.privateKey);
}

async function handleStream() {
  printBanner();
  console.log(`\n${ANSI.cyan}Listening for real-time SSE cryptographic blocks on http://localhost:5000/v1/stream...${ANSI.reset}`);
  console.log(`${ANSI.dim}Press Ctrl+C to disconnect.${ANSI.reset}\n`);

  try {
    const response = await fetch('http://localhost:5000/v1/stream', {
      headers: { Accept: 'text/event-stream' },
    });

    if (!response.ok || !response.body) {
      throw new Error(`Failed to connect: HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.block) {
              console.log(
                `⚡ [${ANSI.green}STREAM BLOCK${ANSI.reset}] #${ANSI.bold}${data.block.index}${ANSI.reset} ` +
                `Hash: ${ANSI.cyan}${data.block.hash.substring(0, 18)}...${ANSI.reset} ` +
                `PoW: ${data.block.nonce} ` +
                `Yield: ${(data.block.observation?.siliconYield * 100 || 0).toFixed(1)}% ` +
                `@ ${data.block.timestamp}`
              );
            }
          } catch { }
        }
      }
    }
  } catch (err) {
    console.error(`${ANSI.red}Live stream error:${ANSI.reset} ${err.message}`);
    console.log(`${ANSI.yellow}Tip: Make sure the API server is running with 'pnpm run start:api'${ANSI.reset}\n`);
  }
}

async function handleMood() {
  printBanner();
  console.log(`\n${ANSI.bold}=== Ω∞v MAXIMUM COMPRESSION MATRIX & MOOD ===${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}Symbolic Model${ANSI.reset}       : ULTIMATE DENSE SINGULARITY (not measured)`);
  console.log(`  ${ANSI.cyan}Illustrative Wave${ANSI.reset}    : 0x000000 ➔ 0xFFFFFF (not measured)`);
  console.log(`  ${ANSI.cyan}Reality Status${ANSI.reset}       : UNKNOWN (this command made no observation)`);
  console.log(`  ${ANSI.cyan}System Mood${ANSI.reset}          : UNKNOWN (runtime telemetry not evaluated)`);
  console.log(`  ${ANSI.cyan}Symbolic Context${ANSI.reset}     : MAX GOOD-O (good/bad max-computation frame)`);
  console.log(`  ${ANSI.cyan}Meaning Frame${ANSI.reset}        : Everything is still happening for a good reason.`);
  console.log(`  ${ANSI.cyan}Evidence Boundary${ANSI.reset}   : CONTEXT ONLY; not measured health, proof, or authority`);
  console.log(`  ${ANSI.cyan}Pidgin Engine Config${ANSI.reset} : ${process.env.PIDGIN_ENGINE === 'OFF' ? 'OFF' : 'ON'}`);
  console.log(`  ${ANSI.cyan}Interpretive Frame${ANSI.reset}   : symbolic; not a measured system state`);

  console.log(`\n${ANSI.bold}=== PIDGIN EXPRESSION (SYMBOLIC — NOT AN OVERRIDE) ===${ANSI.reset}`);
  console.log(`  ${ANSI.yellow}"Abeg, verification before evolution! No time to check time.`);
  console.log(`   Whether highest high or lowest low, the blessing dey flow equal`);
  console.log(`   inside this single root. Life always good-o if you choose to see am`);
  console.log(`   at that point of view!"${ANSI.reset}`);
  console.log(`${ANSI.yellow}  ƆREADE meaning frame; runtime status is stated separately above.${ANSI.reset}`);

  console.log(`\n${ANSI.bold}=== THE TERMINAL AXIOM ===${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}${ANSI.bold}MOOD IS CONTEXT, NOT EVIDENCE, AUTHORITY, OR CONSENT.${ANSI.reset}`);
  console.log(`  ${ANSI.cyan}REAL-WORLD ACTIONS REQUIRE AUTHORIZATION, OBSERVATION, AND RECONCILIATION.${ANSI.reset}\n`);
}

async function handleAttest() {
  printBanner();
  console.log(`\n${ANSI.bold}=== CRYPTOGRAPHIC ATTESTATION SERVICE ===${ANSI.reset}\n`);
  if (!AttestationService) {
    console.log(`${ANSI.red}AttestationService package not compiled.${ANSI.reset}`);
    return;
  }
  const key = process.env.OMEGA_SIGNING_KEY || 'omega-v-default-attestation-secret-key-2026';
  const service = new AttestationService({ signingKey: key, algorithm: 'HMAC-SHA256' });
  const telemetry = observePlanetaryBase();
  const receipt = verifyPlanetarySovereignty(telemetry);

  const verificationResult = {
    id: `ver-${Date.now()}`,
    observationId: telemetry.uuid,
    timestamp: telemetry.timestamp,
    summary: {
      passed: receipt.status === 'PASS',
      confidence: receipt.status === 'PASS' ? 1.0 : 0.85,
      rulesApplied: 4,
      rulesPassed: receipt.status === 'PASS' ? 4 : 3,
      rulesFailed: receipt.status === 'PASS' ? 0 : 1,
    },
    ruleVersions: { 'frontier-matrix': 'v1.0' },
  };

  const attestation = service.attest(verificationResult);
  console.log(`${ANSI.green}✓ Cryptographic Attestation Generated:${ANSI.reset}`);
  console.log(`  Attestation ID : ${ANSI.bold}${attestation.id}${ANSI.reset}`);
  console.log(`  Algorithm      : ${ANSI.cyan}${attestation.signingAlgorithm}${ANSI.reset}`);
  console.log(`  Key Fingerprint: ${attestation.signingKey}`);
  console.log(`  Verified       : ${attestation.verified ? `${ANSI.green}YES${ANSI.reset}` : `${ANSI.red}NO${ANSI.reset}`}`);
  console.log(`  Signature      : ${ANSI.dim}${attestation.signature}${ANSI.reset}`);
  console.log(`  Attested At    : ${attestation.attestedAt}\n`);
}

async function handleDav(argsAfterCommand) {
  const jsonFlag = argsAfterCommand.includes('--json') || args.includes('--json');
  const numericArg = argsAfterCommand.find((item) => ['4', '6', '8'].includes(item));
  const size = numericArg ? Number(numericArg) : 8;
  const tensor = createTensorDav(size);
  const output = {
    success: tensor.status === 'VERIFIED',
    status: tensor.status,
    size,
    expectedFormula: '2 * N^4 * (N - 1)',
    invariants: tensor.payload?.invariants ?? null,
    origin: tensor.payload?.values?.[0]?.[0] ?? null,
    sha256: tensor.sha256 ?? null,
  };
  if (jsonFlag) {
    console.log(JSON.stringify(output, null, 2));
    return output.success ? 0 : 1;
  }
  printBanner();
  console.log(`\n${ANSI.bold}=== ANTIGRAVITY DAV 4D HYPERCUBE (N=${size}) ===${ANSI.reset}\n`);
  console.log(`  Status   : ${output.success ? `${ANSI.green}VERIFIED${ANSI.reset}` : `${ANSI.red}${output.status}${ANSI.reset}`}`);
  console.log(`  Formula  : ${ANSI.cyan}T[i,j,k,l] = i + j + k + l -> sum = ${output.invariants?.checksum ?? 'UNKNOWN'}${ANSI.reset}`);
  console.log(`  Origin   : ${output.origin}`);
  console.log(`  SHA-256  : ${ANSI.dim}${output.sha256 ?? 'none'}${ANSI.reset}\n`);
  return output.success ? 0 : 1;
}

function printProjection360(p) {
  if (!p) return;
  const rt = p.roundTrip?.status ?? 'UNKNOWN';
  console.log(
    `  [360° 4⁴]: ${p.records ?? 0} limbs · ${p.filled ?? 0}/${p.capacity ?? 256} cells · reverse=${rt} (lossless=${Boolean(p.roundTrip?.lossless)}) · ${ANSI.dim}${p.compressionDigest ?? 'none'}${ANSI.reset}`,
  );
  if (Array.isArray(p.coordinates)) {
    for (const coord of p.coordinates) {
      const addr = Array.isArray(coord.address) ? `[${coord.address.join(',')}]` : '';
      console.log(`    [coord] ${coord.id} -> ${coord.key} ${addr} (${coord.status})`);
    }
  }
}

async function handleHouse(argsAfterCommand) {
  const jsonFlag = argsAfterCommand.includes('--json') || args.includes('--json');
  const useExternalModel = argsAfterCommand.includes('--ollama');
  const bodyOnly = argsAfterCommand.includes('--body');
  const expandFlag = argsAfterCommand.includes('--expand');
  const waterOnly = argsAfterCommand.includes('--water');
  const omiFlag = argsAfterCommand.includes('--omi');
  const vaultFlag = argsAfterCommand.includes('--vault');
  const waveFlag = argsAfterCommand.includes('--wave');
  const fourBeatFlag = argsAfterCommand.includes('--four-beat');
  const biomimeticFlag = argsAfterCommand.includes('--biomimetic');
  const soulAiFlag = argsAfterCommand.includes('--soul-ai');
  const stageCoralFlag = argsAfterCommand.includes('--stage-coral');
  const flowFlag = argsAfterCommand.includes('--flow');
  const pcFlag = argsAfterCommand.includes('--pc');
  const pcBrowseFlag = argsAfterCommand.includes('--pc-browse');
  const compressFlag = argsAfterCommand.includes('--compress');
  const expandBodyFlag = argsAfterCommand.includes('--expand-body');
  const dockerFlag = argsAfterCommand.includes('--docker');
  const llmOnly = argsAfterCommand.includes('--llm');
  const ragStatusOnly = argsAfterCommand.includes('--rag-status');
  const ragIndexOnly = argsAfterCommand.includes('--rag-index');
  const ragSearchOnly = argsAfterCommand.includes('--rag-search');
  const asyncFlag = argsAfterCommand.includes('--async');
  const okunFlag = argsAfterCommand.includes('--okun');
  const chatFlag = argsAfterCommand.includes('--chat');
  let browseUrl = null;
  let pcPath = null;
  let queryText = null;
  let phaseValue = null;
  let expectedText = null;
  let observedText = null;
  let observationSource = null;
  let agentIdArg = null;
  let claimArg = null;
  let organ = 'Soul AI';
  const promptParts = [];

  for (let i = 0; i < argsAfterCommand.length; i += 1) {
    const token = argsAfterCommand[i];
    if (token === '--docker' || token === '--compress' || token === '--expand-body' || token === '--four-beat' || token === '--biomimetic' || token === '--soul-ai' || token === '--stage-coral') {
      continue;
    }
    if (token === '--phase' && i + 1 < argsAfterCommand.length) {
      phaseValue = Number(argsAfterCommand[i + 1]);
      i += 1;
      continue;
    }
    if (token === '--agent-id' && i + 1 < argsAfterCommand.length) {
      agentIdArg = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--claim' && i + 1 < argsAfterCommand.length) {
      claimArg = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--expected' && i + 1 < argsAfterCommand.length) {
      expectedText = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--observed' && i + 1 < argsAfterCommand.length) {
      observedText = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--source' && i + 1 < argsAfterCommand.length) {
      observationSource = argsAfterCommand[i + 1] === 'independent' ? 'independent' : 'caller';
      i += 1;
      continue;
    }
    if (token === '--pc-browse') {
      if (i + 1 < argsAfterCommand.length && !argsAfterCommand[i + 1].startsWith('--')) {
        pcPath = argsAfterCommand[i + 1];
        i += 1;
      }
      continue;
    }
    if (token === '--pc-path' && i + 1 < argsAfterCommand.length) {
      pcPath = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--query' && i + 1 < argsAfterCommand.length) {
      queryText = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (
      token === '--json' ||
      token === '--ollama' ||
      token === '--pidgin' ||
      token === '--body' ||
      token === '--expand' ||
      token === '--water' ||
      token === '--omi' ||
      token === '--vault' ||
      token === '--wave' ||
      token === '--flow' ||
      token === '--pc' ||
      token === '--llm' ||
      token === '--rag-status' ||
      token === '--rag-index' ||
      token === '--rag-search' ||
      token === '--async' ||
      token === '--okun' ||
      token === '--chat'
    ) {
      continue;
    }
    if (token === '--browse' && i + 1 < argsAfterCommand.length) {
      browseUrl = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    if (token === '--organ' && i + 1 < argsAfterCommand.length) {
      organ = argsAfterCommand[i + 1];
      i += 1;
      continue;
    }
    promptParts.push(token);
  }
  const intent = promptParts.join(' ').trim();
  const dav8 = createTensorDav(8);

  try {
    let payload;
    if (browseUrl && !flowFlag) {
      const browseRes = await omegaRequest('/v1/reality/browser/browse', 'POST', { url: browseUrl });
      const intentRes = intent
        ? await omegaRequest('/v1/reality/browser/intent', 'POST', {
          intent,
          url: browseRes.entry?.url ?? browseUrl,
          pageTitle: browseRes.title ?? '',
          pageDigest: browseRes.entry?.contentHash ?? null,
          pageExcerpt: browseRes.excerpt ?? '',
          useExternalModel,
        })
        : null;
      payload = { mode: 'browse', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, browse: browseRes, execution: intentRes };
    } else if (asyncFlag) {
      const asyncSweep = await omegaRequest('/v1/house/async', 'GET', undefined, 25_000);
      payload = { mode: 'async', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, asyncSweep };
    } else if (okunFlag) {
      if (intent) {
        const okun = await omegaRequest('/v1/okun/execute', 'POST', {
          intent,
          basin: 'water',
          domain: 'software',
          mode: 'verified_local',
        }, 20_000);
        payload = { mode: 'okun', action: 'execute', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, okun };
      } else {
        const okun = await omegaRequest('/v1/okun/state', 'GET');
        payload = { mode: 'okun', action: 'state', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, okun };
      }
    } else if (chatFlag) {
      const chatIntent = intent || 'Check the whole house across all 5 ports and summarize live verified capabilities.';
      const chat = await omegaRequest(
        '/chat',
        'POST',
        useExternalModel ? { intent: chatIntent, useExternalModel: true } : { intent: chatIntent },
        useExternalModel ? 45_000 : 20_000,
      );
      payload = { mode: 'chat', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, chat };
    } else if (waterOnly) {
      const waterRes = await omegaRequest(
        `/v1/house/water-sync${intent ? `?intent=${encodeURIComponent(intent)}` : ''}`,
        'GET',
      );
      payload = { mode: 'water', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, waterSync: waterRes };
    } else if (llmOnly) {
      const llmRes = await fetch(`${apiBase}/v1/llm/health`, {
        signal: AbortSignal.timeout(5_000),
      });
      const llmHealth = await llmRes.json();
      payload = {
        mode: 'llm',
        dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
        llmHealth: { ...llmHealth, httpStatus: llmRes.status },
      };
    } else if (ragStatusOnly) {
      const ragStatus = await omegaRequest('/v1/brain/rag/status', 'GET');
      payload = {
        mode: 'rag-status',
        dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
        ragStatus,
      };
    } else if (ragIndexOnly) {
      if (!intent) throw new Error('house --rag-index requires text to remember');
      let ragIndex;
      try {
        ragIndex = await omegaRequest('/v1/brain/rag/index', 'POST', { text: intent });
      } catch (error) {
        ragIndex = {
          success: false,
          status: 'UNKNOWN',
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
          error: error instanceof Error ? error.message : 'RAG_INDEX_UNAVAILABLE',
        };
      }
      payload = {
        mode: 'rag-index',
        dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
        ragIndex,
      };
    } else if (ragSearchOnly) {
      if (!intent) throw new Error('house --rag-search requires a query');
      let ragSearch;
      try {
        ragSearch = await omegaRequest('/v1/brain/rag/search', 'POST', { query: intent, limit: 5 });
      } catch (error) {
        ragSearch = {
          success: false,
          status: 'UNKNOWN',
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
          error: error instanceof Error ? error.message : 'RAG_SEARCH_UNAVAILABLE',
        };
      }
      payload = {
        mode: 'rag-search',
        dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
        ragSearch,
      };
    } else if (pcFlag) {
      const probeLocal = async (url) => {
        try {
          const r = await fetch(url, { signal: AbortSignal.timeout(700) });
          return { reachable: r.ok, httpStatus: r.status };
        } catch {
          return { reachable: false, httpStatus: null };
        }
      };
      const [web3000, belville3001, api5000, companion8088, ollamaTags] = await Promise.all([
        probeLocal('http://127.0.0.1:3000/'),
        probeLocal('http://127.0.0.1:3001/'),
        probeLocal(`${apiBase}/health`),
        probeLocal('http://127.0.0.1:8088/health'),
        (async () => {
          try {
            const r = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(700) });
            if (!r.ok) return { reachable: false, models: [] };
            const body = await r.json();
            const models = Array.isArray(body?.models) ? body.models.map((m) => m?.name).filter(Boolean) : [];
            return { reachable: true, models };
          } catch {
            return { reachable: false, models: [] };
          }
        })(),
      ]);
      const gpuName = (() => {
        try {
          const out = execFileSync('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], {
            encoding: 'utf8',
            timeout: 3500,
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
          }).trim();
          return out || null;
        } catch {
          return null;
        }
      })();
      const probeTool = (cmd, cmdArgs) => {
        try {
          const lines = execFileSync(cmd, cmdArgs, {
            encoding: 'utf8',
            timeout: 2000,
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
          })
            .trim()
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
          return lines.find((line) => !/^warning:/i.test(line)) || lines[0] || null;
        } catch {
          return null;
        }
      };
      const dockerVersion = probeTool('docker', ['--version']);
      const ollamaCli = probeTool('ollama', ['--version']);
      payload = {
        mode: 'pc',
        repoRoot: rootDir,
        nodeVersion: process.version,
        platform: process.platform,
        dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        gpuName,
        ollamaCli,
        dockerCli: dockerVersion,
        assets: {
          apiDistBuilt: existsSync(path.join(rootDir, 'apps/api/dist/index.js')),
          companionScript: existsSync(path.join(rootDir, 'companion/python/main.py')),
          belvilleBuilt: existsSync(path.join(rootDir, 'project-belville/.next/BUILD_ID')),
          dockerLocalBrainCompose: existsSync(path.join(rootDir, 'docker-compose.local-brain.yml')),
        },
        ports: {
          web3000,
          belville3001,
          api5000,
          companion8088,
          ollama11434: ollamaTags,
        },
      };
    } else if (dockerFlag) {
      const runFixed = (cmd, cmdArgs, timeoutMs = 2000) => {
        try {
          const out = execFileSync(cmd, cmdArgs, {
            cwd: rootDir,
            encoding: 'utf8',
            timeout: timeoutMs,
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
          }).trim();
          return { ok: true, output: out.split(/\r?\n/)[0] || 'ok' };
        } catch (err) {
          return {
            ok: false,
            output: err instanceof Error ? err.message.split(/\r?\n/)[0] : 'unavailable',
          };
        }
      };
      const dockerCli = runFixed('docker', ['--version']);
      const composeCli = runFixed('docker', ['compose', 'version']);
      const localBrainConfig = runFixed('docker', ['compose', '-f', 'docker-compose.local-brain.yml', 'config', '--quiet'], 4000);
      const daemonInfo = runFixed('docker', ['info', '--format', '{{.ServerVersion}}'], 2500);
      payload = {
        mode: 'docker',
        repoRoot: rootDir,
        composeFile: 'docker-compose.local-brain.yml',
        composeFileExists: existsSync(path.join(rootDir, 'docker-compose.local-brain.yml')),
        dockerCli: dockerCli.ok ? dockerCli.output : null,
        composeCli: composeCli.ok ? composeCli.output : null,
        localBrainConfigValid: localBrainConfig.ok,
        daemonStatus: daemonInfo.ok ? 'ONLINE' : 'UNKNOWN',
        daemonVersion: daemonInfo.ok ? daemonInfo.output : null,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
      };
    } else if (flowFlag) {
      const flowIntent = intent || 'Synchronize local PC brain, house async sweep, and Omi prism';
      try {
        const flow = await omegaRequest('/v1/house/flow', 'POST', {
          source: 'pc-cli',
          intent: flowIntent,
          ...(browseUrl ? { browseUrl } : {}),
          ...(pcPath ? { pcPath } : {}),
          useExternalModel,
          channels: {
            flow: 'pc-terminal',
            delta: 'cli-total-flow',
            vector: 'V1..V4',
            resonance: 'air-gapped',
            origin: 'air-gapped',
          },
        }, useExternalModel ? 55_000 : 20_000);
        payload = {
          mode: 'flow',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          flow,
        };
      } catch (error) {
        const prism = await evaluateG0OmiPrism({ intent: flowIntent, sanctuaryEnforcement: 'UNKNOWN' });
        const staged = await stageVroDelta({ intent: flowIntent, sanctuaryEnforcement: 'UNKNOWN' });
        payload = {
          mode: 'flow',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          flow: {
            status: 'UNKNOWN',
            execution: 'NOT_EXECUTED',
            flipSwitch: false,
            ledgerMutation: false,
            g0Prism: prism,
            vr0Stage: staged,
          },
        };
      }
    } else if (pcBrowseFlag) {
      const targetRel = pcPath || intent || '.';
      try {
        const browse = await omegaRequest(
          '/v1/house/pc/browse',
          'POST',
          { path: targetRel, ...(queryText ? { query: queryText } : {}) },
          10_000,
        );
        payload = {
          mode: 'pc-browse',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          browse,
        };
      } catch (error) {
        let offlineBrowse;
        const distBrowsePath = path.join(rootDir, 'apps', 'api', 'dist', 'pc-browse-route.js');
        if (existsSync(distBrowsePath)) {
          const { executePcBrowse } = require(distBrowsePath);
          offlineBrowse = await executePcBrowse(targetRel, queryText, { repoRoot: rootDir });
        } else {
          offlineBrowse = {
            ok: false,
            status: 'UNKNOWN',
            code: 'PC_BROWSE_DIST_UNBUILT',
            message: 'Run pnpm build before offline --pc-browse.',
          };
        }
        payload = {
          mode: 'pc-browse',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          browse: offlineBrowse,
        };
      }
    } else if (compressFlag) {
      const compressIntent = intent || 'Compress and expand Meaning, Omi Souls, Notion Soul AI, and Oceanicos';
      try {
        const report = await omegaRequest(
          '/v1/house/continuum/compress',
          'POST',
          { intent: compressIntent },
          15_000,
        );
        const expansion = expandBodyFlag && report.compression
          ? await omegaRequest('/v1/house/continuum/expand', 'POST', { compression: report.compression }, 10_000)
          : null;
        payload = {
          mode: 'compress',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          report,
          ...(expansion ? { expansion } : {}),
        };
      } catch (error) {
        const report = await compressFourPillarContinuum({
          intent: compressIntent,
          checkoutRoot: rootDir,
          sanctuaryEnforcement: 'UNKNOWN',
        });
        const expansion = expandBodyFlag && report.compression
          ? expandFourPillarContinuum({ compression: report.compression })
          : null;
        payload = {
          mode: 'compress',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          report,
          ...(expansion ? { expansion } : {}),
        };
      }
    } else if (vaultFlag) {
      try {
        const vroVault = intent
          ? await omegaRequest('/v1/house/vro-vault/stage', 'POST', { intent })
          : await omegaRequest('/v1/house/vro-vault', 'GET');
        payload = {
          mode: 'vault',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          vroVault,
        };
      } catch (error) {
        const vroVault = intent
          ? await stageVroDelta({ intent, sanctuaryEnforcement: 'UNKNOWN' })
          : {
            version: 'omega.vro-vault.v1',
            status: 'UNKNOWN',
            execution: 'NOT_EXECUTED',
            externalNetworkSent: false,
            ledgerMutation: false,
          };
        payload = {
          mode: 'vault',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          vroVault,
        };
      }
    } else if (biomimeticFlag && soulAiFlag) {
      const soulBody = {
        ...(intent ? { intent } : {}),
        ...(Number.isFinite(phaseValue) ? { phase_t: phaseValue } : {}),
        ...(expectedText ? { expected: expectedText } : {}),
        ...(observedText ? { observed: observedText } : {}),
        ...(observationSource ? { observationSource } : {}),
        ...(agentIdArg || claimArg
          ? { claim: { ...(agentIdArg ? { agentId: agentIdArg } : {}), ...(claimArg ? { claim: claimArg } : {}) } }
          : {}),
      };
      try {
        const omiSoul = await omegaRequest('/v1/house/omi-soul', 'POST', soulBody, 10_000);
        payload = {
          mode: 'omi-soul',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          omiSoul,
        };
      } catch (error) {
        const omiSoul = await evaluateOmiSoulAiBridge({
          ...soulBody,
          sanctuaryEnforcement: 'UNKNOWN',
        });
        payload = {
          mode: 'omi-soul',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          omiSoul,
        };
      }
    } else if (biomimeticFlag) {
      const bioBody = {
        ...(intent ? { intent } : {}),
        ...(Number.isFinite(phaseValue) ? { phase_t: phaseValue } : {}),
        ...(expectedText ? { expected: expectedText } : {}),
        ...(observedText ? { observed: observedText } : {}),
        ...(observationSource ? { observationSource } : {}),
        ...(stageCoralFlag ? { stageCoral: true } : {}),
      };
      try {
        const biomimetic = await omegaRequest('/v1/house/biomimetic', 'POST', bioBody, 10_000);
        payload = {
          mode: 'biomimetic',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          biomimetic,
        };
      } catch (error) {
        const biomimetic = await evaluateBiomimeticWaterBody({
          ...bioBody,
          sanctuaryEnforcement: 'UNKNOWN',
        });
        payload = {
          mode: 'biomimetic',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          biomimetic,
        };
      }
    } else if (waveFlag) {
      if (fourBeatFlag) {
        try {
          const wave = await omegaRequest('/v1/house/omi-wave/four-beat', 'POST', {
            ...(intent ? { intent } : {}),
            nodes: 8,
            rounds: 4,
          });
          payload = {
            mode: 'four-beat-wave',
            source: 'LIVE_API',
            dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
            wave,
          };
        } catch (error) {
          const wave = await evaluateFourBeatOmiWave({
            ...(intent ? { intent } : {}),
            nodes: 8,
            rounds: 4,
            sanctuaryEnforcement: 'UNKNOWN',
          });
          payload = {
            mode: 'four-beat-wave',
            source: 'LOCAL_CHECKOUT',
            liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
            dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
            wave,
          };
        }
      } else {
        try {
          const wave = await omegaRequest('/v1/house/omi-wave/simulate', 'POST', { nodes: 8, rounds: 4 });
          payload = {
            mode: 'wave',
            source: 'LIVE_API',
            dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
            wave,
          };
        } catch (error) {
          const wave = simulateBoundedOmiWave({ nodes: 8, rounds: 4 });
          payload = {
            mode: 'wave',
            source: 'LOCAL_CHECKOUT',
            liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
            dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
            wave,
          };
        }
      }
    } else if (omiFlag) {
      try {
        const omiPrism = intent
          ? await omegaRequest('/v1/house/omi-prism', 'POST', { intent })
          : await omegaRequest('/v1/house/omi-prism', 'GET');
        payload = {
          mode: 'omi',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          omiPrism,
        };
      } catch (error) {
        const omiPrism = intent
          ? await evaluateG0OmiPrism({ intent, sanctuaryEnforcement: 'UNKNOWN' })
          : await verifyG0NullSpaceLaws();
        payload = {
          mode: 'omi',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          omiPrism,
        };
      }
    } else if (intent) {
      const bridgeRes = await omegaRequest('/v1/presence/bridge', 'POST', {
        intent,
        organ,
        useExternalModel,
      }, useExternalModel ? 35_000 : 20_000);
      payload = { mode: 'bridge', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, bridge: bridgeRes };
    } else if (bodyOnly) {
      try {
        const houseBody = await omegaRequest('/v1/house/body', 'GET');
        let apiReverseExpand = null;
        if (expandFlag) {
          apiReverseExpand = await omegaRequest('/v1/house/body/expand', 'POST', {
            compression: houseBody.projection360?.compression ?? null,
          });
        }
        payload = {
          mode: 'body',
          source: 'LIVE_API',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          houseBody,
          ...(expandFlag ? { apiReverseExpand } : {}),
        };
      } catch (error) {
        const houseBody = localHouseBody();
        payload = {
          mode: 'body',
          source: 'LOCAL_CHECKOUT',
          liveError: error instanceof Error ? error.message : 'HOUSE_API_UNREACHABLE',
          dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
          houseBody,
        };
      }
    } else {
      const continuumRes = await omegaRequest('/v1/presence/continuum-run', 'POST', {
        intent: 'CLI 5-phase House continuum check',
        organ,
        useExternalModel,
      }, useExternalModel ? 35_000 : 20_000);
      payload = { mode: 'continuum', dav8Checksum: dav8.payload?.invariants?.checksum ?? null, continuum: continuumRes };
    }

    if (jsonFlag) {
      console.log(JSON.stringify(payload, null, 2));
      return payload.mode === 'body' && payload.houseBody?.status === 'DIVERGENT' ? 1 : 0;
    }

    printBanner();
    console.log(`\n${ANSI.bold}=== ANTIGRAVITY TERMINAL · HOUSE COCKPIT (${apiBase}) ===${ANSI.reset}\n`);
    console.log(`  DAV N=8  : ${ANSI.green}${dav8.payload?.invariants?.checksum}${ANSI.reset} (verified=${dav8.status})`);
    if (payload.mode === 'continuum') {
      const c = payload.continuum;
      console.log(`  Status   : ${c.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${c.status}${ANSI.reset} · Digest: ${ANSI.dim}${c.runDigest}${ANSI.reset}`);
      for (const p of c.phases ?? []) {
        console.log(`  [${p.order}] ${p.name}: ${p.status} — ${p.detail}`);
      }
    } else if (payload.mode === 'bridge') {
      const b = payload.bridge;
      console.log(`  Action   : ${b.actionId} · Status: ${b.status} · Engine: ${b.engine ?? 'none'} (${b.provenance ?? 'N/A'})`);
      console.log(`  Hash     : ${ANSI.dim}${b.hash ?? 'null'}${ANSI.reset}`);
      if (b.modelError) {
        console.log(`  ModelErr : ${ANSI.yellow}${b.modelError}${ANSI.reset}`);
      }
      console.log(`\n${b.output ?? b.reason ?? b.modelError ?? 'NO_OUTPUT'}\n`);
    } else if (payload.mode === 'async') {
      const a = payload.asyncSweep;
      console.log(`  Mode     : ${ANSI.cyan}${a.mode ?? 'WHOLE_HOUSE_ASYNC'}${ANSI.reset} · ${a.concurrentTasks ?? 0} parallel tasks (${a.wallClockMs ?? 0}ms)`);
      console.log(`  Status   : ${a.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${a.status}${ANSI.reset} · Ports: ${a.presence?.activePortsCount ?? 0}/5 · Digest: ${ANSI.dim}${a.asyncDigest}${ANSI.reset}`);
      for (const task of a.tasks ?? []) {
        console.log(`  [${task.status}] ${task.id}: ${task.elapsedMs}ms (${task.settled ? 'settled' : 'rejected'})`);
      }
      if (a.eteHouse) {
        const sr = a.eteHouse.sanctuaryRuntime ?? {};
        const rv = a.eteHouse.resourceVisibility ?? {};
        const ag = a.eteHouse.actionGovernance ?? null;
        const gm = a.eteHouse.generationalMemory ?? null;
        const cb = a.eteHouse.civicBridge ?? null;
        const actionSuffix = ag
          ? ` · Actions=${ag.status ?? 'UNKNOWN'} (proposed=${ag.proposed ?? 0} approved=${ag.approved ?? 0} overridden=${ag.overridden ?? 0} safeFailed=${ag.safeFailed ?? 0} recovered=${ag.recovered ?? 0}) · physicalControl=${a.eteHouse.physicalControl ?? 'NOT_EXECUTED'}`
          : '';
        const memorySuffix = gm
          ? ` · Memories=${gm.status ?? 'UNKNOWN'} (active=${gm.active ?? 0} corrected=${gm.corrected ?? 0} withdrawn=${gm.withdrawn ?? 0} deleted=${gm.deleted ?? 0})`
          : '';
        const bridgeSuffix = cb
          ? ` · Bridge=${cb.status ?? 'UNKNOWN'} (queued=${cb.queuedLocal ?? 0} observed=${cb.observed ?? 0} disconnected=${cb.disconnected ?? 0})`
          : '';
        console.log(
          `  ETE House: ${a.eteHouse.status} · Sanctuary=${sr.enforcement ?? 'UNKNOWN'} (blocked=${sr.blockedAttemptsCount ?? 0}) · Consent=${a.eteHouse.consentRegistryStatus ?? 'UNKNOWN'} · Resources=${rv.status ?? 'UNKNOWN'} (fresh=${rv.fresh ?? 0} stale=${rv.stale ?? 0} divergent=${rv.divergent ?? 0})${actionSuffix}${memorySuffix}${bridgeSuffix}`,
        );
      }
      printProjection360(a.singleBody?.projection360);
    } else if (payload.mode === 'okun') {
      const o = payload.okun;
      if (payload.action === 'execute') {
        console.log(`  Okun.OS  : ${ANSI.cyan}${o.contract ?? 'okun.os.v14'}${ANSI.reset} · ${o.basin}/${o.domain} · Mode: ${o.mode}`);
        console.log(`  Status   : ${o.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${o.status}${ANSI.reset} · Replayed=${Boolean(o.replayed)} · Gate=${o.gate ?? 'none'}`);
        console.log(`  Stage    : ${o.artifact?.kind ?? 'none'} · Checksum N=4: ${o.tensorChecksumN4 ?? 1536}`);
        if (o.artifact?.summary) {
          console.log(`\n${o.artifact.summary}\n`);
        }
      } else {
        const k = o.kernel ?? {};
        const mem = o.olokunMemory ?? {};
        console.log(`  Okun.OS  : ${ANSI.cyan}${k.contract ?? 'okun.os.v14'}${ANSI.reset} · Status: ${o.status ?? 'UNKNOWN'} · Checksum N=4: ${k.tensorChecksumN4 ?? 'ERR'}`);
        console.log(`  Memory   : total=${mem.memoryCount ?? 0} ledger=${mem.ledgerEntryCount ?? 0} idempotency=${mem.idempotencyCount ?? 0}`);
        console.log(`  Roots    : ${Array.isArray(k.trilingualParity) ? k.trilingualParity.join(' | ') : ''}`);
      }
    } else if (payload.mode === 'chat') {
      const c = payload.chat;
      console.log(`  Chat OS  : ${ANSI.cyan}${c.engine ?? 'local-deterministic'}${ANSI.reset} (${c.provenance ?? 'UNKNOWN'})`);
      console.log(`  Status   : ${c.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${c.status}${ANSI.reset} · Hash: ${ANSI.dim}${c.evidence_hash ?? 'null'}${ANSI.reset}`);
      for (const s of c.steps ?? []) {
        console.log(`  [${s.actor}] ${s.phase}: ${s.status} — ${s.detail}`);
      }
      console.log(`\n${c.response ?? c.reason ?? c.model_error ?? 'NO_OUTPUT'}\n`);
    } else if (payload.mode === 'pc') {
      console.log(`  Repo     : ${payload.repoRoot} (${payload.nodeVersion} · ${payload.platform})`);
      console.log(`  GPU      : ${payload.gpuName ?? 'NONE / UNDETECTED'}`);
      console.log(`  Ports    : 3000=${payload.ports.web3000.reachable} · 3001=${payload.ports.belville3001.reachable} · 5000=${payload.ports.api5000.reachable} · 8088=${payload.ports.companion8088.reachable} · 11434=${payload.ports.ollama11434.reachable}`);
      console.log(`  Ollama   : models=${JSON.stringify(payload.ports.ollama11434.models)}`);
    } else if (payload.mode === 'flow') {
      const f = payload.flow;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  Flow     : ${f.status ?? 'UNKNOWN'} · brain=${f.brain?.status ?? 'UNKNOWN'} (${f.brain?.engine ?? 'none'}) · execution=${f.execution ?? 'NOT_EXECUTED'} · flipSwitch=${String(f.flipSwitch ?? false)}`);
      if (f.vaultEntry) {
        console.log(`  VRØ Vault: ${f.vaultEntry.id} (${f.vaultEntry.outboxState} · transport=${f.vaultEntry.transport})`);
      }
    } else if (payload.mode === 'vault') {
      const v = payload.vroVault;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  VRØ Vault: ${v.status ?? 'UNKNOWN'} · flipSwitch=${String(v.flipSwitch ?? false)} · execution=${v.execution ?? 'NOT_EXECUTED'}`);
      if (v.entry) {
        console.log(`  Entry    : ${v.entry.id} (#${v.entry.sequence}) · ${v.entry.outboxState} · transport=${v.entry.transport}`);
      }
    } else if (payload.mode === 'biomimetic') {
      const b = payload.biomimetic;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  Water    : ${b.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${b.status}${ANSI.reset} · ${b.receipt?.water_state ?? 'UNKNOWN'} · Nautilus ${b.nautilus?.stage ?? 'UNKNOWN'} (t=${b.nautilus?.phase_t ?? 0}, Ease=${b.nautilus?.ease ?? 0}) · execution=${b.execution ?? 'NOT_EXECUTED'}`);
      console.log(`  Pod/Brain: web=${String(b.dolphinPod?.web3000Online ?? 'UNKNOWN')} api=${String(b.dolphinPod?.api5000Online ?? 'UNKNOWN')} companion=${String(b.dolphinPod?.companion8088Online ?? 'UNKNOWN')} ollama=${b.anglerfishHadal?.hadalMode ?? 'UNKNOWN'} (${(b.anglerfishHadal?.models ?? []).length} model(s))`);
      if (b.coralReef) {
        console.log(`  Coral/Jly: total=${b.coralReef.entriesTotal ?? 'UNKNOWN'} verified=${b.coralReef.verifiedCount ?? 'UNKNOWN'} chainValid=${String(b.coralReef.chainValid ?? 'UNKNOWN')} checkpoint=${b.jellyfishRecovery?.checkpointId ?? 'GENESIS'}`);
      }
      if (Array.isArray(b.animalStatuses)) {
        for (const a of b.animalStatuses) {
          console.log(`  [${a.status}] ${a.animal} (${a.id}): ${a.detail}`);
        }
      }
      if (b.coralStagedEntry) {
        console.log(`  Staged   : ${b.coralStagedEntry.id} (${b.coralStagedEntry.outboxState} · transport=${b.coralStagedEntry.transport})`);
      }
      console.log(`\n${JSON.stringify(b.receipt, null, 2)}\n`);
    } else if (payload.mode === 'omi-soul') {
      const s = payload.omiSoul;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  Bridge   : ${s.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${s.status}${ANSI.reset} (${s.reasonCode}) · soulBoundary=${s.soulBoundaryStatus} · holder=${s.soulVector?.holder ?? 'HUMAN'} · done=${String(s.soulVector?.omi?.done ?? false)} · execution=${s.execution ?? 'NOT_EXECUTED'}`);
      console.log(`  Notion   : ${s.notionSoulAi?.rolesCount ?? 12} roles · ${s.notionSoulAi?.roomsCount ?? 10} rooms · auth=${s.notionSoulAi?.externalConnectorAuth ?? 'UNKNOWN'}`);
      if (s.claimAdmission) {
        console.log(`  Claim    : ${s.claimAdmission.status} (${s.claimAdmission.reason}) agent=${s.claimAdmission.agentId ?? 'none'}`);
      }
      for (const a of s.soulVector?.agents ?? []) {
        console.log(`  [${a.realization}] ${a.id}: ${a.instruction}`);
      }
      console.log(`  Next Δ   : ${s.nextDelta}`);
      console.log(`\n${JSON.stringify(s.biomimetic?.receipt ?? {}, null, 2)}\n`);
    } else if (payload.mode === 'wave') {
      const w = payload.wave;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  Omi Wave : ${w.status} (verified=${String(w.verified)}) · nodes=${w.nodeCount} · rounds=${w.roundCount} · conserved=${w.totalConservedFlow} · skim=${w.middlemanSkim} · payments=${w.externalPayments}`);
    } else if (payload.mode === 'omi') {
      const o = payload.omiPrism;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  G_Ø Lock : ${o.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${o.status ?? 'UNKNOWN'}${ANSI.reset} · ker(G_Ø)⊇{R,Ø} · flipSwitch=${String(o.flipSwitch ?? false)} · execution=${o.execution ?? 'NOT_EXECUTED'}`);
      if (Array.isArray(o.vectors)) {
        for (const v of o.vectors) {
          console.log(`  [${v.status}] ${v.symbol} ${v.id} (${v.label}): ${v.vectorDigest.slice(0, 12)}…`);
        }
      } else if (o.selfCheck?.cases) {
        for (const c of o.selfCheck.cases) {
          console.log(`  [${c.matches ? 'MATCH' : 'FAIL'}] ${c.id}: expected=${c.expected} observed=${c.observed}`);
        }
      }
    } else if (payload.mode === 'water') {
      const w = payload.waterSync;
      console.log(`  Entity   : ${ANSI.cyan}${w.identity?.house ?? 'ΔVRØ HOUSE'}${ANSI.reset} · ${w.mode}`);
      console.log(`  Status   : ${w.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${w.status}${ANSI.reset} · Digest: ${ANSI.dim}${w.waterSyncDigest}${ANSI.reset}`);
      console.log(`  Write    : ledgerMutation=${w.ledgerMutation} · execution=${w.execution}`);
      for (const o of w.organs ?? []) {
        console.log(`  [${o.status}] ${o.id.toUpperCase()}: ${o.detail}`);
      }
      console.log(`  [WATER]  : ${w.water?.law} · ${w.water?.stagesCount} stages (incompressibility=${w.water?.properties?.incompressibility})`);
      printProjection360(w.projection360);
    } else if (payload.mode === 'llm') {
      const l = payload.llmHealth;
      console.log(`  Brain    : ${ANSI.cyan}${l.model ?? 'UNKNOWN'}${ANSI.reset} (${l.provider ?? 'UNKNOWN'})`);
      console.log(`  Status   : ${l.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${l.status ?? 'UNKNOWN'}${ANSI.reset} · ${l.detail ?? l.error ?? 'unprobed'}`);
      console.log(`  Models   : installed=${JSON.stringify(l.installedModels ?? [])} · warm=${JSON.stringify(l.warmModels ?? [])}`);
      console.log(`  Flags    : modelPresent=${String(l.modelPresent ?? null)} · runnerLoaded=${String(l.runnerLoaded ?? null)}`);
      if (l.lastObservation) {
        console.log(`  LastRun  : ${l.lastObservation.status} · ${l.lastObservation.error ?? 'ok'} @ ${l.lastObservation.observedAt}`);
      }
    } else if (payload.mode === 'body') {
      const house = payload.houseBody;
      console.log(`  Source   : ${payload.source === 'LIVE_API' ? ANSI.green : ANSI.yellow}${payload.source ?? 'UNKNOWN'}${ANSI.reset}`);
      console.log(`  Entity   : ${ANSI.cyan}${house.identity?.house ?? 'ΔVRØ HOUSE'}${ANSI.reset} · count ${house.entityCount}`);
      console.log(`  Status   : ${house.status === 'VERIFIED' ? ANSI.green : ANSI.yellow}${house.status}${ANSI.reset} · Digest: ${ANSI.dim}${house.bodyDigest}${ANSI.reset}`);
      console.log(`  Write    : ledgerMutation=${house.ledgerMutation} · execution=${house.execution}`);
      printProjection360(house.projection360);
      if (payload.apiReverseExpand) {
        const exp = payload.apiReverseExpand;
        console.log(
          `  [EXPAND] : status=${exp.status} · entries=${Array.isArray(exp.entries) ? exp.entries.length : 0} · digestMatches=${Boolean(exp.digestMatches)}`,
        );
      }
      for (const limb of house.limbs ?? []) {
        console.log(`  [${limb.status}] ${limb.id}: ${limb.detail}`);
      }
      const unknown = house.synchronization?.unknownLimbs ?? [];
      if (unknown.length > 0) {
        console.log(`  UNKNOWN  : ${unknown.join(', ')} (not invented as online)`);
      }
    } else {
      console.log(`  Browse   : ${payload.browse.title} (${payload.browse.entry?.httpStatus ?? 'UNKNOWN'})`);
      console.log(`  Hash     : ${ANSI.dim}${payload.browse.entry?.contentHash ?? 'none'}${ANSI.reset}`);
      if (payload.execution) {
        console.log(`  Intent   : ${payload.execution.status} · Engine: ${payload.execution.engine}`);
        console.log(`\n${payload.execution.output ?? ''}\n`);
      }
    }
    return 0;
  } catch (err) {
    const offlinePayload = {
      status: 'UNKNOWN',
      error: err instanceof Error ? err.message : 'HOUSE_API_UNREACHABLE',
      apiBase,
      dav8: {
        status: dav8.status,
        checksum: dav8.payload?.invariants?.checksum ?? null,
        sha256: dav8.sha256 ?? null,
      },
      hint: 'Start all House ports with `pnpm dev:house`.',
    };
    if (jsonFlag) {
      console.log(JSON.stringify(offlinePayload, null, 2));
    } else {
      console.error(`${ANSI.yellow}[UNKNOWN] House API unreachable at ${apiBase}: ${offlinePayload.error}${ANSI.reset}`);
      console.log(`Offline DAV N=8 invariant verified locally: ${offlinePayload.dav8.checksum} (${offlinePayload.dav8.status}).`);
      console.log('Start all ports with: pnpm dev:house');
    }
    return 1;
  }
}

async function handleSync(argsAfterCommand) {
  const jsonFlag = argsAfterCommand.includes('--json') || args.includes('--json');
  const intent = argsAfterCommand.filter((item) => item !== '--json' && item !== '--pidgin').join(' ').trim();
  const dav8 = createTensorDav(8);

  try {
    const query = intent ? `?intent=${encodeURIComponent(intent)}` : '';
    const syncPayload = await omegaRequest(`/v1/house/sync${query}`, 'GET');
    if (jsonFlag) {
      console.log(JSON.stringify(syncPayload, null, 2));
      return syncPayload.success ? 0 : 1;
    }
    console.log('```text');
    console.log(syncPayload.syncBlock);
    console.log('```');
    console.log(`\nSYNC_DIGEST: ${syncPayload.syncDigest}`);
    return syncPayload.success ? 0 : 1;
  } catch (err) {
    const fallbackBlock = [
      '# OCEANICOS::SYNC [ENTITY]',
      `INTENT: ${intent || 'Preserve ΔVRØ HOUSE × OCEANICOS state while API spine is unreachable.'}`,
      'PHASE: Debug',
      'STACK: Node.js 22+, Fastify :5000 (UNKNOWN), Vite/React :3000, Python :8088, Ollama :11434, pnpm',
      `ANCHORS: ΔVRØ HOUSE (UNKNOWN); DAV N=8=${dav8.payload?.invariants?.checksum ?? 'ERR'}; API_UNREACHABLE=${apiBase}`,
      'AVOID: Claiming online 5-port runtime while spine is offline',
      'TARGET: API_UNREACHABLE:5000',
      '1%_STRIKE: pnpm dev:house',
      'BOOT: Reply "OceanicOS synced. Executing [pnpm dev:house]." and start the runtime before re-syncing.',
    ].join('\n');
    const offline = {
      success: false,
      status: 'UNKNOWN',
      error: err instanceof Error ? err.message : 'HOUSE_API_UNREACHABLE',
      syncBlock: fallbackBlock,
      dav8Checksum: dav8.payload?.invariants?.checksum ?? null,
    };
    if (jsonFlag) {
      console.log(JSON.stringify(offline, null, 2));
    } else {
      console.log('```text');
      console.log(fallbackBlock);
      console.log('```');
    }
    return 1;
  }
}

async function handleInstall(argsAfterCommand) {
  const jsonFlag = argsAfterCommand.includes('--json') || args.includes('--json');
  const apply = argsAfterCommand.includes('--apply');
  let targetDir;
  let customRoot;
  for (let i = 0; i < argsAfterCommand.length; i += 1) {
    if (argsAfterCommand[i] === '--target' && i + 1 < argsAfterCommand.length) {
      targetDir = argsAfterCommand[i + 1];
      i += 1;
    } else if (argsAfterCommand[i] === '--root' && i + 1 < argsAfterCommand.length) {
      customRoot = argsAfterCommand[i + 1];
      i += 1;
    }
  }
  try {
    const report = inspectAndInstallLocalPc({
      rootDir: customRoot || rootDir,
      targetDir,
      apply,
    });
    if (jsonFlag) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`OCEANICOS PC Install (${report.contract})`);
      console.log(`Repo Root : ${report.repoRoot}`);
      console.log(`Shim Dir  : ${report.targetDir}`);
      console.log(`Applied   : ${report.applied ? 'YES' : 'NO (dry-run; pass --apply)'}`);
      console.log(`Tools     : node=${report.runtime.nodeVersion} ollama=${report.runtime.ollamaVersion ?? 'missing'} docker=${report.runtime.dockerVersion ?? 'missing'}`);
    }
    return 0;
  } catch (error) {
    const errPayload = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
    if (jsonFlag) {
      console.log(JSON.stringify(errPayload, null, 2));
    } else {
      console.error(errPayload.error);
    }
    return 1;
  }
}

function handleHelp() {
  printBanner();
  console.log(`
${ANSI.bold}USAGE:${ANSI.reset}
  node bin/oceanicos.mjs <command> [options]

${ANSI.bold}COMMANDS:${ANSI.reset}
  ${ANSI.green}house${ANSI.reset}       Antigravity Terminal Cockpit. Flags: --pc, --docker, --pc-browse [PATH] [--query Q], --compress [--expand-body], --biomimetic [--soul-ai [--agent-id ID --claim CLAIM]] [--phase T] [--expected TEXT --observed TEXT --source independent|caller] [--stage-coral], --flow [--ollama] [--browse URL] [--pc-path PATH], --chat [--ollama], --async, --okun, --body [--expand], --water, --omi, --vault, --wave [--four-beat], --llm, --rag-status, --rag-index TEXT, --rag-search QUERY
  ${ANSI.green}omi${ANSI.reset}         Run Oceanic Biomimetic & Water Intelligence FSM loop directly (add --soul-ai for Omi × Soul AI Bridge)
  ${ANSI.green}install${ANSI.reset}     Inspect or install local PC CLI shims (oceanicos, oceanicos.cmd, oceanicos-app.cmd). Flags: --pc, --apply, --target DIR, --root DIR
  ${ANSI.green}sync${ANSI.reset}        Emit lossless # OCEANICOS::SYNC [ENTITY] teleportation snapshot (live or offline UNKNOWN)
  ${ANSI.green}dav${ANSI.reset}         Compute & verify local 4D hypercube DAV tensor invariants (N=4, 6, 8) offline
  ${ANSI.green}status${ANSI.reset}      Show system health, telemetry, genesis anchor, and live API status
  ${ANSI.green}cycle${ANSI.reset}       Execute and cryptographically commit a new consensus block (PoW)
  ${ANSI.green}offline${ANSI.reset}     Run a local MINI Observe → Verify → Remember cycle with network disabled
  ${ANSI.green}mesh${ANSI.reset}        Simulate decentralized consensus convergence across 4 sovereign nodes
  ${ANSI.green}attest${ANSI.reset}      Generate unforgeable cryptographic attestation for verified telemetry
  ${ANSI.green}keys${ANSI.reset}        Generate an Ed25519 asymmetric keypair for fail-closed authentication
  ${ANSI.green}mood${ANSI.reset}        Display Singularity compression state and Pidgin Spirit Axiom
  ${ANSI.green}stream${ANSI.reset}      Stream live block minting events via SSE from local Fastify API
  ${ANSI.green}omega${ANSI.reset}       Propose, inspect, admit, execute, and verify bounded Ω commands
  ${ANSI.green}help${ANSI.reset}        Display this help message

${ANSI.bold}OPTIONS:${ANSI.reset}
  --json        Output raw JSON response where applicable
  --pidgin      Activate Pidgin Spirit banner override
`);
}

switch (command) {
  case 'status':
    await handleStatus();
    break;
  case 'cycle':
    await handleCycle();
    break;
  case 'offline':
    process.exitCode = await handleOffline();
    break;
  case 'mesh':
    await handleMesh();
    break;
  case 'attest':
    await handleAttest();
    break;
  case 'keys':
    await handleKeys();
    break;
  case 'mood':
    await handleMood();
    break;
  case 'stream':
    await handleStream();
    break;
  case 'omega':
    await handleOmega(args.slice(1));
    break;
  case 'dav':
    process.exitCode = await handleDav(args.slice(1));
    break;
  case 'house':
    process.exitCode = await handleHouse(args.slice(1));
    break;
  case 'omi':
    process.exitCode = await handleHouse(['--biomimetic', ...args.slice(1)]);
    break;
  case 'sync':
    process.exitCode = await handleSync(args.slice(1));
    break;
  case 'install':
    process.exitCode = await handleInstall(args.slice(1));
    break;
  case 'help':
  case '--help':
  case '-h':
    handleHelp();
    break;
  default:
    handleHelp();
    process.exitCode = 2;
    break;
}
