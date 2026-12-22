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

// Internal storage primitive, not an authorized player command. Owns its transaction;
// do not call within another transaction or use for a multi-module reward bundle.
export async function applyGoldMovement(
  pool: pg.Pool, guildId: string, movement: GoldMovement, schema = 'guildmaster'
): Promise<GoldMovementResult> {
  const guild = uuid(guildId, 'guild ID');
  const causeId = uuid(movement.causeId, 'cause ID');
  const causeType = opaque(movement.causeType, 'cause type');
  const grantKey = opaque(movement.grantKey, 'grant key');
  const amount = movement.amount;
  assertGoldDelta(amount);
  const namespace = migrationSchema(schema);
  const guilds = namespace + '.guilds';
  const ledger = namespace + '.economy_ledger';
  const client = await pool.connect();
  let open = false;
  let destroy = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    open = true;
    const locked = await client.query<{ gold_balance: string }>(
      'SELECT gold_balance::text FROM ' + guilds + ' WHERE id=$1 FOR UPDATE', [guild]
    );
    const row = locked.rows[0];
    if (!row) throw new Error('guild not found');
    const balance = BigInt(row.gold_balance);
    const previous = await client.query<{ amount: string; cause_type: string; cause_id: string }>(
      'SELECT amount::text, cause_type, cause_id::text FROM ' + ledger + ' WHERE guild_id=$1 AND grant_key=$2',
      [guild, grantKey]
    );
    const existing = previous.rows[0];
    if (existing) {
      if (BigInt(existing.amount) !== amount || existing.cause_type !== causeType || existing.cause_id !== causeId) {
        throw new Error('gold grant key conflict');
      }
      await client.query('COMMIT');
      open = false;
      return { balance, replayed: true };
    }
    const next = checkedGoldBalance(balance, amount);
    await client.query('INSERT INTO ' + ledger +
      ' (id,guild_id,currency_id,amount,cause_type,cause_id,grant_key) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [randomUUID(), guild, 'gold', amount.toString(), causeType, causeId, grantKey]);
    const updated = await client.query('UPDATE ' + guilds + ' SET gold_balance=$2 WHERE id=$1', [guild, next.toString()]);
    if (updated.rowCount !== 1) throw new Error('gold balance update failed');
    await client.query('COMMIT');
    open = false;
    return { balance: next, replayed: false };
  } catch (error) {
    if (open) {
      try { await client.query('ROLLBACK'); } catch { destroy = true; }
    } else {
      destroy = true;
    }
    throw error;
  } finally {
    client.release(destroy);
  }
}
