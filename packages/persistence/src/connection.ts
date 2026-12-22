import pg from 'pg';
import { assertTestEnvironment, readEnvironment } from '../../application/src/environment.js';

export function createPool(connectionString: string) {
  if (!connectionString) throw new Error('Database connection required.');
  return new pg.Pool({ connectionString, connectionTimeoutMillis: 5000, max: 5 });
}

export async function assertDatabaseConnection(pool: pg.Pool): Promise<void> {
  const result = await pool.query<{ ready: number }>('SELECT 1 AS ready');
  if (result.rows[0]?.ready !== 1) throw new Error('Database readiness check failed.');
}

// A real dedicated test database is required. No test-on-production fallback.
export function createTestPool(connectionString: string | undefined, environment = process.env.APP_ENV) {
  assertTestEnvironment(environment);
  if (!connectionString) throw new Error('TEST_DATABASE_URL is required.');
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('PostgreSQL URL required.');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.pathname !== '/guildmaster_test' || url.search || url.hash) {
    throw new Error('Test database must be a dedicated local guildmaster_test database.');
  }
  return createPool(connectionString);
}

export function createLocalMigrationPool(connectionString: string | undefined, environment = process.env.APP_ENV) {
  if (readEnvironment(environment) !== 'development') throw new Error('Migrations CLI is development-only.');
  if (!connectionString) throw new Error('DATABASE_URL is required.');
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/guildmaster_dev' || url.search || url.hash) {
    throw new Error('Migration CLI requires a dedicated local guildmaster_dev database.');
  }
  return createPool(connectionString);
}
