import type pg from 'pg';
import {requirePrincipal,type Principal} from '../../application/src/principal.js';
import {CommandError,exactFields,plainObject,invalid,uuid,jsonObject} from '../../contracts/src/command.js';
import {utcDate} from '../../domain/src/activity.js';
import {systemClock,type Clock} from '../../domain/src/ports.js';
import {withGuildActivityTransaction} from './activities.js';
import {executeCommand} from './command-receipts.js';
import {assertGuildSynced} from './event-runner.js';
import {migrationSchema} from './migrations.js';

const pageSize=50;
export async function readMissionReports(pool:pg.Pool,p:Principal,guildId:string,query:unknown,clock:Clock=systemClock,schema='guildmaster'){
  requirePrincipal(p);
  const args=plainObject(query);
  if(Object.keys(args).some(k=>k!=='before'))invalid();
  const before=Object.hasOwn(args,'before')?uuid(args.before):null,q=migrationSchema(schema);
  return withGuildActivityTransaction(pool,guildId,async scope=>{
    if((await scope.client.query('SELECT 1 FROM '+q+'.guilds WHERE id=$1 AND owner_account_id=$2',[scope.guildId,requirePrincipal(p)])).rowCount!==1)throw new CommandError('NOT_FOUND');
    await assertGuildSynced(scope.client,scope.guildId,clock,schema);
    let cursor:Date|null=null;
    if(before!==null){
      const r=(await scope.client.query<{resolved_at:Date}>('SELECT resolved_at FROM '+q+'.mission_reports WHERE guild_id=$1 AND id=$2',[scope.guildId,before])).rows[0];
      if(!r)throw new CommandError('NOT_FOUND');cursor=r.resolved_at;
    }
    const rows=(await scope.client.query<{id:string;run_id:string;snapshot:unknown;resolved_at:Date;read_at:Date|null}>(
      'SELECT r.id,r.run_id,r.snapshot,r.resolved_at,s.read_at FROM '+q+'.mission_reports r LEFT JOIN '+q+
      '.report_reads s ON s.guild_id=r.guild_id AND s.report_id=r.id WHERE r.guild_id=$1 AND ($2::timestamptz IS NULL OR (r.resolved_at,r.id)<($2::timestamptz,$3::uuid)) ORDER BY r.resolved_at DESC,r.id DESC LIMIT $4',
      [scope.guildId,cursor,before,pageSize+1])).rows;
    const page=rows.slice(0,pageSize),revision=(await scope.client.query<{revision:string}>('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[scope.guildId])).rows[0]!.revision;
    return {guild_id:scope.guildId,revision,reports:page.map(r=>({id:r.id,run_id:r.run_id,resolved_at:utcDate(r.resolved_at).toISOString(),
      read_at:r.read_at===null?null:utcDate(r.read_at).toISOString(),snapshot:jsonObject(r.snapshot)})),
      next_before:rows.length>pageSize?page.at(-1)!.id:null};
  },clock,schema);
}
export function markMissionReportRead(pool:pg.Pool,p:Principal,guildId:string,reportId:string,body:unknown,clock:Clock=systemClock,schema='guildmaster'){
  const id=uuid(reportId),q=migrationSchema(schema);
  return executeCommand(pool,p,{type:'mission.report.read',scope:{kind:'guild',guildId},target:id,
    validatePayload(raw){exactFields(raw,[]);return {};},
    async mutate(client,guild){
      const at=utcDate(clock.now());
      await assertGuildSynced(client,guild,{now:()=>at},schema);
      const report=(await client.query<{resolved_at:Date}>('SELECT resolved_at FROM '+q+'.mission_reports WHERE guild_id=$1 AND id=$2',[guild,id])).rows[0];
      if(!report)throw new CommandError('NOT_FOUND');
      if(at<report.resolved_at)throw new Error('Report read before resolution');
      const inserted=await client.query('INSERT INTO '+q+'.report_reads(guild_id,report_id,read_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[guild,id,at]);
      if(inserted.rowCount===1){
        if((await client.query('UPDATE '+q+'.guilds SET revision=revision+1 WHERE id=$1',[guild])).rowCount!==1)throw new Error('Guild revision failed');
      }
      const row=(await client.query<{read_at:Date}>('SELECT read_at FROM '+q+'.report_reads WHERE guild_id=$1 AND report_id=$2',[guild,id])).rows[0];
      if(!row)throw new Error('Report read status missing');
      const revision=(await client.query<{revision:string}>('SELECT revision::text FROM '+q+'.guilds WHERE id=$1',[guild])).rows[0]!.revision;
      return {report_id:id,read_at:utcDate(row.read_at).toISOString(),revision};
    }
  },body,schema,clock);
}
