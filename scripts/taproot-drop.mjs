#!/usr/bin/env node
/**
 * taproot-drop — zero-dependency probe for the ∆VRØ HOUSE daily Ìwà gate.
 *
 * Probes the local spine (:5000), web (:3000), Ollama (:11434) and the
 * Souls Eyes bridge (:8088), prints one JSON report, and writes to
 * kai-ledger.jsonl ONLY when `--commit` is passed explicitly. Without the
 * flag the script is read-only. It never executes a change.
 */
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = new Set(process.argv.slice(2));
const commit = args.has('--commit');
const timeoutMs = 1500;

const targets = [
  { name: 'spine', url: process.env.TAPROOT_SPINE_URL || 'http://127.0.0.1:5000/health' },
  { name: 'web', url: process.env.TAPROOT_WEB_URL || 'http://127.0.0.1:3000/' },
  { name: 'ollama', url: process.env.TAPROOT_OLLAMA_URL || 'http://127.0.0.1:11434/api/tags' },
  { name: 'companion', url: process.env.TAPROOT_COMPANION_URL || 'http://127.0.0.1:8088/health' },
];

const probe = async ({ name, url }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return { name, url, reachable: response.ok, status: response.status };
  } catch (error) {
    return {
      name,
      url,
      reachable: false,
      status: null,
      error: error?.name === 'AbortError' ? 'TIMEOUT' : 'UNREACHABLE',
    };
  } finally {
    clearTimeout(timer);
  }
};

const probes = await Promise.all(targets.map(probe));
const spine = probes.find((entry) => entry.name === 'spine');
const report = {
  kind: 'taproot-drop',
  observedAt: new Date().toISOString(),
  status: spine?.reachable ? 'VERIFIED' : 'UNKNOWN',
  execution: 'NOT_EXECUTED',
  committed: false,
  probes,
};

if (commit) {
  const ledgerPath = resolve(process.cwd(), 'kai-ledger.jsonl');
  report.committed = true;
  report.ledgerPath = ledgerPath;
  appendFileSync(ledgerPath, `${JSON.stringify(report)}\n`, 'utf8');
}

console.log(JSON.stringify(report, null, 2));
process.exitCode = spine?.reachable ? 0 : 1;
