import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  evaluateGpuPreflight,
  MAX_VRAM_BUDGET_MIB,
  parseNvidiaSmiMemory,
} from './ollama-gpu-preflight.mjs';

test('parses NVIDIA memory values and rejects malformed or contradictory output', () => {
  assert.deepEqual(parseNvidiaSmiMemory('1200, 8192, 6992\n'), {
    usedMib: 1200,
    totalMib: 8192,
    freeMib: 6992,
  });
  assert.equal(parseNvidiaSmiMemory('N/A, 8192, 7000'), null);
  assert.equal(parseNvidiaSmiMemory(', 8192, 8192'), null);
  assert.equal(parseNvidiaSmiMemory('1200, 8192, 7100'), null);
  assert.equal(parseNvidiaSmiMemory(''), null);
});

test('allows the selected 7B model only when free and estimated budget fit', () => {
  const allowed = evaluateGpuPreflight({
    model: 'qwen2.5-coder:7b',
    memory: { usedMib: 1000, totalMib: 8192, freeMib: 7192 },
  });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.status, 'PREFLIGHT_PASSED');
  assert.ok(1000 + allowed.estimatedMib < MAX_VRAM_BUDGET_MIB);
  assert.match(allowed.limitation, /not hard-capped/);

  const denied = evaluateGpuPreflight({
    model: 'qwen2.5-coder:7b',
    memory: { usedMib: 2000, totalMib: 8192, freeMib: 6192 },
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'ESTIMATED_VRAM_BUDGET_EXCEEDED');
});

test('only the explicit 0.5B local-test model can use opt-in CPU fallback', () => {
  assert.equal(evaluateGpuPreflight({
    model: 'qwen2.5:0.5b',
    memory: null,
    allowCpuFallback: true,
  }).status, 'CPU_FALLBACK');
  assert.equal(evaluateGpuPreflight({
    model: 'qwen2.5:0.5b',
    memory: null,
  }).reason, 'NVIDIA_VRAM_UNAVAILABLE');
  assert.equal(evaluateGpuPreflight({
    model: 'qwen2.5-coder:7b',
    memory: null,
    allowCpuFallback: true,
  }).reason, 'NVIDIA_VRAM_UNAVAILABLE');
});

test('rejects unsupported models, invalid observations, and insufficient free VRAM', () => {
  assert.equal(evaluateGpuPreflight({ model: 'other:model', memory: null }).reason, 'UNSUPPORTED_MODEL_ESTIMATE');
  assert.equal(evaluateGpuPreflight({ model: 'toString', memory: null }).reason, 'UNSUPPORTED_MODEL_ESTIMATE');
  assert.equal(evaluateGpuPreflight({ model: '__proto__', memory: null }).reason, 'UNSUPPORTED_MODEL_ESTIMATE');
  assert.equal(evaluateGpuPreflight({
    model: 'qwen2.5:7b',
    memory: { usedMib: 1, totalMib: 1000, freeMib: 1000 },
  }).reason, 'INVALID_NVIDIA_VRAM_OBSERVATION');
  assert.equal(evaluateGpuPreflight({
    model: 'qwen2.5:7b',
    memory: { usedMib: 800, totalMib: 8192, freeMib: 5000 },
  }).reason, 'INSUFFICIENT_FREE_VRAM');
});

test('Windows and POSIX launchers share the guarded Ollama profile', () => {
  const root = resolve(import.meta.dirname, '..');
  const bash = readFileSync(resolve(root, 'ignite-nvidia.sh'), 'utf8');
  const batch = readFileSync(resolve(root, 'ignite-nvidia.bat'), 'utf8');

  for (const source of [bash, batch]) {
    assert.match(source, /OLLAMA_KV_CACHE_TYPE.*q8_0/);
    assert.match(source, /OLLAMA_MAX_LOADED_MODELS=1/);
    assert.match(source, /qwen2\.5-coder:7b/);
    assert.match(source, /ollama-gpu-preflight\.mjs/);
  }

  assert.match(bash, /if command -v nvidia-smi[\s\S]*?export CUDA_VISIBLE_DEVICES=0[\s\S]*?unset CUDA_VISIBLE_DEVICES NVIDIA_VISIBLE_DEVICES/);
  assert.match(batch, /where nvidia-smi[\s\S]*?if errorlevel 1[\s\S]*?set "CUDA_VISIBLE_DEVICES="[\s\S]*?set "NVIDIA_VISIBLE_DEVICES="[\s\S]*?set "CUDA_VISIBLE_DEVICES=0"/);
  assert.match(bash, /launcher environment settings are not applied to an existing daemon/);
  assert.match(batch, /launcher environment settings are not applied to an existing daemon/);
  assert.match(bash, /LOCAL HOUSE BODY ENDPOINT RESPONDED/);
  assert.match(batch, /LOCAL HOUSE BODY ENDPOINT RESPONDED/);
});
