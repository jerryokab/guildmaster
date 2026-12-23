import { readEnvironment } from '../../../packages/application/src/environment.js';
import { runWorkerPass, pollMs } from '../../../packages/persistence/src/event-runner.js';
import { assertDatabaseConnection, createPool } from '../../../packages/persistence/src/connection.js';

const environment = readEnvironment(process.env.APP_ENV);
if (environment === 'production') throw new Error('Production deployment is not enabled.');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const pool = createPool(url);
try { await assertDatabaseConnection(pool); } catch {
  await pool.end();
  throw new Error('Worker could not connect to database.');
}
console.info('Worker ready; durable due-event polling enabled.');
let stopping=false;
let timer:ReturnType<typeof setTimeout>|undefined;
let active:Promise<void>|undefined;
async function tick(){
  try{
    const result=await runWorkerPass(pool);
    if(result.failed)console.warn('Worker pass deferred one or more failed guilds:',result.failed);
  }catch{console.warn('Worker event discovery unavailable; will retry.');}
}
function schedule(){
  if(stopping)return;
  timer=setTimeout(()=>{
    active=tick().finally(()=>{active=undefined;schedule();});
  },pollMs);
}
schedule();
function stop(){
  if(stopping)return;
  stopping=true;
  clearTimeout(timer);
  void (async()=>{await active;await pool.end();})().catch(()=>{process.exitCode=1;});
}
for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,stop);
