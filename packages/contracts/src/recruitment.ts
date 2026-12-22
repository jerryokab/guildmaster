import { exactFields, invalid, uuid } from './command.js';

export type RecruitmentAttribute = { id: string; version: number; value: string };
export type CandidateView = { id: string; name: string; class_id: string; class_version: number; level: string; xp: string;
  attributes: RecruitmentAttribute[]; price: string };
export type RecruitmentView = { pool_id: string; server_now: string; expires_at: string; revision: string;
  gold_balance: string; member_capacity: number; member_count: number; candidates: CandidateView[] };
export type HireResult = { candidate_id: string; member_id: string; name: string; class_id: string; class_version: number;
  level: string; xp: string; attributes: RecruitmentAttribute[]; paid_gold: string; gold_balance: string;
  revision: string; member_count: number; member_capacity: number };
function decimal(value: unknown): string {
  if(typeof value!=='string'||value.length<1||value.length>19||/[^0-9]/.test(value)||
     (value.length>1&&value.startsWith('0'))||BigInt(value)>9223372036854775807n) return invalid();
  return value;
}
function text(value: unknown): string {
  if(typeof value!=='string'||!value.length) return invalid();
  return value;
}
function integer(value: unknown,min:number): number {
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min) return invalid();
  return value;
}
function attributes(raw: unknown): RecruitmentAttribute[] {
  if(!Array.isArray(raw)||!raw.length) return invalid();
  const out=raw.map(x=>{
    const a=exactFields(x,['id','version','value']);
    return {id:text(a.id),version:integer(a.version,1),value:decimal(a.value)};
  });
  if(new Set(out.map(x=>x.id)).size!==out.length) return invalid();
  return out;
}
export function validateHirePayload(raw: unknown) {
  const x=exactFields(raw,['expected_price']);
  return {expected_price:decimal(x.expected_price)};
}
export function validateHireResult(raw: unknown): HireResult {
  const x=exactFields(raw,['candidate_id','member_id','name','class_id','class_version','level','xp','attributes','paid_gold','gold_balance','revision','member_count','member_capacity']);
  const level=decimal(x.level);
  if(level==='0') return invalid();
  return {candidate_id:uuid(x.candidate_id),member_id:uuid(x.member_id),name:text(x.name),class_id:text(x.class_id),
    class_version:integer(x.class_version,1),level,xp:decimal(x.xp),attributes:attributes(x.attributes),paid_gold:decimal(x.paid_gold),
    gold_balance:decimal(x.gold_balance),revision:decimal(x.revision),member_count:integer(x.member_count,1),member_capacity:integer(x.member_capacity,1)};
}

export function validateRecruitmentView(raw: unknown): RecruitmentView {
  const x=exactFields(raw,['pool_id','server_now','expires_at','revision','gold_balance','member_capacity','member_count','candidates']);
  const server_now=text(x.server_now),expires_at=text(x.expires_at);
  if(!Number.isFinite(Date.parse(server_now))||!Number.isFinite(Date.parse(expires_at))||Date.parse(expires_at)<=Date.parse(server_now)||!Array.isArray(x.candidates)) return invalid();
  const candidates=x.candidates.map(raw=>{
    const v=exactFields(raw,['id','name','class_id','class_version','level','xp','attributes','price']);
    const level=decimal(v.level);
    if(level==='0') return invalid();
    return {id:uuid(v.id),name:text(v.name),class_id:text(v.class_id),class_version:integer(v.class_version,1),level,
      xp:decimal(v.xp),attributes:attributes(v.attributes),price:decimal(v.price)};
  });
  return {pool_id:uuid(x.pool_id),server_now,expires_at,revision:decimal(x.revision),gold_balance:decimal(x.gold_balance),
    member_capacity:integer(x.member_capacity,1),member_count:integer(x.member_count,0),candidates};
}
