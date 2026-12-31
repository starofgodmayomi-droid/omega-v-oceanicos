import type { FastifyInstance } from 'fastify';
import { foldOmiSoulKernel } from './omi-soul-kernel.js';

export function registerOmiSoulKernelRoutes(fastify: FastifyInstance): void {
  const handler = async () => ({
    success: true,
    ...foldOmiSoulKernel(),
    observedAt: new Date().toISOString(),
  });

  for (const routePath of ['/v1/house/omi-soul-kernel', '/api/v1/house/omi-soul-kernel']) {
    fastify.get(routePath, handler);
  }
}
