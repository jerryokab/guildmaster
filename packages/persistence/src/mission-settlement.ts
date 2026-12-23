import {randomUUID} from 'node:crypto';
import {jsonObject} from '../../contracts/src/command.js';
import type {MissionRunSnapshot,MissionOutcome} from '../../contracts/src/mission-run.js';
import {applyXp} from '../../domain/src/progression.js';
import {timedDue,utcDate} from '../../domain/src/activity.js';
import type {GuildActivityScope} from './activities.js';
import {applyLockedGoldMovement} from './gold-ledger.js';
import {readRegisteredCatalog} from './catalog-registry.js';
import {migrationSchema} from './migrations.js';

type XpRow={level:string;xp:string};
function safeInt(raw:string,min:number){
  const n=Number(raw);if(!Number.isSafeInteger(n)||n<min||String(n)!==raw)throw new Error('Unsupported progression state');return n;
}
function state(row:XpRow|undefined){
  if(!row)throw new Error('Missing reward recipient');
  return {level:safeInt(row.level,1),xp:safeInt(row.xp,0)};
}
// Only invoked by trusted mission due handler while the guild lock and transaction are held.
// No separate transaction, no client-provided amounts, no replay of a partially settled active run.
export async function settleMission(scope:GuildActivityScope,runId:string,snapshot:MissionRunSnapshot,outcome:MissionOutcome,started:Date,due:Date){
  const q=migrationSchema(scope.schema),client=scope.client,guild=scope.guildId,member=snapshot.participant.member_id;
  const reward=outcome.reward_intent,logicalAt=utcDate(due);
  const catalog=await readRegisteredCatalog(client,q,snapshot.offer.release_id,snapshot.offer.rules_version_id);
  const guildBefore=state((await client.query<XpRow>('SELECT level::text,xp::text FROM '+q+'.guilds WHERE id=$1',[guild])).rows[0]);
  const memberBefore=state((await client.query<XpRow>('SELECT level::text,xp::text FROM '+q+'.members WHERE guild_id=$1 AND id=$2 AND dismissed_at IS NULL',[guild,member])).rows[0]);
  const guildAfter=applyXp(catalog,'guild',guildBefore,reward.guild_xp),memberAfter=applyXp(catalog,'member',memberBefore,reward.member_xp);
  const key=(kind:string)=>'mission:'+runId+':'+kind;
  // Unexpected existing grants/ledger/report are inconsistent for this newly resolved run.
  if((await client.query('SELECT 1 FROM '+q+'.reward_grants WHERE guild_id=$1 AND run_id=$2 LIMIT 1',[guild,runId])).rowCount||
     (await client.query('SELECT 1 FROM '+q+'.mission_reports WHERE guild_id=$1 AND run_id=$2',[guild,runId])).rowCount||
     (await client.query('SELECT 1 FROM '+q+".economy_ledger WHERE guild_id=$1 AND cause_type='mission' AND cause_id=$2 LIMIT 1",[guild,runId])).rowCount)throw new Error('Mission already settled');
  const grants=[['gold',reward.gold,null],['guild_xp',reward.guild_xp,null],['member_xp',reward.member_xp,member]] as const;
  for(const [kind,amount,recipient] of grants){
    if(amount===0)continue;
    await client.query('INSERT INTO '+q+'.reward_grants(id,guild_id,run_id,recipient_member_id,reward_type,amount,grant_key,awarded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [randomUUID(),guild,runId,recipient,kind,amount,key(kind),logicalAt]);
  }
  if(reward.gold>0){
    const moved=await applyLockedGoldMovement(client,guild,{amount:BigInt(reward.gold),causeType:'mission',causeId:runId,grantKey:key('gold')},scope.schema,logicalAt);
    if(moved.replayed)throw new Error('Mission gold already settled');
  }
  if(reward.guild_xp>0&&(await client.query('UPDATE '+q+'.guilds SET level=$2,xp=$3 WHERE id=$1',[guild,guildAfter.level,guildAfter.xp])).rowCount!==1)throw new Error('Guild XP update failed');
  if(reward.member_xp>0&&(await client.query('UPDATE '+q+'.members SET level=$3,xp=$4 WHERE guild_id=$1 AND id=$2',[guild,member,memberAfter.level,memberAfter.xp])).rowCount!==1)throw new Error('Member XP update failed');
  const report=jsonObject({schema_version:1,mission:{template_id:snapshot.offer.definition.id,template_version:snapshot.offer.definition.version,
      release_id:snapshot.offer.release_id,rules_version_id:snapshot.offer.rules_version_id,title:snapshot.offer.title},
    participant:snapshot.participant,chance:snapshot.chance,result:outcome.result,text:outcome.text,rewards:reward,
    progression:{guild:{before:guildBefore,after:guildAfter},member:{before:memberBefore,after:memberAfter}},
    recovery_seconds:outcome.recovery_seconds,available_at:(outcome.recovery_seconds>0?timedDue(logicalAt,outcome.recovery_seconds):logicalAt).toISOString(),
    started_at:utcDate(started).toISOString(),resolved_at:logicalAt.toISOString()});
  await client.query('INSERT INTO '+q+'.mission_reports(id,guild_id,run_id,snapshot,resolved_at) VALUES ($1,$2,$3,$4,$5)',
    [randomUUID(),guild,runId,JSON.stringify(report),logicalAt]);
  // The mission activity completion already increments guild revision in this same transaction.
}
