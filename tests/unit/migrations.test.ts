import assert from 'node:assert/strict';
import test from 'node:test';
import { validateMigrations, loadMigrations, migrationSchema } from '../../packages/persistence/src/migrations.js';
import { createLocalMigrationPool, createTestPool } from '../../packages/persistence/src/connection.js';

test('migration manifest is contiguous and checksummed', async () => {
  const sources = await loadMigrations();
  const entries = validateMigrations(sources);
  assert.deepEqual(entries.slice(0, 5).map(m => m.version), [1, 2, 3, 4, 5]);
  assert.deepEqual(entries.map(m => m.version), sources.map((_, i) => i + 1));
  assert.match(entries[0]!.checksum, /^[a-f0-9]{64}$/);
  assert.notEqual(entries[0]!.checksum, validateMigrations([{name: sources[0]!.name, sql: sources[0]!.sql + '\n'}])[0]!.checksum);
  for (const invalid of [[], sources.slice(1), [...sources, sources[0]!], [{name: '0001_invalid.sql', sql: ' '}],
    [{name: '0001_invalid.sql', sql: 'SELECT 1;\r\n'}]]) {
    assert.throws(() => validateMigrations(invalid));
  }
  assert.throws(() => migrationSchema('public'));
  assert.throws(() => migrationSchema('guildmaster"; DROP SCHEMA public;'));
});

test('migration CLI refuses production, test and nonlocal or wrong databases', async () => {
  const local = 'postgresql://test:test@127.0.0.1:5432/guildmaster_dev';
  for (const env of ['production', 'test', 'unknown']) assert.throws(() => createLocalMigrationPool(local, env));
  for (const url of [undefined, local.replace('127.0.0.1', 'example.com'), local.replace('_dev', '_test'), local + '?host=example.com']) {
    assert.throws(() => createLocalMigrationPool(url, 'development'));
  }
  assert.throws(() => createTestPool(local.replace('_dev', '_test') + '?host=example.com', 'test'));
  const pool = createLocalMigrationPool(local, 'development');
  await pool.end();
});
