import assert from 'node:assert/strict';
import test from 'node:test';
import {loadCatalog} from '../../packages/content-schema/src/load.js';
import {selectStarterTemplates} from '../../packages/domain/src/starter-board.js';
import {checkMemberEligibility,evaluateMissionChance} from '../../packages/domain/src/mission-chance.js';
import {makeOfferSnapshot,offerSnapshot} from '../../packages/contracts/src/mission-offer.js';

test('DEV-018 starter pool: intro first, no duplicates, empty fallback and guild unlocks',async()=>{
  const catalog=await loadCatalog(),empty=new Set<string>();
  const select=(hasMembers:boolean,available=empty,history=empty,limit=5)=>selectStarterTemplates(catalog,1n,hasMembers,available,history,limit).map(m=>m.id);
  assert.deepEqual(select(false),[]);
  assert.deepEqual(select(true),['M001','M002','M003','M004']);
  assert.deepEqual(select(true,new Set(['M002']),new Set(['M001','M003'])),['M003','M004']);
  assert.deepEqual(select(true,empty,empty,0),[]);
  assert.deepEqual(select(true,empty,empty,1),['M001']);
  const modified=structuredClone(catalog);modified.definitions.missions[3]!.guildLevelMin=2;
  assert.deepEqual(selectStarterTemplates(modified,1n,true,empty,empty,5).map(m=>m.id),['M001','M002','M003']);
  assert.throws(()=>select(true,empty,empty,6),RangeError);
});
test('DEV-018 intro: worst allowed start profile has exactly 100% success chance',async()=>{
  const catalog=await loadCatalog(),intro=catalog.definitions.missions.find(m=>m.repeatability==='intro_once')!;
  assert.ok(intro);
  for(const c of catalog.definitions.classes.filter(c=>c.recruitable)){
    assert.equal(checkMemberEligibility(intro,{classId:c.id,level:catalog.balance.recruitment.memberStartLevel,available:true}).eligible,true);
    const chance=evaluateMissionChance(catalog,intro,c.profile.attributes.map(a=>({attributeId:a.attributeId,value:a.min})));
    assert.equal(chance.probability,1);assert.equal(chance.displayPercent,'100%');
  }
});
test('DEV-018 immutable offer snapshot: resolves rule, labels and reward inputs, rejects malformed references',async()=>{
  const catalog=await loadCatalog(),mission=catalog.definitions.missions[0]!;
  const snap=makeOfferSnapshot(catalog,mission);
  assert.deepEqual(offerSnapshot(JSON.parse(JSON.stringify(snap))),snap);
  assert.equal(snap.title,'Drive Off the Stray Boar');assert.equal(snap.definition.durationSeconds,60);
  assert.equal(snap.main_attribute.id,'strength');assert.equal(snap.failure_member_xp_percent,20);
  assert.throws(()=>offerSnapshot({...snap,main_attribute:{...snap.main_attribute,id:'agility'}}),/invalid definition references/);
  assert.throws(()=>offerSnapshot({...snap,definition:{...snap.definition,difficulty:0}}),/difficulty/);
});
