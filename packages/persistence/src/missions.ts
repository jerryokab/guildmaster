import {randomUUID} from 'node:crypto';
import type pg from 'pg';
import type {Catalog} from '../../content-schema/src/catalog.js';
import {requirePrincipal,type Principal} from '../../application/src/principal.js';
import {CommandError,commandDigest,jsonObject,uuid} from '../../contracts/src/command.js';
import {validatePreview,validateMissionStart,snapshotChance,missionRunSnapshot,failureMemberXp} from '../../contracts/src/mission-run.js';
import {checkMemberEligibility} from '../../domain/src/mission-chance.js';
import {utcDate,timedDue} from '../../domain/src/activity.js';
import {systemClock,type Clock} from '../../domain/src/ports.js';
import {withGuildActivityTransaction,withLockedActivityScope,type GuildActivityScope} from './activities.js';
import {getAvailableStarterOffer,takeStarterOffer,fillStarterBoard} from './mission-board.js';
import {executeCommand} from './command-receipts.js';
import {assertGuildSynced} from './event-runner.js';
import {migrationSchema} from './migrations.js';

async function owned(scope:GuildActivityScope,p:Principal,clock:Clock){
  const owner=requirePrincipal(p),q=migrationSchema(scope.schema);
  if((await scope.client.query('SELECT 1 FROM '+q+'.guilds WHERE id=$1 AND owner_account_id=$2',[scope.guildId,owner])).rowCount!==1)throw new CommandError('NOT_FOUND');
  await assertGuildSynced(scope.client,scope.guildId,clock,scope.schema);
}
async function revision(scope:GuildActivityScope){
  const q=migrationSchema(scope.schema),row=(await scope.client.query<{revision:string}>('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[scope.guildId])).rows[0];
  if(!row)throw new Error('Missing guild');return row.revision;
}
function safeInt(raw:string,min:number){
  const n=Number(raw);if(!Number.isSafeInteger(n)||n<min||String(n)!==raw)throw new Error('Unsupported member value');return n;
}
async function evaluate(scope:GuildActivityScope,offerId:string,memberId:string){
  const offer=await getAvailableStarterOffer(scope,offerId),s=offer.snapshot,d=s.definition,q=migrationSchema(scope.schema);
  const a=await scope.memberAvailability(memberId);
  if(a.dismissed)throw new CommandError('MEMBER_UNAVAILABLE');
  const m=(await scope.client.query<{name:string;class_definition_id:string;class_definition_version:number;level:string}>(
    'SELECT name,class_definition_id,class_definition_version,level::text FROM '+q+'.members WHERE guild_id=$1 AND id=$2',[scope.guildId,memberId])).rows[0];
  const stat=(await scope.client.query<{attribute_version:number;base_value:string}>('SELECT attribute_version,base_value::text FROM '+q+'.member_attributes WHERE guild_id=$1 AND member_id=$2 AND attribute_id=$3',[scope.guildId,memberId,s.main_attribute.id])).rows[0];
  if(!m||!stat||stat.attribute_version!==s.main_attribute.version)throw new Error('Unsupported member inputs');
  const c=snapshotChance(s,safeInt(stat.base_value,0)),level=safeInt(m.level,1);
  const participant={member_id:memberId,name:m.name,class_id:m.class_definition_id,class_version:m.class_definition_version,level,
    attribute_id:s.main_attribute.id,attribute_version:stat.attribute_version,base:c.base,effective:c.effective};
  const eligibility=checkMemberEligibility(d,{classId:participant.class_id,level,available:a.state==='available'});
  const quote=commandDigest('mission.preview',offer.id,jsonObject({offer:s,participant,chance:c,eligibility}));
  return {offer,participant,chance:c,eligibility,quote};
}
export async function previewMission(pool:pg.Pool,p:Principal,guildId:string,offerId:string,body:unknown,clock:Clock=systemClock,schema='guildmaster'){
  requirePrincipal(p);const {member_id}=validatePreview(body),id=uuid(offerId);
  return withGuildActivityTransaction(pool,guildId,async scope=>{
    await owned(scope,p,clock);
    const x=await evaluate(scope,id,member_id),s=x.offer.snapshot,d=s.definition;
    return {offer_id:id,member_id,revision:await revision(scope),expected_quote:x.quote,...x.eligibility,chance:x.chance,
      main_attribute:s.main_attribute,duration_seconds:d.durationSeconds,success_rewards:d.successRewards,
      failure_member_xp_percent:s.failure_member_xp_percent,failure_member_xp:failureMemberXp(d.successRewards.memberXp,s.failure_member_xp_percent),
      failure_recovery_seconds:d.failureRecoverySeconds};
  },clock,schema);
}
export function startMission(pool:pg.Pool,p:Principal,guildId:string,offerId:string,catalog:Catalog,body:unknown,clock:Clock=systemClock,schema='guildmaster'){
  const id=uuid(offerId),q=migrationSchema(schema);
  return executeCommand(pool,p,{type:'mission.start',scope:{kind:'guild',guildId},target:id,validatePayload:validateMissionStart,
    mutate(client,guild,raw){
      const started=utcDate(clock.now()),fixed={now:()=>started};
      return withLockedActivityScope(client,guild,async scope=>{
        await assertGuildSynced(client,guild,fixed,schema);
        const x=await evaluate(scope,id,uuid(raw.member_id));
        if(!x.eligibility.eligible)throw new CommandError(x.eligibility.reasons[0]!);
        if(raw.expected_quote!==x.quote)throw new CommandError('STALE_STATE');
        const snapshot=missionRunSnapshot({offer:x.offer.snapshot,participant:x.participant,chance:x.chance});
        const run=randomUUID(),due=timedDue(started,snapshot.offer.definition.durationSeconds);
        await takeStarterOffer(scope,id);
        await client.query('INSERT INTO '+q+".mission_runs(id,guild_id,offer_id,rules_version_id,snapshot,status,started_at,due_at) VALUES ($1,$2,$3,$4,$5,'active',$6,$7)",
          [run,guild,id,snapshot.offer.rules_version_id,JSON.stringify(jsonObject(snapshot)),started,due]);
        await client.query('INSERT INTO '+q+'.mission_participants(guild_id,run_id,member_id,snapshot) VALUES ($1,$2,$3,$4)',
          [guild,run,x.participant.member_id,JSON.stringify(jsonObject(snapshot.participant))]);
        const a=await scope.reserveTimedActivity({memberId:x.participant.member_id,kind:'mission',sourceRunId:run,
          durationSeconds:snapshot.offer.definition.durationSeconds,priority:0,snapshot:{mission_run_id:run}});
        await fillStarterBoard(scope,catalog,fixed);
        return {run_id:run,offer_id:id,member_id:x.participant.member_id,activity_id:a.id,started_at:started.toISOString(),
          due_at:due.toISOString(),chance:x.chance,revision:await revision(scope)};
      },fixed,schema);
    }
  },body,schema,clock);
}
export async function readActiveMissions(pool:pg.Pool,p:Principal,guildId:string,clock:Clock=systemClock,schema='guildmaster'){
  requirePrincipal(p);const q=migrationSchema(schema);
  return withGuildActivityTransaction(pool,guildId,async scope=>{
    await owned(scope,p,clock);
    const rows=(await scope.client.query<{id:string;offer_id:string;snapshot:unknown;started_at:Date;due_at:Date;member_id:string;activity_id:string}>(
      'SELECT r.id,r.offer_id,r.snapshot,r.started_at,r.due_at,p.member_id,a.id AS activity_id FROM '+q+'.mission_runs r JOIN '+q+
      '.mission_participants p ON p.guild_id=r.guild_id AND p.run_id=r.id JOIN '+q+
      ".activities a ON a.guild_id=r.guild_id AND a.source_run_id=r.id AND a.member_id=p.member_id WHERE r.guild_id=$1 AND r.status='active' AND a.status='active' AND a.kind='mission' ORDER BY r.due_at,r.id",[scope.guildId])).rows;
    return {guild_id:scope.guildId,revision:await revision(scope),server_now:utcDate(clock.now()).toISOString(),active:rows.map(r=>{
      const s=missionRunSnapshot(r.snapshot);
      if(s.participant.member_id!==r.member_id)throw new Error('Inconsistent participant');
      return {run_id:r.id,offer_id:r.offer_id,member_id:r.member_id,activity_id:r.activity_id,title:s.offer.title,
        started_at:r.started_at.toISOString(),due_at:r.due_at.toISOString(),chance:s.chance};
    })};
  },clock,schema);
}
