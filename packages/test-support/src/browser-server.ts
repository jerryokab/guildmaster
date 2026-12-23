// Explicit local-only fixture composition. Never imported by ordinary API startup.
import { randomUUID } from 'node:crypto';
import { createApi } from '../../../apps/api/src/server.js';
import { assertTestEnvironment } from '../../application/src/environment.js';
import { resolvePrincipal } from '../../application/src/principal.js';
import { loadCatalog } from '../../content-schema/src/load.js';
import { CommandError } from '../../contracts/src/command.js';
import { createTestPool } from '../../persistence/src/connection.js';
import { loadMigrations, migrationSchema, runMigrations } from '../../persistence/src/migrations.js';
import { registerCatalog } from '../../persistence/src/catalog-registry.js';
import { accountLookup } from '../../persistence/src/authorized-guild.js';
import { createTestVerifier } from './test-auth.js';

assertTestEnvironment(process.env.APP_ENV);
const pool=createTestPool(process.env.TEST_DATABASE_URL);
const schema='guildmaster_test_'+randomUUID().replaceAll('-','');
const q=migrationSchema(schema);
let owned=false;
try{
  if((await pool.query('SELECT 1 FROM pg_namespace WHERE nspname=$1',[schema])).rowCount!==0) throw new Error('Fixture schema already exists');
  owned=true;
  await runMigrations(pool,await loadMigrations(),schema);
  const catalog=await loadCatalog();
  await registerCatalog(pool,catalog,schema);
  const account=randomUUID(),subject='browser-'+randomUUID(),token=randomUUID();
  await pool.query('INSERT INTO '+q+'.accounts(id) VALUES ($1)',[account]);
  await pool.query('INSERT INTO '+q+'.account_identities VALUES ($1,$2,$3)',['local-browser-fixture',subject,account]);
  const verifier=createTestVerifier(new Map([[token,{issuer:'local-browser-fixture',subject,expiresAt:Date.now()+3600000,revoked:false}]]));
  // Test-process-only clock control via OS signal; never an HTTP route.
  let offset=0;
  const advance=()=>{offset+=86400000;};
  process.on('SIGUSR2',advance);
  const api=createApi(false,{pool,catalog,schema,clock:{now:()=>new Date(Date.now()+offset)},principal:request=>{
    // Local disposable single-account browser fixture; no browser-chosen principal or token.
    if(request.headers.origin && request.headers.origin!=='http://127.0.0.1:5173') throw new CommandError('UNAUTHENTICATED');
    return resolvePrincipal(verifier,accountLookup(pool,schema),token);
  }});
  try {
    await api.listen({host:'127.0.0.1',port:3001});
    console.log('Isolated browser fixture ready');
    await new Promise<void>(resolve=>{
      process.once('SIGINT',resolve);
      process.once('SIGTERM',resolve);
    });
  }finally{process.off('SIGUSR2',advance);await api.close();}
}finally{
  try{if(owned)await pool.query('DROP SCHEMA IF EXISTS '+q+' CASCADE');}
  finally{await pool.end();}
}
