import assert from 'node:assert/strict';
import test from 'node:test';
import { activityKinds, availability, timedDue, utcDate, addMilliseconds, type ActivityPhase, type MemberState } from '../../packages/domain/src/activity.js';

const start=new Date('2030-01-01T00:00:00.000Z'),due=new Date('2030-01-01T00:00:01.000Z');
test('DEV-015 T-05: availability derives from blocking activity and separate dismissal marker',()=>{
  const states:MemberState[]=['training','on_mission','recovering','returning'];
  assert.deepEqual(availability(null,false),{state:'available',dismissed:false});
  assert.deepEqual(availability(null,true),{state:'available',dismissed:true});
  for(const [i,kind] of activityKinds.entries()){
    const phase:ActivityPhase={kind,status:'active',started_at:start,due_at:due,finished_at:null};
    assert.deepEqual(availability(phase,false),{state:states[i],dismissed:false});
    assert.throws(()=>availability(phase,true),/Invalid active/);
    for(const status of ['completed','cancelled'] as const){
      assert.deepEqual(availability({...phase,status,due_at:null,finished_at:due},false),{state:'available',dismissed:false});
    }
  }
  assert.deepEqual(availability({kind:'mission',status:'awaiting_decision',started_at:start,due_at:null,finished_at:null},false),{state:'awaiting_decision',dismissed:false});
});
test('DEV-015 invalid activity lifecycle shapes fail closed',()=>{
  const base:ActivityPhase={kind:'training',status:'active',started_at:start,due_at:due,finished_at:null};
  for(const phase of [
    {...base,due_at:null}, {...base,due_at:start}, {...base,finished_at:due},
    {...base,status:'awaiting_decision' as const,due_at:null},
    {...base,kind:'mission' as const,status:'awaiting_decision' as const},
    {...base,status:'completed' as const,due_at:null,finished_at:null},
    {...base,status:'cancelled' as const,due_at:null,finished_at:new Date(start.getTime()-1)}
  ])assert.throws(()=>availability(phase,false));
});
test('DEV-015 checked UTC time arithmetic uses positive integer duration and does not mutate input',()=>{
  assert.equal(timedDue(start,1).toISOString(),due.toISOString());
  assert.equal(addMilliseconds(start,1).getTime(),start.getTime()+1);
  assert.notEqual(utcDate(start),start);
  assert.equal(start.toISOString(),'2030-01-01T00:00:00.000Z');
  for(const v of [0,-1,.5,Infinity,NaN,Number.MAX_SAFE_INTEGER])assert.throws(()=>timedDue(start,v),RangeError);
  assert.throws(()=>timedDue(new Date(NaN),1),RangeError);
  assert.throws(()=>addMilliseconds(new Date(8640000000000000),1),RangeError);
});
