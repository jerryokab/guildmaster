// Test-only subprocess: intentionally exits without draining its DB pool after a committed claim.
import {createTestPool} from '../../packages/persistence/src/connection.js';
import {claimNextGuildEvent,type GuildActivityScope} from '../../packages/persistence/src/activities.js';
import {catchUpGuild,eventLeaseMs} from '../../packages/persistence/src/event-runner.js';
import {migrationSchema} from '../../packages/persistence/src/migrations.js';
const [schema,guild,mode,iso]=process.argv.slice(2);
if(!schema?.startsWith('guildmaster_test_')||!guild||!iso||!['claim','recover'].includes(mode??''))throw new Error('Invalid test fixture arguments');
const pool=createTestPool(process.env.TEST_DATABASE_URL),clock={now:()=>new Date(iso)},q=migrationSchema(schema);
if(mode==='claim'){
  const claim=await claimNextGuildEvent(pool,guild,clock,eventLeaseMs,schema);
  // Flush the result before simulating an abrupt stop.
  process.stdout.write(JSON.stringify({status:claim.status})+'\n',()=>process.exit(0));
}else{
  try{
    const handlers=new Map([['fixture.restart',async(s:GuildActivityScope)=>{await s.client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[s.guildId]);}]]);
    console.log(JSON.stringify(await catchUpGuild(pool,guild,handlers,clock,schema)));
  }finally{await pool.end();}
}
