import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { CommandError, canonicalJson, jsonObject, uuid, type JsonObject } from '../../contracts/src/command.js';
import { activityKinds, addMilliseconds, availability, timedDue, utcDate, type ActivityKind, type ActivityPhase, type Availability } from '../../domain/src/activity.js';
import { systemClock, type Clock } from '../../domain/src/ports.js';
import { migrationSchema } from './migrations.js';

export type ActivityRecord = ActivityPhase & {id:string;guild_id:string;member_id:string;source_run_id:string|null;snapshot:JsonObject;revision:string};
export type EventTarget = {type:'activity';id:string}|{type:'offer';id:string}|{type:'slot';slot:number};
export type EventInput = {kind:string;target:EventTarget;dueAt:Date;priority:number;dedupKey:string;payload:JsonObject};
export type EventRecord = {
  id:string;guild_id:string;kind:string;activity_id:string|null;offer_id:string|null;slot_no:number|null;
  due_at:Date;priority:number;deduplication_key:string;state:'pending'|'claimed'|'processed';
  claim_token:string|null;lease_until:Date|null;attempts:number;processed_at:Date|null;payload:JsonObject;
};
export type Reservation = {memberId:string;kind:ActivityKind;sourceRunId:string|null;durationSeconds:number;priority:number;snapshot:JsonObject};
export type ClaimResult = {status:'idle'|'blocked'}|{status:'claimed';event:EventRecord};
export type ProcessResult = 'processed'|'already_processed';
export type ActivityCompletion = 'completed'|'stale';

const actFields='id,guild_id,member_id,source_run_id,kind,status,snapshot,started_at,due_at,finished_at,revision::text';
const eventFields='id,guild_id,kind,activity_id,offer_id,slot_no,due_at,priority,deduplication_key,state,claim_token,lease_until,attempts,processed_at,payload';
function fail(code: ConstructorParameters<typeof CommandError>[0]):never {throw new CommandError(code);}
function opaque(value:string,max:number):string {
  if(typeof value!=='string'||value.length<1||value.length>max||value.trim()!==value)throw new RangeError('Invalid event identifier');
  return value;
}
function priority(value:number):number{
  if(!Number.isInteger(value)||value<0||value>2147483647)throw new RangeError('Invalid event priority');
  return value;
}
function lease(value:number):number{
  if(!Number.isInteger(value)||value<1||value>300000)throw new RangeError('Invalid lease milliseconds');
  return value;
}
function requireOne(rowCount:number|null){if(rowCount!==1)throw new Error('Unexpected activity/event mutation result');}

export interface GuildActivityScope {
  readonly client:pg.PoolClient;
  readonly guildId:string;
  readonly schema:string;
  getActivity(id:string):Promise<ActivityRecord>;
  memberAvailability(memberId:string):Promise<Availability>;
  reserveTimedActivity(input:Reservation):Promise<ActivityRecord>;
  cancelTraining(activityId:string):Promise<ActivityRecord>;
  enqueue(input:EventInput):Promise<EventRecord>;
  // Only legal inside the current verified activity.due event handler.
  completeTimedActivity():Promise<ActivityCompletion>;
}
type Handler=(scope:GuildActivityScope,event:Readonly<EventRecord>)=>Promise<void>;

function createContext(client:pg.PoolClient,guildId:string,schema:string,clock:Clock){
  const q=migrationSchema(schema),guild=uuid(guildId);
  let open=true,currentEvent:EventRecord|null=null,completedCurrentEvent=false;
  function guard(){if(!open)throw new Error('Activity scope is closed');}
  function now(){guard();return utcDate(clock.now());}
  async function bump(){
    requireOne((await client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[guild])).rowCount);
  }
  async function getActivity(id:string){
    guard();
    const row=(await client.query<ActivityRecord>('SELECT '+actFields+' FROM '+q+'.activities WHERE guild_id=$1 AND id=$2',[guild,uuid(id)])).rows[0];
    if(!row)return fail('NOT_FOUND');
    return row;
  }
  async function memberAvailability(memberId:string):Promise<Availability>{
    guard();const member=uuid(memberId);
    const m=(await client.query<{dismissed_at:Date|null}>('SELECT dismissed_at FROM '+q+'.members WHERE guild_id=$1 AND id=$2',[guild,member])).rows[0];
    if(!m)return fail('NOT_FOUND');
    const blocking=(await client.query<ActivityRecord>('SELECT '+actFields+' FROM '+q+".activities WHERE guild_id=$1 AND member_id=$2 AND status IN ('active','awaiting_decision')",[guild,member])).rows[0]??null;
    return availability(blocking,m.dismissed_at!==null);
  }
  async function enqueue(input:EventInput):Promise<EventRecord>{
    guard();
    const kind=opaque(input.kind,128),key=opaque(input.dedupKey,256),due=utcDate(input.dueAt),p=priority(input.priority);
    const payload=jsonObject(input.payload);
    let activity:string|null=null,offer:string|null=null,slot:number|null=null;
    switch(input.target.type){
      case 'activity':activity=uuid(input.target.id);break;
      case 'offer':offer=uuid(input.target.id);break;
      case 'slot':
        if(!Number.isInteger(input.target.slot)||input.target.slot<1||input.target.slot>5)throw new RangeError('Invalid slot');
        slot=input.target.slot;break;
      default:throw new Error('Invalid event target');
    }
    const existing=(await client.query<EventRecord>('SELECT '+eventFields+' FROM '+q+'.scheduled_events WHERE guild_id=$1 AND deduplication_key=$2',[guild,key])).rows[0];
    if(existing){
      if(existing.kind!==kind||existing.activity_id!==activity||existing.offer_id!==offer||existing.slot_no!==slot||
         existing.due_at.getTime()!==due.getTime()||existing.priority!==p||canonicalJson(existing.payload)!==canonicalJson(payload))return fail('EVENT_CONFLICT');
      return existing;
    }
    if(activity!==null)await getActivity(activity);
    if(offer!==null&&!(await client.query('SELECT 1 FROM '+q+'.mission_offers WHERE guild_id=$1 AND id=$2',[guild,offer])).rowCount)return fail('NOT_FOUND');
    if(slot!==null&&!(await client.query('SELECT 1 FROM '+q+'.board_slots WHERE guild_id=$1 AND slot_no=$2',[guild,slot])).rowCount)return fail('NOT_FOUND');
    const row=(await client.query<EventRecord>('INSERT INTO '+q+'.scheduled_events(id,guild_id,kind,activity_id,offer_id,slot_no,due_at,priority,deduplication_key,state,payload) '+
      "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending',$10) RETURNING "+eventFields,
      [randomUUID(),guild,kind,activity,offer,slot,due,p,key,JSON.stringify(payload)])).rows[0];
    if(!row)throw new Error('Event insert failed');
    return row;
  }
  async function reserveTimedActivity(input:Reservation):Promise<ActivityRecord>{
    guard();
    const member=uuid(input.memberId);
    if(!activityKinds.includes(input.kind))throw new RangeError('Invalid activity kind');
    const run=input.sourceRunId===null?null:uuid(input.sourceRunId);
    if((input.kind==='training')!==(run===null))throw new RangeError('Invalid source run');
    const p=priority(input.priority),snapshot=jsonObject(input.snapshot);
    const sampled=now(),started=currentEvent?utcDate(currentEvent.due_at):sampled;
    if(started>sampled)throw new Error('Logical start is in the future');
    const due=timedDue(started,input.durationSeconds);
    const state=await memberAvailability(member);
    if(state.dismissed)return fail('MEMBER_UNAVAILABLE');
    if(state.state!=='available')return fail('MEMBER_BUSY');
    if(run!==null&&!(await client.query('SELECT 1 FROM '+q+'.mission_participants WHERE guild_id=$1 AND run_id=$2 AND member_id=$3',[guild,run,member])).rowCount)return fail('NOT_FOUND');
    const id=randomUUID();
    const a=(await client.query<ActivityRecord>('INSERT INTO '+q+'.activities(id,guild_id,member_id,source_run_id,kind,status,snapshot,started_at,due_at,revision) '+
      "VALUES ($1,$2,$3,$4,$5,'active',$6,$7,$8,0) RETURNING "+actFields,
      [id,guild,member,run,input.kind,JSON.stringify(snapshot),started,due])).rows[0];
    if(!a)throw new Error('Activity insert failed');
    await enqueue({kind:'activity.due',target:{type:'activity',id},dueAt:due,priority:p,dedupKey:'activity.due:'+id,payload:{activity_revision:'0'}});
    await bump();
    return a;
  }
  async function transition(row:ActivityRecord,status:'completed'|'cancelled',finishedAt:Date){
    const ended=utcDate(finishedAt);
    if(row.status!=='active'||ended<row.started_at)return fail('ACTIVITY_INVALID_STATE');
    const updated=(await client.query<ActivityRecord>('UPDATE '+q+'.activities SET status=$3,due_at=NULL,finished_at=$4,revision=revision+1 '+
      "WHERE guild_id=$1 AND id=$2 AND status='active' AND revision=$5 RETURNING "+actFields,[guild,row.id,status,ended,row.revision])).rows[0];
    if(!updated)return fail('ACTIVITY_INVALID_STATE');
    await bump();
    return updated;
  }
  async function cancelTraining(activityId:string):Promise<ActivityRecord>{
    guard();const row=await getActivity(activityId),sampled=now();
    if(row.kind!=='training'||row.status!=='active'||row.due_at===null)return fail('ACTIVITY_INVALID_STATE');
    availability(row,false);
    if(sampled>=row.due_at)return fail('ACTIVITY_DUE');
    // Keep immutable original event; its due claim later consumes a stale no-op.
    return transition(row,'cancelled',sampled);
  }
  async function completeTimedActivity():Promise<ActivityCompletion>{
    guard();const event=currentEvent;
    if(!event||event.kind!=='activity.due'||event.activity_id===null||event.deduplication_key!=='activity.due:'+event.activity_id)return fail('ACTIVITY_INVALID_STATE');
    const row=await getActivity(event.activity_id);
    availability(row,false);
    if(row.status==='completed'||row.status==='cancelled'){completedCurrentEvent=true;return 'stale';}
    if(row.status!=='active'||row.due_at===null||row.due_at.getTime()!==event.due_at.getTime()||row.revision!==event.payload.activity_revision)return fail('ACTIVITY_INVALID_STATE');
    await transition(row,'completed',event.due_at);
    completedCurrentEvent=true;
    return 'completed';
  }
  const ops:GuildActivityScope={
    get client(){guard();return client;},guildId:guild,schema,getActivity,memberAvailability,reserveTimedActivity,cancelTraining,enqueue,completeTimedActivity
  };
  async function head(){
    guard();
    return (await client.query<EventRecord>('SELECT '+eventFields+' FROM '+q+".scheduled_events WHERE guild_id=$1 AND state<>'processed' ORDER BY due_at,priority,id LIMIT 1 FOR UPDATE",[guild])).rows[0];
  }
  async function claim(leaseMs:number):Promise<ClaimResult>{
    guard();const interval=lease(leaseMs),sampled=now(),event=await head();
    if(!event||event.due_at>sampled)return {status:'idle'};
    if(event.state==='claimed'&&event.lease_until!==null&&event.lease_until>sampled)return {status:'blocked'};
    const row=(await client.query<EventRecord>('UPDATE '+q+".scheduled_events SET state='claimed',claim_token=$3,lease_until=$4,attempts=attempts+1 WHERE guild_id=$1 AND id=$2 RETURNING "+eventFields,
      [guild,event.id,randomUUID(),addMilliseconds(sampled,interval)])).rows[0];
    if(!row)throw new Error('Claim update failed');
    return {status:'claimed',event:row};
  }
  async function process(eventId:string,token:string,handler:Handler):Promise<ProcessResult>{
    guard();
    const event=(await client.query<EventRecord>('SELECT '+eventFields+' FROM '+q+'.scheduled_events WHERE guild_id=$1 AND id=$2 FOR UPDATE',[guild,uuid(eventId)])).rows[0];
    if(!event)return fail('NOT_FOUND');
    if(event.state==='processed')return 'already_processed';
    const sampled=now();
    if(event.state!=='claimed'||event.claim_token!==uuid(token)||event.lease_until===null||event.lease_until<=sampled||event.due_at>sampled||(await head())?.id!==event.id)return fail('EVENT_CLAIM_LOST');
    currentEvent=event;completedCurrentEvent=false;
    try{
      await handler(ops,structuredClone(event));
      if(event.kind==='activity.due'&&!completedCurrentEvent)return fail('ACTIVITY_INVALID_STATE');
    }finally{currentEvent=null;completedCurrentEvent=false;}
    const processedAt=now();
    if(processedAt<event.due_at)throw new Error('Server clock precedes logical due');
    requireOne((await client.query('UPDATE '+q+".scheduled_events SET state='processed',claim_token=NULL,lease_until=NULL,processed_at=$4 WHERE guild_id=$1 AND id=$2 AND claim_token=$3 AND state='claimed'",
      [guild,event.id,event.claim_token,processedAt])).rowCount);
    return 'processed';
  }
  return {ops,claim,process,close(){open=false;}};
}

// Trusted composition only: caller must already own the guild-first transaction
// (e.g. executeCommand's authorized guild mutate callback). Propagate failures to rollback.
// Never retain the scope/client or launch detached DB work.
export async function withLockedActivityScope<T>(client:pg.PoolClient,guildId:string,fn:(scope:GuildActivityScope)=>Promise<T>,clock:Clock=systemClock,schema='guildmaster'):Promise<T>{
  const context=createContext(client,guildId,schema,clock);
  try{return await fn(context.ops);}finally{context.close();}
}
async function guildTransaction<T>(pool:pg.Pool,guildId:string,fn:(context:ReturnType<typeof createContext>)=>Promise<T>,clock:Clock,schema:string):Promise<T>{
  const guild=uuid(guildId),q=migrationSchema(schema),client=await pool.connect();
  let open=false,discard=false;
  try{
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');open=true;
    if((await client.query('SELECT id FROM '+q+'.guilds WHERE id=$1 FOR UPDATE',[guild])).rowCount!==1)return fail('NOT_FOUND');
    const context=createContext(client,guild,schema,clock);
    let result:T;
    try{result=await fn(context);}finally{context.close();}
    await client.query('COMMIT');open=false;return result;
  }finally{
    if(open){try{await client.query('ROLLBACK');}catch{discard=true;}}
    client.release(discard);
  }
}
// Trusted worker/test boundary, never exposed as a player endpoint.
export function withGuildActivityTransaction<T>(pool:pg.Pool,guildId:string,fn:(scope:GuildActivityScope)=>Promise<T>,clock:Clock=systemClock,schema='guildmaster'){
  return guildTransaction(pool,guildId,context=>fn(context.ops),clock,schema);
}
export function claimNextGuildEvent(pool:pg.Pool,guildId:string,clock:Clock=systemClock,leaseMs=30000,schema='guildmaster'){
  return guildTransaction(pool,guildId,context=>context.claim(leaseMs),clock,schema);
}
export function processGuildEvent(pool:pg.Pool,guildId:string,eventId:string,token:string,handler:Handler,clock:Clock=systemClock,schema='guildmaster'){
  return guildTransaction(pool,guildId,context=>context.process(eventId,token,handler),clock,schema);
}
