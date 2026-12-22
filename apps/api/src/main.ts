import { createApi } from './server.js';
import { readEnvironment } from '../../../packages/application/src/environment.js';

const environment = readEnvironment(process.env.APP_ENV);
if (environment === 'production') throw new Error('Production deployment is not enabled during MS1.');
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
const api = createApi(true);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void api.close().catch(() => { process.exitCode = 1; }); });
}
try { await api.listen({ host, port }); } catch { process.exitCode = 1; console.error('API startup failed.'); }
