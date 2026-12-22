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
    assert.deepEqual(counts.sort((a, b) => a - b), [0, sources.length]);
    const before = await history(pool, quoted);
    assert.deepEqual(before.map(r => r.version), sources.map((_, i) => i + 1));
    assert.equal(await runMigrations(pool, sources, schema), 0);
    assert.deepEqual(await history(pool, quoted), before);
  });
});

test('upgrade preserves account and identity and enforces guild ownership constraints', async () => {
  await withSchema(async (pool, schema, q) => {
    const sources = (await loadMigrations()).slice(0, 2);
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
    const sources = (await loadMigrations()).slice(0, 2);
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
    const sources = (await loadMigrations()).slice(0, 2);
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

async function insertGuild(pool: pg.Pool, q: string) {
  const account = randomUUID(), guild = randomUUID();
  await pool.query('INSERT INTO ' + q + '.accounts(id) VALUES ($1)', [account]);
  await pool.query('INSERT INTO ' + q + '.guilds(id,owner_account_id,save_schema_version,revision) VALUES ($1,$2,1,0)', [guild, account]);
  return {account, guild};
}

async function seedContent(pool: pg.Pool, q: string) {
  await pool.query("INSERT INTO " + q + ".rules_versions(version_id) VALUES ('test-rules-1')");
  await pool.query("INSERT INTO " + q + ".content_releases(release_id,rules_version_id,save_schema_version,manifest) VALUES ('test-release-1','test-rules-1',1,'{}')");
  const insert = 'INSERT INTO ' + q + '.content_definitions(kind,definition_id,definition_version,introduced_in_release_id,payload) VALUES ($1,$2,$3,$4,$5)';
  for (const [kind,id] of [['class','test.class.a'], ['class','test.class.b'], ['attribute','strength'], ['attribute','agility'], ['attribute','intelligence']]) {
    await pool.query(insert, [kind,id,1,'test-release-1',{test: true}]);
  }
  return insert;
}

test('DEV-006B forward upgrade preserves ownership and initializes progression without awarding currency', async () => {
  await withSchema(async (pool, schema, q) => {
    const sources = (await loadMigrations()).slice(0, 4);
    await runMigrations(pool, sources.slice(0, 2), schema);
    const {account, guild} = await insertGuild(pool, q);
    await pool.query('UPDATE ' + q + '.guilds SET revision=7, save_schema_version=2 WHERE id=$1', [guild]);
    await pool.query('INSERT INTO ' + q + '.account_identities VALUES ($1,$2,$3)', ['synthetic-test','upgrade',account]);
    const old = await findOwnedGuild(pool, account, guild, schema);
    const before = (await pool.query('SELECT * FROM ' + q + '.account_identities')).rows;
    const oldHistory = await history(pool,q);
    const broken = [...sources.slice(0,3), {...sources[3]!, sql: sources[3]!.sql + '\nSELECT * FROM missing_table;'}];
    await assert.rejects(runMigrations(pool, broken, schema), {code:'42P01'});
    assert.deepEqual(await history(pool,q), oldHistory);
    assert.equal((await pool.query('SELECT to_regclass($1)::text AS present',[schema+'.content_definitions'])).rows[0]?.present,null);
    assert.deepEqual(await findOwnedGuild(pool, account, guild, schema), old);
    assert.equal(await runMigrations(pool, sources, schema), 2);
    assert.deepEqual(await findOwnedGuild(pool, account, guild, schema), old);
    assert.deepEqual((await pool.query('SELECT * FROM ' + q + '.account_identities')).rows, before);
    assert.deepEqual((await pool.query('SELECT level::text, xp::text, gold_balance::text FROM ' + q + '.guilds WHERE id=$1', [guild])).rows,
      [{level:'1',xp:'0',gold_balance:'0'}]);
    assert.equal((await pool.query('SELECT count(*)::text AS count FROM ' + q + '.economy_ledger')).rows[0]?.count, '0');
    assert.equal(await runMigrations(pool, sources, schema), 0);
    for (const column of ['xp','gold_balance','level']) {
      await assert.rejects(pool.query('UPDATE ' + q + '.guilds SET ' + column + '=-1 WHERE id=$1', [guild]), {code:'23514'});
    }
    await assert.rejects(pool.query('UPDATE ' + q + '.guilds SET level=0 WHERE id=$1', [guild]), {code:'23514'});
  });
});

test('DEV-006B typed content references, historical versions and cross-guild roster constraints', async () => {
  await withSchema(async (pool, schema, q) => {
    await runMigrations(pool, (await loadMigrations()).slice(0, 4), schema);
    const a = await insertGuild(pool,q), b = await insertGuild(pool,q);
    const definition = await seedContent(pool,q);
    await assert.rejects(pool.query(definition, ['class','test.bad',0,'test-release-1',{}]), {code:'23514'});
    await assert.rejects(pool.query(definition, ['class','test.bad',1,'test-release-1','[]']), {code:'23514'});
    await assert.rejects(pool.query(definition, ['','test.bad',1,'test-release-1',{}]), {code:'23514'});
    await assert.rejects(pool.query(definition, ['class','test.bad',1,'missing-release',{}]), {code:'23503'});
    await assert.rejects(pool.query(definition, ['class','test.class.a',1,'test-release-1',{}]), {code:'23505'});
    await assert.rejects(pool.query("INSERT INTO " + q + ".content_releases(release_id,rules_version_id,save_schema_version,manifest) VALUES ('bad','unknown',1,'{}')"), {code:'23503'});
    await assert.rejects(pool.query("INSERT INTO " + q + ".content_releases(release_id,rules_version_id,save_schema_version,manifest) VALUES ('bad','test-rules-1',1,'[]')"), {code:'23514'});
    const member = 'INSERT INTO ' + q + '.members(id,guild_id,class_definition_id,class_definition_version,name,level,xp) VALUES ($1,$2,$3,$4,$5,$6,$7)';
    const m = randomUUID(), n = randomUUID();
    await assert.rejects(pool.query(member,[m,a.guild,'strength',1,'Fixture',1,0]), {code:'23503'});
    await assert.rejects(pool.query(member,[m,a.guild,'test.class.a',999,'Fixture',1,0]), {code:'23503'});
    await assert.rejects(pool.query(member,[m,randomUUID(),'test.class.a',1,'Fixture',1,0]), {code:'23503'});
    await assert.rejects(pool.query(member,[m,a.guild,'test.class.a',1,'Fixture',0,0]), {code:'23514'});
    await assert.rejects(pool.query(member,[m,a.guild,'test.class.a',1,'Fixture',1,-1]), {code:'23514'});
    await pool.query(member,[m,a.guild,'test.class.a',1,'Fixture',1,'9007199254740993']);
    await pool.query(member,[n,b.guild,'test.class.b',1,'Fixture',1,0]);
    const attr = 'INSERT INTO ' + q + '.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,$5)';
    await assert.rejects(pool.query(attr,[b.guild,m,'strength',1,5]), {code:'23503'});
    await assert.rejects(pool.query(attr,[a.guild,m,'test.class.a',1,5]), {code:'23503'});
    await assert.rejects(pool.query(attr,[a.guild,m,'strength',999,5]), {code:'23503'});
    await assert.rejects(pool.query(attr,[a.guild,m,'strength',1,-1]), {code:'23514'});
    for (const stat of ['strength','agility','intelligence']) await pool.query(attr,[a.guild,m,stat,1,5]);
    await pool.query(attr,[b.guild,n,'strength',1,6]);
    await assert.rejects(pool.query(attr,[a.guild,m,'strength',1,8]), {code:'23505'});
    await assert.rejects(pool.query('UPDATE ' + q + ".members SET dismissed_at=created_at-interval '1 second' WHERE id=$1",[m]), {code:'23514'});
    await pool.query('UPDATE ' + q + ".members SET dismissed_at=created_at+interval '1 second' WHERE id=$1",[m]);
    await assert.rejects(pool.query('DELETE FROM ' + q + '.members WHERE id=$1',[m]), {code:'23503'});
    await pool.query("INSERT INTO " + q + ".rules_versions(version_id) VALUES ('test-rules-2')");
    await pool.query("INSERT INTO " + q + ".content_releases(release_id,rules_version_id,save_schema_version,manifest) VALUES ('test-release-2','test-rules-2',1,'{}')");
    await pool.query(definition,['class','test.class.a',2,'test-release-2',{test:'new'}]);
    for (const sql of [
      "UPDATE "+q+".rules_versions SET version_id='changed' WHERE version_id='test-rules-1'",
      "DELETE FROM "+q+".rules_versions WHERE version_id='test-rules-2'",
      "UPDATE "+q+".content_releases SET manifest='{}' WHERE release_id='test-release-1'",
      "DELETE FROM "+q+".content_releases WHERE release_id='test-release-2'",
      "UPDATE "+q+".content_definitions SET payload='{}' WHERE definition_id='test.class.a' AND definition_version=1",
      "DELETE FROM "+q+".content_definitions WHERE definition_id='test.class.a' AND definition_version=2"
    ]) await assert.rejects(pool.query(sql),{code:'55000'});
    assert.deepEqual((await pool.query('SELECT class_definition_version, xp::text, dismissed_at IS NOT NULL AS dismissed FROM '+q+'.members WHERE id=$1',[m])).rows,
      [{class_definition_version:1,xp:'9007199254740993',dismissed:true}]);
    assert.equal((await pool.query('SELECT count(*)::text AS count FROM '+q+'.member_attributes WHERE guild_id=$1 AND member_id=$2',[a.guild,m])).rows[0]?.count,'3');
    assert.deepEqual((await pool.query("SELECT payload FROM "+q+".content_definitions WHERE definition_id='test.class.a' ORDER BY definition_version")).rows,[{payload:{test:true}},{payload:{test:'new'}}]);
  });
});

test('DEV-006B ledger constraints and atomic transaction fixture preserve balance on rollback', async () => {
  await withSchema(async (pool, schema, q) => {
    await runMigrations(pool, (await loadMigrations()).slice(0, 4), schema);
    const a = await insertGuild(pool,q), b = await insertGuild(pool,q);
    const ledger = 'INSERT INTO '+q+'.economy_ledger(id,guild_id,currency_id,amount,cause_type,cause_id,grant_key) VALUES ($1,$2,$3,$4,$5,$6,$7)';
    const cause = randomUUID();
    const args = (guild: string, amount: string, key: string, currency = 'gold') =>
      [randomUUID(),guild,currency,amount,'test-fixture',cause,key];
    await assert.rejects(pool.query(ledger,args(a.guild,'0','zero')), {code:'23514'});
    await assert.rejects(pool.query(ledger,args(a.guild,'1','other','wood')), {code:'23514'});
    await assert.rejects(pool.query(ledger,args(randomUUID(),'1','missing')), {code:'23503'});
    const client = await pool.connect();
    let open = false;
    try {
      await client.query('BEGIN'); open = true;
      await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[a.guild]);
      await client.query('UPDATE '+q+'.guilds SET gold_balance=gold_balance+$2 WHERE id=$1',[a.guild,'9007199254740993']);
      await client.query(ledger,args(a.guild,'9007199254740993','test-grant'));
      await client.query('COMMIT'); open = false;
      await client.query('BEGIN'); open = true;
      await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[a.guild]);
      await client.query('UPDATE '+q+'.guilds SET gold_balance=gold_balance+1 WHERE id=$1',[a.guild]);
      await assert.rejects(client.query(ledger,args(a.guild,'1','test-grant')),{code:'23505'});
      await client.query('ROLLBACK'); open = false;
      await client.query('BEGIN'); open = true;
      await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[a.guild]);
      await client.query('UPDATE '+q+'.guilds SET gold_balance=gold_balance-3 WHERE id=$1',[a.guild]);
      await client.query(ledger,args(a.guild,'-3','test-debit'));
      await client.query('COMMIT'); open = false;
      await client.query('BEGIN'); open = true;
      await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[b.guild]);
      await client.query('UPDATE '+q+'.guilds SET gold_balance=gold_balance+2 WHERE id=$1',[b.guild]);
      await client.query(ledger,args(b.guild,'2','test-grant'));
      await client.query('COMMIT'); open = false;
    } finally { if (open) await client.query('ROLLBACK'); client.release(); }
    const reconcile = 'SELECT g.gold_balance::text AS balance, sum(l.amount)::text AS total, count(l.id)::text AS entries FROM '+q+
      '.guilds g JOIN '+q+'.economy_ledger l ON l.guild_id=g.id WHERE g.id=$1 GROUP BY g.id';
    assert.deepEqual((await pool.query(reconcile,[a.guild])).rows,[{balance:'9007199254740990',total:'9007199254740990',entries:'2'}]);
    assert.deepEqual((await pool.query(reconcile,[b.guild])).rows,[{balance:'2',total:'2',entries:'1'}]);
    await assert.rejects(pool.query('UPDATE '+q+'.economy_ledger SET amount=1 WHERE guild_id=$1',[a.guild]),{code:'55000'});
    await assert.rejects(pool.query('DELETE FROM '+q+'.economy_ledger WHERE guild_id=$1',[a.guild]),{code:'55000'});
  });
});
