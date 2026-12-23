import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import Fastify from 'fastify';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import type pg from 'pg';
import {createTestPool} from '../../packages/persistence/src/connection.js';
import {loadMigrations,migrationSchema,runMigrations} from '../../packages/persistence/src/migrations.js';
import {loadCatalog} from '../../packages/content-schema/src/load.js';
import {registerCatalog} from '../../packages/persistence/src/catalog-registry.js';
import {createTestClock} from '../../packages/test-support/src/fixtures.js';
import {createTestVerifier} from '../../packages/test-support/src/test-auth.js';
import {resolvePrincipal} from '../../packages/application/src/principal.js';
import {accountLookup} from '../../packages/persistence/src/authorized-guild.js';
import {executeCommand,type CommandDefinition} from '../../packages/persistence/src/command-receipts.js';
import {exactFields} from '../../packages/contracts/src/command.js';
import {withGuildActivityTransaction,withLockedActivityScope,claimNextGuildEvent,processGuildEvent,type EventInput,type EventRecord,type Reservation,type GuildActivityScope} from '../../packages/persistence/src/activities.js';

import {catchUpGuild,findDueGuilds,runWorkerPass,gameEventHandlers,createGameEventHandlers,assertGuildSynced,type EventHandlers,type EventHandler} from '../../packages/persistence/src/event-runner.js';
import {fillStarterBoard,getAvailableStarterOffer,readStarterBoard,takeStarterOffer} from '../../packages/persistence/src/mission-board.js';
import {previewMission,startMission} from '../../packages/persistence/src/missions.js';
import {serverMissionDraw} from '../../packages/persistence/src/mission-events.js';
import {startTraining} from '../../packages/persistence/src/training.js';
import {registerGameRoutes} from '../../apps/api/src/game-routes.js';

async function fixture(fn:(pool:pg.Pool,schema:string,q:string)=>Promise<void>){
  const pool=createTestPool(process.env.TEST_DATABASE_URL),schema='guildmaster_test_'+randomUUID().replaceAll('-',''),q=migrationSchema(schema);
  let owned=false;
  try{
    assert.equal((await pool.query('SELECT current_database() AS name')).rows[0]?.name,'guildmaster_test');
    assert.equal((await pool.query('SELECT 1 FROM pg_namespace WHERE nspname=$1',[schema])).rowCount,0);
    owned=true;await runMigrations(pool,await loadMigrations(),schema);
    await registerCatalog(pool,await loadCatalog(),schema);
    await fn(pool,schema,q);
  }finally{try{if(owned)await pool.query('DROP SCHEMA IF EXISTS '+q+' CASCADE');}finally{await pool.end();}}
}
async function owner(pool:pg.Pool,q:string,schema:string,label:string){
  const catalog=await loadCatalog(),def=catalog.definitions.classes[0]!,account=randomUUID(),guild=randomUUID();
  await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
  await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['dev015-fixture',label,account]);
  await pool.query('INSERT INTO '+q+'.guilds(id,owner_account_id,save_schema_version,revision) VALUES ($1,$2,1,0)',[guild,account]);
  const members=[randomUUID(),randomUUID(),randomUUID()];
  for(const [i,id] of members.entries()){
    await pool.query('INSERT INTO '+q+'.members(id,guild_id,class_definition_id,class_definition_version,name,level,xp) VALUES ($1,$2,$3,$4,$5,1,0)',[id,guild,def.id,def.version,label+i]);
  }
  await pool.query('UPDATE '+q+'.members SET dismissed_at=created_at WHERE guild_id=$1 AND id=$2',[guild,members[2]]);
  const verifier=createTestVerifier(new Map([['token',{issuer:'dev015-fixture',subject:label,expiresAt:Date.now()+600000,revoked:false}]]));
  return {guild,members,principal:await resolvePrincipal(verifier,accountLookup(pool,schema),'token')};
}
function input(memberId:string,durationSeconds=10):Reservation{
  return {memberId,kind:'training',sourceRunId:null,durationSeconds,priority:1,snapshot:{fixture:'reservation'}};
}
function claimed(result:Awaited<ReturnType<typeof claimNextGuildEvent>>):EventRecord{
  assert.equal(result.status,'claimed');
  if(result.status!=='claimed')throw new Error('Expected claimed event');
  return result.event;
}
async function gameState(pool:pg.Pool,q:string,guild:string){
  const data:Record<string,unknown>={};
  for(const table of ['activities','scheduled_events','command_receipts']){
    data[table]=(await pool.query('SELECT to_jsonb(t) AS row FROM '+q+'.'+table+' t WHERE guild_id=$1 ORDER BY to_jsonb(t)::text',[guild])).rows;
  }
  data.guild=(await pool.query('SELECT revision::text,gold_balance::text,xp::text FROM '+q+'.guilds WHERE id=$1',[guild])).rows;
  return data;
}

test('DEV-015 reservation: verified receipt race, transaction faults, independent guilds, cancellation and pending decision block',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),b=await owner(pool,q,schema,'B');
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const run=<T>(g:string,fn:(scope:GuildActivityScope)=>Promise<T>)=>withGuildActivityTransaction(pool,g,fn,clock,schema);
    const command=(member:string):CommandDefinition=>({
      type:'fixture.activity.reserve',scope:{kind:'guild',guildId:a.guild},target:member,
      validatePayload(raw){exactFields(raw,[]);return {};},
      mutate(client,scopeId){return withLockedActivityScope(client,scopeId,async scope=>{
        const activity=await scope.reserveTimedActivity(input(member));
        return {activity_id:activity.id,due_at:activity.due_at!.toISOString()};
      },clock,schema);}
    });
    const send=(member:string,key:string)=>executeCommand(pool,a.principal,command(member),{client_request_id:key,payload:{}},schema);
    const member=a.members[0]!,second=a.members[1]!,dismissed=a.members[2]!,foreign=b.members[0]!;
    const results=await Promise.allSettled([send(member,'one'),send(member,'two')]);
    const good=results.findIndex(r=>r.status==='fulfilled'),bad=results.find(r=>r.status==='rejected');
    assert.ok(good>=0&&bad?.status==='rejected');assert.match(String(bad.reason),/MEMBER_BUSY/);
    const winner=results[good];assert.ok(winner?.status==='fulfilled');
    const a1=String(winner.value.activity_id);
    assert.deepEqual(await send(member,good===0?'one':'two'),winner.value);
    assert.equal((await pool.query('SELECT * FROM '+q+'.activities WHERE guild_id=$1',[a.guild])).rowCount,1);
    assert.equal((await pool.query('SELECT * FROM '+q+'.scheduled_events WHERE guild_id=$1',[a.guild])).rowCount,1);
    assert.equal((await pool.query('SELECT * FROM '+q+'.command_receipts WHERE guild_id=$1',[a.guild])).rowCount,1);
    assert.deepEqual(await run(a.guild,s=>s.memberAvailability(member)),{state:'training',dismissed:false});
    assert.deepEqual(await run(a.guild,s=>s.memberAvailability(dismissed)),{state:'available',dismissed:true});
    await assert.rejects(run(a.guild,s=>s.reserveTimedActivity(input(dismissed))),/MEMBER_UNAVAILABLE/);
    await assert.rejects(run(a.guild,s=>s.reserveTimedActivity(input(foreign))),/NOT_FOUND/);
    await assert.rejects(run(a.guild,s=>s.completeTimedActivity()),/ACTIVITY_INVALID_STATE/);
    // A held guild row must not serialize an unrelated guild.
    let release!:()=>void,entered!:()=>void;
    const held=new Promise<void>(r=>{release=r;}),ready=new Promise<void>(r=>{entered=r;});
    const lock=run(a.guild,async()=>{entered();await held;});
    await ready;
    try{
      const unrelated=await Promise.race([run(b.guild,s=>s.reserveTimedActivity(input(foreign,5))),delay(3000).then(()=>{throw new Error('Independent guild blocked');})]);
      assert.equal(unrelated.guild_id,b.guild);
    }finally{release();await lock;}
    const a2=await run(a.guild,s=>s.reserveTimedActivity(input(second,20)));
    assert.equal(a2.due_at?.toISOString(),'2030-01-01T00:00:20.000Z');
    await assert.rejects(run(b.guild,s=>s.cancelTraining(a1)),/NOT_FOUND/);
    const cancelled=await run(a.guild,s=>s.cancelTraining(a1));
    assert.equal(cancelled.status,'cancelled');assert.equal(cancelled.revision,'1');
    assert.equal((await run(a.guild,s=>s.memberAvailability(member))).state,'available');
    const before=await gameState(pool,q,a.guild);
    await pool.query('ALTER TABLE '+q+".scheduled_events ADD CONSTRAINT fixture_reject_due CHECK (kind <> 'activity.due') NOT VALID");
    await assert.rejects(run(a.guild,s=>s.reserveTimedActivity(input(member))),{code:'23514'});
    assert.deepEqual(await gameState(pool,q,a.guild),before);
    await pool.query('ALTER TABLE '+q+'.scheduled_events DROP CONSTRAINT fixture_reject_due');
    await pool.query('ALTER TABLE '+q+".command_receipts ADD CONSTRAINT fixture_reject_receipt CHECK (client_request_id <> 'broken') NOT VALID");
    await assert.rejects(send(member,'broken'),{code:'23514'});
    assert.deepEqual(await gameState(pool,q,a.guild),before);
    await pool.query('ALTER TABLE '+q+'.command_receipts DROP CONSTRAINT fixture_reject_receipt');
    assert.deepEqual(await claimNextGuildEvent(pool,a.guild,clock,1000,schema),{status:'idle'});
    t.advanceBy(10000);
    const stale=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
    assert.equal(stale.activity_id,a1);
    await processGuildEvent(pool,a.guild,stale.id,stale.claim_token!,async s=>{assert.equal(await s.completeTimedActivity(),'stale');},clock,schema);
    assert.equal((await run(a.guild,s=>s.memberAvailability(member))).state,'available');
    t.advanceBy(10000);
    await assert.rejects(run(a.guild,s=>s.cancelTraining(a2.id)),/ACTIVITY_DUE/);
    t.advanceBy(60000);
    const late=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
    assert.equal(late.activity_id,a2.id);
    await assert.rejects(processGuildEvent(pool,a.guild,late.id,late.claim_token!,async()=>{},clock,schema),/ACTIVITY_INVALID_STATE/);
    await processGuildEvent(pool,a.guild,late.id,late.claim_token!,async s=>{assert.equal(await s.completeTimedActivity(),'completed');},clock,schema);
    const finish=(await pool.query('SELECT status,finished_at,revision::text FROM '+q+'.activities WHERE id=$1',[a2.id])).rows[0];
    assert.equal(finish.status,'completed');assert.equal(finish.finished_at.toISOString(),'2030-01-01T00:00:20.000Z');assert.equal(finish.revision,'1');
    await assert.rejects(run(a.guild,s=>s.cancelTraining(a2.id)),/ACTIVITY_INVALID_STATE/);
    const retry=await send(member,'broken');assert.ok(retry.activity_id);
    await run(a.guild,s=>s.cancelTraining(String(retry.activity_id)));
    // Synthetic pending-decision history only: no game choice handler.
    const catalog=await loadCatalog(),mission=catalog.definitions.missions[0]!,offer=randomUUID(),missionRun=randomUUID(),activity=randomUUID(),now=clock.now();
    await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[a.guild]);
    await pool.query('INSERT INTO '+q+".mission_offers(id,guild_id,slot_no,template_id,template_version,content_release_id,snapshot,generated_at,status) VALUES ($1,$2,1,$3,$4,$5,'{}',$6,'taken')",[offer,a.guild,mission.id,mission.version,catalog.manifest.releaseId,now]);
    await pool.query('INSERT INTO '+q+".mission_runs(id,guild_id,offer_id,rules_version_id,snapshot,status,started_at) VALUES ($1,$2,$3,$4,'{}','awaiting_decision',$5)",[missionRun,a.guild,offer,catalog.manifest.rulesVersionId,now]);
    await pool.query('INSERT INTO '+q+".mission_participants(guild_id,run_id,member_id,snapshot) VALUES ($1,$2,$3,'{}')",[a.guild,missionRun,member]);
    await pool.query('INSERT INTO '+q+".activities(id,guild_id,member_id,source_run_id,kind,status,snapshot,started_at,revision) VALUES ($1,$2,$3,$4,'mission','awaiting_decision','{}',$5,0)",[activity,a.guild,member,missionRun,now]);
    assert.deepEqual(await run(a.guild,s=>s.memberAvailability(member)),{state:'awaiting_decision',dismissed:false});
    await assert.rejects(run(a.guild,s=>s.reserveTimedActivity(input(member))),/MEMBER_BUSY/);
    await assert.rejects(run(a.guild,s=>s.cancelTraining(activity)),/ACTIVITY_INVALID_STATE/);
    assert.equal((await pool.query('SELECT * FROM '+q+'.economy_ledger')).rowCount,0);
  });
});

test('DEV-015 event queue: deterministic order, durable lease, retry after rollback, logical chained start and processed replay',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),b=await owner(pool,q,schema,'B');
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const run=<T>(g:string,fn:(scope:GuildActivityScope)=>Promise<T>)=>withGuildActivityTransaction(pool,g,fn,clock,schema);
    for(const g of [a.guild,b.guild])await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[g]);
    const original:EventInput={kind:'fixture.slot',target:{type:'slot',slot:1},dueAt:new Date(clock.now().getTime()+1000),priority:2,dedupKey:'early',payload:{a:1,b:2}};
    const first=await run(a.guild,s=>s.enqueue(original));
    const repeated=await run(a.guild,s=>s.enqueue({...original,payload:{b:2,a:1}}));
    assert.equal(repeated.id,first.id);
    await assert.rejects(run(a.guild,s=>s.enqueue({...original,payload:{a:2,b:2}})),/EVENT_CONFLICT/);
    assert.notEqual((await run(b.guild,s=>s.enqueue(original))).id,first.id);
    const sameDue=new Date(clock.now().getTime()+2000);
    const later=await run(a.guild,async s=>{
      const events:EventRecord[]=[];
      for(const [i,priority] of [2,1,1].entries()){
        events.push(await s.enqueue({...original,dueAt:sameDue,priority,dedupKey:'tie-'+i}));
      }
      return events;
    });
    assert.deepEqual(await claimNextGuildEvent(pool,a.guild,clock,1000,schema),{status:'idle'});
    await assert.rejects(claimNextGuildEvent(pool,a.guild,clock,0,schema),RangeError);
    t.advanceBy(1000);
    const races=await Promise.all([claimNextGuildEvent(pool,a.guild,clock,1000,schema),claimNextGuildEvent(pool,a.guild,clock,1000,schema)]);
    const initial=claimed(races.find(r=>r.status==='claimed')!);
    assert.equal(initial.id,first.id);assert.equal(initial.attempts,1);
    assert.equal(races.filter(r=>r.status==='blocked').length,1);
    const other=claimed(await claimNextGuildEvent(pool,b.guild,clock,1000,schema));
    assert.equal(other.guild_id,b.guild);
    let callbacks=0;
    const shouldNotRun=async()=>{callbacks++;};
    await assert.rejects(processGuildEvent(pool,a.guild,initial.id,randomUUID(),shouldNotRun,clock,schema),/EVENT_CLAIM_LOST/);
    t.advanceBy(999);
    assert.deepEqual(await claimNextGuildEvent(pool,a.guild,clock,1000,schema),{status:'blocked'});
    t.advanceBy(1);
    await assert.rejects(processGuildEvent(pool,a.guild,initial.id,initial.claim_token!,shouldNotRun,clock,schema),/EVENT_CLAIM_LOST/);
    const retry=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
    assert.equal(retry.id,initial.id);assert.equal(retry.attempts,2);assert.notEqual(retry.claim_token,initial.claim_token);
    const before=await gameState(pool,q,a.guild);
    await assert.rejects(processGuildEvent(pool,a.guild,retry.id,retry.claim_token!,async s=>{
      await s.reserveTimedActivity(input(a.members[0]!,5));
      throw new Error('fixture process crash');
    },clock,schema),/fixture process crash/);
    assert.deepEqual(await gameState(pool,q,a.guild),before);
    assert.deepEqual(await claimNextGuildEvent(pool,a.guild,clock,1000,schema),{status:'blocked'});
    t.advanceBy(20000);
    const reclaimed=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
    assert.equal(reclaimed.id,initial.id);assert.equal(reclaimed.attempts,3);
    await assert.rejects(processGuildEvent(pool,a.guild,reclaimed.id,retry.claim_token!,shouldNotRun,clock,schema),/EVENT_CLAIM_LOST/);
    assert.equal(callbacks,0);
    const handler=async(s:GuildActivityScope,e:Readonly<EventRecord>)=>{
      callbacks++;
      assert.equal(e.due_at.toISOString(),'2030-01-01T00:00:01.000Z');
      const activity=await s.reserveTimedActivity(input(a.members[0]!,5));
      assert.equal(activity.started_at.toISOString(),'2030-01-01T00:00:01.000Z');
      assert.equal(activity.due_at?.toISOString(),'2030-01-01T00:00:06.000Z');
    };
    const completed=await Promise.all([processGuildEvent(pool,a.guild,reclaimed.id,reclaimed.claim_token!,handler,clock,schema),processGuildEvent(pool,a.guild,reclaimed.id,reclaimed.claim_token!,handler,clock,schema)]);
    assert.deepEqual(completed.sort(),['already_processed','processed']);assert.equal(callbacks,1);
    const ordered=later.sort((x,y)=>x.priority-y.priority||(x.id<y.id?-1:x.id>y.id?1:0));
    for(const expected of ordered){
      const event=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
      assert.equal(event.id,expected.id);
      await processGuildEvent(pool,a.guild,event.id,event.claim_token!,async()=>{},clock,schema);
    }
    const chained=claimed(await claimNextGuildEvent(pool,a.guild,clock,1000,schema));
    assert.equal(chained.kind,'activity.due');
    await processGuildEvent(pool,a.guild,chained.id,chained.claim_token!,async s=>{assert.equal(await s.completeTimedActivity(),'completed');},clock,schema);
    assert.deepEqual(await claimNextGuildEvent(pool,a.guild,clock,1000,schema),{status:'idle'});
    assert.equal((await run(a.guild,s=>s.memberAvailability(a.members[0]!))).state,'available');
    const saved=(await pool.query('SELECT state,claim_token,lease_until,attempts,processed_at FROM '+q+'.scheduled_events WHERE id=$1',[initial.id])).rows[0];
    assert.equal(saved.state,'processed');assert.equal(saved.claim_token,null);assert.equal(saved.lease_until,null);assert.equal(saved.attempts,3);
    assert.equal(saved.processed_at.toISOString(),clock.now().toISOString());
    await assert.rejects(processGuildEvent(pool,b.guild,initial.id,initial.claim_token!,shouldNotRun,clock,schema),/NOT_FOUND/);
    assert.equal(callbacks,1);
  });
});

test('DEV-016 worker: bounded batches, deterministic dispatch, isolated failure, lease recovery and concurrent catch-up',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),b=await owner(pool,q,schema,'B');
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    for(const g of [a.guild,b.guild])await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[g]);
    const seed=async(g:string,kind:string,key:string,priority:number)=>withGuildActivityTransaction(pool,g,s=>s.enqueue({
      kind,target:{type:'slot',slot:1},dueAt:clock.now(),priority,dedupKey:key,payload:{}
    }),clock,schema);
    const poison=await seed(a.guild,'fixture.fail','poison',0),next=await seed(a.guild,'fixture.ok','next',1);
    const order: string[]=[];
    const bEvents:EventRecord[]=[];
    for(const p of [2,0,1])bEvents.push(await seed(b.guild,'fixture.ok','b'+p,p));
    const handlers:EventHandlers=new Map<string,EventHandler>([
      ['fixture.fail',async(s:GuildActivityScope)=>{await s.client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[s.guildId]);throw new Error('test failure');}],
      ['fixture.ok',async(s:GuildActivityScope,e:Readonly<EventRecord>)=>{order.push(e.id);await s.client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[s.guildId]);}]
    ]);
    assert.deepEqual(await findDueGuilds(pool,clock,schema),[poison,next,...bEvents].filter(e=>e.id===poison.id||e.priority===0&&e.guild_id===b.guild).sort((x,y)=>x.id<y.id?-1:1).map(e=>e.guild_id));
    assert.deepEqual(await catchUpGuild(pool,b.guild,handlers,clock,schema,1),{processed:1,status:'limit'});
    await assert.rejects(assertGuildSynced(pool,b.guild,clock,schema),/SYNCING/);
    const pass=await runWorkerPass(pool,handlers,clock,schema);
    assert.equal(pass.failed,1);assert.equal(pass.processed,2);
    assert.deepEqual(order,bEvents.sort((x,y)=>x.priority-y.priority).map(e=>e.id));
    assert.equal((await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0].revision,'0');
    assert.deepEqual(await findDueGuilds(pool,clock,schema),[]);
    assert.deepEqual(await catchUpGuild(pool,a.guild,handlers,clock,schema),{processed:0,status:'blocked'});
    t.advanceBy(30000);
    assert.deepEqual(await findDueGuilds(pool,clock,schema),[a.guild]);
    const good:EventHandlers=new Map<string,EventHandler>([['fixture.fail',async(_s:GuildActivityScope,e:Readonly<EventRecord>)=>{order.push(e.id);}],['fixture.ok',async(_s:GuildActivityScope,e:Readonly<EventRecord>)=>{order.push(e.id);}]]);
    const races=await Promise.all([catchUpGuild(pool,a.guild,good,clock,schema),catchUpGuild(pool,a.guild,good,clock,schema)]);
    assert.equal(races.reduce((n,r)=>n+r.processed,0),2);
    assert.deepEqual(order.slice(-2),[poison.id,next.id]);
    await assertGuildSynced(pool,a.guild,clock,schema);
    assert.equal((await pool.query('SELECT attempts FROM '+q+'.scheduled_events WHERE id=$1',[poison.id])).rows[0].attempts,2);
  });
});

test('DEV-016 API catches up only owned guild, refuses stale reads/new commands, preserves receipt replay',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),b=await owner(pool,q,schema,'B'),catalog=await loadCatalog();
    for(const [g,name] of [[a.guild,'AlphaGuild'],[b.guild,'BetaGuild']]){
      await pool.query('INSERT INTO '+q+".guild_founding_profiles(guild_id,name,banner_color,banner_pattern,start_region_id) VALUES ($1,$2,'blue','solid','region.grasslands')",[g,name]);
      await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[g]);
    }
    const now=new Date(Date.now()-1000);
    const fixtureEvent=(g:string,kind:string,key:string)=>withGuildActivityTransaction(pool,g,s=>s.enqueue({
      kind,target:{type:'slot',slot:1},dueAt:now,priority:0,dedupKey:key,payload:{}
    }),undefined,schema);
    const command:CommandDefinition={type:'fixture.cmd',scope:{kind:'guild',guildId:a.guild},target:null,
      validatePayload(raw){exactFields(raw,[]);return {};},async mutate(c,g){await c.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[g]);return {ok:true};}};
    const body=(key:string)=>({client_request_id:key,payload:{}});
    const old=await executeCommand(pool,a.principal,command,body('old'),schema);
    const remote=await fixtureEvent(b.guild,'fixture.ok','foreign'),owned=await fixtureEvent(a.guild,'fixture.ok','owned');
    const handlers=new Map([['fixture.ok',async(s:GuildActivityScope)=>{await s.client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[s.guildId]);}]]);
    const api=Fastify();
    registerGameRoutes(api,{pool,catalog,schema,principal:async()=>a.principal,events:handlers});
    try{
      const foreign=await api.inject({method:'GET',url:'/api/guild/'+b.guild+'/members'});
      assert.equal(foreign.statusCode,404);
      assert.equal((await pool.query('SELECT attempts FROM '+q+'.scheduled_events WHERE id=$1',[remote.id])).rows[0].attempts,0);
      const synced=await api.inject({method:'GET',url:'/api/guild'});
      assert.equal(synced.statusCode,200,synced.body);
      assert.equal((await pool.query('SELECT state FROM '+q+'.scheduled_events WHERE id=$1',[owned.id])).rows[0].state,'processed');
      const unsupported=await fixtureEvent(a.guild,'fixture.unknown','unknown');
      const revisions=await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild]);
      const receipts=await pool.query('SELECT count(*)::text AS count FROM '+q+'.command_receipts WHERE guild_id=$1',[a.guild]);
      for(const path of ['/api/guild','/api/guild/'+a.guild+'/members','/api/guild/'+a.guild+'/recruitment']){
        const r=await api.inject({method:'GET',url:path});
        assert.equal(r.statusCode,503,r.body);assert.equal(r.json().error.code,'SYNCING');
      }
      const hire=await api.inject({method:'POST',url:'/api/guild/'+a.guild+'/recruitment/'+randomUUID()+'/hire',payload:{client_request_id:'hire',payload:{expected_price:'0'}}});
      assert.equal(hire.statusCode,503,hire.body);assert.equal(hire.json().error.code,'SYNCING');
      await assert.rejects(executeCommand(pool,a.principal,command,body('new'),schema),/SYNCING/);
      assert.deepEqual(await executeCommand(pool,a.principal,command,body('old'),schema),old);
      assert.deepEqual((await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows,revisions.rows);
      assert.deepEqual((await pool.query('SELECT count(*)::text AS count FROM '+q+'.command_receipts WHERE guild_id=$1',[a.guild])).rows,receipts.rows);
      assert.equal((await pool.query('SELECT state FROM '+q+'.scheduled_events WHERE id=$1',[unsupported.id])).rows[0].state,'claimed');
    }finally{await api.close();}
  });
});

test('DEV-016 restart: separate process exits with durable claim; new process recovers exactly once',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),t=createTestClock(new Date('2030-01-01T00:00:00.000Z'));
    await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[a.guild]);
    const event=await withGuildActivityTransaction(pool,a.guild,s=>s.enqueue({kind:'fixture.restart',target:{type:'slot',slot:1},dueAt:t.clock.now(),priority:0,dedupKey:'restart',payload:{}}),t.clock,schema);
    const child=async(mode:string,time:Date)=>JSON.parse((await promisify(execFile)(process.execPath,['--import','tsx','tests/fixtures/event-restart.ts',schema,a.guild,mode,time.toISOString()],{timeout:15000})).stdout.trim());
    assert.equal((await child('claim',t.clock.now())).status,'claimed');
    const saved=()=>pool.query('SELECT state,attempts FROM '+q+'.scheduled_events WHERE id=$1',[event.id]);
    assert.deepEqual((await saved()).rows,[{state:'claimed',attempts:1}]);
    assert.deepEqual(await child('recover',t.clock.now()),{processed:0,status:'blocked'});
    t.advanceBy(30000);
    assert.deepEqual(await child('recover',t.clock.now()),{processed:1,status:'idle'});
    assert.deepEqual(await child('recover',t.clock.now()),{processed:0,status:'idle'});
    assert.deepEqual((await saved()).rows,[{state:'processed',attempts:2}]);
    assert.equal((await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0].revision,'1');
  });
});

test('DEV-017 real training API: three stats, server time, concurrent starts, cancellation and ownership',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),b=await owner(pool,q,schema,'B'),catalog=await loadCatalog();
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const m=a.members[0]!,other=a.members[1]!,foreign=b.members[0]!;
    for(const g of [a,b])for(const member of g.members)for(const d of catalog.definitions.attributes)
      await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[g.guild,member,d.id,d.version]);
    const api=Fastify();registerGameRoutes(api,{pool,catalog,schema,clock,principal:async()=>a.principal});
    const root='/api/guild/'+a.guild,memberPath=(id:string)=>root+'/members/'+id;
    const preview=(id=m)=>api.inject({method:'GET',url:memberPath(id)+'/training'});
    const send=(path:string,key:string,payload:object)=>api.inject({method:'POST',url:path,payload:{client_request_id:key,payload}});
    const train=(id:string,key:string,attribute_id:string)=>send(memberPath(id)+'/train',key,{attribute_id});
    const cancel=(id:string,key:string)=>send(root+'/activities/'+id+'/cancel-training',key,{});
    const values=async(id=m)=>Object.fromEntries((await pool.query('SELECT attribute_id,base_value::text FROM '+q+'.member_attributes WHERE guild_id=$1 AND member_id=$2',[a.guild,id])).rows.map(r=>[r.attribute_id,r.base_value]));
    const econ=async()=>({guild:(await pool.query('SELECT gold_balance::text,xp::text,level::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows,
      member:(await pool.query('SELECT xp::text,level::text FROM '+q+'.members WHERE id=$1',[m])).rows,ledger:(await pool.query('SELECT 1 FROM '+q+'.economy_ledger WHERE guild_id=$1',[a.guild])).rowCount});
    const initial=await econ();
    try{
      assert.equal((await preview()).json().state,'available');
      assert.equal((await preview()).json().due_at,null);
      assert.match((await preview()).json().revision,/^\d+$/);
      assert.equal((await preview()).json().options.length,3);
      assert.equal((await preview()).json().options.every((o:{duration_seconds:number})=>o.duration_seconds===660),true);
      assert.equal((await train(foreign,'foreign','strength')).statusCode,404);
      assert.equal((await train(a.members[2]!,'dismissed','strength')).json().error.code,'MEMBER_UNAVAILABLE');
      assert.equal((await train(m,'invalid','luck')).statusCode,400);
      assert.equal((await send(memberPath(m)+'/train','duration',{attribute_id:'strength',duration_seconds:1})).statusCode,400);
      const raced=await Promise.all([train(m,'race1','strength'),train(m,'race2','strength')]);
      const success=raced.find(r=>r.statusCode===200)!,denied=raced.find(r=>r.statusCode===409)!;
      assert.ok(success&&denied);assert.equal(denied.json().error.code,'MEMBER_BUSY');
      const first=success.json(),winningKey=raced[0]===success?'race1':'race2';
      assert.deepEqual((await train(m,winningKey,'strength')).json(),first);
      assert.equal((await train(m,winningKey,'agility')).json().error.code,'RECEIPT_CONFLICT');
      assert.equal(first.duration_seconds,660);
      assert.equal(first.due_at,'2030-01-01T00:11:00.000Z');
      const simultaneous=await train(other,'parallel','intelligence');assert.equal(simultaneous.statusCode,200,simultaneous.body);
      t.advanceBy(659999);
      assert.equal((await preview()).json().state,'training');assert.equal((await preview()).json().due_at,first.due_at);assert.equal((await values()).strength,'8');
      const cancelled=await cancel(simultaneous.json().activity_id,'cancelOther');assert.equal(cancelled.statusCode,200,cancelled.body);
      assert.equal(cancelled.json().status,'cancelled');assert.equal((await preview(other)).json().state,'available');
      t.advanceBy(1);
      const late=await cancel(first.activity_id,'late');assert.equal(late.statusCode,409,late.body);
      assert.equal(late.json().error.code,'ACTIVITY_INVALID_STATE');
      assert.deepEqual(await values(),{strength:'9',agility:'8',intelligence:'8'});
      assert.equal((await values(other)).intelligence,'8');
      assert.equal((await preview()).json().state,'available');
      assert.equal((await pool.query('SELECT finished_at FROM '+q+'.activities WHERE id=$1',[first.activity_id])).rows[0].finished_at.toISOString(),first.due_at);
      for(const id of ['agility','intelligence']){
        const start=await train(m,'train_'+id,id);assert.equal(start.statusCode,200,start.body);
        t.advanceBy(660000+60000);
        const pass=await runWorkerPass(pool,gameEventHandlers,clock,schema);assert.equal(pass.processed,1);
        assert.equal((await preview()).json().state,'available');
      }
      assert.deepEqual(await values(),{strength:'9',agility:'9',intelligence:'9'});
      assert.deepEqual(await econ(),initial);
      assert.equal((await runWorkerPass(pool,gameEventHandlers,clock,schema)).processed,0);
      assert.deepEqual((await train(m,winningKey,'strength')).json(),first);
      assert.equal((await pool.query('SELECT count(*)::text AS count FROM '+q+".scheduled_events WHERE guild_id=$1 AND state='processed'",[a.guild])).rows[0].count,'4');
    }finally{await api.close();}
  });
});

test('DEV-017 immutable training snapshot and fault rollback: new catalog only affects future passes',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'A'),catalog=await loadCatalog(),m=a.members[0]!;
    for(const d of catalog.definitions.attributes)await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[a.guild,m,d.id,d.version]);
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const body=(key:string)=>({client_request_id:key,payload:{attribute_id:'strength'}});
    const first=await startTraining(pool,a.principal,a.guild,m,catalog,body('old'),clock,schema);
    const updated=structuredClone(catalog);updated.manifest.releaseId='fixture-training-v2';
    updated.balance.training.points=updated.balance.training.points.map(p=>({...p,seconds:p.seconds*2}));
    await registerCatalog(pool,updated,schema);
    await pool.query('ALTER TABLE '+q+'.member_attributes ADD CONSTRAINT fixture_stop_gain CHECK (base_value<>9) NOT VALID');
    t.advanceBy(660000);
    const before=await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild]);
    assert.equal((await runWorkerPass(pool,gameEventHandlers,clock,schema)).failed,1);
    assert.deepEqual((await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows,before.rows);
    assert.equal((await pool.query('SELECT status FROM '+q+'.activities WHERE id=$1',[first.activity_id])).rows[0].status,'active');
    assert.equal((await pool.query('SELECT base_value::text FROM '+q+".member_attributes WHERE member_id=$1 AND attribute_id='strength'",[m])).rows[0].base_value,'8');
    await pool.query('ALTER TABLE '+q+'.member_attributes DROP CONSTRAINT fixture_stop_gain');
    t.advanceBy(30000);
    assert.equal((await runWorkerPass(pool,gameEventHandlers,clock,schema)).processed,1);
    const saved=(await pool.query('SELECT status,snapshot,finished_at FROM '+q+'.activities WHERE id=$1',[first.activity_id])).rows[0];
    assert.equal(saved.snapshot.release_id,catalog.manifest.releaseId);assert.equal(saved.status,'completed');assert.equal(saved.finished_at.toISOString(),first.due_at);
    assert.equal((await pool.query('SELECT base_value::text FROM '+q+".member_attributes WHERE member_id=$1 AND attribute_id='strength'",[m])).rows[0].base_value,'9');
    const next=await startTraining(pool,a.principal,a.guild,m,updated,body('new'),clock,schema);
    assert.equal(next.duration_seconds,1560);
  });
});

test('DEV-018 real owned board after first recruitment: stable distinct offers and concurrent initialization',async()=>{
  await fixture(async(pool,schema,q)=>{
    const catalog=await loadCatalog(),account=randomUUID(),foreign=await owner(pool,q,schema,'ForeignBoard');
    await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
    await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['dev015-fixture','new-board',account]);
    const verifier=createTestVerifier(new Map([['token',{issuer:'dev015-fixture',subject:'new-board',expiresAt:Date.now()+600000,revoked:false}]]));
    const principal=await resolvePrincipal(verifier,accountLookup(pool,schema),'token');
    const api=Fastify();registerGameRoutes(api,{pool,catalog,schema,principal:async()=>principal});
    const post=(path:string,key:string,payload:object)=>api.inject({method:'POST',url:path,payload:{client_request_id:key,payload}});
    try{
      const founded=await post('/api/guild','found',{name:'BoardGuild',banner:{color:'blue',pattern:'solid'}});
      assert.equal(founded.statusCode,200,founded.body);
      const guild=String(founded.json().id),root='/api/guild/'+guild;
      const board=()=>api.inject({method:'GET',url:root+'/mission-board'});
      const empty=await board();assert.equal(empty.statusCode,200,empty.body);assert.deepEqual(empty.json().offers,[]);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.board_slots WHERE guild_id=$1',[guild])).rowCount,0);
      assert.equal((await api.inject({method:'GET',url:'/api/guild/'+foreign.guild+'/mission-board'})).statusCode,404);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.mission_offers WHERE guild_id=$1',[foreign.guild])).rowCount,0);
      const recruit=await api.inject({method:'GET',url:root+'/recruitment'});assert.equal(recruit.statusCode,200,recruit.body);
      const candidate=recruit.json().candidates[0];
      const hired=await post(root+'/recruitment/'+candidate.id+'/hire','hire',{expected_price:'0'});assert.equal(hired.statusCode,200,hired.body);
      const results=await Promise.all([board(),board(),board()]);
      for(const r of results)assert.equal(r.statusCode,200,r.body);
      const snapshot=results[0]!.json(),offers=snapshot.offers;
      assert.deepEqual(offers.map((o:{template_id:string})=>o.template_id),['M001','M002','M003','M004']);
      assert.equal(new Set(offers.map((o:{id:string})=>o.id)).size,4);
      assert.equal(offers[0].intro,true);assert.equal(offers[0].difficulty,7);assert.equal(offers[0].duration_seconds,60);
      assert.equal(Object.hasOwn(offers[0],'success_text'),false);assert.equal(Object.hasOwn(offers[0],'failure_text'),false);
      assert.equal(offers[0].success_rewards.gold,5);
      assert.equal(snapshot.slot_capacity,5);
      for(const r of results){assert.deepEqual(r.json().offers,offers);assert.equal(r.json().revision,snapshot.revision);}
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.board_slots WHERE guild_id=$1',[guild])).rowCount,5);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.mission_offers WHERE guild_id=$1',[guild])).rowCount,4);
      const member=String(hired.json().member_id),training=await post(root+'/members/'+member+'/train','train',{attribute_id:'strength'});
      assert.equal(training.statusCode,200,training.body);
      assert.deepEqual((await board()).json().offers,offers);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.mission_runs WHERE guild_id=$1',[guild])).rowCount,0);
    }finally{await api.close();}
  });
});

test('DEV-018 trusted consume/refill: rollback, immutable snapshots, one-time intro, new repeatable ID',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'BoardA'),b=await owner(pool,q,schema,'BoardB'),catalog=await loadCatalog();
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const run=<T>(fn:(scope:GuildActivityScope)=>Promise<T>)=>withGuildActivityTransaction(pool,a.guild,fn,clock,schema);
    const first=await readStarterBoard(pool,a.principal,a.guild,catalog,clock,schema),intro=first.offers[0]!,normal=first.offers[1]!;
    const original=await run(s=>getAvailableStarterOffer(s,normal.id));
    await assert.rejects(withGuildActivityTransaction(pool,b.guild,s=>takeStarterOffer(s,normal.id),clock,schema),/NOT_FOUND/);
    await assert.rejects(run(async s=>{
      await takeStarterOffer(s,normal.id);await fillStarterBoard(s,catalog,clock);throw new Error('test rollback');
    }),/test rollback/);
    const restored=await readStarterBoard(pool,a.principal,a.guild,catalog,clock,schema);
    assert.deepEqual(restored.offers,first.offers);assert.equal(restored.revision,first.revision);
    const updated=structuredClone(catalog);updated.manifest.releaseId='fixture-board-v2';
    updated.en.texts[catalog.definitions.missions[1]!.titleKey]='Revised trade road';
    await registerCatalog(pool,updated,schema);
    const oldBoard=await readStarterBoard(pool,a.principal,a.guild,updated,clock,schema);
    assert.deepEqual(oldBoard.offers,first.offers);
    // Test-only historical run rows; actual mission start/resolution belongs to DEV-019/020.
    const consume=(id:string)=>run(async scope=>{
      const o=await takeStarterOffer(scope,id);
      await scope.client.query('INSERT INTO '+q+".mission_runs(id,guild_id,offer_id,rules_version_id,snapshot,status,started_at,finished_at,outcome) VALUES ($1,$2,$3,$4,'{}','resolved',$5,$5,'{}')",
        [randomUUID(),scope.guildId,o.id,o.snapshot.rules_version_id,clock.now()]);
      return fillStarterBoard(scope,updated,clock);
    });
    const refill=await consume(normal.id);
    const replacement=refill.find(o=>o.template_id===normal.template_id)!;
    assert.ok(replacement);assert.notEqual(replacement.id,normal.id);assert.equal(replacement.snapshot.title,'Revised trade road');
    assert.equal(replacement.content_release_id,updated.manifest.releaseId);
    await assert.rejects(consume(normal.id),/OFFER_UNAVAILABLE/);
    const afterIntro=await consume(intro.id);assert.equal(afterIntro.length,3);
    assert.ok(afterIntro.every(o=>o.template_id!==intro.template_id));
    await assert.rejects(consume(intro.id),/OFFER_UNAVAILABLE/);
    const reread=await readStarterBoard(pool,a.principal,a.guild,updated,clock,schema);
    assert.equal(reread.offers.length,3);
    assert.equal((await pool.query('SELECT count(*)::text AS count FROM '+q+'.mission_offers WHERE guild_id=$1 AND template_id=$2',[a.guild,intro.template_id])).rows[0].count,'1');
    const persisted=(await pool.query('SELECT snapshot,status FROM '+q+'.mission_offers WHERE id=$1',[normal.id])).rows[0];
    assert.deepEqual(persisted.snapshot,original.snapshot);assert.equal(persisted.status,'taken');
    const foreign=await readStarterBoard(pool,b.principal,b.guild,updated,clock,schema);
    assert.equal(foreign.offers[0]?.template_id,intro.template_id);assert.notEqual(foreign.offers[0]?.id,intro.id);
  });
});

test('DEV-019 preview/start: eligibility, stale quote, atomic rollback, independent starts, snapshot and due resolution',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'MissionA'),b=await owner(pool,q,schema,'MissionB'),catalog=await loadCatalog();
    const [m,n,dismissed]=a.members.map(String);
    for(const member of a.members)for(const d of catalog.definitions.attributes)
      await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[a.guild,member,d.id,d.version]);
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const api=Fastify();registerGameRoutes(api,{pool,catalog,schema,clock,principal:async()=>a.principal});
    const root='/api/guild/'+a.guild,route=(id:string)=>root+'/missions/offers/'+id;
    const preview=(id:string,member:string)=>api.inject({method:'POST',url:route(id)+'/preview',payload:{member_id:member}});
    const start=(id:string,member:string,quote:string,key:string)=>api.inject({method:'POST',url:route(id)+'/start',payload:{client_request_id:key,payload:{member_id:member,expected_quote:quote}}});
    const board=async()=>{const r=await api.inject({method:'GET',url:root+'/mission-board'});assert.equal(r.statusCode,200,r.body);return r.json();};
    const active=()=>api.inject({method:'GET',url:root+'/missions/active'});
    const state=async()=>{const data=await gameState(pool,q,a.guild);for(const table of ['mission_runs','mission_participants','mission_offers','board_slots'])
      data[table]=(await pool.query('SELECT to_jsonb(t) AS row FROM '+q+'.'+table+' t WHERE guild_id=$1 ORDER BY to_jsonb(t)::text',[a.guild])).rows;return data;};
    const successful=async(r:Awaited<ReturnType<typeof preview>>)=>{assert.equal(r.statusCode,200,r.body);return r.json();};
    const error=(r:Awaited<ReturnType<typeof preview>>,code:string)=>assert.equal(r.json().error?.code,code,r.body);
    try{
      const first=await board(),intro=first.offers[0],normal=first.offers[1],other=first.offers[2];
      const saved=await state(),p=await successful(await preview(intro.id,m!));
      assert.equal(p.chance.numerator,7);assert.equal(p.chance.denominator,7);assert.equal(p.chance.display_percent,'100%');assert.equal(p.eligible,true);
      assert.equal(p.duration_seconds,60);assert.equal(p.success_rewards.gold,5);
      assert.equal(Object.hasOwn(p,'success_text'),false);assert.equal(Object.hasOwn(p,'failure_text'),false);
      assert.deepEqual(await state(),saved);
      error(await preview(intro.id,dismissed!),'MEMBER_UNAVAILABLE');
      error(await preview(intro.id,b.members[0]!),'NOT_FOUND');
      const foreign=await readStarterBoard(pool,b.principal,b.guild,catalog,clock,schema);
      error(await preview(foreign.offers[0]!.id,m!),'NOT_FOUND');
      assert.equal((await api.inject({method:'GET',url:'/api/guild/'+b.guild+'/missions/active'})).statusCode,404);
      error(await api.inject({method:'POST',url:route(intro.id)+'/preview',payload:{member_id:m!,chance:100}}),'INVALID_REQUEST');
      // Test-only offers in separate isolated guilds; never modify an immutable existing offer.
      const original=(await pool.query('SELECT snapshot FROM '+q+'.mission_offers WHERE id=$1',[intro.id])).rows[0].snapshot;
      for(const classGate of [true,false]){
        const fixtureGuild=await owner(pool,q,schema,'Gate'+String(classGate)),member=fixtureGuild.members[0]!,offerId=randomUUID();
        for(const d of catalog.definitions.attributes)
          await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[fixtureGuild.guild,member,d.id,d.version]);
        const gated=structuredClone(original);gated.definition.memberLevelMin=2;
        if(classGate){gated.definition.allowedClassIds=['fixture-other'];gated.allowed_classes=[{id:'fixture-other',version:1,label:'Fixture Other'}];}
        await pool.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) VALUES ($1,1)',[fixtureGuild.guild]);
        await pool.query('INSERT INTO '+q+".mission_offers(id,guild_id,slot_no,template_id,template_version,content_release_id,snapshot,generated_at,status) VALUES ($1,$2,1,$3,$4,$5,$6,$7,'available')",
          [offerId,fixtureGuild.guild,gated.definition.id,gated.definition.version,gated.release_id,JSON.stringify(gated),clock.now()]);
        const denied=await previewMission(pool,fixtureGuild.principal,fixtureGuild.guild,offerId,{member_id:member},clock,schema);
        assert.equal(denied.chance.display_percent,'100%');assert.deepEqual(denied.reasons,classGate?['CLASS_REQUIRED','MEMBER_LEVEL_REQUIRED']:['MEMBER_LEVEL_REQUIRED']);
        const gateState=await gameState(pool,q,fixtureGuild.guild);
        await assert.rejects(startMission(pool,fixtureGuild.principal,fixtureGuild.guild,offerId,catalog,{client_request_id:'gate',payload:{member_id:member,expected_quote:denied.expected_quote}},clock,schema),classGate?/CLASS_REQUIRED/:/MEMBER_LEVEL_REQUIRED/);
        assert.deepEqual(await gameState(pool,q,fixtureGuild.guild),gateState);
        assert.equal((await pool.query('SELECT status FROM '+q+'.mission_offers WHERE id=$1',[offerId])).rows[0].status,'available');
      }
      await pool.query('UPDATE '+q+'.member_attributes SET base_value=9 WHERE member_id=$1 AND attribute_id=$2',[m,original.main_attribute.id]);
      const afterChange=await state();error(await start(intro.id,m!,p.expected_quote,'stale'),'STALE_STATE');assert.deepEqual(await state(),afterChange);
      const pm=await successful(await preview(intro.id,m!)),pn=await successful(await preview(normal.id,n!));
      await pool.query('ALTER TABLE '+q+".command_receipts ADD CONSTRAINT fixture_mission_rollback CHECK (client_request_id <> 'broken') NOT VALID");
      const beforeFault=await state();assert.equal((await start(intro.id,m!,pm.expected_quote,'broken')).statusCode,500);assert.deepEqual(await state(),beforeFault);
      await pool.query('ALTER TABLE '+q+'.command_receipts DROP CONSTRAINT fixture_mission_rollback');
      const started=await Promise.all([start(intro.id,m!,pm.expected_quote,'broken'),start(normal.id,n!,pn.expected_quote,'normal')]);
      const one=await successful(started[0]!),two=await successful(started[1]!);
      assert.equal(one.started_at,'2030-01-01T00:00:00.000Z');assert.equal(one.due_at,'2030-01-01T00:01:00.000Z');
      assert.deepEqual(one.chance,pm.chance);assert.deepEqual(await successful(await start(intro.id,m!,pm.expected_quote,'broken')),one);
      error(await start(intro.id,n!,pn.expected_quote,'taken'),'OFFER_UNAVAILABLE');
      const busy=await successful(await preview(other.id,m!));assert.equal(busy.eligible,false);assert.ok(busy.reasons.includes('MEMBER_BUSY'));
      error(await start(other.id,m!,busy.expected_quote,'busy'),'MEMBER_BUSY');
      const newBoard=await board();assert.ok(!newBoard.offers.some((o:{template_id:string})=>o.template_id===intro.template_id));
      assert.notEqual(newBoard.offers.find((o:{template_id:string})=>o.template_id===normal.template_id).id,normal.id);
      const rows=(await pool.query('SELECT r.snapshot,r.started_at,r.due_at,a.started_at AS activity_start,a.due_at AS activity_due,e.due_at AS event_due,p.snapshot AS participant FROM '+q+'.mission_runs r JOIN '+q+'.mission_participants p ON p.run_id=r.id JOIN '+q+'.activities a ON a.source_run_id=r.id JOIN '+q+'.scheduled_events e ON e.activity_id=a.id WHERE r.id=$1',[one.run_id])).rows;
      assert.equal(rows.length,1);const row=rows[0];assert.deepEqual(row.snapshot.offer,original);assert.deepEqual(row.snapshot.chance,pm.chance);
      assert.deepEqual(row.snapshot.participant,row.participant);assert.deepEqual(row.started_at,row.activity_start);assert.deepEqual(row.due_at,row.activity_due);assert.deepEqual(row.due_at,row.event_due);
      const list=await successful(await active());assert.equal(list.active.length,2);assert.ok(list.active.some((r:{run_id:string})=>r.run_id===two.run_id));assert.ok(!JSON.stringify(list).includes('success_text'));
      t.advanceBy(60000);
      assert.equal((await successful(await active())).active.length,1);
      assert.deepEqual(await successful(await start(intro.id,m!,pm.expected_quote,'broken')),one);
      assert.equal((await pool.query('SELECT state FROM '+q+'.scheduled_events WHERE activity_id=$1',[one.activity_id])).rows[0].state,'processed');
      const resolved=(await pool.query('SELECT status,outcome,finished_at FROM '+q+'.mission_runs WHERE id=$1',[one.run_id])).rows[0];
      assert.equal(resolved.status,'resolved');assert.equal(resolved.outcome.result,'success');
      assert.deepEqual(resolved.outcome.reward_intent,{gold:5,member_xp:10,guild_xp:3});
      assert.equal(resolved.finished_at.toISOString(),one.due_at);
      assert.equal((await pool.query('SELECT gold_balance::text AS gold,xp::text AS xp FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0].gold,'5');
    }finally{await api.close();}
  });
});

test('DEV-019 real conflicting starts: same member on different offers, same offer on distinct members',async()=>{
  await fixture(async(pool,schema,q)=>{
    const catalog=await loadCatalog(),t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    for(const sameOffer of [false,true]){
      const a=await owner(pool,q,schema,'Race'+String(sameOffer)),m=a.members[0]!,n=sameOffer?a.members[1]!:m;
      for(const member of a.members)for(const d of catalog.definitions.attributes)
        await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[a.guild,member,d.id,d.version]);
      const api=Fastify();registerGameRoutes(api,{pool,catalog,schema,clock,principal:async()=>a.principal});
      try{
        const board=await readStarterBoard(pool,a.principal,a.guild,catalog,clock,schema),i=board.offers[0]!.id,j=sameOffer?i:board.offers[1]!.id;
        const path=(id:string)=>'/api/guild/'+a.guild+'/missions/offers/'+id;
        const preview=async(id:string,member:string)=>{const r=await api.inject({method:'POST',url:path(id)+'/preview',payload:{member_id:member}});assert.equal(r.statusCode,200,r.body);assert.equal(r.json().eligible,true);return String(r.json().expected_quote);};
        const [p,r]=await Promise.all([preview(i,m),preview(j,n)]);
        const start=(id:string,member:string,quote:string,key:string)=>api.inject({method:'POST',url:path(id)+'/start',payload:{client_request_id:key,payload:{member_id:member,expected_quote:quote}}});
        const results=await Promise.all([start(i,m,p,'one'),start(j,n,r,'two')]);
        assert.equal(results.filter(x=>x.statusCode===200).length,1,results.map(x=>x.body).join(';'));
        assert.equal(results.find(x=>x.statusCode!==200)?.json().error.code,sameOffer?'OFFER_UNAVAILABLE':'MEMBER_BUSY');
        for(const table of ['mission_runs','mission_participants','activities','scheduled_events','command_receipts'])
          assert.equal((await pool.query('SELECT 1 FROM '+q+'.'+table+' WHERE guild_id=$1',[a.guild])).rowCount,1);
      }finally{await api.close();}
    }
  });
});

test('DEV-020 mission failure/recovery: real rollback, lease retry, snapshot, catch-up timing and blocked member',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'ResolveA'),catalog=await loadCatalog(),m=a.members[0]!,n=a.members[1]!;
    for(const member of a.members)for(const d of catalog.definitions.attributes)
      await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,$5)',[a.guild,member,d.id,d.version,member===n&&d.id==='agility'?0:8]);
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    let draws=0;const handlers=createGameEventHandlers(()=>{draws++;return .99;});
    const board=await readStarterBoard(pool,a.principal,a.guild,catalog,clock,schema);
    const normal=board.offers.find(o=>o.template_id==='M002')!,zeroRecovery=board.offers.find(o=>o.template_id==='M003')!,intro=board.offers.find(o=>o.template_id==='M001')!;
    const start=async(offerId:string,member:string,key:string)=>{
      const p=await previewMission(pool,a.principal,a.guild,offerId,{member_id:member},clock,schema);
      return startMission(pool,a.principal,a.guild,offerId,catalog,{client_request_id:key,payload:{member_id:member,expected_quote:p.expected_quote}},clock,schema);
    };
    const first=await start(normal.id,m,'normal'),second=await start(zeroRecovery.id,n,'zero');
    const before=(await pool.query('SELECT snapshot FROM '+q+'.mission_runs WHERE id=$1',[first.run_id])).rows[0].snapshot;
    // Later live stat change (fixture only) cannot change an accepted chance.
    await pool.query('UPDATE '+q+'.member_attributes SET base_value=100 WHERE member_id=$1 AND attribute_id=$2',[m,before.offer.main_attribute.id]);
    // Replace current registered catalog release, preserving old registered content and snapshots.
    const updated=structuredClone(catalog);updated.manifest.releaseId='fixture-mission-resolve-v2';
    updated.en.texts[catalog.definitions.missions[1]!.failureKey]='Revised failure text';
    await registerCatalog(pool,updated,schema);
    const row=async(id:unknown)=>(await pool.query('SELECT status,finished_at,due_at,outcome,snapshot FROM '+q+'.mission_runs WHERE id=$1',[id])).rows[0];
    const availability=async(member:string)=>withGuildActivityTransaction(pool,a.guild,s=>s.memberAvailability(member),clock,schema);
    const recovery=async()=>(await pool.query('SELECT id,status,started_at,due_at,finished_at FROM '+q+".activities WHERE guild_id=$1 AND source_run_id=$2 AND kind='recovery'",[a.guild,first.run_id])).rows;
    t.advanceBy(179999);assert.equal((await runWorkerPass(pool,handlers,clock,schema)).processed,0);assert.equal(draws,0);
    t.advanceBy(1);assert.equal((await runWorkerPass(pool,handlers,clock,schema)).processed,1);
    const zero=await row(second.run_id);assert.equal(zero.outcome.result,'failure');assert.equal(zero.outcome.recovery_seconds,0);
    assert.deepEqual(zero.outcome.reward_intent,{gold:0,member_xp:3,guild_xp:0});
    assert.equal((await availability(n)).state,'available');
    const training=await startTraining(pool,a.principal,a.guild,n,catalog,{client_request_id:'train-other',payload:{attribute_id:'strength'}},clock,schema);
    assert.ok(training.activity_id);
    // Failing insert after run resolution and activity completion must roll back both.
    t.advanceBy(120000);
    await pool.query('ALTER TABLE '+q+".activities ADD CONSTRAINT fixture_reject_recovery CHECK (kind <> 'recovery') NOT VALID");
    const revisionBefore=(await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0].revision;
    assert.equal((await runWorkerPass(pool,handlers,clock,schema)).failed,1);
    assert.equal((await row(first.run_id)).status,'active');assert.equal((await row(first.run_id)).outcome,null);
    assert.equal((await availability(m)).state,'on_mission');assert.equal((await recovery()).length,0);
    assert.equal((await pool.query('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0].revision,revisionBefore);
    const event=(await pool.query<EventRecord>('SELECT * FROM '+q+'.scheduled_events WHERE activity_id=$1',[first.activity_id])).rows[0]!;
    assert.equal(event.state,'claimed');assert.equal(event.attempts,1);
    const stable=serverMissionDraw(event);assert.ok(stable>=0&&stable<1);
    await pool.query('ALTER TABLE '+q+'.activities DROP CONSTRAINT fixture_reject_recovery');
    t.advanceBy(29999);assert.equal((await runWorkerPass(pool,handlers,clock,schema)).processed,0);
    t.advanceBy(1);
    const api=Fastify();registerGameRoutes(api,{pool,catalog:updated,schema,clock,events:handlers,principal:async()=>a.principal});
    try{
      const response=await api.inject({method:'GET',url:'/api/guild/'+a.guild+'/missions/active'});assert.equal(response.statusCode,200,response.body);
      const resolved=await row(first.run_id),after=(await pool.query<EventRecord>('SELECT * FROM '+q+'.scheduled_events WHERE id=$1',[event.id])).rows[0]!;
      assert.equal(after.state,'processed');assert.equal(after.attempts,2);assert.equal(serverMissionDraw(after),stable);
      assert.equal(resolved.status,'resolved');assert.equal(resolved.finished_at.toISOString(),first.due_at);assert.deepEqual(resolved.snapshot,before);
      assert.equal(resolved.outcome.result,'failure');assert.equal(resolved.outcome.text,before.offer.failure_text);
      assert.deepEqual(resolved.outcome.reward_intent,{gold:0,member_xp:3,guild_xp:0});
      const rest=(await recovery())[0];assert.equal(rest.started_at.toISOString(),first.due_at);
      assert.equal(rest.due_at.toISOString(),'2030-01-01T00:08:00.000Z');assert.equal(rest.status,'active');
      assert.equal((await availability(m)).state,'recovering');
      await assert.rejects(startTraining(pool,a.principal,a.guild,m,updated,{client_request_id:'blocked',payload:{attribute_id:'strength'}},clock,schema),/MEMBER_BUSY/);
      const p=await previewMission(pool,a.principal,a.guild,intro.id,{member_id:m},clock,schema);assert.ok(p.reasons.includes('MEMBER_BUSY'));
      await assert.rejects(startMission(pool,a.principal,a.guild,intro.id,updated,{client_request_id:'also-blocked',payload:{member_id:m,expected_quote:p.expected_quote}},clock,schema),/MEMBER_BUSY/);
      // Historical event replay does not reroll or duplicate recovery, even with old token.
      const count=draws;
      assert.equal(await processGuildEvent(pool,a.guild,event.id,event.claim_token!,handlers.get('activity.due')!,clock,schema),'already_processed');
      assert.equal(draws,count);assert.equal((await recovery()).length,1);
      // Seven days offline; new worker pass completes all due activities at their logical due.
      t.advanceBy(7*24*60*60*1000);
      assert.ok((await runWorkerPass(pool,createGameEventHandlers(()=>{throw Error('Recovery/training must not roll');}),clock,schema)).processed>=1);
      const finished=(await recovery())[0];assert.equal(finished.status,'completed');assert.equal(finished.finished_at.toISOString(),'2030-01-01T00:08:00.000Z');
      assert.equal((await availability(m)).state,'available');assert.equal((await availability(n)).state,'available');
      assert.equal((await runWorkerPass(pool,handlers,clock,schema)).processed,0);
      for(const table of ['reward_grants','mission_reports'])
        assert.equal((await pool.query('SELECT 1 FROM '+q+'.'+table+' WHERE guild_id=$1',[a.guild])).rowCount,2);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.economy_ledger WHERE guild_id=$1',[a.guild])).rowCount,0);
      assert.deepEqual((await pool.query('SELECT reward_type,amount::text FROM '+q+'.reward_grants WHERE guild_id=$1 ORDER BY run_id',[a.guild])).rows,
        [{reward_type:'member_xp',amount:'3'},{reward_type:'member_xp',amount:'3'}]);
      const guild=(await pool.query('SELECT gold_balance::text AS gold,xp::text AS xp FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0];
      assert.deepEqual(guild,{gold:'0',xp:'0'});
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.members WHERE guild_id=$1 AND xp=3',[a.guild])).rowCount,2);
      const history=await api.inject({method:'GET',url:'/api/guild/'+a.guild+'/mission-reports'});
      assert.equal(history.statusCode,200,history.body);
      const failureReport=history.json().reports.find((r:{run_id:string})=>r.run_id===first.run_id).snapshot;
      assert.equal(failureReport.text,before.offer.failure_text);
      assert.equal(failureReport.mission.release_id,before.offer.release_id);
      assert.deepEqual(failureReport.rewards,{gold:0,member_xp:3,guild_xp:0});
      assert.equal(failureReport.available_at,'2030-01-01T00:08:00.000Z');
    }finally{await api.close();}
  });
});

test('DEV-021 atomic rewards and history: rollback, exact level carry, races, receipts and scoped reports',async()=>{
  await fixture(async(pool,schema,q)=>{
    const a=await owner(pool,q,schema,'SettlementA'),b=await owner(pool,q,schema,'SettlementB'),catalog=await loadCatalog(),m=a.members[0]!,n=a.members[1]!;
    for(const g of [a,b])for(const member of g.members)for(const d of catalog.definitions.attributes)
      await pool.query('INSERT INTO '+q+'.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,8)',[g.guild,member,d.id,d.version]);
    await pool.query('UPDATE '+q+'.guilds SET xp=39 WHERE id=$1',[a.guild]);
    await pool.query('UPDATE '+q+'.members SET xp=49 WHERE guild_id=$1 AND id=$2',[a.guild,m]);
    const t=createTestClock(new Date('2030-01-01T00:00:00.000Z')),clock=t.clock;
    const handlers=createGameEventHandlers(()=>0);
    const start=async(g:typeof a,member:string,template:string,key:string)=>{
      const board=await readStarterBoard(pool,g.principal,g.guild,catalog,clock,schema),o=board.offers.find(x=>x.template_id===template)!;
      const p=await previewMission(pool,g.principal,g.guild,o.id,{member_id:member},clock,schema);
      const body={client_request_id:key,payload:{member_id:member,expected_quote:p.expected_quote}};
      const run=await startMission(pool,g.principal,g.guild,o.id,catalog,body,clock,schema);
      return {run,body,offer:o.id};
    };
    const x=await start(a,m,'M001','start-a'),y=await start(b,b.members[0]!,'M001','start-b');
    const before=(await pool.query('SELECT snapshot FROM '+q+'.mission_runs WHERE id=$1',[x.run.run_id])).rows[0].snapshot;
    const stats=async()=>({
      guild:(await pool.query('SELECT level::text,xp::text,gold_balance::text,revision::text FROM '+q+'.guilds WHERE id=$1',[a.guild])).rows[0],
      members:(await pool.query('SELECT id,level::text,xp::text FROM '+q+'.members WHERE guild_id=$1 ORDER BY id',[a.guild])).rows,
      attrs:(await pool.query('SELECT member_id,attribute_id,base_value::text FROM '+q+'.member_attributes WHERE guild_id=$1 ORDER BY member_id,attribute_id',[a.guild])).rows
    });
    const rollback=await stats();
    // Fault after gold ledger, grants and XP have been written; all must disappear.
    await pool.query('ALTER TABLE '+q+".mission_reports ADD CONSTRAINT fixture_reject_report CHECK (guild_id <> '"+a.guild+"'::uuid) NOT VALID");
    t.advanceBy(60000);
    assert.equal((await catchUpGuild(pool,a.guild,handlers,clock,schema)).status,'failed');
    assert.deepEqual(await stats(),rollback);
    assert.equal((await pool.query('SELECT status FROM '+q+'.mission_runs WHERE id=$1',[x.run.run_id])).rows[0].status,'active');
    assert.equal((await pool.query('SELECT status FROM '+q+'.activities WHERE id=$1',[x.run.activity_id])).rows[0].status,'active');
    for(const table of ['economy_ledger','reward_grants','mission_reports'])
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.'+table+' WHERE guild_id=$1',[a.guild])).rowCount,0);
    await pool.query('ALTER TABLE '+q+'.mission_reports DROP CONSTRAINT fixture_reject_report');
    t.advanceBy(30000);
    const api=Fastify();registerGameRoutes(api,{pool,catalog,schema,clock,events:handlers,principal:async()=>a.principal});
    const root='/api/guild/'+a.guild,history=root+'/mission-reports';
    const get=(url=history)=>api.inject({method:'GET',url});
    const mark=(id:string,key:string,payload:object={})=>api.inject({method:'POST',url:history+'/'+id+'/read',payload:{client_request_id:key,payload}});
    try{
      // Competing workers and API can encounter SYNCING; eventually each event commits once.
      await Promise.all([runWorkerPass(pool,handlers,clock,schema),runWorkerPass(pool,handlers,clock,schema),get()]);
      const r=await get();assert.equal(r.statusCode,200,r.body);
      const initial=r.json();assert.equal(initial.reports.length,1);
      const report=initial.reports[0],s=report.snapshot;
      assert.equal(report.read_at,null);assert.equal(report.run_id,x.run.run_id);assert.equal(report.resolved_at,x.run.due_at);
      assert.equal(s.mission.title,before.offer.title);assert.deepEqual(s.participant,before.participant);assert.equal(s.text,before.offer.success_text);
      assert.equal(s.result,'success');assert.deepEqual(s.rewards,{gold:5,member_xp:10,guild_xp:3});
      assert.deepEqual(s.progression.guild,{before:{level:1,xp:39},after:{level:2,xp:2,levelsGained:1}});
      assert.deepEqual(s.progression.member,{before:{level:1,xp:49},after:{level:2,xp:9,levelsGained:1}});
      assert.ok(!JSON.stringify(s).includes('failure_text'));
      const committed=await stats();
      assert.equal(committed.guild.gold_balance,'5');assert.equal(committed.guild.level,'2');assert.equal(committed.guild.xp,'2');
      assert.deepEqual(committed.members.find(v=>v.id===m),{id:m,level:'2',xp:'9'});
      assert.deepEqual(committed.members.find(v=>v.id===n),{id:n,level:'1',xp:'0'});
      assert.deepEqual(committed.attrs,rollback.attrs);
      const grants=(await pool.query('SELECT reward_type,amount::text,recipient_member_id,awarded_at,grant_key FROM '+q+'.reward_grants WHERE guild_id=$1 ORDER BY reward_type',[a.guild])).rows;
      assert.deepEqual(grants.map(g=>[g.reward_type,g.amount,g.recipient_member_id]),[['gold','5',null],['guild_xp','3',null],['member_xp','10',m]]);
      assert.ok(grants.every(g=>g.awarded_at.toISOString()===x.run.due_at));
      const ledger=(await pool.query('SELECT amount::text,created_at,grant_key,cause_id FROM '+q+'.economy_ledger WHERE guild_id=$1',[a.guild])).rows;
      assert.equal(ledger.length,1);assert.equal(ledger[0].amount,'5');assert.equal(ledger[0].created_at.toISOString(),x.run.due_at);
      assert.equal(ledger[0].cause_id,x.run.run_id);assert.equal(ledger[0].grant_key,grants[0].grant_key);
      assert.deepEqual(await startMission(pool,a.principal,a.guild,x.offer,catalog,x.body,clock,schema),x.run);
      assert.equal((await get()).json().reports[0].read_at,null);assert.deepEqual(await stats(),committed);
      t.advanceBy(1000);
      const read=await mark(report.id,'read-a');assert.equal(read.statusCode,200,read.body);const firstRead=read.json();
      t.advanceBy(1000);
      assert.deepEqual((await mark(report.id,'read-a')).json(),firstRead);
      assert.deepEqual((await mark(report.id,'read-again')).json(),firstRead);
      const viewed=(await get()).json().reports[0];assert.equal(viewed.read_at,firstRead.read_at);assert.deepEqual(viewed.snapshot,s);
      assert.equal((await mark(report.id,'bad',{amount:10})).statusCode,400);
      assert.equal((await get(history+'?limit=999')).statusCode,400);
      const emptyPage=await get(history+'?before='+report.id);assert.equal(emptyPage.statusCode,200,emptyPage.body);assert.equal(emptyPage.json().reports.length,0);
      // A report from another guild cannot be read, used as cursor, or marked read.
      const other=(await pool.query('SELECT id FROM '+q+'.mission_reports WHERE guild_id=$1 AND run_id=$2',[b.guild,y.run.run_id])).rows[0];
      assert.ok(other);assert.equal((await get('/api/guild/'+b.guild+'/mission-reports')).statusCode,404);
      assert.equal((await get(history+'?before='+other.id)).statusCode,404);
      assert.equal((await mark(other.id,'foreign')).statusCode,404);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.report_reads WHERE guild_id=$1',[b.guild])).rowCount,0);
      // Another success proves history chronological ordering and separate read status.
      const later=await start(a,n,'M003','later');t.advanceBy(180000);
      const laterResult=await get();assert.equal(laterResult.statusCode,200,laterResult.body);
      const list=laterResult.json().reports;assert.equal(list.length,2);assert.equal(list[0].run_id,later.run.run_id);assert.equal(list[0].read_at,null);assert.equal(list[1].id,report.id);
      const olderPage=await get(history+'?before='+list[0].id);assert.equal(olderPage.statusCode,200,olderPage.body);
      assert.deepEqual(olderPage.json().reports.map((v:{id:string})=>v.id),[report.id]);
      const sums=(await pool.query('SELECT (SELECT sum(amount)::text FROM '+q+'.economy_ledger WHERE guild_id=$1) AS ledger,(SELECT gold_balance::text FROM '+q+'.guilds WHERE id=$1) AS balance',[a.guild])).rows[0];
      assert.deepEqual(sums,{ledger:'15',balance:'15'});
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.reward_grants WHERE guild_id=$1',[a.guild])).rowCount,6);
      assert.equal((await pool.query('SELECT 1 FROM '+q+'.mission_reports WHERE guild_id=$1',[a.guild])).rowCount,2);
    }finally{await api.close();}
  });
});
