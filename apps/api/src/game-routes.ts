import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type pg from 'pg';
import type { Principal } from '../../../packages/application/src/principal.js';
import type { Catalog } from '../../../packages/content-schema/src/catalog.js';
import { CommandError } from '../../../packages/contracts/src/command.js';
import { createGuild, readFoundedGuild } from '../../../packages/persistence/src/guild-founding.js';
import { hireCandidate, readRecruitment } from '../../../packages/persistence/src/recruitment.js';
import { labelRecruitment, readRoster } from '../../../packages/persistence/src/roster.js';
import { readOwnedGuild } from '../../../packages/persistence/src/authorized-guild.js';
import { catchUpGuild, gameEventHandlers, type EventHandlers } from '../../../packages/persistence/src/event-runner.js';
import { commandErrorResponse } from './command-errors.js';

export type GameDependencies = {
  pool: pg.Pool; catalog: Catalog; schema: string;
  principal: (request: FastifyRequest) => Promise<Principal>;
  events?:EventHandlers;
};
export function registerGameRoutes(api: FastifyInstance, deps: GameDependencies) {
  const {pool,catalog,schema} = deps;
  async function sync(p:Principal,guildId:string){
    const owned=await readOwnedGuild(pool,p,guildId,schema);
    await catchUpGuild(pool,owned.id,deps.events??gameEventHandlers,undefined,schema);
  }
  type GuildParams = {guildId:string};
  type HireParams = GuildParams & {candidateId:string};
  async function handle(request: FastifyRequest, reply: FastifyReply, action: (p:Principal)=>Promise<unknown>) {
    reply.header('Cache-Control','no-store');
    try {
      const principal = await deps.principal(request);
      if (request.method === 'POST' && request.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') {
        throw new CommandError('INVALID_REQUEST');
      }
      return await action(principal);
    } catch (error) {
      const response = commandErrorResponse(error,request.id);
      return reply.code(response.status).send(response.body);
    }
  }
  api.setErrorHandler((error, request, reply) => {
    const status = (error as {statusCode?:number}).statusCode;
    const response = commandErrorResponse(status && status >= 400 && status < 500 ? new CommandError('INVALID_REQUEST') : error,request.id);
    return reply.header('Cache-Control','no-store').code(response.status).send(response.body);
  });
  api.get('/api/guild', (r,w) => handle(r,w,async p=>{
    const guild=await readFoundedGuild(pool,p,catalog,undefined,schema);
    await sync(p,guild.id);
    return (await readRoster(pool,p,guild.id,catalog,schema)).guild;
  }));
  api.post('/api/guild', (r,w) => handle(r,w,p=>createGuild(pool,p,catalog,r.body,schema)));
  api.get<{Params:GuildParams}>('/api/guild/:guildId/members', (r,w) => handle(r,w,async p=>{
    await sync(p,r.params.guildId);
    return readRoster(pool,p,r.params.guildId,catalog,schema);
  }));
  api.get<{Params:GuildParams}>('/api/guild/:guildId/recruitment', (r,w) => handle(r,w,async p=>{
    await sync(p,r.params.guildId);
    return labelRecruitment(catalog,await readRecruitment(pool,p,r.params.guildId,catalog,undefined,schema));
  }));
  api.post<{Params:HireParams}>('/api/guild/:guildId/recruitment/:candidateId/hire', (r,w) => handle(r,w,async p=>{
    await sync(p,r.params.guildId);
    return hireCandidate(pool,p,r.params.guildId,r.params.candidateId,catalog,r.body,undefined,schema);
  }));
}
