import { readEnvironment } from '../../../packages/application/src/environment.js';
import { assertDatabaseConnection, createPool } from '../../../packages/persistence/src/connection.js';

const environment = readEnvironment(process.env.APP_ENV);
if (environment === 'production') throw new Error('Production deployment is not enabled during MS0.');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const pool = createPool(url);
try { await assertDatabaseConnection(pool); } catch {
  await pool.end();
  throw new Error('Worker could not connect to database.');
}
console.info('Worker ready; no gameplay events enabled in MS0.');
// Placeholder keeps the process alive. Persisted due-event engine belongs to MS2.
const timer = setInterval(() => {}, 30_000);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(timer);
    void pool.end().catch(() => { process.exitCode = 1; });
  });
}
