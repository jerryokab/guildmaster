import {createHash} from 'node:crypto';
import {canonicalJson,jsonObject,uuid} from '../../contracts/src/command.js';
import {missionRunSnapshot,missionOutcome} from '../../contracts/src/mission-run.js';
import {timedDue} from '../../domain/src/activity.js';
import type {ActivityRecord,GuildActivityScope,EventRecord} from './activities.js';
import {migrationSchema} from './migrations.js';

// Server-generated v4 event ID is immutable and never exposed by the game API.
// 53 bits of domain-separated hash give a stable draw across lease retries/restarts.
export function serverMissionDraw(event:Readonly<EventRecord>):number{
  const id=uuid(event.id);
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))throw new Error('Unsupported mission event ID');
  const hash=createHash('sha256').update('guildmaster:mission-roll:v1:'+id).digest();
  return Number(hash.readBigUInt64BE()>>11n)/2**53;
}
type RunRow={id:string;rules_version_id:string;snapshot:unknown;status:string;started_at:Date;due_at:Date|null;finished_at:Date|null;outcome:unknown;
  offer_snapshot:unknown;offer_status:string};
function same(left:unknown,right:unknown){return canonicalJson(left)===canonicalJson(right);}
function requireMatch(ok:unknown):asserts ok {if(!ok)throw new Error('Mission activity/snapshot mismatch');}
async function linkedRun(scope:GuildActivityScope,a:ActivityRecord){
  const q=migrationSchema(scope.schema),runId=a.source_run_id;
  requireMatch(runId!==null);
  const run=(await scope.client.query<RunRow>('SELECT r.id,r.rules_version_id,r.snapshot,r.status,r.started_at,r.due_at,r.finished_at,r.outcome,o.snapshot AS offer_snapshot,o.status AS offer_status FROM '+q+
    '.mission_runs r JOIN '+q+'.mission_offers o ON o.guild_id=r.guild_id AND o.id=r.offer_id WHERE r.guild_id=$1 AND r.id=$2',[scope.guildId,runId])).rows[0];
  requireMatch(run);
  const snapshot=missionRunSnapshot(run.snapshot);
  const p=(await scope.client.query<{member_id:string;snapshot:unknown}>('SELECT member_id,snapshot FROM '+q+'.mission_participants WHERE guild_id=$1 AND run_id=$2',[scope.guildId,runId])).rows;
  requireMatch(p.length===1&&p[0]!.member_id===a.member_id&&snapshot.participant.member_id===a.member_id&&same(p[0]!.snapshot,snapshot.participant));
  requireMatch(run.rules_version_id===snapshot.offer.rules_version_id&&run.offer_status==='taken'&&same(run.offer_snapshot,snapshot.offer));
  return {run,snapshot};
}

export async function finishMission(scope:GuildActivityScope,event:Readonly<EventRecord>,a:ActivityRecord,draw:()=>number){
  const {run,snapshot}=await linkedRun(scope,a);
  const q=migrationSchema(scope.schema);
  requireMatch(a.kind==='mission'&&same(a.snapshot,{mission_run_id:run.id}));
  const due=timedDue(run.started_at,snapshot.offer.definition.durationSeconds);
  requireMatch(a.started_at.getTime()===run.started_at.getTime()&&event.due_at.getTime()===due.getTime());
  if(a.status==='completed'){
    requireMatch(run.status==='resolved'&&run.finished_at?.getTime()===due.getTime()&&a.finished_at?.getTime()===due.getTime());
    await scope.completeTimedActivity();return;
  }
  requireMatch(a.status==='active'&&run.status==='active'&&run.outcome===null&&run.finished_at===null&&
    run.due_at?.getTime()===due.getTime()&&a.due_at?.getTime()===due.getTime());
  const outcome=missionOutcome(snapshot,draw());
  requireMatch(await scope.completeTimedActivity()==='completed');
  requireMatch((await scope.client.query('UPDATE '+q+".mission_runs SET status='resolved',due_at=NULL,finished_at=$3,outcome=$4 WHERE guild_id=$1 AND id=$2 AND status='active' AND due_at=$3",
    [scope.guildId,run.id,due,JSON.stringify(jsonObject(outcome))])).rowCount===1);
  // DEV-021 attaches actual reward grants, XP, gold and report here in this transaction.
  // Until then this is an internal resolution only, never a public deployment.
  if(outcome.recovery_seconds>0){
    const recovery=await scope.reserveTimedActivity({memberId:a.member_id,kind:'recovery',sourceRunId:run.id,durationSeconds:outcome.recovery_seconds,
      priority:0,snapshot:{mission_run_id:run.id,duration_seconds:outcome.recovery_seconds}});
    requireMatch(recovery.started_at.getTime()===due.getTime());
  }
}
export async function finishRecovery(scope:GuildActivityScope,event:Readonly<EventRecord>,a:ActivityRecord){
  const {run,snapshot}=await linkedRun(scope,a);
  const start=timedDue(run.started_at,snapshot.offer.definition.durationSeconds);
  requireMatch(a.kind==='recovery'&&run.status==='resolved'&&run.finished_at?.getTime()===start.getTime()&&run.due_at===null);
  // A failure is possible only below 100%. Use the accepted threshold as a valid failure draw.
  const p=snapshot.chance.numerator/snapshot.chance.denominator;
  requireMatch(p<1);
  const failure=missionOutcome(snapshot,p);
  requireMatch(failure.recovery_seconds>0&&same(run.outcome,failure)&&same(a.snapshot,{mission_run_id:run.id,duration_seconds:failure.recovery_seconds}));
  const due=timedDue(start,failure.recovery_seconds);
  requireMatch(a.started_at.getTime()===start.getTime()&&event.due_at.getTime()===due.getTime());
  if(a.status==='completed'){
    requireMatch(a.finished_at?.getTime()===due.getTime());await scope.completeTimedActivity();return;
  }
  requireMatch(a.status==='active'&&a.due_at?.getTime()===due.getTime());
  requireMatch(await scope.completeTimedActivity()==='completed');
}
