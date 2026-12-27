#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const MAX_VRAM_BUDGET_MIB = 6800;

const MODEL_ESTIMATES_MIB = Object.freeze({
  'qwen2.5-coder:7b': 5600,
  'qwen2.5:7b': 5600,
  'qwen2.5:0.5b': 900,
});

export function parseNvidiaSmiMemory(output) {
  const firstLine = output.split(/\r?\n/).find((line) => line.trim());
  if (!firstLine) return null;
  const cells = firstLine.split(',').map((value) => value.trim());
  if (cells.length !== 3 || cells.some((value) => !/^\d+$/.test(value))) {
    return null;
  }
  const values = cells.map(Number);
  if (values.some((value) => !Number.isSafeInteger(value))) return null;
  const [usedMib, totalMib, freeMib] = values;
  if (usedMib + freeMib > totalMib) return null;
  return { usedMib, totalMib, freeMib };
}

export function evaluateGpuPreflight({
  model,
  memory,
  allowCpuFallback = false,
}) {
  if (!Object.hasOwn(MODEL_ESTIMATES_MIB, model)) {
    return { ok: false, status: 'UNKNOWN', reason: 'UNSUPPORTED_MODEL_ESTIMATE' };
  }
  const estimatedMib = MODEL_ESTIMATES_MIB[model];

  if (!memory) {
    if (model === 'qwen2.5:0.5b' && allowCpuFallback) {
      return {
        ok: true,
        status: 'CPU_FALLBACK',
        estimatedMib,
        limitation: 'NVIDIA/VRAM not observed; this is not GPU or runtime-cap verification.',
      };
    }
    return { ok: false, status: 'UNKNOWN', reason: 'NVIDIA_VRAM_UNAVAILABLE' };
  }

  if (
    !Number.isSafeInteger(memory.usedMib)
    || !Number.isSafeInteger(memory.totalMib)
    || !Number.isSafeInteger(memory.freeMib)
    || memory.usedMib < 0
    || memory.totalMib <= 0
    || memory.freeMib < 0
    || memory.usedMib + memory.freeMib > memory.totalMib
  ) {
    return { ok: false, status: 'UNKNOWN', reason: 'INVALID_NVIDIA_VRAM_OBSERVATION' };
  }

  if (memory.freeMib < estimatedMib) {
    return { ok: false, status: 'NOT_EXECUTED', reason: 'INSUFFICIENT_FREE_VRAM', estimatedMib, memory };
  }

  if (memory.usedMib + estimatedMib >= MAX_VRAM_BUDGET_MIB) {
    return { ok: false, status: 'NOT_EXECUTED', reason: 'ESTIMATED_VRAM_BUDGET_EXCEEDED', estimatedMib, memory };
  }

  return {
    ok: true,
    status: 'PREFLIGHT_PASSED',
    estimatedMib,
    memory,
    limitation: 'Launch-time estimate only; Ollama VRAM use is not hard-capped or monitored at runtime.',
  };
}

function readNvidiaMemory() {
  const result = spawnSync(
    'nvidia-smi',
    ['--id=0', '--query-gpu=memory.used,memory.total,memory.free', '--format=csv,noheader,nounits'],
    { encoding: 'utf8', timeout: 5000, windowsHide: true },
  );
  if (result.error || result.status !== 0) return null;
  return parseNvidiaSmiMemory(result.stdout);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const model = process.env.OMEGA_LLM_MODEL || 'qwen2.5-coder:7b';
  const result = evaluateGpuPreflight({
    model,
    memory: readNvidiaMemory(),
    allowCpuFallback: process.env.OMEGA_ALLOW_CPU_FALLBACK === '1',
  });
  if (!result.ok) {
    console.error(`UNKNOWN: NVIDIA/Ollama preflight blocked (${result.reason}).`);
    process.exitCode = 1;
  } else if (result.status === 'CPU_FALLBACK') {
    console.log(`${result.status}: ${model}; configured model estimate ${result.estimatedMib} MiB.`);
    console.log(result.limitation);
  } else {
    console.log(`${result.status}: ${model}; estimated ${result.estimatedMib} MiB VRAM.`);
    console.log(result.limitation);
  }
}
