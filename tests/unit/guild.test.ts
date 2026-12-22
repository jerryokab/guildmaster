import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { CommandError, parseCommand } from '../../packages/contracts/src/command.js';
import { bannerColors, bannerPatterns, validateFoundingPayload, validateGuildView, startRegionId } from '../../packages/contracts/src/guild.js';
import { commandErrorResponse } from '../../apps/api/src/command-errors.js';

const banner = { color:'gold', pattern:'striped' };
test('DEV-011 exact ASCII alphanumeric name policy (3–32, case-sensitive display)', () => {
  for (const name of ['Ab3','123','IronGuard7','a'.repeat(32)]) {
    assert.deepEqual(validateFoundingPayload({name,banner}),{name,banner});
  }
  for (const name of ['', 'ab', 'a'.repeat(33), 'åäö', 'Järn', 'Café', 'A B', ' Abc', 'Abc ', 'Ab-c', "Ab'c", 'Ab_c', 'Ab\n', 'abc\n', 'Ab\t', 'Ab\u0000', '<abc>', 'A💎B', 'ＡＢＣ', 'אבג', '١٢٣', null, 123]) {
    assert.throws(() => validateFoundingPayload({name,banner}), /INVALID_GUILD_NAME/);
  }
});
test('DEV-011 banner allowlist and exact fields reject all client-owned state', () => {
  for (const color of bannerColors) for (const pattern of bannerPatterns) {
    assert.deepEqual(validateFoundingPayload({name:'NewGuild',banner:{color,pattern}}),{name:'NewGuild',banner:{color,pattern}});
  }
  for (const b of [{color:'purple',pattern:'solid'},{color:'red',pattern:'dotted'}, {color:'Red',pattern:'solid'}]) {
    assert.throws(() => validateFoundingPayload({name:'NewGuild',banner:b}),/INVALID_BANNER/);
  }
  for (const raw of [null, {name:'NewGuild'}, {name:'NewGuild',banner:{...banner,image:'url'}},
    ...['owner_account_id','guild_id','level','xp','gold_balance','start_region_id','member_count','member_capacity','revision'].map(key=>({name:'NewGuild',banner,[key]:1}))]) {
    assert.throws(() => validateFoundingPayload(raw), /INVALID_REQUEST/);
  }
  assert.throws(()=>parseCommand({client_request_id:'id',payload:{name:'NewGuild',banner},owner_account_id:'fake'},validateFoundingPayload),/INVALID_REQUEST/);
});
test('DEV-011 exact safe DTO and stable error codes', () => {
  const view={id:randomUUID(),name:'NewGuild',banner,start_region_id:startRegionId,level:'1',xp:'0',
    gold_balance:'0',revision:'0',member_capacity:2,member_count:0};
  assert.deepEqual(validateGuildView(view),view);
  assert.throws(()=>validateGuildView({...view,owner_account_id:randomUUID()}),/INVALID_REQUEST/);
  for (const bad of [{...view,level:'0'},{...view,xp:0},{...view,revision:'00'},{...view,member_count:-1}]) {
    assert.throws(()=>validateGuildView(bad),/INVALID_REQUEST/);
  }
  for (const [code,status] of [['GUILD_EXISTS',409],['INVALID_GUILD_NAME',400],['INVALID_BANNER',400]] as const) {
    assert.deepEqual(commandErrorResponse(new CommandError(code),'server-id'),
      {status,body:{error:{code,messageKey:'error.'+code.toLowerCase(),requestId:'server-id'}}});
  }
});
