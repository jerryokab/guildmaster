import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { CommandError, commandDigest, jsonObject, parseCommand, uuid, type JsonObject } from '../../contracts/src/command.js';
import { requirePrincipal, type Principal } from '../../application/src/principal.js';
import { systemClock, type Clock } from '../../domain/src/ports.js';
import { assertGuildSynced } from './event-runner.js';
import { migrationSchema } from './migrations.js';

export type CommandScope = { kind: 'account' } | { kind: 'guild'; guildId: string };
export interface CommandDefinition {
  readonly type: string;
  readonly scope: CommandScope;
  readonly target: string | null;
  validatePayload(raw: unknown): JsonObject;
  // Trusted handler; use this same client and authorized scope for every SQL effect.
  mutate(client: pg.PoolClient, scopeId: string, payload: JsonObject): Promise<JsonObject>;
}
export async function executeCommand(pool: pg.Pool, principal: Principal, command: CommandDefinition, body: unknown, schema = 'guildmaster', clock:Clock=systemClock) {
  const owner = requirePrincipal(principal);
  const input = parseCommand(body, command.validatePayload);
  const digest = commandDigest(command.type, command.target, input.payload);
  const namespace = migrationSchema(schema);
  const isAccount = command.scope.kind === 'account';
  const scopeId = command.scope.kind === 'guild' ? uuid(command.scope.guildId) : owner;
  const column = isAccount ? 'account_id' : 'guild_id';
  const receipts = namespace + '.command_receipts';
  const client = await pool.connect();
  let open = false, destroy = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    open = true;
    const locked = isAccount
      ? await client.query('SELECT id FROM ' + namespace + '.accounts WHERE id=$1 FOR UPDATE', [owner])
      : await client.query('SELECT id FROM ' + namespace + '.guilds WHERE id=$1 AND owner_account_id=$2 FOR UPDATE', [scopeId, owner]);
    requirePrincipal(principal);
    if (locked.rowCount !== 1) throw new CommandError(isAccount ? 'UNAUTHENTICATED' : 'NOT_FOUND');
    const old = (await client.query<{command_type: string; request_digest: string; result: JsonObject}>(
      'SELECT command_type, request_digest, result FROM ' + receipts + ' WHERE ' + column + '=$1 AND client_request_id=$2',
      [scopeId, input.requestId])).rows[0];
    if (old) {
      if (old.command_type !== command.type || old.request_digest !== digest) throw new CommandError('RECEIPT_CONFLICT');
      const result = jsonObject(old.result);
      await client.query('COMMIT');
      open = false;
      return result;
    }
    if (!isAccount) await assertGuildSynced(client,scopeId,clock,schema);
    const result = jsonObject(await command.mutate(client, scopeId, input.payload));
    await client.query('INSERT INTO ' + receipts +
      ' (id,' + column + ',client_request_id,command_type,request_digest,result) VALUES ($1,$2,$3,$4,$5,$6)',
      [randomUUID(), scopeId, input.requestId, command.type, digest, JSON.stringify(result)]);
    await client.query('COMMIT');
    open = false;
    return result;
  } catch (error) {
    if (open) {
      try { await client.query('ROLLBACK'); } catch { destroy = true; }
    } else { destroy = true; }
    throw error;
  } finally { client.release(destroy); }
}
