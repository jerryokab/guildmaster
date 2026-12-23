import { trainingSnapshot } from '../../contracts/src/training.js';
import { timedDue } from '../../domain/src/activity.js';
import type { GuildActivityScope,EventRecord } from './activities.js';
import { migrationSchema } from './migrations.js';

// Server-owned handler only. Later stories must explicitly route other activity kinds.
export async function finishTraining(scope:GuildActivityScope,event:Readonly<EventRecord>){
  if(event.kind!=='activity.due'||event.activity_id===null)throw new Error('Unsupported event');
  const a=await scope.getActivity(event.activity_id);
  if(a.kind!=='training')throw new Error('Unsupported activity kind');
  if(a.status==='cancelled'||a.status==='completed'){
    await scope.completeTimedActivity();return;
  }
  const snap=trainingSnapshot(a.snapshot);
  if(a.due_at===null||timedDue(a.started_at,snap.duration_seconds).getTime()!==a.due_at.getTime())throw new Error('Training snapshot duration mismatch');
  if(await scope.completeTimedActivity()!=='completed')throw new Error('Unexpected stale training');
  const q=migrationSchema(scope.schema);
  const updated=await scope.client.query('UPDATE '+q+'.member_attributes SET base_value=base_value+$5 WHERE guild_id=$1 AND member_id=$2 AND attribute_id=$3 AND attribute_version=$4 AND base_value=$6',
    [scope.guildId,a.member_id,snap.attribute_id,snap.attribute_version,snap.gain,snap.base_before]);
  if(updated.rowCount!==1)throw new Error('Training attribute snapshot mismatch');
}
