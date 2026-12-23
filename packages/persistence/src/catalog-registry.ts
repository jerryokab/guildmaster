import type pg from 'pg';
import { validateCatalog, type Catalog } from '../../content-schema/src/catalog.js';
import { migrationSchema } from './migrations.js';

// Registry snapshot includes the entire validated bundle, so a release ID cannot
// silently acquire different balance, localization or definition contents.
function snapshot(catalog: Catalog): string {
  return JSON.stringify({...catalog.manifest, bundle:catalog});
}
export async function assertRegisteredCatalog(client: pg.PoolClient, namespace: string, catalog: Catalog) {
  const result=await client.query('SELECT 1 FROM '+namespace+'.content_releases WHERE release_id=$1 AND rules_version_id=$2 AND save_schema_version=$3 AND manifest=$4::jsonb',
    [catalog.manifest.releaseId,catalog.manifest.rulesVersionId,catalog.manifest.saveSchemaVersion,snapshot(catalog)]);
  if (result.rowCount!==1) throw new Error('catalog not registered or version mismatch');
}
// Explicit trusted internal bootstrap; no runtime route, external publication or
// automatic migration seed. Serialize registrations with a dedicated xact lock.
export async function registerCatalog(pool: pg.Pool, input: Catalog, schema='guildmaster') {
  const catalog=validateCatalog(input), namespace=migrationSchema(schema);
  const c=await pool.connect(); let open=false, discard=false;
  try {
    await c.query('BEGIN ISOLATION LEVEL READ COMMITTED'); open=true;
    await c.query('SELECT pg_advisory_xact_lock(473921, 12)');
    const m=catalog.manifest;
    await c.query('INSERT INTO '+namespace+'.rules_versions(version_id) VALUES ($1) ON CONFLICT DO NOTHING',[m.rulesVersionId]);
    await c.query('INSERT INTO '+namespace+'.content_releases(release_id,rules_version_id,save_schema_version,manifest) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      [m.releaseId,m.rulesVersionId,m.saveSchemaVersion,snapshot(catalog)]);
    await assertRegisteredCatalog(c,namespace,catalog);
    const d=catalog.definitions;
    const groups=[['attribute',d.attributes],['class',d.classes],['category',d.categories],['effect',d.effects],['mission',d.missions]] as const;
    for (const [kind,rows] of groups) for (const row of rows) {
      const key=[kind,row.id,row.version];
      const payload=JSON.stringify(row);
      await c.query('INSERT INTO '+namespace+'.content_definitions(kind,definition_id,definition_version,introduced_in_release_id,payload) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [...key,m.releaseId,payload]);
      if ((await c.query('SELECT 1 FROM '+namespace+'.content_definitions WHERE kind=$1 AND definition_id=$2 AND definition_version=$3 AND payload=$4::jsonb',[...key,payload])).rowCount!==1) {
        throw new Error('immutable content definition mismatch');
      }
    }
    await c.query('COMMIT'); open=false;
  } finally {
    if(open) { try { await c.query('ROLLBACK'); } catch { discard=true; } }
    c.release(discard);
  }
}

// Read an immutable registered release for historically accepted reward rules.
export async function readRegisteredCatalog(client:pg.PoolClient,namespace:string,releaseId:string,rulesVersionId:string):Promise<Catalog>{
  const row=(await client.query<{bundle:unknown}>("SELECT manifest->'bundle' AS bundle FROM "+namespace+'.content_releases WHERE release_id=$1 AND rules_version_id=$2',[releaseId,rulesVersionId])).rows[0];
  if(!row)throw new Error('Missing historical catalog');
  const catalog=validateCatalog(row.bundle);
  if(catalog.manifest.releaseId!==releaseId||catalog.manifest.rulesVersionId!==rulesVersionId)throw new Error('Historical catalog mismatch');
  await assertRegisteredCatalog(client,namespace,catalog);
  return catalog;
}
