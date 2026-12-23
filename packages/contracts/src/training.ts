import { exactFields, invalid, type JsonObject } from './command.js';

export function validateTrainPayload(raw:unknown):JsonObject{
  const {attribute_id}=exactFields(raw,['attribute_id']);
  if(typeof attribute_id!=='string'||attribute_id.length>128||!/^[A-Za-z0-9._-]+$/.test(attribute_id))return invalid();
  return {attribute_id};
}
export function validateCancelTrainingPayload(raw:unknown):JsonObject{
  exactFields(raw,[]);return {};
}
export type TrainingSnapshot={release_id:string;rules_version_id:string;attribute_id:string;attribute_version:number;base_before:string;duration_seconds:number;gain:1};
export function trainingSnapshot(raw:unknown):TrainingSnapshot{
  const x=exactFields(raw,['release_id','rules_version_id','attribute_id','attribute_version','base_before','duration_seconds','gain']);
  const token=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._-]+$/.test(v);
  if(!token(x.release_id)||!token(x.rules_version_id)||!token(x.attribute_id)||
    typeof x.attribute_version!=='number'||!Number.isSafeInteger(x.attribute_version)||x.attribute_version<1||
    typeof x.base_before!=='string'||!/^(0|[1-9][0-9]*)$/.test(x.base_before)||
    typeof x.duration_seconds!=='number'||!Number.isSafeInteger(x.duration_seconds)||x.duration_seconds<60||x.duration_seconds%60!==0||
    x.gain!==1)return invalid();
  return {release_id:x.release_id,rules_version_id:x.rules_version_id,attribute_id:x.attribute_id,attribute_version:x.attribute_version,base_before:x.base_before,duration_seconds:x.duration_seconds,gain:1};
}
