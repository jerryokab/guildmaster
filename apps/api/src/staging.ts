import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import Fastify from 'fastify';
import type pg from 'pg';
import { resolvePrincipal } from '../../../packages/application/src/principal.js';
import { loadCatalog } from '../../../packages/content-schema/src/load.js';
import { accountLookup } from '../../../packages/persistence/src/authorized-guild.js';
import { registerCatalog } from '../../../packages/persistence/src/catalog-registry.js';
import { assertDatabaseConnection,createPool } from '../../../packages/persistence/src/connection.js';
import { loadMigrations,runMigrations } from '../../../packages/persistence/src/migrations.js';
import { runWorkerPass } from '../../../packages/persistence/src/event-runner.js';
import { registerGameRoutes } from './game-routes.js';
import { protectStaging,readStagingAccess,stagingCredential,stagingIssuer } from './staging-access.js';

function stagingDatabase() {
  if(process.env.APP_ENV!=='staging'||process.env.RAILWAY_ENVIRONMENT_NAME!=='test') throw new Error('Dedicated Railway test environment required.');
  const raw=process.env.DATABASE_URL;
  const name=process.env.STAGING_DATABASE_NAME;
  if(!raw||!name||!/^[a-z][a-z0-9_]{0,62}$/.test(name)||['guildmaster_dev','guildmaster_test','postgres'].includes(name))throw new Error('Dedicated staging database required.');
  const url=new URL(raw);
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname.endsWith('.railway.internal')||url.pathname!=='/'+name||!url.password)throw new Error('Private staging database required.');
  return {pool:createPool(raw),name};
}

async function provisionAccounts(pool:pg.Pool,subjects:readonly string[]) {
  const client=await pool.connect();let open=false,discard=false;
  try{
    await client.query('BEGIN');open=true;
    await client.query('SELECT pg_advisory_xact_lock(473921, 25)');
    for(const subject of subjects){
      const existing=await client.query('SELECT 1 FROM guildmaster.account_identities WHERE issuer=$1 AND subject=$2',[stagingIssuer,subject]);
      if(existing.rowCount)continue;
      const id=randomUUID();
      await client.query('INSERT INTO guildmaster.accounts(id) VALUES ($1)',[id]);
      await client.query('INSERT INTO guildmaster.account_identities(issuer,subject,account_id) VALUES ($1,$2,$3)',[stagingIssuer,subject,id]);
    }
    await client.query('COMMIT');open=false;
  }finally{
    if(open){try{await client.query('ROLLBACK');}catch{discard=true;}}
    client.release(discard);
  }
}

async function main(){
  const role=process.env.STAGING_ROLE;
  if(role!=='game'&&role!=='worker')throw new Error('Explicit staging role required.');
  const access=role==='game'?readStagingAccess(process.env.STAGING_TESTER_HASHES,process.env.STAGING_ORIGIN):undefined;
  const {pool,name}=stagingDatabase();
  let stopped=false;
  const stop=()=>{stopped=true;};
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{
    await assertDatabaseConnection(pool);
    const db=await pool.query<{name:string;version:string}>("SELECT current_database() AS name,current_setting('server_version_num') AS version");
    if(db.rows[0]?.name!==name||Math.floor(Number(db.rows[0]?.version)/10000)!==17)throw new Error('PostgreSQL 17 staging database required.');
    // Both roles run the serialized forward-only migration/bootstrap; no fixtures.
    await runMigrations(pool,await loadMigrations());
    const catalog=await loadCatalog();
    await registerCatalog(pool,catalog);
    if(role==='worker'){
      console.info('Staging worker ready.');
      while(!stopped){
        try{
          const result=await runWorkerPass(pool);
          if(result.failed)console.warn('Worker pass deferred failed guilds:',result.failed);
        }catch{console.warn('Worker event discovery unavailable; will retry.');}
        if(!stopped)await delay(5000);
      }
      return;
    }
    if(!access)throw new Error('Staging access required.');
    await provisionAccounts(pool,access.subjects);
    const dist=new URL('../../../dist/web/',import.meta.url);
    const index=await readFile(new URL('index.html',dist));
    const api=Fastify({logger:false,genReqId:()=>randomUUID()});
    protectStaging(api,access);
    api.get('/api/health',async(_r,w)=>{
      try{await assertDatabaseConnection(pool);return {status:'ok',service:'api',milestone:'MS2'};}
      catch{return w.code(503).send({status:'unavailable'});}
    });
    registerGameRoutes(api,{pool,catalog,schema:'guildmaster',principal:r=>resolvePrincipal(access.verifier, accountLookup(pool),stagingCredential(r))});
    api.get('/',(_r,w)=>w.type('text/html').send(index));
    api.get<{Params:{file:string}}>('/assets/:file',async(r,w)=>{
      const file=r.params.file;
      if(!/^[A-Za-z0-9_-]+\.(js|css)$/.test(file))return w.code(404).send();
      try{
        const data=await readFile(new URL('assets/'+file,dist));
        return w.type(file.endsWith('.css')?'text/css':'text/javascript').send(data);
      }catch{return w.code(404).send();}
    });
    const port=Number(process.env.PORT);
    if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid PORT.');
    try{
      await api.listen({host:'0.0.0.0',port});
      console.info('Private staging game ready.');
      while(!stopped)await delay(500);
    }finally{await api.close();}
  }finally{await pool.end();}
}
main().catch(()=>{console.error('Staging startup failed; check configuration and database readiness.');process.exitCode=1;});
