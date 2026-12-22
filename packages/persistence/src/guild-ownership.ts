import type pg from 'pg';
import { migrationSchema } from './migrations.js';

export interface GuildOwnership {
  id: string;
  owner_account_id: string;
  save_schema_version: number;
  revision: string;
}

// Internal persistence boundary. DEV-010 must obtain ownerId from a verified principal.
export async function findOwnedGuild(
  db: pg.Pool | pg.PoolClient, ownerId: string, guildId: string, schema = 'guildmaster'
): Promise<GuildOwnership | undefined> {
  const table = migrationSchema(schema) + '.guilds';
  const result = await db.query<GuildOwnership>(
    'SELECT id, owner_account_id, save_schema_version, revision::text FROM ' + table +
    ' WHERE id = $1 AND owner_account_id = $2', [guildId, ownerId]
  );
  return result.rows[0];
}
