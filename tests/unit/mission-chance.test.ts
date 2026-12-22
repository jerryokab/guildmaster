import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../../packages/content-schema/src/load.js';
import { validateCatalog, type MissionDefinition } from '../../packages/content-schema/src/catalog.js';
import { evaluateMissionChance, checkMemberEligibility, meetsGuildPoolLevel, drawSucceeds, type AttributeValue } from '../../packages/domain/src/mission-chance.js';

const catalog = await loadCatalog();
const mission = catalog.definitions.missions.find(m => m.id === 'M002')!;
const stat = (value: number, attributeId = 'strength'): AttributeValue => ({ attributeId, value });
const withDifficulty = (difficulty: number): MissionDefinition => ({ ...mission, difficulty });

test('DEV-008 M-01: actual mission and separate base/effective stats, unrelated bonus and other member', () => {
  const bases = [stat(8), stat(6, 'agility')];
  const bonuses = [stat(1), stat(2), stat(500, 'agility')];
  const before = structuredClone({ bases, bonuses });
  assert.equal(evaluateMissionChance(catalog, mission, bases).probability, 8 / 9);
  const a = evaluateMissionChance(catalog, withDifficulty(10), bases);
  assert.deepEqual(a, { attributeId: 'strength', base: 8, effective: 8, numerator: 8, denominator: 10,
    probability: .8, riskLabelKey: 'risk.80.label', displayPercent: '80%' });
  const unrelated = evaluateMissionChance(catalog, withDifficulty(10), bases, [stat(9, 'agility')]);
  assert.deepEqual(unrelated, a);
  const b = evaluateMissionChance(catalog, withDifficulty(10), bases, bonuses);
  assert.deepEqual([b.base, b.effective, b.probability, b.displayPercent, b.riskLabelKey], [8, 11, 1, '100%', 'risk.100.label']);
  assert.equal(evaluateMissionChance(catalog, withDifficulty(10), [stat(4)]).probability, .4);
  assert.deepEqual({ bases, bonuses }, before);
});

test('DEV-008 M-02: exact and just-below risk boundaries, zero and clamp', () => {
  for (const [value, key, display] of [
    [0,0,'0%'],[3999,0,'39.9%'],[4000,40,'40%'],[5999,40,'59.9%'],
    [6000,60,'60%'],[7999,60,'79.9%'],[8000,80,'80%'],[9999,80,'99.9%'],
    [10000,100,'100%'],[10001,100,'100%']
  ] as const) {
    const result = evaluateMissionChance(catalog, withDifficulty(10000), [stat(value)]);
    assert.equal(result.riskLabelKey, 'risk.' + key + '.label');
    assert.equal(result.displayPercent, display);
    assert.equal(result.probability, Math.min(value / 10000, 1));
  }
});

test('DEV-008 M-02: safe-integer edge does not round to false guarantee or cross threshold', () => {
  const max = Number.MAX_SAFE_INTEGER;
  const result = evaluateMissionChance(catalog, withDifficulty(max), [stat(max - 1)]);
  assert.ok(result.probability < 1);
  assert.equal(result.displayPercent, '99.9%');
  assert.equal(result.riskLabelKey, 'risk.80.label');
  // Largest multiple of five below safe max; one unit below exact 80%.
  const d = max - max % 5;
  const n = (d / 5) * 4 - 1;
  const below = evaluateMissionChance(catalog, withDifficulty(d), [stat(n)]);
  assert.equal(below.displayPercent, '79.9%');
  assert.equal(below.riskLabelKey, 'risk.60.label');
  assert.equal(evaluateMissionChance(catalog, withDifficulty(max), [stat(1)]).displayPercent, '0%');
  assert.throws(() => evaluateMissionChance(catalog, mission, [stat(max)], [stat(1)]), /safe integer/);
});

test('DEV-008 M-02: rejects invalid numeric and reference inputs rather than coercing', () => {
  for (const bad of [NaN, Infinity, -1, .5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => evaluateMissionChance(catalog, mission, [stat(bad)]), /safe integer/);
    assert.throws(() => evaluateMissionChance(catalog, mission, [stat(8)], [stat(bad)]), /safe integer/);
    assert.throws(() => evaluateMissionChance(catalog, withDifficulty(bad), [stat(8)]), /safe integer/);
  }
  assert.throws(() => evaluateMissionChance(catalog, withDifficulty(0), [stat(8)]), /difficulty/);
  assert.throws(() => evaluateMissionChance(catalog, mission, []), /missing main/);
  assert.throws(() => evaluateMissionChance(catalog, mission, [stat(8), stat(9)]), /duplicate/);
  assert.throws(() => evaluateMissionChance(catalog, mission, [stat(8, 'unknown')]), /unknown/);
  assert.throws(() => evaluateMissionChance(catalog, mission, [stat(8)], [stat(1, 'unknown')]), /unknown/);
  assert.throws(() => evaluateMissionChance(catalog, { ...mission, mainAttributes: [] }, [stat(8)]), /unsupported/);
  assert.throws(() => evaluateMissionChance(catalog, { ...mission, ruleType: 'other' } as unknown as MissionDefinition, [stat(8)]), /unsupported/);
  const invalid = structuredClone(catalog);
  invalid.balance.chance.risk[1]!.labelKey = 'missing';
  assert.throws(() => evaluateMissionChance(invalid, mission, [stat(8)]), /risk/);
  invalid.balance.chance.displayDecimals = 2;
  assert.throws(() => evaluateMissionChance(invalid, mission, [stat(8)]), /displayDecimals/);
  const laterRules = structuredClone(catalog);
  laterRules.manifest.rulesVersionId = 'future';
  assert.throws(() => evaluateMissionChance(laterRules, mission, [stat(8)]), /rules version/);
});

test('DEV-008 M-03: explicit draw half-open, equality fails, zero and one exact', () => {
  const ratio = evaluateMissionChance(catalog, withDifficulty(10), [stat(8)]);
  assert.equal(drawSucceeds(ratio, .8 - Number.EPSILON), true);
  assert.equal(drawSucceeds(ratio, .8), false);
  assert.equal(drawSucceeds(ratio, .8 + Number.EPSILON), false);
  const nearOne = 1 - Number.EPSILON / 2;
  for (const draw of [0, .5, nearOne]) {
    assert.equal(drawSucceeds({ numerator: 0, denominator: 1 }, draw), false);
    assert.equal(drawSucceeds({ numerator: 1, denominator: 1 }, draw), true);
  }
  for (const draw of [-1, 1, NaN, Infinity]) {
    assert.throws(() => drawSucceeds({ numerator: 1, denominator: 1 }, draw), /draw/);
  }
  assert.throws(() => drawSucceeds({ numerator: 2, denominator: 1 }, 0), /ratio/);
  assert.throws(() => drawSucceeds({ numerator: 1, denominator: 0 }, 0), /denominator/);
});

test('DEV-008 M-04 and C-09: exact formatting, risk config and difficulty changes', async () => {
  const base = evaluateMissionChance(catalog, withDifficulty(16), [stat(8)], [stat(3)]);
  assert.equal(base.probability, .6875);
  assert.equal(base.displayPercent, '68.7%');
  assert.equal(base.riskLabelKey, 'risk.60.label');
  const altered = structuredClone(catalog);
  altered.manifest.releaseId = 'test-altered';
  altered.balance.chance.displayDecimals = 0;
  altered.balance.chance.risk[2]!.minPercent = 70;
  const changedMission = altered.definitions.missions.find(m => m.id === 'M002')!;
  changedMission.difficulty = 16;
  const validated = validateCatalog(altered);
  const result = evaluateMissionChance(validated, validated.definitions.missions.find(m => m.id === 'M002')!, [stat(11)]);
  assert.deepEqual([result.probability, result.displayPercent, result.riskLabelKey], [.6875, '68%', 'risk.40.label']);
  assert.deepEqual(await loadCatalog(), catalog);
  assert.equal(evaluateMissionChance(catalog, mission, [stat(11)]).displayPercent, '100%');
});

test('DEV-008 O-03: eligibility independent of 100% chance; guild level is separate generation filter', () => {
  const restricted = { ...mission, memberLevelMin: 2, guildLevelMin: 3 };
  assert.equal(evaluateMissionChance(catalog, restricted, [stat(100)]).probability, 1);
  assert.deepEqual(checkMemberEligibility(restricted, { classId: 'test.class', level: 1, available: false }),
    { eligible: false, reasons: ['CLASS_REQUIRED', 'MEMBER_LEVEL_REQUIRED', 'MEMBER_BUSY'] });
  assert.deepEqual(checkMemberEligibility(restricted, { classId: 'class.knight', level: 2, available: true }), { eligible: true, reasons: [] });
  assert.equal(checkMemberEligibility(restricted, { classId: 'class.knight', level: 3, available: true }).eligible, true);
  assert.equal(meetsGuildPoolLevel(restricted, 2), false);
  assert.equal(meetsGuildPoolLevel(restricted, 3), true);
  assert.throws(() => checkMemberEligibility(restricted, { classId: 'class.knight', level: 0, available: true }), /level/);
  assert.throws(() => meetsGuildPoolLevel(restricted, NaN), /level/);
});

test('DEV-008 O-03/C-09: synthetic additional class and category use same data-driven engine', () => {
  const fixture = structuredClone(catalog);
  const custom = structuredClone(fixture.definitions.classes[0]!);
  custom.id = 'test.class';
  fixture.definitions.classes.push(custom);
  fixture.manifest.definitions.push({ kind: 'class', id: custom.id, version: custom.version });
  fixture.definitions.categories.push({ id: 'test.category', version: 1, labelKey: 'category.combat.label' });
  fixture.manifest.definitions.push({ kind: 'category', id: 'test.category', version: 1 });
  const other = fixture.definitions.missions[1]!;
  other.allowedClassIds = [custom.id];
  other.categoryId = 'test.category';
  other.mainAttributes = [{ attributeId: 'agility', weight: 1 }];
  const valid = validateCatalog(fixture);
  const m = valid.definitions.missions[1]!;
  assert.equal(checkMemberEligibility(m, { classId: custom.id, level: 1, available: true }).eligible, true);
  assert.equal(checkMemberEligibility(m, { classId: 'class.knight', level: 1, available: true }).eligible, false);
  assert.equal(evaluateMissionChance(valid, m, [stat(100), stat(8, 'agility')], [stat(1, 'agility')]).displayPercent, '100%');
});
