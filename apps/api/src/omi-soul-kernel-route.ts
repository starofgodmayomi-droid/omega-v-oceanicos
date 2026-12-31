import type { FastifyInstance } from 'fastify';
import { foldOmiSoulKernel, readOmiSoulNodes } from './omi-soul-kernel.js';
import { resolveRepoRoot } from './repo-fold-route.js';

export function registerOmiSoulKernelRoutes(fastify: FastifyInstance): void {
  const handler = async () => ({
    success: true,
    ...foldOmiSoulKernel(null, readOmiSoulNodes(resolveRepoRoot())),
    observedAt: new Date().toISOString(),
  });

  for (const routePath of ['/v1/house/omi-soul-kernel', '/api/v1/house/omi-soul-kernel']) {
    fastify.get(routePath, handler);
  }
}
