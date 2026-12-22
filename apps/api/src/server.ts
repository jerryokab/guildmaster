import Fastify from 'fastify';
import type { HealthResponse } from '../../../packages/contracts/src/health.js';

import { registerGameRoutes, type GameDependencies } from './game-routes.js';

export function createApi(logger = false, game?: GameDependencies) {
  const api = Fastify({ logger, genReqId: () => crypto.randomUUID() });
  api.get<{ Reply: HealthResponse }>('/api/health', async () => ({ status: 'ok', service: 'api', milestone: 'MS0' }));
  if (game) registerGameRoutes(api, game);
  return api;
}
