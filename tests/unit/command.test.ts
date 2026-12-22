import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createApi } from '../../apps/api/src/server.js';
import { commandErrorResponse } from '../../apps/api/src/command-errors.js';
import { canonicalJson, commandDigest, CommandError, exactFields, invalid, parseCommand } from '../../packages/contracts/src/command.js';
import { requirePrincipal, resolvePrincipal } from '../../packages/application/src/principal.js';
import { createTestVerifier } from '../../packages/test-support/src/test-auth.js';

const payload = (raw: unknown) => {
  const value = exactFields(raw, ['label']);
  if (typeof value.label !== 'string') return invalid();
  return { label: value.label };
};
test('DEV-010 strict command envelope and payload reject client-authoritative fields', () => {
  assert.deepEqual(parseCommand({ client_request_id: 'a_1', payload: { label: 'Demo' } }, payload),
    { requestId: 'a_1', payload: { label: 'Demo' } });
  for (const key of ['owner_account_id', 'guild_id', 'gold', 'xp', 'price', 'chance', 'duration', 'state', 'rng_seed']) {
    assert.throws(() => parseCommand({ client_request_id: 'a', payload: { label: 'Demo', [key]: 1 } }, payload), /INVALID_REQUEST/);
  }
  for (const body of [null, [], {client_request_id:'',payload:{}}, {client_request_id:'x'.repeat(129),payload:{}},
    {client_request_id:'a',payload:{label:4}}, {client_request_id:'a',payload:{label:'a'},command_type:'cheat'}]) {
    assert.throws(() => parseCommand(body, payload), /INVALID_REQUEST/);
  }
});
test('DEV-010 canonical digest is stable, typed and target-sensitive', () => {
  const id = randomUUID();
  const a = commandDigest('demo', id, { b:[1,2], a:{z: true, x:'value'} });
  assert.equal(a, commandDigest('demo', id.toUpperCase(), { a:{x:'value',z:true}, b:[1,2] }));
  for (const changed of [commandDigest('other',id,{b:[1,2],a:{z:true,x:'value'}}),
    commandDigest('demo',randomUUID(),{b:[1,2],a:{z:true,x:'value'}}),
    commandDigest('demo',id,{b:[2,1],a:{z:true,x:'value'}}),
    commandDigest('demo',id,{b:['1',2],a:{z:true,x:'value'}})]) assert.notEqual(a, changed);
  for (const value of [undefined, NaN, Infinity, 1.5, 2**53, 1n, new Date(), [undefined], {x:undefined}, Array(2)]) {
    assert.throws(() => canonicalJson(value), /INVALID_REQUEST/);
  }
  assert.throws(() => canonicalJson('x'.repeat(65537)), /INVALID_REQUEST/);
  const cyclic: Record<string,unknown> = {}; cyclic.self = cyclic;
  assert.throws(() => canonicalJson(cyclic), /INVALID_REQUEST/);
});
test('DEV-010 principal is issued only from verified mapped identity; no test auth in live', async () => {
  const accountId = randomUUID();
  const active = { issuer:'test', subject:'one', revoked:false, expiresAt:Date.now()+60000 };
  const sessions = new Map([['active',active],['expired',{...active,expiresAt:Date.now()-1}],['revoked',{...active,revoked:true}],['unmapped',{...active,subject:'unknown'}]]);
  for (const env of ['production','development','invalid']) assert.throws(() => createTestVerifier(sessions,env));
  const adapter = createTestVerifier(sessions,'test');
  const lookup = async (issuer:string, subject:string) => issuer==='test' && subject==='one' ? accountId : undefined;
  for (const session of [undefined,null,accountId,{accountId},'expired','revoked','unmapped','unknown']) {
    await assert.rejects(resolvePrincipal(adapter,lookup,session), /UNAUTHENTICATED/);
  }
  const principal = await resolvePrincipal(adapter,lookup,'active');
  assert.equal(requirePrincipal(principal),accountId);
  assert.throws(() => requirePrincipal({accountId}), /UNAUTHENTICATED/);
  assert.throws(() => requirePrincipal({...principal}), /UNAUTHENTICATED/);
  sessions.set('active',{...active,revoked:true});
  await assert.rejects(resolvePrincipal(adapter,lookup,'active'), /UNAUTHENTICATED/);
});
test('DEV-010 adapter returns safe error envelope via isolated injection; no deployed route', async () => {
  const app = createApi();
  app.get('/fixture-only', async (request, reply) => {
    const failure = commandErrorResponse(new Error('private database details'),request.id);
    return reply.code(failure.status).send(failure.body);
  });
  try {
    const response = await app.inject({url:'/fixture-only'});
    assert.equal(response.statusCode,500);
    assert.deepEqual(Object.keys(response.json().error).sort(),['code','messageKey','requestId']);
    assert.equal(response.json().error.code,'INTERNAL_ERROR');
    assert.doesNotMatch(response.body,/private database/);
    for (const [code,status] of [['INVALID_REQUEST',400],['UNAUTHENTICATED',401],['NOT_FOUND',404],['RECEIPT_CONFLICT',409],['UNAVAILABLE',503]] as const) {
      assert.deepEqual(commandErrorResponse(new CommandError(code),'server-id'),
        {status,body:{error:{code,messageKey:'error.'+code.toLowerCase(),requestId:'server-id'}}});
    }
  } finally { await app.close(); }
});

test('DEV-010 request-local principal cannot be used after expiry', async (context) => {
  const accountId = randomUUID();
  const baseline = Date.now();
  const now = context.mock.method(Date, 'now', () => baseline);
  const verifier = createTestVerifier(new Map([['active',{issuer:'test',subject:'one',revoked:false,expiresAt:baseline+1000}]]),'test');
  const principal = await resolvePrincipal(verifier,async () => accountId,'active');
  assert.equal(requirePrincipal(principal),accountId);
  now.mock.mockImplementation(() => baseline+1000);
  assert.throws(() => requirePrincipal(principal),/UNAUTHENTICATED/);
  await assert.rejects(resolvePrincipal(verifier,async () => accountId,'active'),/UNAUTHENTICATED/);
});
