import assert from 'node:assert/strict';
import test from 'node:test';
import {loadCatalog} from '../../packages/content-schema/src/load.js';
import {trainingDurationSeconds} from '../../packages/domain/src/training.js';
import {validateTrainPayload,trainingSnapshot} from '../../packages/contracts/src/training.js';

test('DEV-017 duration: exact catalog points, interpolation, ceil minutes, tail and overflow',async()=>{
  const {balance}=await loadCatalog();
  for(const p of balance.training.points)assert.equal(trainingDurationSeconds(balance.training,BigInt(p.baseValue)),p.seconds);
  for(const [base,seconds] of [[0,120],[2,180],[8,660],[9,780],[51,15000],[52,15600]] as const)
    assert.equal(trainingDurationSeconds(balance.training,BigInt(base)),seconds);
  let previous=0;
  for(let base=0n;base<=100n;base++){
    const current=trainingDurationSeconds(balance.training,base);
    assert.ok(current>=previous);assert.equal(current%60,0);previous=current;
  }
  assert.throws(()=>trainingDurationSeconds(balance.training,-1n),RangeError);
  assert.throws(()=>trainingDurationSeconds(balance.training,BigInt(Number.MAX_SAFE_INTEGER)),RangeError);
});
test('DEV-017 strict command and immutable snapshot shape',()=>{
  assert.deepEqual(validateTrainPayload({attribute_id:'strength'}),{attribute_id:'strength'});
  assert.throws(()=>validateTrainPayload({attribute_id:'strength',duration_seconds:1}),/INVALID_REQUEST/);
  const x={release_id:'ms1-v1',rules_version_id:'ms1-rules-v1',attribute_id:'strength',attribute_version:1,base_before:'8',duration_seconds:660,gain:1};
  assert.deepEqual(trainingSnapshot(x),x);
  assert.throws(()=>trainingSnapshot({...x,gain:2}),/INVALID_REQUEST/);
  assert.throws(()=>trainingSnapshot({...x,duration_seconds:661}),/INVALID_REQUEST/);
});
