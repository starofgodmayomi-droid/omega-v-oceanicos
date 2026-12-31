import type { FastifyInstance } from 'fastify';
import { extractOllamaModelNames } from './llm-health.js';
import { foldOmiWave, readOmiCanopy } from './omi-wave.js';
import { resolveRepoRoot } from './repo-fold-route.js';

export function registerOmiWaveRoutes(fastify: FastifyInstance): void {
  const handler = async () => {
    const layers = readOmiCanopy(resolveRepoRoot());
    const origin = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, '');
    const names = await extractOllamaModelNames(`${origin}/api/tags`, 800);
    return {
      success: true,
      ...foldOmiWave(layers, names),
      observedAt: new Date().toISOString(),
    };
  };

  for (const routePath of ['/v1/house/omi-wave', '/api/v1/house/omi-wave']) {
    fastify.get(routePath, handler);
  }
}