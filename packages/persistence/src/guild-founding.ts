import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Principal } from '../../application/src/principal.js';
import { requirePrincipal } from '../../application/src/principal.js';
import type { Catalog } from '../../content-schema/src/catalog.js';
import { CommandError, uuid } from '../../contracts/src/command.js';
import { startRegionId, validateFoundingPayload, validateGuildView, type GuildView } from '../../contracts/src/guild.js';
import { memberCapacity } from '../../domain/src/progression.js';
import { executeCommand } from './command-receipts.js';
import { migrationSchema } from './migrations.js';

interface GuildRow {
  id: string; name: string; banner_color: string; banner_pattern: string; start_region_id: string;
  level: string; xp: string; gold_balance: string; revision: string; member_count: string;
}
function safeCount(value: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0 || String(n) !== value) throw new Error('Unsupported persisted integer');
  return n;
}
function view(row: GuildRow, catalog: Catalog): GuildView {
  return validateGuildView({
    id: row.id, name: row.name, banner: { color: row.banner_color, pattern: row.banner_pattern },
    start_region_id: row.start_region_id, level: row.level, xp: row.xp, gold_balance: row.gold_balance,
    revision: row.revision, member_capacity: memberCapacity(catalog, safeCount(row.level)), member_count: safeCount(row.member_count)
  });
}
async function findFoundedGuild(db: pg.Pool | pg.PoolClient, owner: string, guild: string | null, namespace: string, catalog: Catalog): Promise<GuildView> {
  const result = await db.query<GuildRow>(
    'SELECT g.id, p.name, p.banner_color, p.banner_pattern, p.start_region_id, ' +
    'g.level::text, g.xp::text, g.gold_balance::text, g.revision::text, ' +
    '(SELECT count(*)::text FROM ' + namespace + '.members m WHERE m.guild_id=g.id AND m.dismissed_at IS NULL) AS member_count ' +
    'FROM ' + namespace + '.guilds g JOIN ' + namespace + '.guild_founding_profiles p ON p.guild_id=g.id ' +
    'WHERE g.owner_account_id=$1 AND ($2::uuid IS NULL OR g.id=$2)', [owner,guild]);
  const row = result.rows[0];
  if (!row) throw new CommandError('NOT_FOUND');
  return view(row,catalog);
}

// Internal use cases; compose with a trusted verified session adapter, never a debug HTTP login.
export async function readFoundedGuild(pool: pg.Pool | pg.PoolClient, principal: Principal, catalog: Catalog,
  guildId?: string, schema = 'guildmaster'): Promise<GuildView> {
  const owner = requirePrincipal(principal);
  return findFoundedGuild(pool, owner, guildId === undefined ? null : uuid(guildId), migrationSchema(schema), catalog);
}
export async function createGuild(pool: pg.Pool, principal: Principal, catalog: Catalog,
  body: unknown, schema = 'guildmaster'): Promise<GuildView> {
  const namespace = migrationSchema(schema);
  const start = catalog.balance.guild;
  // Catalog is selected by the server, not the command body.
  memberCapacity(catalog, start.startingLevel);
  const receipt = await executeCommand(pool, principal, {
    type: 'guild.create', scope: { kind: 'account' }, target: null, validatePayload: validateFoundingPayload,
    async mutate(client, owner, raw) {
      if ((await client.query('SELECT id FROM ' + namespace + '.guilds WHERE owner_account_id=$1', [owner])).rowCount) {
        throw new CommandError('GUILD_EXISTS');
      }
      const payload = validateFoundingPayload(raw);
      const id = randomUUID();
      await client.query('INSERT INTO ' + namespace + '.guilds(id,owner_account_id,save_schema_version,revision,level,xp,gold_balance) ' +
        'VALUES ($1,$2,$3,0,$4,$5,$6)', [id,owner,catalog.manifest.saveSchemaVersion,start.startingLevel,start.startingXp,start.startingGold]);
      await client.query('INSERT INTO ' + namespace + '.guild_founding_profiles(guild_id,name,banner_color,banner_pattern,start_region_id) ' +
        'VALUES ($1,$2,$3,$4,$5)', [id,payload.name,payload.banner.color,payload.banner.pattern,startRegionId]);
      return findFoundedGuild(client, owner, id, namespace, catalog);
    }
  }, body, schema);
  return validateGuildView(receipt);
}
