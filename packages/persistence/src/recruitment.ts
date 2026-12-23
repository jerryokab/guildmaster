import { randomInt, randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Catalog } from '../../content-schema/src/catalog.js';
import { requirePrincipal, type Principal } from '../../application/src/principal.js';
import { CommandError, uuid } from '../../contracts/src/command.js';
import { validateHirePayload, validateHireResult, validateRecruitmentView, type CandidateView, type HireResult, type RecruitmentAttribute, type RecruitmentView } from '../../contracts/src/recruitment.js';
import { checkedGoldBalance } from '../../domain/src/gold.js';
import { memberCapacity } from '../../domain/src/progression.js';
import { createCandidateGenerator } from '../../domain/src/recruitment.js';
import { systemClock, type Clock, type RandomSource } from '../../domain/src/ports.js';
import { assertGuildSynced } from './event-runner.js';
import { executeCommand } from './command-receipts.js';
import { assertRegisteredCatalog } from './catalog-registry.js';
import { migrationSchema } from './migrations.js';

type GuildState = { created_at: Date; level: string; gold_balance: string; revision: string; member_count: string; ever_hired: boolean };
type PoolRow = { id: string; epoch_start: Date; expires_at: Date; content_release_id: string };
type CandidateRow = { id: string; name: string; class_definition_id: string; class_definition_version: number;
  level: string; xp: string; base_price: string; hired_member_id: string|null; pool_id: string; expires_at: Date; epoch_start: Date };
export type RecruitmentServices = { clock: Clock; random: RandomSource };
const defaults: RecruitmentServices = { clock:systemClock, random:{next:()=>randomInt(2**32)/2**32} };
function number(value:string):number {
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<0||String(n)!==value) throw new Error('unsupported persisted integer');
  return n;
}
function time(clock:Clock,anchor:Date) {
  const now=clock.now();
  if(!Number.isSafeInteger(now.getTime())||now.getTime()<anchor.getTime()) throw new CommandError('UNAVAILABLE');
  return now;
}
async function state(c:pg.PoolClient,q:string,guild:string):Promise<GuildState> {
  const row=(await c.query<GuildState>('SELECT g.created_at,g.level::text,g.gold_balance::text,g.revision::text,'+
    '(SELECT count(*)::text FROM '+q+'.members m WHERE m.guild_id=g.id AND m.dismissed_at IS NULL) AS member_count,'+
    'EXISTS(SELECT 1 FROM '+q+'.members m WHERE m.guild_id=g.id) AS ever_hired FROM '+q+'.guilds g JOIN '+q+
    '.guild_founding_profiles f ON f.guild_id=g.id WHERE g.id=$1',[guild])).rows[0];
  if(!row) throw new CommandError('NOT_FOUND');
  return row;
}
async function currentPool(c:pg.PoolClient,q:string,guild:string,s:GuildState,catalog:Catalog,now:Date,random:RandomSource):Promise<PoolRow> {
  const previous=(await c.query<PoolRow>('SELECT id,epoch_start,expires_at,content_release_id FROM '+q+
    '.recruitment_pools WHERE guild_id=$1 ORDER BY epoch_start DESC LIMIT 1',[guild])).rows[0];
  if(previous && now<previous.epoch_start) throw new CommandError('UNAVAILABLE');
  if(previous && now<previous.expires_at) return previous;
  const span=catalog.balance.recruitment.rotationSeconds*1000;
  if(!Number.isSafeInteger(span)||span<=0) throw new Error('invalid rotation interval');
  const start=new Date(s.created_at.getTime()+Math.floor((now.getTime()-s.created_at.getTime())/span)*span);
  const end=new Date(start.getTime()+span);
  if(!Number.isFinite(end.getTime())||(previous && start<previous.expires_at)) throw new CommandError('UNAVAILABLE');
  await assertRegisteredCatalog(c,q,catalog);
  const id=randomUUID();
  await c.query('INSERT INTO '+q+'.recruitment_pools(id,guild_id,epoch_start,expires_at,content_release_id) VALUES ($1,$2,$3,$4,$5)',
    [id,guild,start,end,catalog.manifest.releaseId]);
  for(const [i,x] of createCandidateGenerator(catalog,random).generatePool().entries()) {
    const candidate=randomUUID();
    await c.query('INSERT INTO '+q+'.recruitment_candidates(id,guild_id,pool_id,slot,name,class_definition_id,class_definition_version,level,xp,base_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [candidate,guild,id,i+1,x.name,x.classId,x.classVersion,x.level,x.xp,x.basePrice.toString()]);
    for(const a of x.attributes) await c.query('INSERT INTO '+q+
      '.recruitment_candidate_attributes(guild_id,candidate_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,$5)',
      [guild,candidate,a.id,a.version,a.value]);
  }
  return {id,epoch_start:start,expires_at:end,content_release_id:catalog.manifest.releaseId};
}
const candidateFields='r.id,r.name,r.class_definition_id,r.class_definition_version,r.level::text,r.xp::text,r.base_price::text,r.hired_member_id,r.pool_id,p.epoch_start,p.expires_at';
async function attrs(c:pg.PoolClient,q:string,guild:string,candidate:string):Promise<RecruitmentAttribute[]> {
  const rows=(await c.query<RecruitmentAttribute>('SELECT attribute_id AS id,attribute_version AS version,base_value::text AS value FROM '+q+
    '.recruitment_candidate_attributes WHERE guild_id=$1 AND candidate_id=$2 ORDER BY attribute_id',[guild,candidate])).rows;
  if(!rows.length) throw new Error('candidate missing attributes');
  return rows;
}
function quote(row:CandidateRow,s:GuildState):string {return s.ever_hired?row.base_price:'0';}
async function candidateView(c:pg.PoolClient,q:string,guild:string,row:CandidateRow,s:GuildState):Promise<CandidateView> {
  return {id:row.id,name:row.name,class_id:row.class_definition_id,class_version:row.class_definition_version,level:row.level,xp:row.xp,
    attributes:await attrs(c,q,guild,row.id),price:quote(row,s)};
}

// Only trusted server composition supplies clock/entropy or selects catalog/schema.
export async function readRecruitment(pool:pg.Pool,principal:Principal,guildId:string,catalog:Catalog,
  services:RecruitmentServices=defaults,schema='guildmaster'):Promise<RecruitmentView> {
  const owner=requirePrincipal(principal),guild=uuid(guildId),q=migrationSchema(schema);
  const c=await pool.connect();let open=false,discard=false;
  try {
    await c.query('BEGIN ISOLATION LEVEL READ COMMITTED');open=true;
    const locked=await c.query('SELECT id FROM '+q+'.guilds WHERE id=$1 AND owner_account_id=$2 FOR UPDATE',[guild,owner]);
    requirePrincipal(principal);
    if(locked.rowCount!==1) throw new CommandError('NOT_FOUND');
    await assertGuildSynced(c,guild,services.clock,schema);
    const s=await state(c,q,guild), now=time(services.clock,s.created_at);
    const p=await currentPool(c,q,guild,s,catalog,now,services.random);
    const rows=(await c.query<CandidateRow>('SELECT '+candidateFields+' FROM '+q+'.recruitment_candidates r JOIN '+q+
      '.recruitment_pools p ON p.guild_id=r.guild_id AND p.id=r.pool_id WHERE r.guild_id=$1 AND r.pool_id=$2 AND r.hired_member_id IS NULL ORDER BY r.slot',[guild,p.id])).rows;
    const candidates:CandidateView[]=[];
    for(const row of rows) candidates.push(await candidateView(c,q,guild,row,s));
    const result=validateRecruitmentView({pool_id:p.id,server_now:now.toISOString(),expires_at:p.expires_at.toISOString(),revision:s.revision,
      gold_balance:s.gold_balance,member_capacity:memberCapacity(catalog,number(s.level)),member_count:number(s.member_count),candidates});
    await c.query('COMMIT');open=false;return result;
  } finally {if(open){try{await c.query('ROLLBACK');}catch{discard=true;}}c.release(discard);}
}
export async function hireCandidate(pool:pg.Pool,principal:Principal,guildId:string,candidateId:string,catalog:Catalog,body:unknown,
  services:RecruitmentServices=defaults,schema='guildmaster'):Promise<HireResult> {
  const target=uuid(candidateId),q=migrationSchema(schema);
  const result=await executeCommand(pool,principal,{
    type:'recruitment.hire',scope:{kind:'guild',guildId},target,validatePayload:validateHirePayload,
    async mutate(c,guild,raw){
      const input=validateHirePayload(raw),s=await state(c,q,guild),now=time(services.clock,s.created_at);
      const row=(await c.query<CandidateRow>('SELECT '+candidateFields+' FROM '+q+'.recruitment_candidates r JOIN '+q+
        '.recruitment_pools p ON p.guild_id=r.guild_id AND p.id=r.pool_id WHERE r.guild_id=$1 AND r.id=$2',[guild,target])).rows[0];
      if(!row) throw new CommandError('NOT_FOUND');
      const latest=(await c.query<{id:string}>('SELECT id FROM '+q+'.recruitment_pools WHERE guild_id=$1 ORDER BY epoch_start DESC LIMIT 1',[guild])).rows[0];
      if(latest?.id!==row.pool_id||row.hired_member_id!==null||now>=row.expires_at||now<row.epoch_start) throw new CommandError('CANDIDATE_UNAVAILABLE');
      const cap=memberCapacity(catalog,number(s.level)),count=number(s.member_count);
      if(count>=cap) throw new CommandError('GUILD_FULL');
      const price=quote(row,s);
      if(input.expected_price!==price) throw new CommandError('PRICE_CHANGED');
      const cost=BigInt(price),balance=BigInt(s.gold_balance);
      if(cost>balance) throw new CommandError('INSUFFICIENT_GOLD');
      const next=cost===0n?balance:checkedGoldBalance(balance,-cost);
      const a=await attrs(c,q,guild,target),member=randomUUID();
      await c.query('INSERT INTO '+q+'.members(id,guild_id,class_definition_id,class_definition_version,name,level,xp,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [member,guild,row.class_definition_id,row.class_definition_version,row.name,row.level,row.xp,now]);
      for(const stat of a) await c.query('INSERT INTO '+q+
        '.member_attributes(guild_id,member_id,attribute_id,attribute_version,base_value) VALUES ($1,$2,$3,$4,$5)',
        [guild,member,stat.id,stat.version,stat.value]);
      const marked=await c.query('UPDATE '+q+'.recruitment_candidates SET hired_member_id=$3 WHERE guild_id=$1 AND id=$2 AND hired_member_id IS NULL',[guild,target,member]);
      if(marked.rowCount!==1) throw new CommandError('CANDIDATE_UNAVAILABLE');
      if(cost!==0n) await c.query('INSERT INTO '+q+
        '.economy_ledger(id,guild_id,currency_id,amount,cause_type,cause_id,grant_key) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [randomUUID(),guild,'gold',(-cost).toString(),'recruitment',target,'recruitment:'+target]);
      const updated=(await c.query<{revision:string}>('UPDATE '+q+'.guilds SET gold_balance=$2,revision=revision+1 WHERE id=$1 RETURNING revision::text',[guild,next.toString()])).rows[0];
      if(!updated) throw new Error('guild update failed');
      return validateHireResult({candidate_id:target,member_id:member,name:row.name,class_id:row.class_definition_id,
        class_version:row.class_definition_version,level:row.level,xp:row.xp,attributes:a,paid_gold:price,gold_balance:next.toString(),
        revision:updated.revision,member_count:count+1,member_capacity:cap});
    }
  },body,schema,services.clock);
  return validateHireResult(result);
}
