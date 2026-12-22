import console from 'node:console';
import process from 'node:process';
import { createLocalMigrationPool } from '../packages/persistence/src/connection.ts';
import { loadMigrations, runMigrations } from '../packages/persistence/src/migrations.ts';

const pool = createLocalMigrationPool(process.env.DATABASE_URL, process.env.APP_ENV);
try {
  const result = await pool.query('SELECT current_database() AS name');
  if (result.rows[0]?.name !== 'guildmaster_dev') throw new Error('Unexpected migration database.');
  const applied = await runMigrations(pool, await loadMigrations());
  console.log(`Applied ${applied} migration(s).`);
} finally {
  await pool.end();
}
