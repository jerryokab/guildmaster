import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../../packages/content-schema/src/load.js';
import { validateCatalog, type Catalog } from '../../packages/content-schema/src/catalog.js';
import { requiredXp, applyXp, memberCapacity, type ProgressionKind } from '../../packages/domain/src/progression.js';
import { checkedGoldBalance, maxGold } from '../../packages/domain/src/gold.js';

const catalog = await loadCatalog();

test('DEV-009 G-10/G-12: baseline XP thresholds and exact mathematical ceiling', () => {
  for (const [level, member, guild] of [
    [1,50,40],[2,142,122],[3,260,232],[4,400,368],[5,560,526],[10,1582,1593],[20,4473,4828]
  ] as const) {
    assert.equal(requiredXp(catalog, 'member', level), member);
    assert.equal(requiredXp(catalog, 'guild', level), guild);
  }
  assert.equal(requiredXp(catalog, 'guild', 32), 10240);
  assert.equal(requiredXp(catalog, 'member', 100), 50000);
  assert.ok(requiredXp(catalog, 'guild', 1000) > requiredXp(catalog, 'guild', 999));
  const baseline = structuredClone(catalog);
  for (const kind of ['member','guild'] as const) {
    for (const level of [1, 2, 31, 32, 33, 99, 100, 1000]) {
      const curve = catalog.balance.xp[kind];
      const n = BigInt(requiredXp(catalog, kind, level));
      const target = BigInt(curve.base) ** 10n * BigInt(level) ** BigInt(Math.round(curve.exponent * 10));
      assert.ok((n-1n)**10n < target && n**10n >= target);
    }
  }
  assert.deepEqual(catalog, baseline);
});

test('DEV-009 G-10: separate member and guild progression, no stat side effects', () => {
  const member = Object.freeze({ level: 1, xp: 49, strength: 8 });
  const guild = Object.freeze({ level: 1, xp: 39 });
  assert.deepEqual(applyXp(catalog, 'member', member, 1), {level:2,xp:0,levelsGained:1});
  assert.deepEqual(applyXp(catalog, 'guild', guild, 1), {level:2,xp:0,levelsGained:1});
  assert.deepEqual(member, {level:1,xp:49,strength:8});
  assert.deepEqual(guild, {level:1,xp:39});
  assert.equal(memberCapacity(catalog, 2), 3);
  assert.deepEqual(applyXp(catalog, 'member', member, 0), {level:1,xp:49,levelsGained:0});
  assert.deepEqual(applyXp(catalog, 'guild', {level:1,xp:0}, 39), {level:1,xp:39,levelsGained:0});
});

test('DEV-009 G-11: multi-level carry and BDD starter example', () => {
  assert.deepEqual(applyXp(catalog, 'member', {level:1,xp:45}, 150), {level:3,xp:3,levelsGained:2});
  assert.deepEqual(applyXp(catalog, 'member', {level:1,xp:0}, 55), {level:2,xp:5,levelsGained:1});
  assert.deepEqual(applyXp(catalog, 'guild', {level:1,xp:0}, 18), {level:1,xp:18,levelsGained:0});
});

test('DEV-009 G-12: exact capacity from approved milestones, levels continue above last milestone', () => {
  for (const [level, cap] of [[1,2],[2,3],[3,3],[4,4],[5,4],[6,5],[7,5],[8,6],[9,6],[10,7],[11,7],[1000,7]] as const) {
    assert.equal(memberCapacity(catalog, level), cap);
  }
  const fixture = structuredClone(catalog);
  fixture.balance.guild.capacitySteps.push({level:20,slots:8});
  const changed = validateCatalog(fixture);
  assert.equal(memberCapacity(changed, 19), 7);
  assert.equal(memberCapacity(changed, 20), 8);
  assert.equal(memberCapacity(changed, 1000), 8);
  assert.equal(memberCapacity(catalog, 20), 7);
  const next = applyXp(catalog, 'guild', {level:10,xp:requiredXp(catalog,'guild',10)-1}, 1);
  assert.equal(next.level, 11);
  assert.equal(memberCapacity(catalog, next.level),7);
});

test('DEV-009 G-12: reject invalid inputs and numeric overflow without mutation', () => {
  for (const value of [-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) {
    assert.throws(() => requiredXp(catalog,'member',value), /safe integer/);
    assert.throws(() => memberCapacity(catalog,value), /safe integer/);
    assert.throws(() => applyXp(catalog,'member',{level:1,xp:0},value), /safe integer/);
    assert.throws(() => applyXp(catalog,'member',{level:1,xp:value},1), /safe integer/);
  }
  assert.throws(() => requiredXp(catalog,'member',0), /level/);
  assert.throws(() => applyXp(catalog,'guild',{level:1,xp:40},0), /normalized/);
  assert.throws(() => requiredXp(catalog,'member',Number.MAX_SAFE_INTEGER), /threshold outside/);
  assert.throws(() => requiredXp(catalog,'unknown' as ProgressionKind,1), /kind/);
  const invalid = structuredClone(catalog);
  invalid.balance.xp.member.exponent = 1.55;
  assert.throws(() => requiredXp(invalid,'member',1), /exponent/);
  invalid.balance.guild.capacitySteps.push({level:20,slots:1});
  assert.throws(() => memberCapacity(invalid,1), /milestone/);
  invalid.manifest.rulesVersionId = 'future';
  assert.throws(() => requiredXp(invalid,'member',1), /rules version/);
});

test('DEV-009 G-12: alternate curve, exact carry with intermediate sum above JS safe integer', async () => {
  const fixture: Catalog = structuredClone(catalog);
  fixture.balance.xp.member = {base:4_000_000_000_000_000,exponent:0.1};
  const changed = validateCatalog(fixture);
  const state = Object.freeze({level:1,xp:changed.balance.xp.member.base-1});
  const award = Number.MAX_SAFE_INTEGER;
  const result = applyXp(changed,'member',state,award);
  let conserved = BigInt(result.xp);
  for (let l=state.level; l<result.level; l++) conserved += BigInt(requiredXp(changed,'member',l));
  assert.equal(conserved,BigInt(state.xp)+BigInt(award));
  assert.ok(result.xp < requiredXp(changed,'member',result.level));
  assert.ok(result.level > 1);
  assert.deepEqual(await loadCatalog(),catalog);
});

test('DEV-009 G-12: huge synthetic grant fails atomically instead of unbounded transitions', () => {
  const fixture = structuredClone(catalog);
  fixture.balance.xp.member = {base:1,exponent:0.1};
  const state = Object.freeze({level:1,xp:0});
  assert.throws(() => applyXp(validateCatalog(fixture),'member',state,1_000_000), /work budget/);
  assert.deepEqual(state,{level:1,xp:0});
});

test('DEV-009 R-18: exact bigint gold arithmetic, rejects malformed or insufficient/overflow', () => {
  assert.equal(checkedGoldBalance(0n, 10n),10n);
  assert.equal(checkedGoldBalance(10n,-10n),0n);
  assert.equal(checkedGoldBalance(9_007_199_254_740_993n,1n),9_007_199_254_740_994n);
  assert.equal(checkedGoldBalance(0n,maxGold),maxGold);
  assert.throws(() => checkedGoldBalance(maxGold,1n), /overflow/);
  assert.throws(() => checkedGoldBalance(1n,-2n), /insufficient/);
  assert.throws(() => checkedGoldBalance(1n,0n), /nonzero/);
  assert.throws(() => checkedGoldBalance(-1n,1n), /balance/);
  assert.throws(() => checkedGoldBalance(0n, maxGold + 1n), /signed bigint/);
  assert.throws(() => checkedGoldBalance(0n, 1 as unknown as bigint), /signed bigint/);
});
