import assert from 'node:assert/strict';
import test from 'node:test';
import {loadCatalog} from '../../packages/content-schema/src/load.js';
import {makeOfferSnapshot} from '../../packages/contracts/src/mission-offer.js';
import {missionRunSnapshot,snapshotChance,missionOutcome,failureMemberXp} from '../../packages/contracts/src/mission-run.js';

const catalog=await loadCatalog();
function snapshot(id:string,base:number){
  const offer=makeOfferSnapshot(catalog,catalog.definitions.missions.find(m=>m.id===id)!);
  const c=snapshotChance(offer,base);
  const participant={member_id:'00000000-0000-4000-8000-000000000001',name:'Fixture',class_id:offer.allowed_classes[0]!.id,
    class_version:offer.allowed_classes[0]!.version,level:1,attribute_id:offer.main_attribute.id,attribute_version:offer.main_attribute.version,base,effective:base};
  return missionRunSnapshot({offer,participant,chance:c});
}
test('DEV-020 outcome: raw threshold, exact 100/0%, no partial loot, branch text and immutable inputs',()=>{
  const s=snapshot('M002',8),before=structuredClone(s),p=8/9;
  assert.deepEqual(missionOutcome(s,p-Number.EPSILON),{result:'success',text:s.offer.success_text,reward_intent:{gold:10,member_xp:15,guild_xp:5},recovery_seconds:0});
  assert.deepEqual(missionOutcome(s,p),{result:'failure',text:s.offer.failure_text,reward_intent:{gold:0,member_xp:3,guild_xp:0},recovery_seconds:180});
  assert.equal(missionOutcome(snapshot('M002',100),1-Number.EPSILON).result,'success');
  assert.equal(missionOutcome(snapshot('M002',0),0).result,'failure');
  assert.equal(missionOutcome(snapshot('M003',0),0).recovery_seconds,0);
  for(const draw of [NaN,-.01,1,Infinity])assert.throws(()=>missionOutcome(s,draw),/draw/);
  assert.deepEqual(s,before);
});
test('DEV-020 integer failure XP floor shared with preview',()=>{
  assert.equal(failureMemberXp(19,20),3);assert.equal(failureMemberXp(1,20),0);
  assert.equal(failureMemberXp(Number.MAX_SAFE_INTEGER,99),Number(BigInt(Number.MAX_SAFE_INTEGER)*99n/100n));
  assert.throws(()=>failureMemberXp(15,101));assert.throws(()=>failureMemberXp(-1,20));
});
