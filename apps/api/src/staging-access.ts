import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { SessionVerifier } from '../../../packages/application/src/principal.js';

export const stagingIssuer = 'guildmaster-railway-test';
const digest = (value:string) => createHash('sha256').update(value, 'utf8').digest();

// Explicitly provisioned users only. Passwords must be randomly generated 32-byte
// base64url tokens, not human-chosen passwords. Only hashes are stored in settings.
export function readStagingAccess(raw:string|undefined, origin:string|undefined) {
  if (!raw || !origin) throw new Error('Staging access configuration required.');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin || !url.hostname.endsWith('.up.railway.app')) throw new Error('Invalid staging HTTPS origin.');
  let entries:unknown;
  try { entries=JSON.parse(raw) as unknown; } catch { throw new Error('Invalid staging access configuration.'); }
  if (!entries || typeof entries!=='object' || Array.isArray(entries)) throw new Error('Invalid staging access configuration.');
  const users=new Map<string,Buffer>();
  for (const [user,hash] of Object.entries(entries)) {
    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(user) || typeof hash!=='string' || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('Invalid staging tester entry.');
    users.set(user, Buffer.from(hash,'hex'));
  }
  if (!users.size || users.size>20) throw new Error('Invalid staging tester count.');
  function authenticate(value:unknown):string|undefined {
    if (typeof value !== 'string' || value.length>256) return;
    const match=/^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(value);
    if (!match?.[1]) return;
    const decoded=Buffer.from(match[1],'base64').toString('utf8');
    const i=decoded.indexOf(':');
    if(i<1)return;
    const user=decoded.slice(0,i), password=decoded.slice(i+1);
    if(!/^[A-Za-z0-9_-]{43}$/.test(password))return;
    const expected=users.get(user);
    if(!timingSafeEqual(digest(password),expected??Buffer.alloc(32))||!expected)return;
    return user;
  }
  const verifier:SessionVerifier={async verify(value) {
    const subject=authenticate(value);
    return subject ? {issuer:stagingIssuer, subject, expiresAt:Date.now()+60_000, revoked:false} : undefined;
  }};
  return {origin, subjects:[...users.keys()], authenticate, verifier};
}
export type StagingAccess = ReturnType<typeof readStagingAccess>;

export function protectStaging(api:FastifyInstance, access:StagingAccess) {
  api.addHook('onRequest', async (request,reply)=>{
    reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff')
      .header('X-Frame-Options','DENY').header('Referrer-Policy','no-referrer')
      .header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    // Railway health probe is deliberately non-sensitive; no game data.
    if(request.method==='GET' && request.url==='/api/health')return;
    if(!access.authenticate(request.headers.authorization)){
      return reply.header('WWW-Authenticate','Basic realm="Guildmaster Test", charset="UTF-8"').code(401).send({error:'Authentication required'});
    }
    if(!['GET','HEAD','OPTIONS'].includes(request.method) && request.headers.origin!==access.origin){
      return reply.code(403).send({error:'Origin rejected'});
    }
  });
}
