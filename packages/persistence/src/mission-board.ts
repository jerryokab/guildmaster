import {randomUUID} from 'node:crypto';
import type pg from 'pg';
import type { Catalog } from '../../content-schema/src/catalog.js';
import { requirePrincipal,type Principal } from '../../application/src/principal.js';
import { CommandError,uuid,jsonObject,type JsonObject } from '../../contracts/src/command.js';
import { makeOfferSnapshot,offerSnapshot,parseOfferStatus,type OfferSnapshot,type OfferStatus } from '../../contracts/src/mission-offer.js';
import { utcDate } from '../../domain/src/activity.js';
import { systemClock,type Clock } from '../../domain/src/ports.js';
import { selectStarterTemplates } from '../../domain/src/starter-board.js';
import { withGuildActivityTransaction,type GuildActivityScope } from './activities.js';
import { assertRegisteredCatalog } from './catalog-registry.js';
import { assertGuildSynced } from './event-runner.js';
import { migrationSchema } from './migrations.js';

type OfferRow={id:string;guild_id:string;slot_no:number;template_id:string;template_version:number;content_release_id:string;
  snapshot:JsonObject;generated_at:Date;start_deadline_at:Date|null;status:OfferStatus};
export type StarterOffer=Omit<OfferRow,'snapshot'>&{snapshot:OfferSnapshot};
const fields='id,guild_id,slot_no,template_id,template_version,content_release_id,snapshot,generated_at,start_deadline_at,status';
function decode(row:OfferRow):StarterOffer{
  const snapshot=offerSnapshot(row.snapshot),status=parseOfferStatus(row.status,'offer.status');
  if(row.template_id!==snapshot.definition.id||row.template_version!==snapshot.definition.version||row.content_release_id!==snapshot.release_id||
    row.start_deadline_at!==null||!Number.isInteger(row.slot_no)||row.slot_no<1||row.slot_no>5)throw new Error('Unsupported starter offer');
  return {...row,snapshot,status,generated_at:utcDate(row.generated_at)};
}
function namespace(scope:GuildActivityScope){return migrationSchema(scope.schema);}
async function bump(scope:GuildActivityScope){
  if((await scope.client.query('UPDATE '+namespace(scope)+'.guilds SET revision=revision+1 WHERE id=$1',[scope.guildId])).rowCount!==1)throw new Error('Guild revision failed');
}
async function available(scope:GuildActivityScope){
  const q=namespace(scope);
  const rows=await scope.client.query<OfferRow>('SELECT '+fields+' FROM '+q+".mission_offers WHERE guild_id=$1 AND status='available' ORDER BY slot_no",[scope.guildId]);
  return rows.rows.map(decode);
}
// Trusted caller already holds guild-first transaction. Does not replace available offers.
export async function fillStarterBoard(scope:GuildActivityScope,catalog:Catalog,clock:Clock=systemClock){
  const q=namespace(scope),guild=scope.guildId,capacity=catalog.balance.mission.boardSlots;
  const state=(await scope.client.query<{level:string;has_members:boolean}>('SELECT level::text,EXISTS(SELECT 1 FROM '+q+'.members m WHERE m.guild_id=g.id AND m.dismissed_at IS NULL) AS has_members FROM '+q+'.guilds g WHERE g.id=$1',[guild])).rows[0];
  if(!state)throw new Error('Missing guild');
  if(!state.has_members)return available(scope);
  await assertRegisteredCatalog(scope.client,q,catalog);
  const initialized=await scope.client.query('INSERT INTO '+q+'.board_slots(guild_id,slot_no) SELECT $1,generate_series(1,$2::integer) ON CONFLICT DO NOTHING',[guild,capacity]);
  const current=await available(scope);
  const slots=(await scope.client.query<{slot_no:number}>('SELECT s.slot_no FROM '+q+'.board_slots s WHERE s.guild_id=$1 AND s.slot_no<=$2 AND s.refill_at IS NULL AND NOT EXISTS (SELECT 1 FROM '+q+
    ".mission_offers o WHERE o.guild_id=s.guild_id AND o.slot_no=s.slot_no AND o.status='available') ORDER BY s.slot_no",[guild,capacity])).rows;
  const history=(await scope.client.query<{template_id:string}>('SELECT DISTINCT template_id FROM '+q+'.mission_offers WHERE guild_id=$1',[guild])).rows;
  const candidates=selectStarterTemplates(catalog,BigInt(state.level),true,new Set(current.map(o=>o.template_id)),new Set(history.map(o=>o.template_id)),Math.min(slots.length,Math.max(0,capacity-current.length)));
  const now=utcDate(clock.now());
  for(const [i,definition] of candidates.entries()){
    const snapshot=makeOfferSnapshot(catalog,definition);
    await scope.client.query('INSERT INTO '+q+'.mission_offers(id,guild_id,slot_no,template_id,template_version,content_release_id,snapshot,generated_at,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,\'available\')',
      [randomUUID(),guild,slots[i]!.slot_no,definition.id,definition.version,catalog.manifest.releaseId,JSON.stringify(jsonObject(snapshot)),now]);
  }
  if(initialized.rowCount||candidates.length)await bump(scope);
  return available(scope);
}
export async function getAvailableStarterOffer(scope:GuildActivityScope,id:string):Promise<StarterOffer>{
  const row=(await scope.client.query<OfferRow>('SELECT '+fields+' FROM '+namespace(scope)+'.mission_offers WHERE guild_id=$1 AND id=$2',[scope.guildId,uuid(id)])).rows[0];
  if(!row)throw new CommandError('NOT_FOUND');
  if(row.status!=='available')throw new CommandError('OFFER_UNAVAILABLE');
  return decode(row);
}
// Internal DEV-019 composition boundary ONLY: validate start, take, insert run/participant/activity and refill
// in the SAME guild-locked transaction; never expose this as a standalone player mutation.
export async function takeStarterOffer(scope:GuildActivityScope,id:string):Promise<StarterOffer>{
  const offer=await getAvailableStarterOffer(scope,id);
  const updated=await scope.client.query('UPDATE '+namespace(scope)+".mission_offers SET status='taken' WHERE guild_id=$1 AND id=$2 AND status='available'",[scope.guildId,offer.id]);
  if(updated.rowCount!==1)throw new CommandError('OFFER_UNAVAILABLE');
  await bump(scope);
  return {...offer,status:'taken'};
}
function view(o:StarterOffer){
  const s=o.snapshot,d=s.definition;
  return {id:o.id,slot_no:o.slot_no,template_id:o.template_id,template_version:o.template_version,content_release_id:o.content_release_id,
    generated_at:o.generated_at.toISOString(),title:s.title,description:s.description,category:s.category_label,intro:d.repeatability==='intro_once',
    allowed_classes:s.allowed_classes,member_level_min:d.memberLevelMin,guild_level_min:d.guildLevelMin,main_attribute:s.main_attribute,
    difficulty:d.difficulty,duration_seconds:d.durationSeconds,success_rewards:d.successRewards};
}
export async function readStarterBoard(pool:pg.Pool,principal:Principal,guildId:string,catalog:Catalog,clock:Clock=systemClock,schema='guildmaster'){
  const owner=requirePrincipal(principal),q=migrationSchema(schema);
  return withGuildActivityTransaction(pool,guildId,async scope=>{
    if((await scope.client.query('SELECT 1 FROM '+q+'.guilds WHERE id=$1 AND owner_account_id=$2',[scope.guildId,owner])).rowCount!==1)throw new CommandError('NOT_FOUND');
    requirePrincipal(principal);
    await assertGuildSynced(scope.client,scope.guildId,clock,schema);
    const offers=await fillStarterBoard(scope,catalog,clock);
    const revision=(await scope.client.query<{revision:string}>('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[scope.guildId])).rows[0]?.revision;
    if(revision===undefined)throw new Error('Missing guild revision');
    return {guild_id:scope.guildId,revision,server_now:utcDate(clock.now()).toISOString(),slot_capacity:catalog.balance.mission.boardSlots,offers:offers.map(view)};
  },clock,schema);
}
