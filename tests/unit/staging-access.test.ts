import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash,randomBytes } from 'node:crypto';
import Fastify from 'fastify';
import { protectStaging,readStagingAccess } from '../../apps/api/src/staging-access.js';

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
      assert.equal(rejected.statusCode,401);
      assert.match(String(rejected.headers['www-authenticate']??''),/Basic/);
      const accepted=await app.inject({url,headers:{authorization}});
      assert.equal(accepted.statusCode,200);
      assert.equal(accepted.headers['cache-control'],'no-store');
    }
    assert.equal((await app.inject({url:'/api/health'})).statusCode,200);
    for(const headers of [{authorization},{authorization,origin:'https://foreign.invalid'}]){
      assert.equal((await app.inject({method:'POST',url:'/api/guild',headers})).statusCode,403);
    }
    assert.equal((await app.inject({method:'POST',url:'/api/guild',headers:{authorization,origin}})).statusCode,200);
  }finally{await app.close();}
});
