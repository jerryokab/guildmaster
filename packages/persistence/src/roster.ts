import type pg from 'pg';
import type { Principal } from '../../application/src/principal.js';
import type { Catalog } from '../../content-schema/src/catalog.js';
import type { LabeledAttribute, MemberView, RecruitView, RosterView } from '../../contracts/src/member.js';
import type { RecruitmentAttribute, RecruitmentView } from '../../contracts/src/recruitment.js';
import { readFoundedGuild } from './guild-founding.js';
import { assertGuildSynced } from './event-runner.js';
import { migrationSchema } from './migrations.js';

// MS1 only supports the registered MS1 catalog. Fail closed on an unknown version;
// historical catalog selection is a separate story.
function label(catalog: Catalog, definitions: readonly {id:string;version:number;labelKey:string}[], id:string, version:number) {
  const definition = definitions.find(d => d.id === id && d.version === version);
  const value = definition && catalog.en.texts[definition.labelKey];
  if (!value) throw new Error('Unsupported content version');
  return value;
}
function attributes(catalog: Catalog, items: RecruitmentAttribute[]): LabeledAttribute[] {
  return items.map(a => ({...a, label: label(catalog, catalog.definitions.attributes, a.id, a.version)}));
}
export function labelRecruitment(catalog: Catalog, view: RecruitmentView): RecruitView {
  return {...view, candidates: view.candidates.map(c => ({...c,
    class_label: label(catalog, catalog.definitions.classes, c.class_id, c.class_version),
    attributes: attributes(catalog, c.attributes)}))};
}
export async function readRoster(pool: pg.Pool, principal: Principal, guildId: string, catalog: Catalog, schema='guildmaster'): Promise<RosterView> {
  const q = migrationSchema(schema), client = await pool.connect();
  let open = false, discard = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    open = true;
    const guild = await readFoundedGuild(client, principal, catalog, guildId, schema);
    await assertGuildSynced(client,guild.id,undefined,schema);
    const rows = await client.query<Omit<MemberView, 'class_label' | 'attributes'>>(
      'SELECT id,name,class_definition_id AS class_id,class_definition_version AS class_version,level::text,xp::text FROM ' +
      q + '.members WHERE guild_id=$1 AND dismissed_at IS NULL ORDER BY created_at,id', [guild.id]);
    const members: MemberView[] = [];
    for (const m of rows.rows) {
      const result = await client.query<RecruitmentAttribute>(
        'SELECT attribute_id AS id,attribute_version AS version,base_value::text AS value FROM ' +
        q + '.member_attributes WHERE guild_id=$1 AND member_id=$2 ORDER BY attribute_id', [guild.id,m.id]);
      members.push({...m, class_label:label(catalog,catalog.definitions.classes,m.class_id,m.class_version),
        attributes:attributes(catalog,result.rows)});
    }
    await client.query('COMMIT');
    open = false;
    return {guild,members};
  } finally {
    if (open) { try { await client.query('ROLLBACK'); } catch { discard = true; } }
    client.release(discard);
  }
}
