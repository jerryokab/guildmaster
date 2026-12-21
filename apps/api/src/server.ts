import Fastify from 'fastify';
import type { HealthResponse } from '../../../packages/contracts/src/health.js';

export function createApi(logger = false) {
  const api = Fastify({ logger, genReqId: () => crypto.randomUUID() });
  api.get<{ Reply: HealthResponse }>('/api/health', async () => ({ status: 'ok', service: 'api', milestone: 'MS0' }));
  return api;
}
