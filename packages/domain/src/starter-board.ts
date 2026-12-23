import type { Catalog } from '../../content-schema/src/catalog.js';

// Starter slice only: deterministic distinct templates; no weighting or invented fallback.
export function selectStarterTemplates(catalog:Catalog,guildLevel:bigint,hasMembers:boolean,
  availableIds:ReadonlySet<string>,historicalIds:ReadonlySet<string>,limit:number){
  if(guildLevel<1n||!Number.isInteger(limit)||limit<0||limit>5)throw new RangeError('Invalid starter board inputs');
  if(!hasMembers)return [];
  return catalog.definitions.missions.filter(m=>BigInt(m.guildLevelMin)<=guildLevel&&!availableIds.has(m.id)&&
    (m.repeatability!=='intro_once'||!historicalIds.has(m.id)))
    .sort((a,b)=>Number(b.repeatability==='intro_once')-Number(a.repeatability==='intro_once')||(a.id<b.id?-1:a.id>b.id?1:0))
    .slice(0,limit);
}
