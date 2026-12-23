import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { SessionVerifier, VerifiedSession } from '../../../packages/application/src/principal.js';

export const stagingIssuer = 'guildmaster-railway-test';
const digest = (value:string) => createHash('sha256').update(value, 'utf8').digest();
const cookieName = '__Host-guildmaster-test';
const sessionSeconds = 8 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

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

  function checkPassword(user:string,password:string):boolean {
    if(!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(user)||!tokenPattern.test(password))return false;
    const expected=users.get(user);
    return timingSafeEqual(digest(password),expected??Buffer.alloc(32)) && !!expected;
  }

  // Bounded, process-local opaque sessions. Only hashed session IDs retained in memory;
  // no password in cookies, no database changes, and restart revokes all sessions.
  const sessions=new Map<string,{subject:string;expiresAt:number}>();
  function issueSession(user:string,password:string):string|undefined {
    if(!checkPassword(user,password))return;
    const now=Date.now();
    for(const [key,session] of sessions)if(session.expiresAt<=now)sessions.delete(key);
    const existing=[...sessions].filter(([,session])=>session.subject===user);
    // Allow five active devices per tester; evict the oldest on a sixth login.
    while(existing.length>=5){
      const oldest=existing.shift();
      if(oldest)sessions.delete(oldest[0]);
    }
    const token=randomBytes(32).toString('base64url');
    sessions.set(digest(token).toString('hex'),{subject:user,expiresAt:now+sessionSeconds*1000});
    return token;
  }

  function verified(value:unknown):VerifiedSession|undefined {
    if (typeof value !== 'string' || value.length>256) return;
    if(value.startsWith('Session ')){
      const token=value.slice(8);
      if(!tokenPattern.test(token))return;
      const key=digest(token).toString('hex'), session=sessions.get(key);
      if(!session)return;
      if(session.expiresAt<=Date.now()||!users.has(session.subject)){
        sessions.delete(key);return;
      }
      return {issuer:stagingIssuer,subject:session.subject,expiresAt:session.expiresAt,revoked:false};
    }
    const match=/^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(value);
    if (!match?.[1]) return;
    const decoded=Buffer.from(match[1],'base64').toString('utf8');
    const i=decoded.indexOf(':');
    if(i<1)return;
    const subject=decoded.slice(0,i);
    if(!checkPassword(subject,decoded.slice(i+1)))return;
    return {issuer:stagingIssuer,subject,expiresAt:Date.now()+60_000,revoked:false};
  }
  const verifier:SessionVerifier={async verify(value) { return verified(value); }};
  return {origin,subjects:[...users.keys()],authenticate:(value:unknown)=>verified(value)?.subject,verifier,issueSession};
}
export type StagingAccess = ReturnType<typeof readStagingAccess>;

export function stagingCredential(request:FastifyRequest):string|undefined {
  // Explicit clients can still send Basic. Session scheme is internal only.
  if(request.headers.authorization!==undefined)
    return /^Basic /i.test(request.headers.authorization)?request.headers.authorization:undefined;
  const raw=request.headers.cookie;
  if(!raw||raw.length>4096)return;
  const entries=raw.split(';').map(part=>part.trim()).filter(part=>part.startsWith(cookieName+'='));
  if(entries.length!==1)return;
  const token=entries[0]?.slice(cookieName.length+1);
  return token&&tokenPattern.test(token)?'Session '+token:undefined;
}

function loginPage(error=false):string {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guildmaster – Test</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#191c20;color:#e8e2d5;font:16px system-ui}main{box-sizing:border-box;width:min(92vw,400px);background:#292c30;border:1px solid #67604e;border-radius:12px;padding:32px}h1{font-family:Georgia,serif;font-weight:normal;color:#e3c18a;margin:0 0 8px}p{line-height:1.55}label{display:block;margin:20px 0 6px}input,button{box-sizing:border-box;width:100%;padding:12px;font:inherit;border-radius:5px}input{background:#191c20;color:#fff;border:1px solid #777}button{margin-top:24px;background:#d9b677;color:#211d18;border:0;font-weight:700;cursor:pointer}input:focus-visible,button:focus-visible{outline:2px solid #fff;outline-offset:3px}.error{color:#ffb5a6}</style></head><body><main><h1>Guildmaster</h1><p>Private test environment</p>'+
    (error?'<p class="error" role="alert">Incorrect username or password. Try again.</p>':'')+
    '<form method="post" action="/login"><label for="username">Username</label><input id="username" name="username" autocomplete="username" maxlength="32" required autocapitalize="none" spellcheck="false"><label for="password">Password</label><input id="password" type="password" name="password" autocomplete="current-password" maxlength="43" required><button type="submit">Sign in</button></form></main></body></html>';
}

export function protectStaging(api:FastifyInstance, access:StagingAccess) {
  api.addContentTypeParser('application/x-www-form-urlencoded',{parseAs:'string',bodyLimit:1024},(_request,body,done)=>done(null,body));
  api.addHook('onRequest', async (request,reply)=>{
    reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff')
      .header('X-Frame-Options','DENY').header('Referrer-Policy','no-referrer')
      .header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    // Railway health probe is deliberately non-sensitive; no game data.
    if(request.method==='GET' && request.url==='/api/health')return;
    const login=request.method==='POST'&&request.url==='/login';
    if(login){
      if(request.headers.origin!==access.origin)return reply.code(403).send({error:'Origin rejected'});
      return;
    }
    if(!access.authenticate(stagingCredential(request))){
      // Do not rely on browser-native Basic auth dialogs. Only the public login form
      // is served; assets and every game API route remain gated.
      // HTML form POST navigation requires an actual Origin. no-referrer makes it null.
      // same-origin keeps cross-origin referrers suppressed and exact Origin checks intact.
      if(request.method==='GET'&&request.url==='/')return reply.header('Referrer-Policy','same-origin').type('text/html; charset=utf-8').send(loginPage());
      return reply.code(401).send({error:'Authentication required'});
    }
    if(!['GET','HEAD','OPTIONS'].includes(request.method) && request.headers.origin!==access.origin){
      return reply.code(403).send({error:'Origin rejected'});
    }
  });
  api.post('/login',{bodyLimit:1024},(request,reply)=>{
    if(request.headers['content-type']?.split(';')[0]?.trim()!=='application/x-www-form-urlencoded'||typeof request.body!=='string')
      return reply.code(415).send({error:'Unsupported login request'});
    const form=new URLSearchParams(request.body);
    const fields=[...form.keys()];
    if(fields.length!==2||form.getAll('username').length!==1||form.getAll('password').length!==1)
      return reply.code(400).send({error:'Invalid login request'});
    const token=access.issueSession(form.get('username')??'',form.get('password')??'');
    if(!token)return reply.header('Referrer-Policy','same-origin').code(401).type('text/html; charset=utf-8').send(loginPage(true));
    return reply.header('Set-Cookie',cookieName+'='+token+'; Path=/; Max-Age='+sessionSeconds+'; HttpOnly; Secure; SameSite=Strict')
      .header('Location','/').code(303).send();
  });
}
