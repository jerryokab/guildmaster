import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { assertGoldDelta, checkedGoldBalance } from '../../domain/src/gold.js';
import { migrationSchema } from './migrations.js';

export interface GoldMovement {
  readonly amount: bigint;
  readonly causeType: string;
  readonly causeId: string;
  readonly grantKey: string;
}
export interface GoldMovementResult {
  readonly balance: bigint;
  readonly replayed: boolean;
}
function opaque(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() !== value || value === '') throw new RangeError('invalid ' + field);
  return value;
}
function uuid(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new RangeError('invalid ' + field);
  }
  return value.toLowerCase();
}

// Trusted guild-locked composition primitive. Caller owns the transaction.
// No commits here: reward grants, XP, reports and event marker share its fate.
export async function applyLockedGoldMovement(
  client:pg.PoolClient,guildId:string,movement:GoldMovement,schema='guildmaster',logicalAt?:Date
):Promise<GoldMovementResult>{
  const guild=uuid(guildId,'guild ID'),causeId=uuid(movement.causeId,'cause ID'),
    causeType=opaque(movement.causeType,'cause type'),grantKey=opaque(movement.grantKey,'grant key'),amount=movement.amount;
  assertGoldDelta(amount);
  if(logicalAt!==undefined&&(!(logicalAt instanceof Date)||!Number.isFinite(logicalAt.getTime())))throw new Error('Invalid gold movement time');
  const namespace=migrationSchema(schema),guilds=namespace+'.guilds',ledger=namespace+'.economy_ledger';
  const row=(await client.query<{gold_balance:string}>('SELECT gold_balance::text FROM '+guilds+' WHERE id=$1 FOR UPDATE',[guild])).rows[0];
  if(!row)throw new Error('guild not found');
  const balance=BigInt(row.gold_balance);
  const existing=(await client.query<{amount:string;cause_type:string;cause_id:string}>(
    'SELECT amount::text,cause_type,cause_id::text FROM '+ledger+' WHERE guild_id=$1 AND grant_key=$2',[guild,grantKey])).rows[0];
  if(existing){
    if(BigInt(existing.amount)!==amount||existing.cause_type!==causeType||existing.cause_id!==causeId)throw new Error('gold grant key conflict');
    return {balance,replayed:true};
  }
  const next=checkedGoldBalance(balance,amount);
  await client.query('INSERT INTO '+ledger+
    ' (id,guild_id,currency_id,amount,cause_type,cause_id,grant_key,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::timestamptz,transaction_timestamp()))',
    [randomUUID(),guild,'gold',amount.toString(),causeType,causeId,grantKey,logicalAt??null]);
  if((await client.query('UPDATE '+guilds+' SET gold_balance=$2 WHERE id=$1',[guild,next.toString()])).rowCount!==1)throw new Error('gold balance update failed');
  return {balance:next,replayed:false};
}

// Standalone internal wrapper retained for legacy callers/tests.
export async function applyGoldMovement(pool:pg.Pool,guildId:string,movement:GoldMovement,schema='guildmaster'):Promise<GoldMovementResult>{
  const client=await pool.connect();let open=false,destroy=false;
  try{
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');open=true;
    const result=await applyLockedGoldMovement(client,guildId,movement,schema);
    await client.query('COMMIT');open=false;return result;
  }catch(error){
    if(open){try{await client.query('ROLLBACK');}catch{destroy=true;}}else destroy=true;
    throw error;
  }finally{client.release(destroy);}
}
