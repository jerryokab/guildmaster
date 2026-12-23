import type pg from 'pg';
import type { Catalog } from '../../content-schema/src/catalog.js';
import { requirePrincipal,type Principal } from '../../application/src/principal.js';
import { CommandError,uuid } from '../../contracts/src/command.js';
import { trainingSnapshot,validateTrainPayload,validateCancelTrainingPayload } from '../../contracts/src/training.js';
import { systemClock,type Clock } from '../../domain/src/ports.js';
import { trainingDurationSeconds } from '../../domain/src/training.js';
import { withGuildActivityTransaction,withLockedActivityScope,type ActivityRecord,type GuildActivityScope } from './activities.js';
import { executeCommand } from './command-receipts.js';
import { assertRegisteredCatalog } from './catalog-registry.js';
import { assertGuildSynced } from './event-runner.js';
import { migrationSchema } from './migrations.js';

type Stat={attribute_id:string;attribute_version:number;base_value:string};
async function stats(scope:GuildActivityScope,member:string,catalog:Catalog){
  const q=migrationSchema(scope.schema);
  const rows=(await scope.client.query<Stat>('SELECT attribute_id,attribute_version,base_value::text FROM '+q+'.member_attributes WHERE guild_id=$1 AND member_id=$2 ORDER BY attribute_id',[scope.guildId,member])).rows;
  if(rows.length!==catalog.definitions.attributes.length||rows.some(r=>!catalog.definitions.attributes.some(d=>d.id===r.attribute_id&&d.version===r.attribute_version)))throw new Error('Unsupported member attributes');
  return rows;
}
function duration(catalog:Catalog,value:string){
  return trainingDurationSeconds(catalog.balance.training,BigInt(value));
}
function activityView(a:ActivityRecord){
  return {activity_id:a.id,member_id:a.member_id,status:a.status,attribute_id:trainingSnapshot(a.snapshot).attribute_id,
    started_at:a.started_at.toISOString(),due_at:a.due_at?.toISOString()??null,finished_at:a.finished_at?.toISOString()??null,
    duration_seconds:trainingSnapshot(a.snapshot).duration_seconds};
}
export async function readTraining(pool:pg.Pool,principal:Principal,guildId:string,memberId:string,catalog:Catalog,clock:Clock=systemClock,schema='guildmaster'){
  const owner=requirePrincipal(principal),member=uuid(memberId),q=migrationSchema(schema);
  return withGuildActivityTransaction(pool,guildId,async scope=>{
    if((await scope.client.query('SELECT 1 FROM '+q+'.guilds WHERE id=$1 AND owner_account_id=$2',[scope.guildId,owner])).rowCount!==1)throw new CommandError('NOT_FOUND');
    requirePrincipal(principal);
    await assertGuildSynced(scope.client,scope.guildId,clock,schema);
    const state=await scope.memberAvailability(member);
    if(state.dismissed)throw new CommandError('MEMBER_UNAVAILABLE');
    const active=(await scope.client.query<{id:string;kind:string;due_at:Date|null}>('SELECT id,kind,due_at FROM '+q+".activities WHERE guild_id=$1 AND member_id=$2 AND status IN ('active','awaiting_decision')",[scope.guildId,member])).rows[0];
    const revision=(await scope.client.query<{revision:string}>('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[scope.guildId])).rows[0]!.revision;
    const options=(await stats(scope,member,catalog)).map(r=>({attribute_id:r.attribute_id,attribute_version:r.attribute_version,base_value:r.base_value,duration_seconds:duration(catalog,r.base_value)}));
    return {member_id:member,state:state.state,revision,server_now:clock.now().toISOString(),options,due_at:active?.due_at?.toISOString()??null,active:active?.kind==='training'?activityView(await scope.getActivity(active.id)):null};
  },clock,schema);
}
export function startTraining(pool:pg.Pool,principal:Principal,guildId:string,memberId:string,catalog:Catalog,body:unknown,clock:Clock=systemClock,schema='guildmaster'){
  const member=uuid(memberId),q=migrationSchema(schema);
  return executeCommand(pool,principal,{
    type:'training.start',scope:{kind:'guild',guildId},target:member,validatePayload:validateTrainPayload,
    mutate(client,guild,raw){
      return withLockedActivityScope(client,guild,async scope=>{
        const state=await scope.memberAvailability(member);
        if(state.dismissed)throw new CommandError('MEMBER_UNAVAILABLE');
        if(state.state!=='available')throw new CommandError('MEMBER_BUSY');
        const attr=(await stats(scope,member,catalog)).find(r=>r.attribute_id===raw.attribute_id);
        if(!attr)throw new CommandError('INVALID_REQUEST');
        await assertRegisteredCatalog(client,q,catalog);
        const snapshot=trainingSnapshot({release_id:catalog.manifest.releaseId,rules_version_id:catalog.manifest.rulesVersionId,
          attribute_id:attr.attribute_id,attribute_version:attr.attribute_version,base_before:attr.base_value,duration_seconds:duration(catalog,attr.base_value),gain:1});
        const a=await scope.reserveTimedActivity({memberId:member,kind:'training',sourceRunId:null,durationSeconds:snapshot.duration_seconds,priority:0,snapshot});
        return activityView(a);
      },clock,schema);
    }
  },body,schema,clock);
}
export function cancelTraining(pool:pg.Pool,principal:Principal,guildId:string,activityId:string,body:unknown,clock:Clock=systemClock,schema='guildmaster'){
  const activity=uuid(activityId);
  return executeCommand(pool,principal,{
    type:'training.cancel',scope:{kind:'guild',guildId},target:activity,validatePayload:validateCancelTrainingPayload,
    mutate(client,guild){
      return withLockedActivityScope(client,guild,async scope=>activityView(await scope.cancelTraining(activity)),clock,schema);
    }
  },body,schema,clock);
}
