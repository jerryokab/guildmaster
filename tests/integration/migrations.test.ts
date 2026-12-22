import type { GuildView } from '../../packages/contracts/src/guild.js';
import type { RecruitView, RosterView } from '../../packages/contracts/src/member.js';
import type { HireResult } from '../../packages/contracts/src/recruitment.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import type pg from 'pg';
import { createTestPool } from '../../packages/persistence/src/connection.js';
import { loadMigrations, migrationSchema, runMigrations } from '../../packages/persistence/src/migrations.js';
import { findOwnedGuild } from '../../packages/persistence/src/guild-ownership.js';
import { applyGoldMovement } from '../../packages/persistence/src/gold-ledger.js';

import { accountLookup, readOwnedGuild } from '../../packages/persistence/src/authorized-guild.js';
import { executeCommand, type CommandDefinition } from '../../packages/persistence/src/command-receipts.js';
import { resolvePrincipal } from '../../packages/application/src/principal.js';
import { createTestVerifier } from '../../packages/test-support/src/test-auth.js';
import { exactFields, invalid } from '../../packages/contracts/src/command.js';

import { createGuild, readFoundedGuild } from '../../packages/persistence/src/guild-founding.js';
import { loadCatalog } from '../../packages/content-schema/src/load.js';
import { createApi } from '../../apps/api/src/server.js';
import { commandErrorResponse } from '../../apps/api/src/command-errors.js';

import { registerCatalog } from '../../packages/persistence/src/catalog-registry.js';
import { readRecruitment, hireCandidate } from '../../packages/persistence/src/recruitment.js';
import { createTestClock } from '../../packages/test-support/src/fixtures.js';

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

const startTime = '2030-01-15T10:00:00Z';
const deadline = '2030-01-15T10:01:00Z';
const dueTime = '2030-01-15T10:05:00Z';

async function missionFixture(pool: pg.Pool, q: string) {
  const definition = await seedContent(pool,q);
  await pool.query(definition,['mission','test.mission',1,'test-release-1',{test:true}]);
  const a = await insertGuild(pool,q), b = await insertGuild(pool,q);
  const m = randomUUID(), n = randomUUID(), foreign = randomUUID();
  const member = 'INSERT INTO '+q+'.members(id,guild_id,class_definition_id,class_definition_version,name,level,xp) VALUES ($1,$2,$3,1,$4,1,0)';
  for (const [id,guild] of [[m,a.guild],[n,a.guild],[foreign,b.guild]]) {
    await pool.query(member,[id,guild,'test.class.a','Fixture']);
  }
  return {a,b,m,n,foreign};
}

function missionSql(q: string) {
  return {
    slot: 'INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,$2)',
    offer: 'INSERT INTO '+q+'.mission_offers(id,guild_id,slot_no,template_id,template_version,content_release_id,snapshot,generated_at,start_deadline_at,status) VALUES ($1,$2,$3,$4,$5,\'test-release-1\',$6,$7,$8,$9)',
    run: 'INSERT INTO '+q+'.mission_runs(id,guild_id,offer_id,rules_version_id,snapshot,status,started_at,due_at) VALUES ($1,$2,$3,\'test-rules-1\',$4,\'active\',$5,$6)',
    participant: 'INSERT INTO '+q+'.mission_participants(guild_id,run_id,member_id,snapshot) VALUES ($1,$2,$3,$4)',
    activity: 'INSERT INTO '+q+'.activities(id,guild_id,member_id,source_run_id,kind,status,snapshot,started_at,due_at,revision) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)',
    event: 'INSERT INTO '+q+'.scheduled_events(id,guild_id,kind,activity_id,offer_id,slot_no,due_at,priority,deduplication_key,state,payload) VALUES ($1,$2,\'test\',$3,$4,$5,$6,0,$7,\'pending\',$8)',
    report: 'INSERT INTO '+q+'.mission_reports(id,guild_id,run_id,snapshot,resolved_at) VALUES ($1,$2,$3,$4,$5)',
    grant: 'INSERT INTO '+q+'.reward_grants(id,guild_id,run_id,recipient_member_id,reward_type,amount,grant_key,awarded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    receipt: 'INSERT INTO '+q+'.command_receipts(id,account_id,guild_id,client_request_id,command_type,request_digest,result) VALUES ($1,$2,$3,$4,\'fixture\',$5,$6)'
  };
}

test('DEV-006C upgrade from 0004 preserves roster and ledger, failed 0005 rolls back', async () => {
  await withSchema(async (pool,schema,q) => {
    const sources = (await loadMigrations()).slice(0,5);
    await runMigrations(pool,sources.slice(0,4),schema);
    const {a,m} = await missionFixture(pool,q);
    await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,\'strength\',1,5)',[a.guild,m]);
    await pool.query('UPDATE '+q+'.guilds SET gold_balance=10 WHERE id=$1',[a.guild]);
    await pool.query('INSERT INTO '+q+'.economy_ledger(id,guild_id,currency_id,amount,cause_type,cause_id,grant_key) VALUES ($1,$2,\'gold\',10,\'fixture\',$3,\'upgrade\')',[randomUUID(),a.guild,randomUUID()]);
    const tables = ['accounts','guilds','members','member_attributes','economy_ledger','content_definitions'];
    async function data() {
      return Promise.all(tables.map(async t => (await pool.query('SELECT to_jsonb(x) AS row FROM '+q+'.'+t+' x ORDER BY to_jsonb(x)::text')).rows));
    }
    const before = await data(), oldHistory = await history(pool,q);
    const broken = [...sources.slice(0,4),{...sources[4]!,sql:sources[4]!.sql+'\nSELECT * FROM missing_table;'}];
    await assert.rejects(runMigrations(pool,broken,schema),{code:'42P01'});
    assert.deepEqual(await data(),before);
    assert.deepEqual(await history(pool,q),oldHistory);
    assert.equal((await pool.query('SELECT to_regclass($1)::text AS present',[schema+'.mission_offers'])).rows[0]?.present,null);
    assert.equal(await runMigrations(pool,sources,schema),1);
    assert.deepEqual(await data(),before);
    assert.equal(await runMigrations(pool,sources,schema),0);
  });
});

test('DEV-006C board, participant, blocking activity and scheduled event constraints', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const {a,b,m,n,foreign} = await missionFixture(pool,q);
    const s = missionSql(q);
    const offer = (id: string,guild: string,slot: number,limit: string|null,status='available',template='test.mission',version=1) =>
      [id,guild,slot,template,version,{version:1},startTime,limit,status];
    await assert.rejects(pool.query(s.slot,[a.guild,6]),{code:'23514'});
    for (const slot of [1,2,3,4,5]) await pool.query(s.slot,[a.guild,slot]);
    await pool.query(s.slot,[b.guild,1]);
    const o = randomUUID(), p = randomUUID(), other = randomUUID(), r = randomUUID(), t = randomUUID(), act = randomUUID(), act2 = randomUUID();
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),b.guild,2,null)),{code:'23503'});
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),a.guild,1,null,'available','test.class.a')),{code:'23503'});
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),a.guild,1,null,'available','test.mission',2)),{code:'23503'});
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),a.guild,1,startTime)),{code:'23514'});
    await assert.rejects(pool.query(s.offer,[o,a.guild,1,'test.mission',1,'[]',startTime,deadline,'available']),{code:'23514'});
    await pool.query(s.offer,offer(o,a.guild,1,deadline));
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),a.guild,1,null)),{code:'23505'});
    await assert.rejects(pool.query(s.offer,offer(randomUUID(),a.guild,2,deadline)),{code:'23505'});
    await pool.query(s.offer,offer(other,b.guild,1,deadline));
    await pool.query('UPDATE '+q+'.mission_offers SET status=\'taken\' WHERE id=$1',[o]);
    await pool.query(s.offer,offer(p,a.guild,1,deadline));
    await pool.query('UPDATE '+q+'.mission_offers SET status=\'taken\' WHERE id=$1',[p]);
    await assert.rejects(pool.query(s.run,[r,b.guild,o,{},startTime,dueTime]),{code:'23503'});
    await assert.rejects(pool.query(s.run,[r,a.guild,o,{},startTime,null]),{code:'23514'});
    await pool.query(s.run,[r,a.guild,o,{},startTime,dueTime]); // due after urgent start deadline is valid
    await assert.rejects(pool.query(s.run,[randomUUID(),a.guild,o,{},startTime,dueTime]),{code:'23505'});
    await pool.query(s.run,[t,a.guild,p,{},startTime,dueTime]);
    await assert.rejects(pool.query(s.participant,[a.guild,r,foreign,{}]),{code:'23503'});
    await assert.rejects(pool.query(s.participant,[b.guild,r,foreign,{}]),{code:'23503'});
    await pool.query(s.participant,[a.guild,r,m,{stat:8}]);
    await pool.query(s.participant,[a.guild,t,n,{stat:7}]);
    await assert.rejects(pool.query(s.participant,[a.guild,r,m,{}]),{code:'23505'});
    const activity = (id:string,guild:string,member:string,run:string|null,kind:string,status:string,when:string|null) =>
      [id,guild,member,run,kind,status,{},startTime,when];
    await assert.rejects(pool.query(s.activity,activity(act,a.guild,n,r,'mission','active',dueTime)),{code:'23503'});
    await assert.rejects(pool.query(s.activity,activity(act,a.guild,foreign,null,'training','active',dueTime)),{code:'23503'});
    await assert.rejects(pool.query(s.activity,activity(act,a.guild,m,null,'training','awaiting_decision',null)),{code:'23514'});
    await pool.query(s.activity,activity(act,a.guild,m,r,'mission','active',dueTime));
    await pool.query(s.activity,activity(act2,a.guild,n,t,'mission','active',dueTime));
    await assert.rejects(pool.query(s.activity,activity(randomUUID(),a.guild,m,null,'training','active',dueTime)),{code:'23505'});
    await pool.query('UPDATE '+q+'.mission_runs SET status=\'awaiting_decision\',due_at=NULL WHERE id=$1',[r]);
    await pool.query('UPDATE '+q+'.activities SET status=\'awaiting_decision\',due_at=NULL WHERE id=$1',[act]);
    await assert.rejects(pool.query(s.activity,activity(randomUUID(),a.guild,m,null,'training','active',dueTime)),{code:'23505'});
    const event = randomUUID();
    await assert.rejects(pool.query(s.event,[event,b.guild,act,null,null,dueTime,'due',{}]),{code:'23503'});
    await assert.rejects(pool.query(s.event,[event,a.guild,act,o,null,dueTime,'due',{}]),{code:'23514'});
    await assert.rejects(pool.query(s.event,[event,a.guild,null,null,null,dueTime,'due',{}]),{code:'23514'});
    await pool.query(s.event,[event,a.guild,act,null,null,dueTime,'due',{}]);
    await assert.rejects(pool.query(s.event,[randomUUID(),a.guild,act2,null,null,dueTime,'due',{}]),{code:'23505'});
    await pool.query(s.event,[randomUUID(),b.guild,null,other,null,dueTime,'due',{}]);
    await assert.rejects(pool.query('UPDATE '+q+'.scheduled_events SET state=\'claimed\' WHERE id=$1',[event]),{code:'23514'});
    await pool.query('UPDATE '+q+'.scheduled_events SET state=\'claimed\',claim_token=$2,lease_until=$3,attempts=1 WHERE id=$1',[event,randomUUID(),dueTime]);
    await assert.rejects(pool.query('UPDATE '+q+'.scheduled_events SET state=\'processed\',processed_at=$2,claim_token=NULL,lease_until=NULL WHERE id=$1',[event,startTime]),{code:'23514'});
    await pool.query('UPDATE '+q+'.scheduled_events SET state=\'processed\',processed_at=$2,claim_token=NULL,lease_until=NULL WHERE id=$1',[event,dueTime]);
    for (const [table,condition] of [['mission_offers','id=$1'],['mission_runs','id=$1'],['activities','id=$1']]) {
      const id = table==='mission_offers'?o:table==='mission_runs'?r:act;
      await assert.rejects(pool.query('UPDATE '+q+'.'+table+' SET snapshot=\'{}\' WHERE '+condition,[id]),{code:'55000'});
      await assert.rejects(pool.query('DELETE FROM '+q+'.'+table+' WHERE '+condition,[id]),{code:'55000'});
    }
    await assert.rejects(pool.query('UPDATE '+q+'.mission_participants SET snapshot=\'{}\' WHERE run_id=$1',[r]),{code:'55000'});
    await assert.rejects(pool.query('UPDATE '+q+'.scheduled_events SET payload=\'{}\' WHERE id=$1',[event]),{code:'55000'});
    await pool.query('UPDATE '+q+'.activities SET status=\'completed\',finished_at=$2 WHERE id=$1',[act,dueTime]);
    await pool.query(s.activity,activity(randomUUID(),a.guild,m,null,'training','active',dueTime));
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM '+q+'.activities WHERE guild_id=$1 AND status=\'active\'',[a.guild])).rows[0]?.count,2);
  });
});

test('DEV-006C grants, reports and scoped receipts are immutable, transaction rolls back on duplicate', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const {a,b,m,n} = await missionFixture(pool,q);
    const s = missionSql(q), o=randomUUID(), r=randomUUID(), act=randomUUID(), ev=randomUUID(), report=randomUUID();
    const digest='a'.repeat(64), request='fixture-command';
    const receipt = (account:string|null,guild:string|null,key=request,hash=digest) => [randomUUID(),account,guild,key,hash,{ok:true}];
    await assert.rejects(pool.query(s.receipt,receipt(null,null)),{code:'23514'});
    await assert.rejects(pool.query(s.receipt,receipt(a.account,a.guild)),{code:'23514'});
    await assert.rejects(pool.query(s.receipt,receipt(null,a.guild,request,'bad')),{code:'23514'});
    await pool.query(s.receipt,receipt(a.account,null));
    await pool.query(s.receipt,receipt(b.account,null));
    await assert.rejects(pool.query(s.receipt,receipt(a.account,null)),{code:'23505'});
    await pool.query(s.receipt,receipt(null,a.guild));
    await pool.query(s.receipt,receipt(null,b.guild));
    await assert.rejects(pool.query(s.receipt,receipt(null,a.guild,request,'b'.repeat(64))),{code:'23505'});
    await pool.query(s.slot,[a.guild,1]);
    await pool.query(s.offer,[o,a.guild,1,'test.mission',1,{},startTime,null,'available']);
    const client = await pool.connect();
    let open = false;
    async function stage() {
      await client.query('BEGIN'); open=true;
      await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[a.guild]);
      await client.query('UPDATE '+q+'.mission_offers SET status=\'taken\' WHERE id=$1',[o]);
      await client.query(s.run,[r,a.guild,o,{},startTime,dueTime]);
      await client.query(s.participant,[a.guild,r,m,{}]);
      await client.query(s.activity,[act,a.guild,m,r,'mission','active',{},startTime,dueTime]);
      await client.query(s.event,[ev,a.guild,act,null,null,dueTime,'event',{}]);
      await client.query('UPDATE '+q+'.mission_runs SET status=\'resolved\',due_at=NULL,finished_at=$2,outcome=\'{}\' WHERE id=$1',[r,dueTime]);
      await client.query('UPDATE '+q+'.activities SET status=\'completed\',due_at=NULL,finished_at=$2 WHERE id=$1',[act,dueTime]);
      await client.query('UPDATE '+q+'.scheduled_events SET state=\'processed\',processed_at=$2 WHERE id=$1',[ev,dueTime]);
      await client.query(s.report,[report,a.guild,r,{text:'Fixture report'},dueTime]);
      await client.query(s.grant,[randomUUID(),a.guild,r,null,'gold',10,'gold-grant',dueTime]);
      await client.query(s.grant,[randomUUID(),a.guild,r,m,'member_xp',3,'member-grant',dueTime]);
      await client.query(s.grant,[randomUUID(),a.guild,r,null,'guild_xp',5,'guild-grant',dueTime]);
      await client.query('UPDATE '+q+'.members SET xp=xp+3 WHERE id=$1',[m]);
      await client.query('UPDATE '+q+'.guilds SET gold_balance=gold_balance+10,xp=xp+5 WHERE id=$1',[a.guild]);
      await client.query('INSERT INTO '+q+'.economy_ledger(id,guild_id,currency_id,amount,cause_type,cause_id,grant_key) VALUES ($1,$2,\'gold\',10,\'fixture\',$3,\'gold-grant\')',[randomUUID(),a.guild,r]);
    }
    try {
      await stage();
      await assert.rejects(client.query(s.receipt,receipt(null,a.guild)),{code:'23505'});
      await client.query('ROLLBACK');open=false;
      for(const table of ['mission_runs','mission_participants','activities','scheduled_events','mission_reports','reward_grants','economy_ledger']) {
        assert.equal((await pool.query('SELECT count(*)::int AS count FROM '+q+'.'+table)).rows[0]?.count,0);
      }
      assert.equal((await pool.query('SELECT gold_balance::text AS gold FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0]?.gold,'0');
      assert.equal((await pool.query('SELECT xp::text AS xp FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0]?.xp,'0');
      assert.equal((await pool.query('SELECT xp::text AS xp FROM '+q+'.members WHERE id=$1',[m])).rows[0]?.xp,'0');
      assert.equal((await pool.query('SELECT status FROM '+q+'.mission_offers WHERE id=$1',[o])).rows[0]?.status,'available');
      await stage();
      await client.query(s.receipt,receipt(null,a.guild,'success'));
      await client.query('COMMIT');open=false;
    } finally { if(open) await client.query('ROLLBACK');client.release(); }
    await assert.rejects(pool.query(s.grant,[randomUUID(),a.guild,r,null,'gold',10,'gold-grant',dueTime]),{code:'23505'});
    await assert.rejects(pool.query(s.grant,[randomUUID(),a.guild,r,n,'member_xp',3,'wrong-member',dueTime]),{code:'23503'});
    await assert.rejects(pool.query(s.grant,[randomUUID(),a.guild,r,m,'gold',10,'wrong-type',dueTime]),{code:'23514'});
    await assert.rejects(pool.query(s.grant,[randomUUID(),a.guild,r,m,'member_xp',0,'zero',dueTime]),{code:'23514'});
    await assert.rejects(pool.query(s.grant,[randomUUID(),a.guild,r,m,'member_xp',3,'member-grant',dueTime]),{code:'23505'});
    const otherOffer=randomUUID(), otherRun=randomUUID();
    await pool.query(s.slot,[b.guild,1]);
    await pool.query(s.offer,[otherOffer,b.guild,1,'test.mission',1,{},startTime,null,'taken']);
    await pool.query(s.run,[otherRun,b.guild,otherOffer,{},startTime,dueTime]);
    await pool.query(s.grant,[randomUUID(),b.guild,otherRun,null,'gold',10,'gold-grant',dueTime]); // structural uniqueness scope only
    await assert.rejects(pool.query(s.report,[randomUUID(),a.guild,r,{},dueTime]),{code:'23505'});
    await assert.rejects(pool.query(s.report,[randomUUID(),b.guild,r,{},dueTime]),{code:'23503'});
    await assert.rejects(pool.query('INSERT INTO '+q+'.report_reads VALUES ($1,$2,$3)',[b.guild,report,dueTime]),{code:'23503'});
    await pool.query('INSERT INTO '+q+'.report_reads VALUES ($1,$2,$3)',[a.guild,report,dueTime]);
    for (const table of ['reward_grants','mission_reports','command_receipts']) {
      await assert.rejects(pool.query('DELETE FROM '+q+'.'+table+' WHERE guild_id=$1',[a.guild]),{code:'55000'});
      await assert.rejects(pool.query('UPDATE '+q+'.'+table+' SET id=id WHERE guild_id=$1',[a.guild]),{code:'55000'});
    }
    assert.equal((await pool.query('SELECT gold_balance::text AS gold FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0]?.gold,'10');
    assert.equal((await pool.query('SELECT xp::text AS xp FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0]?.xp,'5');
    assert.equal((await pool.query('SELECT xp::text AS xp FROM '+q+'.members WHERE id=$1',[m])).rows[0]?.xp,'3');
    assert.deepEqual((await pool.query('SELECT snapshot FROM '+q+'.mission_reports WHERE id=$1',[report])).rows,[{snapshot:{text:'Fixture report'}}]);
  });
});

async function assertGoldLedger(pool: pg.Pool, q: string, guild: string, balance: bigint, entries: number) {
  const result = await pool.query<{balance:string; total:string; entries:string}>(
    'SELECT g.gold_balance::text AS balance, coalesce(sum(l.amount),0)::text AS total, count(l.id)::text AS entries FROM ' +
    q + '.guilds g LEFT JOIN ' + q + '.economy_ledger l ON l.guild_id=g.id WHERE g.id=$1 GROUP BY g.id', [guild]
  );
  assert.deepEqual(result.rows,[{balance:balance.toString(),total:balance.toString(),entries:String(entries)}]);
}

test('DEV-009 R-18: checked ledger credits, debits, independent guilds and exact replay', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const a=await insertGuild(pool,q), b=await insertGuild(pool,q);
    const credit={amount:30n,causeType:'fixture-reward',causeId:randomUUID(),grantKey:'credit'};
    const spend={amount:-30n,causeType:'fixture-spend',causeId:randomUUID(),grantKey:'spend'};
    assert.deepEqual(await applyGoldMovement(pool,a.guild,credit,schema),{balance:30n,replayed:false});
    await assertGoldLedger(pool,q,a.guild,30n,1);
    assert.deepEqual(await applyGoldMovement(pool,a.guild,credit,schema),{balance:30n,replayed:true});
    await assertGoldLedger(pool,q,a.guild,30n,1);
    await assert.rejects(applyGoldMovement(pool,a.guild,{...credit,amount:31n},schema),/grant key conflict/);
    await assert.rejects(applyGoldMovement(pool,a.guild,{...credit,causeType:'other'},schema),/grant key conflict/);
    await assert.rejects(applyGoldMovement(pool,a.guild,{...credit,causeId:randomUUID()},schema),/grant key conflict/);
    await assert.rejects(applyGoldMovement(pool,a.guild,{...spend,amount:-31n},schema),/insufficient/);
    await assert.rejects(applyGoldMovement(pool,a.guild,{...spend,amount:0n},schema),/nonzero/);
    await assert.rejects(applyGoldMovement(pool,randomUUID(),credit,schema),/guild not found/);
    await assertGoldLedger(pool,q,a.guild,30n,1);
    assert.deepEqual(await applyGoldMovement(pool,a.guild,spend,schema),{balance:0n,replayed:false});
    await assertGoldLedger(pool,q,a.guild,0n,2);
    // Replay returns current balance, never a new ledger movement or historical receipt.
    assert.deepEqual(await applyGoldMovement(pool,a.guild,credit,schema),{balance:0n,replayed:true});
    assert.deepEqual(await applyGoldMovement(pool,b.guild,credit,schema),{balance:30n,replayed:false});
    await assertGoldLedger(pool,q,a.guild,0n,2);
    await assertGoldLedger(pool,q,b.guild,30n,1);
  });
});

test('DEV-009 R-18: concurrent same grant deduplicated and competing spends cannot overspend', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const {guild}=await insertGuild(pool,q);
    const credit={amount:10n,causeType:'fixture-reward',causeId:randomUUID(),grantKey:'concurrent-credit'};
    const credits=await Promise.all([applyGoldMovement(pool,guild,credit,schema),applyGoldMovement(pool,guild,credit,schema)]);
    assert.deepEqual(credits.map(x=>x.replayed).sort(),[false,true]);
    assert.ok(credits.every(x=>x.balance===10n));
    await assertGoldLedger(pool,q,guild,10n,1);
    const spend={amount:-8n,causeType:'fixture-spend',causeId:randomUUID(),grantKey:'spend-one'};
    const results=await Promise.allSettled([applyGoldMovement(pool,guild,spend,schema),applyGoldMovement(pool,guild,{...spend,causeId:randomUUID(),grantKey:'spend-two'},schema)]);
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
    const failure=results.find(x=>x.status==='rejected');
    assert.ok(failure?.reason instanceof Error);
    assert.match(failure.reason.message,/insufficient/);
    await assertGoldLedger(pool,q,guild,2n,2);
  });
});

test('DEV-009 R-18: failed balance update rolls back ledger, retry succeeds and bigint remains exact', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const {guild}=await insertGuild(pool,q);
    const credit={amount:9_007_199_254_740_993n,causeType:'fixture-reward',causeId:randomUUID(),grantKey:'large-credit'};
    await pool.query('CREATE FUNCTION '+q+'.reject_test_gold() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION \'injected gold update failure\'; END; $$');
    await pool.query('CREATE TRIGGER reject_test_gold BEFORE UPDATE OF gold_balance ON '+q+'.guilds FOR EACH ROW EXECUTE FUNCTION '+q+'.reject_test_gold()');
    await assert.rejects(applyGoldMovement(pool,guild,credit,schema),/injected gold update failure/);
    await assertGoldLedger(pool,q,guild,0n,0);
    await pool.query('DROP TRIGGER reject_test_gold ON '+q+'.guilds');
    assert.deepEqual(await applyGoldMovement(pool,guild,credit,schema),{balance:credit.amount,replayed:false});
    await assertGoldLedger(pool,q,guild,credit.amount,1);
    const topup={amount:9_223_372_036_854_775_807n-credit.amount,causeType:'fixture-reward',causeId:randomUUID(),grantKey:'topup'};
    assert.deepEqual(await applyGoldMovement(pool,guild,topup,schema),{balance:9_223_372_036_854_775_807n,replayed:false});
    await assertGoldLedger(pool,q,guild,9_223_372_036_854_775_807n,2);
    await assert.rejects(applyGoldMovement(pool,guild,{...topup,amount:1n,grantKey:'overflow'},schema),/overflow/);
    await assertGoldLedger(pool,q,guild,9_223_372_036_854_775_807n,2);
  });
});

test('DEV-010 real identity mapping and scoped receipts: replay, conflict, concurrency and rollback', async () => {
  await withSchema(async (pool, schema, q) => {
    await runMigrations(pool, await loadMigrations(), schema);
    const a=await insertGuild(pool,q), b=await insertGuild(pool,q);
    await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3),($1,$4,$5)',
      ['test-issuer','Alice',a.account,'Bob',b.account]);
    const session = (subject:string) => ({issuer:'test-issuer',subject,revoked:false,expiresAt:Date.now()+600000});
    const verifier=createTestVerifier(new Map([['a',session('Alice')],['another-a',session('Alice')],['b',session('Bob')],['lower',session('alice')]]),'test');
    const lookup=accountLookup(pool,schema);
    const pa=await resolvePrincipal(verifier,lookup,'a'), pa2=await resolvePrincipal(verifier,lookup,'another-a'), pb=await resolvePrincipal(verifier,lookup,'b');
    await assert.rejects(resolvePrincipal(verifier,lookup,'lower'),/UNAUTHENTICATED/);
    assert.deepEqual(await readOwnedGuild(pool,pa,a.guild,schema),{id:a.guild,revision:'0'});
    assert.deepEqual(await readOwnedGuild(pool,pa2,a.guild,schema),{id:a.guild,revision:'0'});
    await assert.rejects(readOwnedGuild(pool,pa,b.guild,schema),/NOT_FOUND/);
    await assert.rejects(readOwnedGuild(pool,pa,randomUUID(),schema),/NOT_FOUND/);
    await assert.rejects(readOwnedGuild(pool,{accountId:a.account},a.guild,schema),/UNAUTHENTICATED/);
    const validatePayload = (raw:unknown) => {
      const row=exactFields(raw,['increment']);
      if (row.increment!==1 && row.increment!==2) return invalid();
      return {increment:row.increment};
    };
    const definition = (guildId:string):CommandDefinition => ({
      type:'fixture.increment',scope:{kind:'guild',guildId},target:guildId,validatePayload,
      async mutate(client,id,payload) {
        const updated=await client.query<{revision:string}>('UPDATE '+q+'.guilds SET revision=revision+$2 WHERE id=$1 RETURNING revision::text',[id,payload.increment]);
        return {revision:updated.rows[0]!.revision};
      }
    });
    const body=(id:string,increment=1)=>({client_request_id:id,payload:{increment}});
    const run=(p:typeof pa,d:CommandDefinition,key:string,increment=1)=>executeCommand(pool,p,d,body(key,increment),schema);
    const d=definition(a.guild), other=definition(b.guild);
    assert.deepEqual(await run(pa,d,'lost-response'),{revision:'1'});
    assert.deepEqual(await run(pa,d,'next'),{revision:'2'});
    assert.deepEqual(await run(pa2,d,'lost-response'),{revision:'1'});
    await assert.rejects(run(pa,d,'lost-response',2),/RECEIPT_CONFLICT/);
    await assert.rejects(run(pa,{...d,type:'fixture.other'},'lost-response'),/RECEIPT_CONFLICT/);
    await assert.rejects(run(pa,{...d,target:randomUUID()},'lost-response'),/RECEIPT_CONFLICT/);
    await assert.rejects(run(pb,d,'lost-response'),/NOT_FOUND/);
    await assert.rejects(run(pa,other,'lost-response'),/NOT_FOUND/);
    assert.deepEqual(await run(pb,other,'lost-response'),{revision:'1'});
    const simultaneous=await Promise.all([run(pa,d,'race'),run(pa2,d,'race'),run(pb,other,'race')]);
    assert.deepEqual(simultaneous,[{revision:'3'},{revision:'3'},{revision:'2'}]);
    const broken:CommandDefinition={...d,async mutate(client,id,payload) {
      await d.mutate(client,id,payload);
      throw new Error('injected failure');
    }};
    await assert.rejects(run(pa,broken,'rollback'),/injected failure/);
    assert.deepEqual(await readOwnedGuild(pool,pa,a.guild,schema),{id:a.guild,revision:'3'});
    assert.equal((await pool.query('SELECT 1 FROM '+q+'.command_receipts WHERE guild_id=$1 AND client_request_id=$2',[a.guild,'rollback'])).rowCount,0);
    assert.deepEqual(await run(pa,d,'rollback'),{revision:'4'});
    // A DB failure during receipt insertion must also roll back the mutation.
    await pool.query('ALTER TABLE '+q+".command_receipts ADD CONSTRAINT fixture_reject_receipt CHECK (client_request_id <> 'receipt-failure')");
    await assert.rejects(run(pa,d,'receipt-failure'),{code:'23514'});
    assert.deepEqual(await readOwnedGuild(pool,pa,a.guild,schema),{id:a.guild,revision:'4'});
    assert.equal((await pool.query('SELECT 1 FROM '+q+'.command_receipts WHERE guild_id=$1 AND client_request_id=$2',[a.guild,'receipt-failure'])).rowCount,0);
    await pool.query('ALTER TABLE '+q+'.command_receipts DROP CONSTRAINT fixture_reject_receipt');
    assert.deepEqual(await run(pa,d,'receipt-failure'),{revision:'5'});
    const account:CommandDefinition={type:'fixture.account',scope:{kind:'account'},target:null,validatePayload,
      async mutate(_client,id) { return {accountReference:id}; }};
    assert.deepEqual(await Promise.all([run(pa,account,'race'),run(pa2,account,'race')]),[{accountReference:a.account},{accountReference:a.account}]);
    assert.deepEqual(await run(pb,account,'race'),{accountReference:b.account});
    await assert.rejects(run(pa,account,'race',2),/RECEIPT_CONFLICT/);
    assert.equal((await pool.query('SELECT 1 FROM '+q+'.command_receipts')).rowCount,9);
    assert.deepEqual(await readOwnedGuild(pool,pa,a.guild,schema),{id:a.guild,revision:'5'});
    assert.deepEqual(await readOwnedGuild(pool,pb,b.guild,schema),{id:b.guild,revision:'2'});
  });
});

test('DEV-011 0006 forward migration preserves fixture guild and enforces profile constraints', async () => {
  await withSchema(async (pool,schema,q) => {
    const sources=(await loadMigrations()).slice(0,6);
    await runMigrations(pool,sources.slice(0,5),schema);
    const old=await insertGuild(pool,q);
    const before=(await pool.query('SELECT * FROM '+q+'.guilds')).rows;
    const oldHistory=await history(pool,q);
    const broken=[...sources.slice(0,5),{...sources[5]!,sql:sources[5]!.sql+'\nSELECT * FROM missing_table;'}];
    await assert.rejects(runMigrations(pool,broken,schema),{code:'42P01'});
    assert.deepEqual(await history(pool,q),oldHistory);
    assert.deepEqual((await pool.query('SELECT * FROM '+q+'.guilds')).rows,before);
    assert.equal(await runMigrations(pool,sources,schema),1);
    assert.equal(await runMigrations(pool,sources,schema),0);
    assert.deepEqual((await pool.query('SELECT * FROM '+q+'.guilds')).rows,before);
    assert.equal((await pool.query('SELECT * FROM '+q+'.guild_founding_profiles')).rowCount,0);
    const insert='INSERT INTO '+q+'.guild_founding_profiles VALUES ($1,$2,$3,$4,$5)';
    for (const name of ['ab','a'.repeat(33),'Järn','a b','abc\n','a-b',"a'b",'a_b','ＡＢＣ','<abc>']) {
      await assert.rejects(pool.query(insert,[old.guild,name,'red','solid','region.grasslands']),{code:'23514'});
    }
    await assert.rejects(pool.query(insert,[old.guild,'GoodName','purple','solid','region.grasslands']),{code:'23514'});
    await assert.rejects(pool.query(insert,[old.guild,'GoodName','red','dots','region.grasslands']),{code:'23514'});
    await assert.rejects(pool.query(insert,[old.guild,'GoodName','red','solid','']),{code:'23514'});
    await assert.rejects(pool.query(insert,[randomUUID(),'GoodName','red','solid','region.grasslands']),{code:'23503'});
    await pool.query(insert,[old.guild,'GoodName','red','solid','region.grasslands']);
    await assert.rejects(pool.query(insert,[old.guild,'GoodName','red','solid','region.grasslands']),{code:'23505'});
  });
});

test('DEV-011 real founding across sessions, one guild per account, atomic retries and failures', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const catalog=await loadCatalog();
    const accounts=[randomUUID(),randomUUID(),randomUUID(),randomUUID(),randomUUID()];
    const sessions=new Map<string,{issuer:string;subject:string;expiresAt:number;revoked:boolean}>();
    for (const [i,id] of accounts.entries()) {
      await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[id]);
      await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['test-issuer','person'+i,id]);
      sessions.set('token'+i,{issuer:'test-issuer',subject:'person'+i,expiresAt:Date.now()+600000,revoked:false});
    }
    sessions.set('again',{...sessions.get('token0')!});
    const verifier=createTestVerifier(sessions,'test');
    const lookup=accountLookup(pool,schema);
    const [a,b,c,d,e,again]=await Promise.all(['token0','token1','token2','token3','token4','again'].map(token=>resolvePrincipal(verifier,lookup,token)));
    assert.ok(a && b && c && d && e && again);
    const body=(key:string,name='IronGuard7',color='gold',pattern='striped')=>({client_request_id:key,payload:{name,banner:{color,pattern}}});
    const create=(p:typeof a,key:string,name='IronGuard7',color='gold',pattern='striped')=>createGuild(pool,p,catalog,body(key,name,color,pattern),schema);
    const read=(p:typeof a,id?:string)=>readFoundedGuild(pool,p,catalog,id,schema);
    await assert.rejects(read(a),/NOT_FOUND/);
    await assert.rejects(createGuild(pool,{accountId:accounts[0]!},catalog,body('forged'),schema),/UNAUTHENTICATED/);
    for(const name of ['Järn','Iron Guard','Iron-Guard',"Iron'Guard",'IronGuard\n','xx','a'.repeat(33)]) {
      await assert.rejects(create(a,'bad',name),/INVALID_GUILD_NAME/);
    }
    await assert.rejects(create(a,'bad','IronGuard7','purple'),/INVALID_BANNER/);
    await assert.rejects(createGuild(pool,a,catalog,{client_request_id:'bad',payload:{...body('bad').payload,gold_balance:100}},schema),/INVALID_REQUEST/);
    assert.equal((await pool.query('SELECT * FROM '+q+'.guilds')).rowCount,0);
    assert.equal((await pool.query('SELECT * FROM '+q+'.command_receipts')).rowCount,0);
    const [first,replay,other]=await Promise.all([create(a,'same'),create(again,'same'),create(b,'same','IronGuard7','blue','solid')]);
    assert.deepEqual(first,replay);
    assert.notEqual(first.id,other.id);
    assert.equal(first.name,other.name);
    assert.deepEqual(first,{id:first.id,name:'IronGuard7',banner:{color:'gold',pattern:'striped'},start_region_id:'region.grasslands',
      level:'1',xp:'0',gold_balance:'0',revision:'0',member_capacity:2,member_count:0});
    assert.deepEqual(other.banner,{color:'blue',pattern:'solid'});
    assert.equal(other.start_region_id,first.start_region_id);
    assert.deepEqual(await read(again),first);
    assert.deepEqual(await read(b,other.id),other);
    await assert.rejects(read(b,first.id),/NOT_FOUND/);
    await assert.rejects(read(a,randomUUID()),/NOT_FOUND/);
    await assert.rejects(read(e),/NOT_FOUND/);
    await assert.rejects(create(a,'same','Different'),/RECEIPT_CONFLICT/);
    await assert.rejects(create(a,'new'),/GUILD_EXISTS/);
    const race=await Promise.allSettled([create(c,'one','First'),create(c,'two','Second')]);
    assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
    const rejected=race.find(x=>x.status==='rejected');
    assert.ok(rejected && rejected.status==='rejected');
    assert.match(String(rejected.reason),/GUILD_EXISTS/);
    // Reject the receipt after both guild/profile inserts; prove both roll back.
    await pool.query('ALTER TABLE '+q+".command_receipts ADD CONSTRAINT fixture_reject_receipt CHECK (client_request_id <> 'broken')");
    await assert.rejects(create(d,'broken'),{code:'23514'});
    assert.equal((await pool.query('SELECT 1 FROM '+q+'.guilds WHERE owner_account_id=$1',[accounts[3]])).rowCount,0);
    assert.equal((await pool.query('SELECT * FROM '+q+'.guild_founding_profiles')).rowCount,3);
    await assert.rejects(read(d),/NOT_FOUND/);
    await pool.query('ALTER TABLE '+q+'.command_receipts DROP CONSTRAINT fixture_reject_receipt');
    const fourth=await create(d,'broken');
    assert.deepEqual(await read(d),fourth);
    for(const [table,count] of [['guilds',4],['guild_founding_profiles',4],['command_receipts',4],['members',0],['economy_ledger',0],['board_slots',0]] as const) {
      assert.equal((await pool.query('SELECT * FROM '+q+'.'+table)).rowCount,count);
    }
  });
});

test('DEV-011 isolated API injection exposes safe founding DTO and rejects invalid sessions and names', async () => {
  await withSchema(async (pool,schema,q) => {
    await runMigrations(pool,await loadMigrations(),schema);
    const catalog=await loadCatalog();
    const account=randomUUID();
    await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
    await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['test-issuer','http-fixture',account]);
    const verifier=createTestVerifier(new Map([['fixture',{issuer:'test-issuer',subject:'http-fixture',revoked:false,expiresAt:Date.now()+600000}]]),'test');
    const app=createApi();
    // Injection only: no route or test verifier is wired into the runtime server.
    app.post('/fixture-only/guild',async(request,reply)=>{
      try {
        const principal=await resolvePrincipal(verifier,accountLookup(pool,schema),request.headers.authorization);
        return reply.code(200).send(await createGuild(pool,principal,catalog,request.body,schema));
      } catch(error) {
        const failure=commandErrorResponse(error,request.id);
        return reply.code(failure.status).send(failure.body);
      }
    });
    try {
      const body={client_request_id:'create',payload:{name:'GoodName',banner:{color:'red',pattern:'divided'}}};
      const missing=await app.inject({method:'POST',url:'/fixture-only/guild',payload:body});
      assert.equal(missing.statusCode,401);
      const invalid=await app.inject({method:'POST',url:'/fixture-only/guild',headers:{authorization:'fixture'},payload:{...body,payload:{...body.payload,name:'Bad Name'}}});
      assert.equal(invalid.statusCode,400);
      assert.equal(invalid.json().error.code,'INVALID_GUILD_NAME');
      const valid=await app.inject({method:'POST',url:'/fixture-only/guild',headers:{authorization:'fixture'},payload:body});
      assert.equal(valid.statusCode,200);
      assert.equal(valid.json().name,'GoodName');
      assert.equal(valid.json().member_capacity,2);
      assert.equal(Object.hasOwn(valid.json(),'owner_account_id'),false);
      const retry=await app.inject({method:'POST',url:'/fixture-only/guild',headers:{authorization:'fixture'},payload:body});
      assert.deepEqual(retry.json(),valid.json());
      const duplicate=await app.inject({method:'POST',url:'/fixture-only/guild',headers:{authorization:'fixture'},payload:{...body,client_request_id:'new'}});
      assert.equal(duplicate.statusCode,409);
      assert.equal(duplicate.json().error.code,'GUILD_EXISTS');
    } finally { await app.close(); }
  });
});

test('DEV-012 migration 0007 preserves version-6 data and registration rejects changed same release',async()=>{
  await withSchema(async(pool,schema,q)=>{
    const sources=await loadMigrations();
    await runMigrations(pool,sources.slice(0,6),schema);
    const old=await insertGuild(pool,q);
    const before=await findOwnedGuild(pool,old.account,old.guild,schema);
    const oldHistory=await history(pool,q);
    await assert.rejects(runMigrations(pool,[...sources.slice(0,6),{...sources[6]!,sql:sources[6]!.sql+'\nSELECT * FROM missing_table;'}],schema),{code:'42P01'});
    assert.deepEqual(await history(pool,q),oldHistory);
    assert.equal(await runMigrations(pool,sources,schema),1);
    assert.equal(await runMigrations(pool,sources,schema),0);
    assert.deepEqual(await findOwnedGuild(pool,old.account,old.guild,schema),before);
    const c=await loadCatalog();
    await Promise.all([registerCatalog(pool,c,schema),registerCatalog(pool,c,schema)]);
    assert.equal((await pool.query('SELECT * FROM '+q+'.content_definitions')).rowCount,c.manifest.definitions.length);
    const changed=structuredClone(c);changed.balance.recruitment.standardPriceGold=31;
    await assert.rejects(registerCatalog(pool,changed,schema),/catalog not registered or version mismatch/);
    const differentRelease=structuredClone(c);differentRelease.manifest.releaseId='test-release-conflict';
    differentRelease.definitions.classes[0]!.profile.attributes[0]!.typical=8;
    await assert.rejects(registerCatalog(pool,differentRelease,schema),/immutable content definition mismatch/);
    assert.equal((await pool.query('SELECT * FROM '+q+'.content_releases')).rowCount,1);
  });
});

test('DEV-012 stable pool, first free, paid hire, stale quote, isolation, slot race and rollback',async()=>{
  await withSchema(async(pool,schema,q)=>{
    await runMigrations(pool,await loadMigrations(),schema);
    const catalog=await loadCatalog();await registerCatalog(pool,catalog,schema);
    async function owner(label:string){
      const account=randomUUID();
      await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
      await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['test-issuer',label,account]);
      const verifier=createTestVerifier(new Map([['token',{issuer:'test-issuer',subject:label,expiresAt:Date.now()+600000,revoked:false}]]),'test');
      const p=await resolvePrincipal(verifier,accountLookup(pool,schema),'token');
      const p2=await resolvePrincipal(verifier,accountLookup(pool,schema),'token');
      const guild=await createGuild(pool,p,catalog,{client_request_id:'create',payload:{name:'IronGuard',banner:{color:'red',pattern:'solid'}}},schema);
      return {p,p2,guild:guild.id};
    }
    const a=await owner('alice'),b=await owner('bob');
    const anchor=(await pool.query<{created_at:Date}>('SELECT created_at FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0]!.created_at;
    // Use a trusted injected fixture clock, advanced across exact boundaries.
    const clock=createTestClock(new Date(anchor.getTime()+1000),'test');
    let draws=0;
    // Select the center-total tuple (index found from the approved ordered feasible set).
    let seq=0;
    const random={next:()=>{draws++;const i=seq++;return i%3===2?(i===2?0.99:0.5):0;}};
    const services={clock:clock.clock,random};
    const read=(x:typeof a,p=x.p)=>readRecruitment(pool,p,x.guild,catalog,services,schema);
    const hire=(x:typeof a,id:string,key:string,price:string,p=x.p)=>hireCandidate(pool,p,x.guild,id,catalog,{client_request_id:key,payload:{expected_price:price}},services,schema);
    const [first,again]=await Promise.all([read(a),read(a,a.p2)]);
    assert.deepEqual(again,first);assert.equal(draws,9);
    assert.equal(first.candidates.length,3);assert.ok(first.candidates.every(x=>x.price==='0'));
    assert.equal(first.member_count,0);assert.equal(first.gold_balance,'0');assert.equal(first.member_capacity,2);
    assert.equal(new Set(first.candidates.map(c=>c.name)).size,3);
    await assert.rejects(readRecruitment(pool,b.p,a.guild,catalog,services,schema),/NOT_FOUND/);
    await assert.rejects(readRecruitment(pool,{accountId:randomUUID()},a.guild,catalog,services,schema),/UNAUTHENTICATED/);
    const top=first.candidates[0]!;
    assert.equal(top.attributes.reduce((n,x)=>n+Number(x.value),0),22);
    await assert.rejects(hire(b,top.id,'foreign','0'),/NOT_FOUND/);
    const firstResult=await hire(a,top.id,'free','0');
    assert.equal(firstResult.paid_gold,'0');assert.equal(firstResult.gold_balance,'0');assert.equal(firstResult.member_count,1);
    assert.equal(firstResult.level,'1');assert.equal(firstResult.xp,'0');assert.deepEqual(firstResult.attributes,top.attributes);
    assert.equal(firstResult.class_id,top.class_id);
    assert.deepEqual(await hire(a,top.id,'free','0',a.p2),firstResult);
    await assert.rejects(hire(a,top.id,'free','1'),/RECEIPT_CONFLICT/);
    await assert.rejects(hire(a,top.id,'duplicate','0'),/CANDIDATE_UNAVAILABLE/);
    const left=await read(a);
    assert.equal(left.pool_id,first.pool_id);assert.equal(left.candidates.length,2);
    const [x,y]=left.candidates;assert.ok(x&&y);
    assert.equal(x.price,'30');assert.equal(y.price,'30');
    await assert.rejects(hire(a,x.id,'stale-free','0'),/PRICE_CHANGED/);
    await assert.rejects(hire(a,x.id,'no-funds','30'),/INSUFFICIENT_GOLD/);
    await applyGoldMovement(pool,a.guild,{amount:29n,causeType:'fixture',causeId:randomUUID(),grantKey:'fixture-credit1'},schema);
    await assert.rejects(hire(a,x.id,'29','30'),/INSUFFICIENT_GOLD/);
    await applyGoldMovement(pool,a.guild,{amount:1n,causeType:'fixture',causeId:randomUUID(),grantKey:'fixture-credit2'},schema);
    // A receipt write failure occurs after member/attr/ledger/balance/candidate writes.
    await pool.query('ALTER TABLE '+q+".command_receipts ADD CONSTRAINT fixture_reject_receipt CHECK (client_request_id <> 'broken')");
    await assert.rejects(hire(a,x.id,'broken','30'),{code:'23514'});
    assert.equal((await read(a)).gold_balance,'30');assert.equal((await read(a)).member_count,1);
    assert.deepEqual((await read(a)).candidates,left.candidates);
    assert.equal((await pool.query('SELECT * FROM '+q+'.economy_ledger WHERE guild_id=$1 AND amount<0',[a.guild])).rowCount,0);
    assert.equal((await pool.query('SELECT * FROM '+q+'.member_attributes WHERE guild_id=$1',[a.guild])).rowCount,3);
    await pool.query('ALTER TABLE '+q+'.command_receipts DROP CONSTRAINT fixture_reject_receipt');
    const race=await Promise.allSettled([hire(a,x.id,'broken','30'),hire(a,y.id,'race','30',a.p2)]);
    assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
    const rejected=race.find(r=>r.status==='rejected');assert.ok(rejected&&rejected.status==='rejected');assert.match(String(rejected.reason),/GUILD_FULL/);
    const full=await read(a);assert.equal(full.gold_balance,'0');assert.equal(full.member_count,2);assert.equal(full.candidates.length,1);
    await applyGoldMovement(pool,a.guild,{amount:100n,causeType:'fixture',causeId:randomUUID(),grantKey:'fixture-credit3'},schema);
    await assert.rejects(hire(a,full.candidates[0]!.id,'full','30'),/GUILD_FULL/);
    assert.equal((await pool.query('SELECT sum(amount)::text AS total FROM '+q+'.economy_ledger WHERE guild_id=$1',[a.guild])).rows[0]?.total,'100');
    assert.equal((await read(a)).gold_balance,'100');
    await assert.rejects(pool.query('UPDATE '+q+'.recruitment_candidates SET name=$2 WHERE id=$1',[top.id,'Changed']),{code:'55000'});
    await assert.rejects(pool.query('UPDATE '+q+'.recruitment_candidates SET hired_member_id=NULL WHERE id=$1',[top.id]),{code:'55000'});
    await assert.rejects(pool.query('DELETE FROM '+q+'.recruitment_pools WHERE id=$1',[first.pool_id]),{code:'55000'});
    // One millisecond before, exactly at, and several unseen epochs later.
    clock.advanceBy(21600000-1001);
    assert.equal((await read(a)).pool_id,first.pool_id);
    clock.advanceBy(1);
    const rotated=await read(a);assert.notEqual(rotated.pool_id,first.pool_id);assert.equal(rotated.candidates.length,3);
    assert.ok(rotated.candidates.every(c=>c.price==='30'&&!first.candidates.some(old=>old.id===c.id)));
    await assert.rejects(hire(a,full.candidates[0]!.id,'expired','30'),/CANDIDATE_UNAVAILABLE/);
    assert.deepEqual(await hire(a,top.id,'free','0'),firstResult);
    clock.advanceBy(3*86400000);
    const offline=await read(a);assert.notEqual(offline.pool_id,rotated.pool_id);
    assert.equal((await pool.query('SELECT * FROM '+q+'.recruitment_pools WHERE guild_id=$1',[a.guild])).rowCount,3);
    const other=await read(b);
    assert.equal(other.member_count,0);assert.ok(other.candidates.every(c=>c.price==='0'));
    const freeRace=await Promise.allSettled([hire(b,other.candidates[0]!.id,'free-a','0'),hire(b,other.candidates[1]!.id,'free-b','0',b.p2)]);
    assert.equal(freeRace.filter(r=>r.status==='fulfilled').length,1);
    const freeRejected=freeRace.find(r=>r.status==='rejected');assert.ok(freeRejected&&freeRejected.status==='rejected');assert.match(String(freeRejected.reason),/PRICE_CHANGED/);
    // Synthetic dismissal state only; no dismissal use case shipped. Never reset first-free.
    await pool.query('UPDATE '+q+'.members SET dismissed_at=created_at WHERE guild_id=$1',[b.guild]);
    const history=await read(b);assert.equal(history.member_count,0);assert.ok(history.candidates.every(x=>x.price==='30'));
  });
});

test('DEV-012 synthetic second class can be registered and recruited without changing rule code',async()=>{
  await withSchema(async(pool,schema,q)=>{
    await runMigrations(pool,await loadMigrations(),schema);
    const c=await loadCatalog(), extra=structuredClone(c.definitions.classes[0]!);
    c.manifest.releaseId='synthetic-recruitment';
    extra.id='class.synthetic';extra.labelKey='class.synthetic.label';
    c.en.texts[extra.labelKey]='Synthetic';
    c.definitions.classes.push(extra);c.manifest.definitions.push({kind:'class',id:extra.id,version:extra.version});
    await registerCatalog(pool,c,schema);
    const account=randomUUID();
    await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
    await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['test-issuer','synthetic',account]);
    const verifier=createTestVerifier(new Map([['token',{issuer:'test-issuer',subject:'synthetic',expiresAt:Date.now()+600000,revoked:false}]]),'test');
    const p=await resolvePrincipal(verifier,accountLookup(pool,schema),'token');
    const guild=await createGuild(pool,p,c,{client_request_id:'create',payload:{name:'Synthetic',banner:{color:'red',pattern:'solid'}}},schema);
    const now=new Date(Date.now()+1000), services={clock:{now:()=>now},random:{next:()=>0.99}};
    const list=await readRecruitment(pool,p,guild.id,c,services,schema);
    assert.ok(list.candidates.every(x=>x.class_id===extra.id));
    const candidate=list.candidates[0]!;
    const hired=await hireCandidate(pool,p,guild.id,candidate.id,c,{client_request_id:'hire',payload:{expected_price:'0'}},services,schema);
    assert.equal(hired.class_id,extra.id);
    assert.deepEqual(hired.attributes,candidate.attributes);
    assert.equal((await pool.query('SELECT class_definition_id FROM '+q+'.members WHERE id=$1',[hired.member_id])).rows[0]?.class_definition_id,extra.id);
  });
});

test('DEV-013 HTTP verified founding, roster and recruitment; two isolated accounts and safe errors',async()=>{
  await withSchema(async(pool,schema,q)=>{
    await runMigrations(pool,await loadMigrations(),schema);
    const catalog=await loadCatalog();
    await registerCatalog(pool,catalog,schema);
    const accounts=[randomUUID(),randomUUID()];
    for(const [i,id] of accounts.entries()){
      await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[id]);
      await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['dev013-fixture',String(i),id]);
    }
    const verifier=createTestVerifier(new Map(accounts.map((_,i)=>[String(i),{issuer:'dev013-fixture',subject:String(i),expiresAt:Date.now()+600000,revoked:false}])));
    let token:string|undefined;
    // Injection-only server-side fixture selection; no identity from HTTP.
    const api=createApi(false,{pool,catalog,schema,principal:()=>resolvePrincipal(verifier,accountLookup(pool,schema),token)});
    const founding=(name:string)=>({client_request_id:'create',payload:{name,banner:{color:'blue',pattern:'solid'}}});
    try{
      assert.equal((await api.inject({method:'GET',url:'/api/guild'})).statusCode,401);
      token='0';
      const absent=await api.inject({method:'GET',url:'/api/guild'});
      assert.equal(absent.statusCode,404);
      assert.equal(absent.json().error.code,'NOT_FOUND');
      assert.equal((await api.inject({method:'POST',url:'/api/guild',payload:founding('Å-')})).statusCode,400);
      const made=await api.inject({method:'POST',url:'/api/guild',payload:founding('Ironwood')});
      assert.equal(made.statusCode,200);
      const a=made.json();
      assert.equal(a.gold_balance,'0');assert.equal(a.member_count,0);
      assert.equal(made.headers['cache-control'],'no-store');
      assert.deepEqual((await api.inject({method:'POST',url:'/api/guild',payload:founding('Ironwood')})).json(),a);
      const base='/api/guild/'+a.id;
      const rec=await api.inject({method:'GET',url:base+'/recruitment'});
      assert.equal(rec.statusCode,200);
      const candidates=rec.json().candidates;
      assert.equal(candidates.length,3); assert.ok(candidates.every((c:{price:string;class_label:string})=>c.price==='0'&&c.class_label==='Knight'));
      const candidate=candidates[0];
      const hirePath=base+'/recruitment/'+candidate.id+'/hire';
      const hire={client_request_id:'hire',payload:{expected_price:'0'}};
      const forged=await api.inject({method:'POST',url:hirePath,payload:{...hire,payload:{expected_price:'0',strength:999}}});
      assert.equal(forged.statusCode,400);
      const hired=await api.inject({method:'POST',url:hirePath,payload:hire});
      assert.equal(hired.statusCode,200);
      assert.deepEqual((await api.inject({method:'POST',url:hirePath,payload:hire})).json(),hired.json());
      const roster=await api.inject({method:'GET',url:base+'/members'});
      assert.equal(roster.statusCode,200);
      assert.equal(roster.json().guild.member_count,1);
      const member=roster.json().members[0];
      assert.equal(member.name,candidate.name);assert.equal(member.class_label,candidate.class_label);
      assert.deepEqual(member.attributes,candidate.attributes);
      const remaining=(await api.inject({method:'GET',url:base+'/recruitment'})).json().candidates;
      assert.equal(remaining.length,2);
      const paid=remaining[0];
      const noGold=await api.inject({method:'POST',url:base+'/recruitment/'+paid.id+'/hire',payload:{client_request_id:'paid',payload:{expected_price:paid.price}}});
      assert.equal(noGold.statusCode,409);assert.equal(noGold.json().error.code,'INSUFFICIENT_GOLD');
      token='1';
      const b=await api.inject({method:'POST',url:'/api/guild',payload:founding('Ironwood')});
      assert.equal(b.statusCode,200);assert.notEqual(b.json().id,a.id);
      for(const path of [base+'/members',base+'/recruitment']){
        const denied=await api.inject({method:'GET',url:path});
        assert.equal(denied.statusCode,404);assert.equal(denied.json().error.code,'NOT_FOUND');
      }
      assert.equal((await api.inject({method:'POST',url:hirePath,payload:hire})).statusCode,404);
      assert.equal((await api.inject({method:'GET',url:'/api/guild/'+b.json().id+'/members'})).json().members.length,0);
      token='0';
      assert.equal((await api.inject({method:'GET',url:'/api/guild'})).json().id,a.id);
    }finally{await api.close();}
  });
});

test('DEV-014 Q1: blank DB, two founded and recruited guilds, separate sessions, all current routes reject unverified identity and forged commands',async()=>{
  await withSchema(async(pool,schema,q)=>{
    const migrations=await loadMigrations();
    assert.equal(migrations.length,7);
    assert.equal(await runMigrations(pool,migrations,schema),7);
    assert.equal(await runMigrations(pool,migrations,schema),0);
    assert.equal((await history(pool,q)).length,7);
    const catalog=await loadCatalog();
    await registerCatalog(pool,catalog,schema);
    const accounts=[randomUUID(),randomUUID()];
    const issuer='dev014-fixture';
    for(const [i,id] of accounts.entries()){
      await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[id]);
      await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',[issuer,String(i),id]);
    }
    const session=(subject:string,expiresAt=Date.now()+600000,revoked=false)=>({issuer,subject,expiresAt,revoked});
    const verifier=createTestVerifier(new Map([
      ['a',session('0')],['a-return',session('0')],['b',session('1')],['b-return',session('1')],
      ['expired',session('0',Date.now()-1)],['revoked',session('1',Date.now()+600000,true)],['unmapped',session('2')]
    ]));
    let token:string|undefined;
    const api=createApi(false,{pool,catalog,schema,principal:()=>resolvePrincipal(verifier,accountLookup(pool,schema),token)});
    type Req={method:'GET'|'POST';url:string;payload?:Record<string,unknown>};
    const get=(url:string):Req=>({method:'GET',url});
    const post=(url:string,payload:Record<string,unknown>):Req=>({method:'POST',url,payload});
    async function check(req:Req,status:number,code?:string){
      const response=await api.inject(req);
      assert.equal(response.statusCode,status,req.method+' '+req.url+' '+response.body);
      assert.equal(response.headers['cache-control'],'no-store');
      if(code){
        const body=response.json();
        assert.equal(body.error.code,code);
        assert.equal(body.error.messageKey,'error.'+code.toLowerCase());
        assert.ok(body.error.requestId);
        assert.deepEqual(Object.keys(body),['error']);
      }
      for(const account of accounts)assert.ok(!response.body.includes(account),'Private account ID leaked');
      return response;
    }
    const founding=(name:string,color:string,pattern:string)=>({client_request_id:'create',payload:{name,banner:{color,pattern}}});
    const hire=(price:string,client_request_id='hire')=>({client_request_id,payload:{expected_price:price}});
    const tables=['guilds','guild_founding_profiles','members','member_attributes','economy_ledger','recruitment_pools','recruitment_candidates','recruitment_candidate_attributes','command_receipts'];
    async function snapshot(){
      const state:Record<string,unknown>={};
      for(const table of tables){
        state[table]=(await pool.query('SELECT to_jsonb(t) AS row FROM '+q+'.'+table+' t ORDER BY to_jsonb(t)::text')).rows;
      }
      return state;
    }
    try{
      const empty=await snapshot();
      token='a';
      await check(get('/api/guild'),404,'NOT_FOUND');
      await check(post('/api/guild',founding('Å-','red','solid')),400,'INVALID_GUILD_NAME');
      await check(post('/api/guild',founding('Ironwood','invalid','solid')),400,'INVALID_BANNER');
      await check(post('/api/guild',{client_request_id:'forged',payload:{name:'Ironwood',banner:{color:'red',pattern:'solid'},gold_balance:'999',owner_account_id:accounts[1]}}),400,'INVALID_REQUEST');
      assert.deepEqual(await snapshot(),empty,'Invalid founding changed persisted state');

      const founded=[];
      for(const [i,key] of ['a','b'].entries()){
        token=key;
        const payload=i===0?founding('Ironwood','red','striped'):founding('Silveroak','blue','divided');
        const guild=(await check(post('/api/guild',payload),200)).json<GuildView>();
        assert.equal(guild.name,payload.payload.name);
        assert.deepEqual(guild.banner,payload.payload.banner);
        assert.equal(guild.start_region_id,'region.grasslands');
        assert.equal(guild.level,'1');assert.equal(guild.xp,'0');assert.equal(guild.gold_balance,'0');
        assert.equal(guild.member_count,0);assert.equal(guild.member_capacity,2);
        const base='/api/guild/'+guild.id;
        const offers=(await check(get(base+'/recruitment'),200)).json<RecruitView>();
        assert.equal(offers.candidates.length,3);assert.ok(offers.candidates.every(x=>x.price==='0'));
        assert.equal((await check(get(base+'/members'),200)).json<RosterView>().members.length,0);
        const second=(await check(get(base+'/recruitment'),200)).json<RecruitView>();
        assert.equal(second.pool_id,offers.pool_id);assert.deepEqual(second.candidates,offers.candidates);
        const candidate=offers.candidates.reduce((a,b)=>a.attributes.reduce((n,x)=>n+Number(x.value),0)>=b.attributes.reduce((n,x)=>n+Number(x.value),0)?a:b);
        const hirePath=base+'/recruitment/'+candidate.id+'/hire';
        const result=(await check(post(hirePath,hire('0')),200)).json<HireResult>();
        assert.equal(result.paid_gold,'0');assert.equal(result.gold_balance,'0');assert.equal(result.member_count,1);
        assert.equal(result.name,candidate.name);assert.equal(result.class_id,candidate.class_id);
        assert.equal(result.level,'1');assert.equal(result.xp,'0');
        assert.deepEqual(result.attributes,candidate.attributes.map(({id,value,version})=>({id,value,version})));
        token=key+'-return';
        const own=(await check(get('/api/guild'),200)).json<GuildView>();
        assert.equal(own.id,guild.id);assert.equal(own.member_count,1);assert.equal(own.gold_balance,'0');
        assert.equal(own.level,'1');assert.equal(own.xp,'0');assert.deepEqual(own.banner,guild.banner);
        const roster=(await check(get(base+'/members'),200)).json<RosterView>();
        assert.deepEqual(roster.guild,own);assert.equal(roster.members.length,1);
        assert.equal(roster.members[0]?.id,result.member_id);assert.equal(roster.members[0]?.name,candidate.name);
        assert.deepEqual(roster.members[0]?.attributes,candidate.attributes);
        assert.deepEqual((await check(post(hirePath,hire('0')),200)).json(),result);
        assert.deepEqual((await check(post('/api/guild',payload),200)).json(),guild);
        const remaining=(await check(get(base+'/recruitment'),200)).json<RecruitView>();
        assert.equal(remaining.pool_id,offers.pool_id);assert.equal(remaining.candidates.length,2);
        for(const c of remaining.candidates){
          const sum=c.attributes.reduce((n,x)=>n+Number(x.value),0);
          assert.equal(c.price,String(Math.floor((30*(100+(sum-20)*5)+50)/100)));
          assert.notEqual(c.id,candidate.id);
        }
        founded.push({guild,base,hirePath,result,remaining});
      }
      const [a,b]=founded;assert.ok(a&&b);
      assert.notEqual(a.guild.id,b.guild.id);assert.notEqual(a.result.member_id,b.result.member_id);
      assert.notEqual(a.remaining.pool_id,b.remaining.pool_id);
      assert.equal((await pool.query('SELECT * FROM '+q+'.economy_ledger')).rowCount,0);
      assert.equal((await pool.query('SELECT * FROM '+q+'.members')).rowCount,2);
      assert.equal((await pool.query('SELECT * FROM '+q+'.member_attributes')).rowCount,6);
      assert.equal((await pool.query('SELECT * FROM '+q+'.command_receipts')).rowCount,4);
      const before=await snapshot();
      const offer=a.remaining.candidates[0]!,other=b.remaining.candidates[0]!;
      const currentPath=a.base+'/recruitment/'+offer.id+'/hire';
      const endpoints=[get('/api/guild'),post('/api/guild',founding('Unauthorized','red','solid')),get(a.base+'/members'),get(a.base+'/recruitment'),post(currentPath,hire(offer.price,'bad-session'))];
      for(const bad of [undefined,'unknown','expired','revoked','unmapped']){
        token=bad;
        for(const endpoint of endpoints)await check(endpoint,401,'UNAUTHENTICATED');
      }
      token='b-return';
      await check(get(a.base+'/members'),404,'NOT_FOUND');
      await check(get(a.base+'/recruitment'),404,'NOT_FOUND');
      await check(post(currentPath,hire(offer.price,'foreign')),404,'NOT_FOUND');
      token='a-return';
      await check(post(a.base+'/recruitment/'+other.id+'/hire',hire(other.price,'foreign-child')),404,'NOT_FOUND');
      await check(get('/api/guild/'+randomUUID()+'/members'),404,'NOT_FOUND');
      await check(get('/api/guild/not-a-uuid/recruitment'),400,'INVALID_REQUEST');
      await check(post(currentPath,{client_request_id:'forged',payload:{expected_price:offer.price,xp:999,seed:1}}),400,'INVALID_REQUEST');
      await check(post(currentPath,hire('-1','negative')),400,'INVALID_REQUEST');
      await check(post(currentPath,hire('0','stale-free')),409,'PRICE_CHANGED');
      await check(post(currentPath,hire(offer.price,'insufficient')),409,'INSUFFICIENT_GOLD');
      await check(post(a.hirePath,hire('0','duplicate')),409,'CANDIDATE_UNAVAILABLE');
      await check(post(a.hirePath,hire('1')),409,'RECEIPT_CONFLICT');
      assert.deepEqual(await snapshot(),before,'Rejected requests changed persisted state');
      // The ordinary API composition exposes health only, even when called with fixture data.
      const ordinary=createApi();
      try{
        assert.equal((await ordinary.inject({method:'GET',url:'/api/health'})).statusCode,200);
        for(const endpoint of endpoints)assert.equal((await ordinary.inject(endpoint)).statusCode,404);
      }finally{await ordinary.close();}
    }finally{await api.close();}
  });
});
