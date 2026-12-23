// Isolated loopback-only browser regression; no Railway credentials/database.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { log } from 'node:console';
import Fastify from 'fastify';
import { protectStaging, readStagingAccess, stagingCredential } from '../apps/api/src/staging-access.ts';

const password=randomBytes(32).toString('base64url');
const hash=createHash('sha256').update(password).digest('hex');
const app=Fastify({logger:false});
// Only this disposable harness substitutes its own loopback origin. Production
// configuration validation and exact Origin authorization are unchanged.
const access=readStagingAccess(JSON.stringify({tester:hash}),'https://staging-test.up.railway.app');
protectStaging(app,access);
app.get('/',(_r,w)=>w.type('text/html').send('<!doctype html><h1>Authenticated test page</h1>'));
app.get('/api/guild',async r=>({subject:(await access.verifier.verify(stagingCredential(r)))?.subject}));
const driver='http://127.0.0.1:9515';
async function request(method,path,body){
  const res=await globalThis.fetch(driver+path,{method,headers:{'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:globalThis.AbortSignal.timeout(15000)});
  const result=await res.json();
  if(!res.ok||result.value?.error)throw new Error('ChromeDriver '+method+' '+path+' failed');
  return result.value;
}
async function until(fn,label){
  const end=Date.now()+15000;
  while(Date.now()<end){if(await fn())return;await delay(150);}
  throw new Error('Timed out: '+label);
}
let sessionPath;
try{
  access.origin=await app.listen({host:'127.0.0.1',port:0});
  await until(async()=> (await request('GET','/status')).ready,'ChromeDriver');
  const session=await request('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--no-sandbox']}}}});
  sessionPath='/session/'+session.sessionId;
  const exec=script=>request('POST',sessionPath+'/execute/sync',{script,args:[]});
  const find=async value=>(await request('POST',sessionPath+'/element',{using:'css selector',value}))['element-6066-11e4-a52e-4f735466cecf'];
  const type=async (selector,text)=>request('POST',sessionPath+'/element/'+await find(selector)+'/value',{text});
  const submit=async()=>request('POST',sessionPath+'/element/'+await find('button[type=submit]')+'/click',{});
  await request('POST',sessionPath+'/url',{url:access.origin+'/'});
  await until(()=>exec("return !!document.querySelector('#username')"),'login form');
  await type('#username','tester');
  await type('#password',randomBytes(32).toString('base64url'));
  await submit();
  await until(()=>exec("return document.querySelector('[role=alert]')?.textContent.includes('Incorrect username or password')"),'wrong password reaches verifier, not Origin rejection');
  await type('#username','tester');
  await type('#password',password);
  await submit();
  await until(()=>exec("return document.querySelector('h1')?.textContent==='Authenticated test page'"),'actual browser form login and cookie redirect');
  await request('POST',sessionPath+'/url',{url:access.origin+'/api/guild'});
  const body=await exec('return document.body.innerText');
  assert.equal(JSON.parse(body).subject,'tester');
  log('PASS: Chrome native staging form POST, wrong credential retry, valid cookie and verified subject.');
}finally{
  try{if(sessionPath)await request('DELETE',sessionPath);}finally{await app.close();}
}
