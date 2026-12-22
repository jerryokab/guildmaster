import assert from 'node:assert/strict';
import test from 'node:test';
import { assertDatabaseConnection, createTestPool } from '../../packages/persistence/src/connection.js';

test('MS0 PostgreSQL connection and transaction rollback (requires dedicated test DB)', async () => {
  const pool = createTestPool(process.env.TEST_DATABASE_URL, process.env.APP_ENV);
  try {
    await assertDatabaseConnection(pool);
    const client = await pool.connect();
    let transactionOpen = false;
    try {
      const identity = await client.query<{ name: string }>('SELECT current_database() AS name');
      assert.equal(identity.rows[0]?.name, 'guildmaster_test');
      await client.query('BEGIN');
      transactionOpen = true;
      await client.query('CREATE TEMP TABLE foundation_smoke (id INTEGER PRIMARY KEY)');
      await client.query('INSERT INTO foundation_smoke VALUES (1)');
      const result = await client.query<{ count: string }>('SELECT COUNT(*) AS count FROM foundation_smoke');
      assert.equal(result.rows[0]?.count, '1');
      await client.query('ROLLBACK');
      transactionOpen = false;
      const after = await client.query<{ present: string | null }>("SELECT to_regclass('pg_temp.foundation_smoke')::text AS present");
      assert.equal(after.rows[0]?.present, null);
    } finally {
      if (transactionOpen) await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  } finally { await pool.end(); }
});
