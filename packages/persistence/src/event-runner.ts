import type pg from 'pg';
import { CommandError, uuid } from '../../contracts/src/command.js';
import { utcDate } from '../../domain/src/activity.js';
import { systemClock, type Clock } from '../../domain/src/ports.js';
import { claimNextGuildEvent, processGuildEvent, type GuildActivityScope, type EventRecord } from './activities.js';
import { finishMission,finishRecovery,serverMissionDraw } from './mission-events.js';
import { finishTraining } from './training-events.js';
import { migrationSchema } from './migrations.js';

export const workerGuildLimit=16, workerEventLimit=32, apiEventLimit=8, eventLeaseMs=30000, pollMs=1000;
export type EventHandler=(scope:GuildActivityScope,event:Readonly<EventRecord>)=>Promise<void>;
export type EventHandlers=ReadonlyMap<string,EventHandler>;
// Trusted composition boundary; no user-supplied draw or handler.
export function createGameEventHandlers(draw:(event:Readonly<EventRecord>)=>number=serverMissionDraw):EventHandlers{
  return new Map<string,EventHandler>([['activity.due',async(scope,event)=>{
    if(event.kind!=='activity.due'||event.activity_id===null)throw new Error('Unsupported event');
    const activity=await scope.getActivity(event.activity_id);
    switch(activity.kind){
      case 'training':return finishTraining(scope,event);
      case 'mission':return finishMission(scope,event,activity,()=>draw(event));
      case 'recovery':return finishRecovery(scope,event,activity);
      default:throw new Error('Unsupported activity kind');
    }
  }]]);
}
export const gameEventHandlers=createGameEventHandlers();
export type CatchUpResult={processed:number;status:'idle'|'blocked'|'limit'|'failed'};
function bound(value:number,max:number){
  if(!Number.isInteger(value)||value<1||value>max)throw new RangeError('Invalid event batch size');
}
export async function assertGuildSynced(db:pg.Pool|pg.PoolClient,guildId:string,clock:Clock=systemClock,schema='guildmaster'){
  const q=migrationSchema(schema);
  const overdue=await db.query('SELECT 1 FROM '+q+".scheduled_events WHERE guild_id=$1 AND state<>'processed' AND due_at<=$2 LIMIT 1",[uuid(guildId),utcDate(clock.now())]);
  if(overdue.rowCount)throw new CommandError('SYNCING');
}
// Advisory discovery only; claim and processing re-check the guild head under lock.
export async function findDueGuilds(pool:pg.Pool,clock:Clock=systemClock,schema='guildmaster',limit=workerGuildLimit){
  bound(limit,workerGuildLimit);
  const q=migrationSchema(schema);
  const rows=await pool.query<{guild_id:string}>('SELECT guild_id FROM (SELECT DISTINCT ON (guild_id) guild_id,id,due_at,priority,state,lease_until FROM '+q+
    ".scheduled_events WHERE state<>'processed' ORDER BY guild_id,due_at,priority,id) head WHERE due_at<=$1 AND (state='pending' OR lease_until<=$1) ORDER BY due_at,priority,id LIMIT $2",
    [utcDate(clock.now()),limit]);
  return rows.rows.map(r=>r.guild_id);
}
export async function catchUpGuild(pool:pg.Pool,guildId:string,handlers:EventHandlers=gameEventHandlers,clock:Clock=systemClock,schema='guildmaster',limit=apiEventLimit):Promise<CatchUpResult>{
  bound(limit,workerEventLimit);
  let processed=0;
  for(let i=0;i<limit;i++){
    try{
      const claim=await claimNextGuildEvent(pool,guildId,clock,eventLeaseMs,schema);
      if(claim.status!=='claimed')return {processed,status:claim.status};
      const event=claim.event,handler=handlers.get(event.kind);
      if(!handler||!event.claim_token)return {processed,status:'failed'};
      if(await processGuildEvent(pool,guildId,event.id,event.claim_token,handler,clock,schema)==='processed')processed++;
    }catch(error){
      if(error instanceof CommandError&&error.code==='EVENT_CLAIM_LOST')return {processed,status:'blocked'};
      return {processed,status:'failed'};
    }
  }
  // At the batch boundary the caller must independently verify freshness.
  return {processed,status:'limit'};
}
export async function runWorkerPass(pool:pg.Pool,handlers:EventHandlers=gameEventHandlers,clock:Clock=systemClock,schema='guildmaster'){
  const guilds=await findDueGuilds(pool,clock,schema);
  let processed=0,failed=0,blocked=0;
  for(const guild of guilds){
    const result=await catchUpGuild(pool,guild,handlers,clock,schema,workerEventLimit);
    processed+=result.processed;
    if(result.status==='failed')failed++;
    if(result.status==='blocked')blocked++;
  }
  return {guilds:guilds.length,processed,failed,blocked};
}
