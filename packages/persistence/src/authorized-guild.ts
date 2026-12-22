import type pg from 'pg';
import { CommandError, uuid } from '../../contracts/src/command.js';
import { requirePrincipal, type Principal } from '../../application/src/principal.js';
import { findOwnedGuild } from './guild-ownership.js';
import { migrationSchema } from './migrations.js';

export function accountLookup(pool: pg.Pool, schema = 'guildmaster') {
  const table = migrationSchema(schema) + '.account_identities';
  return async (issuer: string, subject: string): Promise<string | undefined> =>
    (await pool.query<{account_id: string}>('SELECT account_id FROM ' + table + ' WHERE issuer=$1 AND subject=$2', [issuer, subject])).rows[0]?.account_id;
}
export async function readOwnedGuild(pool: pg.Pool, principal: Principal, guildId: unknown, schema = 'guildmaster') {
  const owner = requirePrincipal(principal);
  const guild = await findOwnedGuild(pool, owner, uuid(guildId), schema);
  if (!guild) throw new CommandError('NOT_FOUND');
  return { id: guild.id, revision: guild.revision };
}
