import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type pg from 'pg';
import { createTestPool } from '../../packages/persistence/src/connection.js';
import { loadMigrations, migrationSchema, runMigrations } from '../../packages/persistence/src/migrations.js';
import { findOwnedGuild } from '../../packages/persistence/src/guild-ownership.js';

async function withSchema(fn: (pool: pg.Pool, schema: string, quoted: string) => Promise<void>) {
  const pool = createTestPool(process.env.TEST_DATABASE_URL);
  const schema = 'guildmaster_test_' + randomUUID().replaceAll('-', '');
  const quoted = migrationSchema(schema);
  let verified = false;
  try {
    const db = await pool.query<{name: string}>('SELECT current_database() AS name');
    assert.equal(db.rows[0]?.name, 'guildmaster_test');
    // Do not touch a schema that predates this test.
    const exists = await pool.query('SELECT 1 FROM pg_namespace WHERE nspname = $1', [schema]);
    assert.equal(exists.rowCount, 0);
    verified = true;
    await fn(pool, schema, quoted);
  } finally {
    try {
      if (verified) await pool.query('DROP SCHEMA IF EXISTS ' + quoted + ' CASCADE');
    } finally { await pool.end(); }
  }
}

async function history(pool: pg.Pool, quoted: string) {
  return (await pool.query('SELECT version, name, checksum FROM ' + quoted + '.schema_migrations ORDER BY version')).rows;
}

test('blank migration and concurrent repeat apply each version exactly once', async () => {
  await withSchema(async (pool, schema, quoted) => {
    const sources = await loadMigrations();
    const counts = await Promise.all([runMigrations(pool, sources, schema), runMigrations(pool, sources, schema)]);
    assert.deepEqual(counts.sort(), [0, 2]);
    const before = await history(pool, quoted);
    assert.deepEqual(before.map(r => r.version), [1, 2]);
    assert.equal(await runMigrations(pool, sources, schema), 0);
    assert.deepEqual(await history(pool, quoted), before);
  });
});

test('upgrade preserves account and identity and enforces guild ownership constraints', async () => {
  await withSchema(async (pool, schema, q) => {
    const sources = await loadMigrations();
    assert.equal(await runMigrations(pool, sources.slice(0, 1), schema), 1);
    const a = randomUUID(), b = randomUUID(), g = randomUUID(), h = randomUUID();
    await pool.query('INSERT INTO ' + q + '.accounts(id) VALUES ($1), ($2)', [a, b]);
    await pool.query('INSERT INTO ' + q + '.account_identities VALUES ($1, $2, $3)', ['synthetic-test', 'one', a]);
    await assert.rejects(pool.query('INSERT INTO ' + q + '.account_identities VALUES ($1, $2, $3)', ['synthetic-test', 'one', b]), {code: '23505'});
    await assert.rejects(pool.query('INSERT INTO ' + q + '.account_identities VALUES ($1, $2, $3)', ['synthetic-test', 'missing', randomUUID()]), {code: '23503'});
    await assert.rejects(pool.query('INSERT INTO ' + q + '.account_identities VALUES ($1, $2, $3)', ['', 'empty', a]), {code: '23514'});
    const before = await pool.query('SELECT * FROM ' + q + '.account_identities');
    assert.equal(await runMigrations(pool, sources, schema), 1);
    assert.deepEqual((await pool.query('SELECT * FROM ' + q + '.account_identities')).rows, before.rows);
    const insert = 'INSERT INTO ' + q + '.guilds(id, owner_account_id, save_schema_version, revision) VALUES ($1, $2, $3, $4)';
    await assert.rejects(pool.query(insert, [g, randomUUID(), 1, 0]), {code: '23503'});
    await assert.rejects(pool.query(insert, [g, a, 0, 0]), {code: '23514'});
    await assert.rejects(pool.query(insert, [g, a, 1, -1]), {code: '23514'});
    await pool.query(insert, [g, a, 1, 0]);
    await pool.query(insert, [h, b, 1, '9007199254740993']);
    await assert.rejects(pool.query(insert, [randomUUID(), a, 1, 0]), {code: '23505'});
    await assert.rejects(pool.query('DELETE FROM ' + q + '.accounts WHERE id = $1', [a]), {code: '23503'});
    assert.deepEqual(await findOwnedGuild(pool, a, g, schema), {id: g, owner_account_id: a, save_schema_version: 1, revision: '0'});
    assert.equal((await findOwnedGuild(pool, b, h, schema))?.revision, '9007199254740993');
    assert.equal(await findOwnedGuild(pool, a, h, schema), undefined);
    assert.equal(await findOwnedGuild(pool, b, g, schema), undefined);
    assert.equal(await findOwnedGuild(pool, a, randomUUID(), schema), undefined);
  });
});

test('tampered or newer history fails closed', async () => {
  await withSchema(async (pool, schema, q) => {
    const sources = await loadMigrations();
    await runMigrations(pool, sources, schema);
    const before = await history(pool, q);
    await assert.rejects(runMigrations(pool, sources.slice(0, 1), schema), /history/);
    await assert.rejects(runMigrations(pool, [{...sources[0]!, sql: sources[0]!.sql + '\n'}, sources[1]!], schema), /history/);
    assert.deepEqual(await history(pool, q), before);
    await pool.query('UPDATE ' + q + ".schema_migrations SET checksum = repeat('0', 64) WHERE version = 1");
    await assert.rejects(runMigrations(pool, sources, schema), /history/);
    assert.equal((await history(pool, q))[0]?.checksum, '0'.repeat(64));
  });
});

test('failed batch rolls back schema and upgrade leaves prior data untouched', async () => {
  await withSchema(async (pool, schema, q) => {
    const sources = await loadMigrations();
    const broken = [sources[0]!, {...sources[1]!, sql: sources[1]!.sql + '\nSELECT * FROM missing_table;'}];
    await assert.rejects(runMigrations(pool, broken, schema), {code: '42P01'});
    assert.equal((await pool.query('SELECT 1 FROM pg_namespace WHERE nspname = $1', [schema])).rowCount, 0);
    await runMigrations(pool, sources.slice(0, 1), schema);
    const id = randomUUID();
    await pool.query('INSERT INTO ' + q + '.accounts(id) VALUES ($1)', [id]);
    const before = await history(pool, q);
    await assert.rejects(runMigrations(pool, broken, schema), {code: '42P01'});
    assert.deepEqual(await history(pool, q), before);
    assert.equal((await pool.query('SELECT id FROM ' + q + '.accounts')).rows[0]?.id, id);
    const absent = await pool.query<{present: string | null}>('SELECT to_regclass($1)::text AS present', [schema + '.guilds']);
    assert.equal(absent.rows[0]?.present, null);
    assert.equal(await runMigrations(pool, sources, schema), 1);
  });
});
