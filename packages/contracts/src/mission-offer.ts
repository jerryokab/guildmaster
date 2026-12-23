import { parseMissionDefinition,type Catalog,type MissionDefinition } from '../../content-schema/src/catalog.js';
import { object,token,text,integer,list,oneOf,reject } from '../../content-schema/src/schema.js';

const label=object({id:token,version:integer(1),label:text});
const parseSnapshot=object({
  release_id:token,rules_version_id:token,definition:parseMissionDefinition,
  title:text,description:text,success_text:text,failure_text:text,category_label:text,
  main_attribute:label,allowed_classes:list(label),failure_member_xp_percent:integer(0,100),
  chance:object({displayDecimals:integer(0,1),risk:list(object({minPercent:integer(0,100),labelKey:token,label:text}))})
});
export type OfferSnapshot=ReturnType<typeof parseSnapshot>;
export function offerSnapshot(raw:unknown):OfferSnapshot{
  const x=parseSnapshot(raw,'offer.snapshot'),d=x.definition;
  if(d.mainAttributes.length!==1||x.main_attribute.id!==d.mainAttributes[0]?.attributeId||
    x.allowed_classes.length!==d.allowedClassIds.length||new Set(d.allowedClassIds).size!==d.allowedClassIds.length||
    x.allowed_classes.some((c,i)=>c.id!==d.allowedClassIds[i]))reject('offer.snapshot','invalid definition references');
  if(x.chance.risk[0]?.minPercent!==100||x.chance.risk.at(-1)?.minPercent!==0||
    x.chance.risk.some((r,i)=>i>0&&r.minPercent>=x.chance.risk[i-1]!.minPercent))reject('offer.snapshot.chance','invalid risk thresholds');
  return x;
}
export function makeOfferSnapshot(catalog:Catalog,definition:MissionDefinition):OfferSnapshot{
  const lookup=(key:string)=>catalog.en.texts[key];
  const attribute=catalog.definitions.attributes.find(d=>d.id===definition.mainAttributes[0]?.attributeId);
  const category=catalog.definitions.categories.find(d=>d.id===definition.categoryId);
  if(!attribute||!category)throw new Error('Unresolved offer reference');
  const classes=definition.allowedClassIds.map(id=>{
    const d=catalog.definitions.classes.find(c=>c.id===id);
    if(!d)throw new Error('Unresolved class');
    return {id:d.id,version:d.version,label:lookup(d.labelKey)};
  });
  return offerSnapshot({release_id:catalog.manifest.releaseId,rules_version_id:catalog.manifest.rulesVersionId,definition,
    title:lookup(definition.titleKey),description:lookup(definition.offerKey),success_text:lookup(definition.successKey),failure_text:lookup(definition.failureKey),
    category_label:lookup(category.labelKey),main_attribute:{id:attribute.id,version:attribute.version,label:lookup(attribute.labelKey)},allowed_classes:classes,
    failure_member_xp_percent:catalog.balance.mission.failureMemberXpPercent,
    chance:{displayDecimals:catalog.balance.chance.displayDecimals,risk:catalog.balance.chance.risk.map(r=>({...r,label:lookup(r.labelKey)}))}});
}
export const parseOfferStatus=oneOf('available','taken','declined','expired','replaced');
export type OfferStatus=ReturnType<typeof parseOfferStatus>;
