import type { FastifyInstance } from 'fastify';
import { foldOmiWave, readOmiCanopy } from './omi-wave.js';
import { resolveRepoRoot } from './repo-fold-route.js';

export function registerOmiWaveRoutes(fastify: FastifyInstance): void {
  const handler = async () => {
    const layers = readOmiCanopy(resolveRepoRoot());
    return {
      success: true,
      ...foldOmiWave(layers),
      observedAt: new Date().toISOString(),
    };
  };

  for (const routePath of ['/v1/house/omi-wave', '/api/v1/house/omi-wave']) {
    fastify.get(routePath, handler);
  }
}
