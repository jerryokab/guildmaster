import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash,randomBytes } from 'node:crypto';
import Fastify from 'fastify';
import { protectStaging,readStagingAccess,stagingCredential } from '../../apps/api/src/staging-access.js';

const origin='https://guildmaster-test.up.railway.app';
const password=randomBytes(32).toString('base64url');
const hash=createHash('sha256').update(password).digest('hex');
const creds=JSON.stringify({tester:hash});
const authorization='Basic '+Buffer.from('tester:'+password).toString('base64');

test('staging access fails closed for invalid environment credentials',()=>{
  assert.throws(()=>readStagingAccess(undefined,origin));
  assert.throws(()=>readStagingAccess('{}',origin));
  assert.throws(()=>readStagingAccess(creds,'http://guildmaster-test.up.railway.app'));
  assert.throws(()=>readStagingAccess(creds,'https://other.invalid'));
  assert.throws(()=>readStagingAccess('{"tester":"password"}',origin));
});
test('staging credential verifier authenticates provisioned testers only',async()=>{
  const access=readStagingAccess(creds,origin);
  assert.equal(access.authenticate(authorization),'tester');
  assert.equal(access.authenticate(undefined),undefined);
  assert.equal(access.authenticate('Basic '+Buffer.from('stranger:'+password).toString('base64')),undefined);
  assert.equal(access.authenticate('Basic '+Buffer.from('tester:'+randomBytes(32).toString('base64url')).toString('base64')),undefined);
  const session=await access.verifier.verify(authorization);
  assert.equal(session?.subject,'tester');
  assert.equal(session?.issuer,'guildmaster-railway-test');
  assert.ok((session?.expiresAt??0)>Date.now());
});
test('all staging game/assets routes gated; mutation origin enforced; health is non-sensitive',async()=>{
  const app=Fastify();
  protectStaging(app,readStagingAccess(creds,origin));
  app.get('/',()=>({game:true}));
  app.get('/assets/index.js',()=>('asset'));
  app.get('/api/guild',()=>({game:true}));
  app.get('/api/health',()=>({status:'ok'}));
  app.post('/api/guild',()=>({game:true}));
  try{
    for(const url of ['/','/assets/index.js','/api/guild']){
      const rejected=await app.inject({url});
      assert.equal(rejected.statusCode,url==='/'?200:401);
      assert.equal(rejected.headers['www-authenticate'],undefined);
      if(url==='/'){
        assert.equal(rejected.headers['referrer-policy'],'same-origin');
        assert.match(rejected.body,/<form method="post" action="\/login">/);
        assert.doesNotMatch(rejected.body,/"game":true/);
      }
      const accepted=await app.inject({url,headers:{authorization}});
      assert.equal(accepted.statusCode,200);
      assert.equal(accepted.headers['cache-control'],'no-store');
      assert.equal(accepted.headers['referrer-policy'],'no-referrer');
    }
    assert.equal((await app.inject({url:'/api/health'})).statusCode,200);
    for(const headers of [{authorization},{authorization,origin:'https://foreign.invalid'}]){
      assert.equal((await app.inject({method:'POST',url:'/api/guild',headers})).statusCode,403);
    }
    assert.equal((await app.inject({method:'POST',url:'/api/guild',headers:{authorization,origin}})).statusCode,200);
  }finally{await app.close();}
});

test('browser form login issues opaque cookie and resolves verified identity; invalid requests remain gated',async()=>{
  const access=readStagingAccess(creds,origin);
  const app=Fastify();
  protectStaging(app,access);
  app.get('/',()=>({game:true}));
  app.get('/assets/index.js',()=>('asset'));
  app.get('/api/guild',async r=>({subject:(await access.verifier.verify(stagingCredential(r)))?.subject}));
  app.post('/api/guild',()=>({game:true}));
  const payload=new URLSearchParams({username:'tester',password}).toString();
  const headers={'content-type':'application/x-www-form-urlencoded',origin};
  const login=(body=payload,requestHeaders=headers)=>app.inject({method:'POST',url:'/login',headers:requestHeaders,payload:body});
  try{
    assert.equal((await login(payload,{...headers,origin:'https://foreign.invalid'})).statusCode,403);
    assert.equal((await login(payload,{...headers,origin:''})).statusCode,403);
    assert.equal((await login(payload,{...headers,origin:'null'})).statusCode,403);
    const wrong=await login(new URLSearchParams({username:'tester',password:randomBytes(32).toString('base64url')}).toString());
    assert.equal(wrong.statusCode,401);
    assert.equal(wrong.headers['set-cookie'],undefined);
    assert.equal(wrong.headers['referrer-policy'],'same-origin');
    assert.match(wrong.body,/Incorrect username or password/);
    const duplicate=await login(payload+'&username=tester');
    assert.equal(duplicate.statusCode,400);
    const loggedIn=await login();
    assert.equal(loggedIn.statusCode,303);
    assert.equal(loggedIn.headers.location,'/');
    const cookie=String(loggedIn.headers['set-cookie']);
    assert.match(cookie,/^__Host-guildmaster-test=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=28800; HttpOnly; Secure; SameSite=Strict$/);
    assert.ok(!cookie.includes(password));
    const pair=cookie.split(';')[0]??'';
    const auth={cookie:pair};
    assert.deepEqual((await app.inject({url:'/',headers:auth})).json(),{game:true});
    assert.equal((await app.inject({url:'/assets/index.js',headers:auth})).statusCode,200);
    assert.deepEqual((await app.inject({url:'/api/guild',headers:auth})).json(),{subject:'tester'});
    assert.equal((await app.inject({url:'/api/guild',headers:{cookie:pair+'; '+pair}})).statusCode,401);
    assert.equal((await app.inject({url:'/api/guild',headers:{cookie:pair+'x'}})).statusCode,401);
    assert.equal((await app.inject({url:'/api/guild',headers:{authorization:'Session '+pair.split('=')[1]}})).statusCode,401);
    assert.equal((await app.inject({method:'POST',url:'/api/guild',headers:auth})).statusCode,403);
    assert.equal((await app.inject({method:'POST',url:'/api/guild',headers:{...auth,origin}})).statusCode,200);
    const opaque='Session '+pair.split('=')[1];
    assert.equal((await access.verifier.verify(opaque))?.subject,'tester');
    assert.equal(await readStagingAccess(creds,origin).verifier.verify(opaque),undefined);
    const now=Date.now;
    try{
      Date.now=()=>now()+8*60*60*1000+1000;
      assert.equal(await access.verifier.verify(opaque),undefined);
    }finally{Date.now=now;}
  }finally{await app.close();}
});

test('staging session count is bounded and oldest session is evicted',async()=>{
  const access=readStagingAccess(creds,origin);
  const tokens=Array.from({length:6},()=>access.issueSession('tester',password));
  assert.ok(tokens.every(token=>typeof token==='string'));
  assert.equal(await access.verifier.verify('Session '+tokens[0]),undefined);
  assert.equal((await access.verifier.verify('Session '+tokens[5]))?.subject,'tester');
});
