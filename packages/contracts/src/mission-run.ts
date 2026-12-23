import {exactFields,invalid,uuid} from './command.js';
import {offerSnapshot,type OfferSnapshot} from './mission-offer.js';
import {object,token,text,integer,reject} from '../../content-schema/src/schema.js';
import {evaluateMissionChanceContext,drawSucceeds} from '../../domain/src/mission-chance.js';

export function validatePreview(raw:unknown){
  return {member_id:uuid(exactFields(raw,['member_id']).member_id)};
}
export function validateMissionStart(raw:unknown){
  const x=exactFields(raw,['member_id','expected_quote']);
  if(typeof x.expected_quote!=='string'||!/^[a-f0-9]{64}$/.test(x.expected_quote))return invalid();
  return {member_id:uuid(x.member_id),expected_quote:x.expected_quote};
}
export function snapshotChance(offer:OfferSnapshot,base:number){
  const c=evaluateMissionChanceContext({
    rulesVersionId:offer.rules_version_id,attributeIds:[offer.main_attribute.id],
    chance:{displayDecimals:offer.chance.displayDecimals,risk:offer.chance.risk.map(({minPercent,labelKey})=>({minPercent,labelKey}))},
    texts:Object.fromEntries(offer.chance.risk.map(r=>[r.labelKey,r.label]))
  },offer.definition,[{attributeId:offer.main_attribute.id,value:base}]);
  return {numerator:c.numerator,denominator:c.denominator,display_percent:c.displayPercent,
    risk_label_key:c.riskLabelKey,risk_label:offer.chance.risk.find(r=>r.labelKey===c.riskLabelKey)!.label,
    base:c.base,effective:c.effective};
}
const participant=object({member_id:(raw:unknown)=>uuid(raw),name:text,class_id:token,class_version:integer(1),level:integer(1),
  attribute_id:token,attribute_version:integer(1),base:integer(0),effective:integer(0)});
const chance=object({numerator:integer(0),denominator:integer(1),display_percent:text,risk_label_key:token,risk_label:text,base:integer(0),effective:integer(0)});
const parseRun=object({offer:(raw:unknown)=>offerSnapshot(raw),participant,chance});
export function missionRunSnapshot(raw:unknown){
  const x=parseRun(raw,'mission.snapshot'),p=x.participant,o=x.offer,c=snapshotChance(o,p.base);
  if(p.attribute_id!==o.main_attribute.id||p.attribute_version!==o.main_attribute.version||
     !o.definition.allowedClassIds.includes(p.class_id)||p.level<o.definition.memberLevelMin||p.effective!==c.effective||
     Object.entries(c).some(([k,v])=>x.chance[k as keyof typeof c]!==v))reject('mission.snapshot','inconsistent accepted inputs');
  return x;
}

export type MissionRunSnapshot=ReturnType<typeof missionRunSnapshot>;
// Shared with preview; exact floor, no floating point reward arithmetic.
export function failureMemberXp(full:number,percent:number){
  return Number(BigInt(integer(0)(full,'member XP'))*BigInt(integer(0,100)(percent,'failure XP percent'))/100n);
}
export function missionOutcome(snapshot:MissionRunSnapshot,draw:number){
  const success=drawSucceeds(snapshot.chance,draw),s=snapshot.offer,d=s.definition;
  return {result:success?'success':'failure',text:success?s.success_text:s.failure_text,
    reward_intent:{gold:success?d.successRewards.gold:0,
      member_xp:success?d.successRewards.memberXp:failureMemberXp(d.successRewards.memberXp,s.failure_member_xp_percent),
      guild_xp:success?d.successRewards.guildXp:0},
    recovery_seconds:success?0:d.failureRecoverySeconds} as const;
}
export type MissionOutcome=ReturnType<typeof missionOutcome>;
