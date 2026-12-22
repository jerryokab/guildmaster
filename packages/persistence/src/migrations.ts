import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import type pg from 'pg';

export interface MigrationSource { readonly name: string; readonly sql: string }
interface Migration extends MigrationSource { version: number; checksum: string }

export function validateMigrations(sources: readonly MigrationSource[]): Migration[] {
  if (sources.length === 0) throw new Error('Empty migration manifest.');
  return sources.map((source, index) => {
    const match = /^(\d{4})_[a-z][a-z0-9_]*\.sql$/.exec(source.name);
    const version = index + 1;
    if (!match || Number(match[1]) !== version) throw new Error('Invalid or noncontiguous migration name.');
    if (!source.sql.trim() || source.sql.includes('\r') || source.sql.startsWith('\uFEFF')) {
      throw new Error('Migration must use nonempty canonical UTF-8/LF SQL.');
    }
    return { ...source, version, checksum: createHash('sha256').update(source.sql, 'utf8').digest('hex') };
  });
}

export async function loadMigrations(): Promise<MigrationSource[]> {
  const directory = new URL('../migrations/', import.meta.url);
  const names = (await readdir(directory)).sort();
  const sources = await Promise.all(names.map(async name => {
    const bytes = await readFile(new URL(name, directory));
    const sql = bytes.toString('utf8');
    if (!Buffer.from(sql, 'utf8').equals(bytes)) throw new Error('Migration is not valid UTF-8.');
    return { name, sql };
  }));
  validateMigrations(sources);
  return sources;
}

// Internal trusted schema selection only; no client-supplied SQL identifiers.
export function migrationSchema(schema: string): string {
  if (schema !== 'guildmaster' && !/^guildmaster_test_[a-f0-9]{32}$/.test(schema)) {
    throw new Error('Invalid migration schema.');
  }
  return '"' + schema + '"';
}

export async function runMigrations(pool: pg.Pool, sources: readonly MigrationSource[], schema = 'guildmaster'): Promise<number> {
  const migrations = validateMigrations(sources);
  const target = migrationSchema(schema);
  const client = await pool.connect();
  let open = false;
  let discard = false;
  try {
    await client.query('BEGIN');
    open = true;
    // Fixed database-wide application lock, independent of the schema.
    await client.query('SELECT pg_advisory_xact_lock(473921, 6)');
    await client.query('CREATE SCHEMA IF NOT EXISTS ' + target);
    await client.query("SELECT set_config('search_path', $1, true)", [target + ', pg_catalog']);
    const history = target + '.schema_migrations';
    await client.query(`CREATE TABLE IF NOT EXISTS ${history} (
      version integer PRIMARY KEY CHECK (version > 0),
      name text NOT NULL UNIQUE CHECK (name <> ''),
      checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
      applied_at timestamptz NOT NULL DEFAULT transaction_timestamp()
    )`);
    const applied = await client.query<{version: number; name: string; checksum: string}>(
      'SELECT version, name, checksum FROM ' + history + ' ORDER BY version'
    );
    for (const [index, row] of applied.rows.entries()) {
      const expected = migrations[index];
      if (!expected || row.version !== expected.version || row.name !== expected.name || row.checksum !== expected.checksum) {
        throw new Error('Migration history does not match the reviewed manifest.');
      }
    }
    const pending = migrations.slice(applied.rows.length);
    for (const migration of pending) {
      // Only trusted, reviewed transactional SQL files are passed here.
      await client.query(migration.sql);
      await client.query('INSERT INTO ' + history + ' (version, name, checksum) VALUES ($1, $2, $3)',
        [migration.version, migration.name, migration.checksum]);
    }
    await client.query('COMMIT');
    open = false;
    return pending.length;
  } finally {
    if (open) {
      try { await client.query('ROLLBACK'); } catch { discard = true; }
    }
    client.release(discard);
  }
}
