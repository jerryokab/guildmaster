import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { validateCatalog, CatalogValidationError, type Catalog } from '../../packages/content-schema/src/catalog.js';
import { loadCatalog } from '../../packages/content-schema/src/load.js';

test('DEV-007 C-01: actual MS1 release matches original mission values and only supported starter pool', async () => {
  const c = await loadCatalog();
  assert.equal(c.manifest.releaseId, 'ms1-v1');
  assert.equal(c.manifest.rulesVersionId, 'ms1-rules-v1');
  assert.equal(c.manifest.saveSchemaVersion, 1);
  assert.equal(c.manifest.definitions.length, 14);
  assert.deepEqual(c.definitions.attributes.map(a => a.id), ['strength','agility','intelligence']);
  assert.deepEqual(c.definitions.categories.map(a => a.id), ['combat','rescue','scouting','investigation','escort']);
  assert.deepEqual(c.definitions.effects.map(e => e.handler), ['attribute_bonus']);
  assert.deepEqual(c.definitions.classes.map(x => x.id), ['class.knight']);
  assert.deepEqual(c.definitions.missions.map(m => [
    m.id, m.categoryId, m.mainAttributes[0]!.attributeId, m.difficulty, m.durationSeconds,
    m.successRewards.gold, m.successRewards.memberXp, m.successRewards.guildXp, m.failureRecoverySeconds, m.repeatability
  ]), [
    ['M001','combat','strength',7,60,5,10,3,0,'intro_once'],
    ['M002','combat','strength',9,300,10,15,5,180,'repeatable'],
    ['M003','rescue','agility',7,180,10,15,5,0,'repeatable'],
    ['M004','investigation','intelligence',7,240,10,15,5,0,'repeatable']
  ]);
  for (const m of c.definitions.missions) {
    assert.deepEqual([m.memberLevelMin,m.guildLevelMin,m.participants.min,m.participants.max],[1,1,1,1]);
    assert.deepEqual(m.allowedClassIds,['class.knight']);
    assert.equal(m.mainAttributes[0]!.weight,1);
  }
  assert.deepEqual(validateCatalog(c), c);
});

test('DEV-007 C-01: BDD profile and central balance working values preserved without policy evaluation', async () => {
  const c = await loadCatalog();
  const p = c.definitions.classes[0]!.profile;
  assert.deepEqual([p.totalMin,p.totalMax],[18,22]);
  assert.deepEqual(p.attributes.map(a => [a.attributeId,a.min,a.typical,a.max]),[
    ['strength',7,9,11],['agility',4,6,8],['intelligence',3,5,7]
  ]);
  // Static feasibility check: every legal starting strength can meet the intro difficulty.
  assert.ok(p.attributes[0]!.min >= c.definitions.missions[0]!.difficulty);
  let count = 0;
  for (let s=7;s<=11;s++) for (let a=4;a<=8;a++) for (let i=3;i<=7;i++) {
    if (s+a+i>=p.totalMin && s+a+i<=p.totalMax) count++;
  }
  assert.equal(count,85);
  assert.deepEqual(c.balance.recruitment,{
    candidateCount:3,rotationSeconds:21600,standardPriceGold:30,firstPriceGold:0,pricePercentPerPoint:5,memberStartLevel:1,memberStartXp:0
  });
  assert.deepEqual(c.balance.guild,{
    startingGold:0,startingLevel:1,startingXp:0,
    capacitySteps:[[1,2],[2,3],[4,4],[6,5],[8,6],[10,7]].map(([level,slots])=>({level,slots}))
  });
  assert.deepEqual(c.balance.xp,{member:{base:50,exponent:1.5},guild:{base:40,exponent:1.6}});
  assert.deepEqual(c.balance.training,{gain:1,priceGold:0,points:[[1,120],[5,300],[10,900],[20,2700],[30,5400],[50,14400]].map(([baseValue,seconds])=>({baseValue,seconds})),tailSecondsPerPoint:600});
  assert.deepEqual(c.balance.mission,{failureMemberXpPercent:20,boardSlots:5,urgentPercent:5,declineRefillSeconds:900});
  assert.equal(c.balance.chance.displayDecimals,1);
  assert.deepEqual(c.balance.chance.risk.map(r=>r.minPercent),[100,80,60,40,0]);
});

test('DEV-007 C-08: exact original English starter mission branches and names', async () => {
  const c = await loadCatalog();
  const source = await readFile(new URL('../../docs/design/Content-Package.md',import.meta.url),'utf8');
  for (const m of c.definitions.missions) {
    const section = source.split('### '+m.id+' · ')[1]!.split('\n### ')[0]!;
    assert.equal(c.en.texts[m.titleKey],section.split('\n')[0]);
    for (const [label,key] of [['Offer',m.offerKey],['Success',m.successKey],['Failure',m.failureKey]]) {
      const expected = section.match(new RegExp('\\*\\*'+label+':\\*\\* "([^"]+)"'))?.[1];
      assert.ok(expected);
      assert.equal(c.en.texts[key!],expected);
    }
  }
  const names = source.match(/\*\*Namnlista \(30 förnamn\):\*\* ([^\n]+)\./)?.[1]?.split(', ');
  assert.equal(c.en.candidateNames.length,30);
  assert.deepEqual(c.en.candidateNames,names);
  assert.deepEqual(c.balance.chance.risk.map(r=>c.en.texts[r.labelKey]),['Guaranteed','Low Risk','Moderate Risk','High Risk','Very High Risk']);
});

// The validator accepts unknown runtime input. Test malformed data without weakening its types.
function replaceAt(root: unknown, path: string[], value: unknown): void {
  let parent = root as Record<string,unknown>;
  for (const key of path.slice(0,-1)) parent = parent[key] as Record<string,unknown>;
  parent[path.at(-1)!] = value;
}
const invalidCases: Array<{ name: string; path: string[]; value: unknown; errorPath: string }> = [
  {name:'invalid schema version',path:['manifest','schemaVersion'],value:2,errorPath:'catalog.manifest.schemaVersion'},
  {name:'invalid stable ID',path:['definitions','attributes','0','id'],value:'has spaces',errorPath:'catalog.definitions.attributes[0].id'},
  {name:'bad definition version',path:['definitions','missions','0','version'],value:0,errorPath:'catalog.definitions.missions[0].version'},
  {name:'manifest version mismatch',path:['manifest','definitions','0','version'],value:2,errorPath:'catalog.manifest.definitions[0].version'},
  {name:'unknown class',path:['definitions','missions','0','allowedClassIds','0'],value:'class.unknown',errorPath:'catalog.definitions.missions[0].allowedClassIds[0]'},
  {name:'duplicate class reference',path:['definitions','missions','0','allowedClassIds'],value:['class.knight','class.knight'],errorPath:'catalog.definitions.missions[0].allowedClassIds[1]'},
  {name:'unknown attribute',path:['definitions','missions','0','mainAttributes','0','attributeId'],value:'unknown',errorPath:'catalog.definitions.missions[0].mainAttributes[0].attributeId'},
  {name:'unknown category',path:['definitions','missions','0','categoryId'],value:'unknown',errorPath:'catalog.definitions.missions[0].categoryId'},
  {name:'zero difficulty',path:['definitions','missions','0','difficulty'],value:0,errorPath:'catalog.definitions.missions[0].difficulty'},
  {name:'zero duration',path:['definitions','missions','0','durationSeconds'],value:0,errorPath:'catalog.definitions.missions[0].durationSeconds'},
  {name:'negative reward',path:['definitions','missions','0','successRewards','gold'],value:-1,errorPath:'catalog.definitions.missions[0].successRewards.gold'},
  {name:'unsafe integer',path:['definitions','missions','0','successRewards','memberXp'],value:9007199254740992,errorPath:'catalog.definitions.missions[0].successRewards.memberXp'},
  {name:'numeric string',path:['definitions','missions','0','difficulty'],value:'7',errorPath:'catalog.definitions.missions[0].difficulty'},
  {name:'negative recovery',path:['definitions','missions','0','failureRecoverySeconds'],value:-1,errorPath:'catalog.definitions.missions[0].failureRecoverySeconds'},
  {name:'unsupported effect',path:['definitions','effects','0','handler'],value:'damage',errorPath:'catalog.definitions.effects[0].handler'},
  {name:'unsupported rule',path:['definitions','missions','0','ruleType'],value:'custom_script',errorPath:'catalog.definitions.missions[0].ruleType'},
  {name:'unsupported party',path:['definitions','missions','0','participants','max'],value:2,errorPath:'catalog.definitions.missions[0].participants.max'},
  {name:'unsupported multi-stat mission',path:['definitions','missions','0','mainAttributes'],value:[{attributeId:'strength',weight:1},{attributeId:'agility',weight:1}],errorPath:'catalog.definitions.missions[0].mainAttributes'},
  {name:'unsupported choices',path:['definitions','missions','0','choices'],value:[],errorPath:'catalog.definitions.missions[0].choices'},
  {name:'unsupported item rewards',path:['definitions','missions','0','successRewards','items'],value:['I001'],errorPath:'catalog.definitions.missions[0].successRewards.items'},
  {name:'missing text reference',path:['definitions','missions','0','offerKey'],value:'unknown',errorPath:'catalog.definitions.missions[0].offerKey'},
  {name:'empty narrative',path:['en','texts','mission.M001.offer'],value:' ',errorPath:'catalog.en.texts.mission.M001.offer'},
  {name:'unsupported locale',path:['en','locale'],value:'sv',errorPath:'catalog.en.locale'},
  {name:'impossible profile',path:['definitions','classes','0','profile','totalMin'],value:99,errorPath:'catalog.definitions.classes[0].profile'},
  {name:'incomplete profile',path:['definitions','classes','0','profile','attributes'],value:[{attributeId:'strength',min:7,typical:9,max:11}],errorPath:'catalog.definitions.classes[0].profile.attributes'},
  {name:'profile stat out of bounds',path:['definitions','classes','0','profile','attributes','0','typical'],value:100,errorPath:'catalog.definitions.classes[0].profile.attributes[0].typical'},
  {name:'capacity decreases',path:['balance','guild','capacitySteps','1','slots'],value:1,errorPath:'catalog.balance.guild.capacitySteps[1].slots'},
  {name:'zero training threshold',path:['balance','training','points','0','baseValue'],value:0,errorPath:'catalog.balance.training.points[0].baseValue'},
  {name:'duplicate training threshold',path:['balance','training','points','1','baseValue'],value:1,errorPath:'catalog.balance.training.points[1].baseValue'},
  {name:'unsupported XP exponent precision',path:['balance','xp','guild','exponent'],value:1.55,errorPath:'catalog.balance.xp.guild.exponent'},
  {name:'unsupported XP exponent range',path:['balance','xp','member','exponent'],value:10.1,errorPath:'catalog.balance.xp.member.exponent'},
  {name:'invalid XP curve',path:['balance','xp','guild','exponent'],value:Infinity,errorPath:'catalog.balance.xp.guild.exponent'},
  {name:'unsupported chance precision',path:['balance','chance','displayDecimals'],value:2,errorPath:'catalog.balance.chance.displayDecimals'},
  {name:'duplicate risk threshold',path:['balance','chance','risk','1','minPercent'],value:100,errorPath:'catalog.balance.chance.risk[1].minPercent'},
  {name:'paid first hire',path:['balance','recruitment','firstPriceGold'],value:1,errorPath:'catalog.balance.recruitment.firstPriceGold'},
  {name:'board exceeds approved slots',path:['balance','mission','boardSlots'],value:6,errorPath:'catalog.balance.mission.boardSlots'}
];
function expectRejected(input: unknown, path: string): void {
  assert.throws(()=>validateCatalog(input), (err: unknown) => err instanceof CatalogValidationError && err.path===path);
}
for (const fixture of invalidCases) {
  test('DEV-007 C-02: rejects '+fixture.name, async () => {
    const baseline = await loadCatalog();
    const bad = structuredClone(baseline);
    replaceAt(bad,fixture.path,fixture.value);
    expectRejected(bad,fixture.errorPath);
    assert.deepEqual(validateCatalog(baseline),baseline);
  });
}

test('DEV-007 C-02: rejects duplicates, missing required field and missing manifest member', async () => {
  const baseline = await loadCatalog();
  const bad = structuredClone(baseline);
  bad.definitions.missions.push(structuredClone(bad.definitions.missions[0]!));
  expectRejected(bad,'catalog.definitions.missions[4].id');
  const missing = structuredClone(baseline);
  delete (missing.definitions.missions[0] as unknown as Record<string,unknown>).difficulty;
  expectRejected(missing,'catalog.definitions.missions[0].difficulty');
  const manifestMissing = structuredClone(baseline);
  manifestMissing.manifest.definitions.pop();
  expectRejected(manifestMissing,'catalog.manifest.definitions');
  const manifestDuplicate = structuredClone(baseline);
  manifestDuplicate.manifest.definitions.push(manifestDuplicate.manifest.definitions[0]!);
  expectRejected(manifestDuplicate,'catalog.manifest.definitions[14].id');
  const namesDuplicate = structuredClone(baseline);
  namesDuplicate.en.candidateNames.push(namesDuplicate.en.candidateNames[0]!);
  expectRejected(namesDuplicate,'catalog.en.candidateNames[30]');
});

test('DEV-007 C-07: same validator accepts a synthetic second class and a mission, without changing production data', async () => {
  const baseline = await loadCatalog();
  const fixture: Catalog = structuredClone(baseline);
  fixture.manifest.releaseId = 'synthetic-only';
  const extraClass = structuredClone(fixture.definitions.classes[0]!);
  extraClass.id='test.class';
  extraClass.labelKey='test.class.label';
  fixture.en.texts[extraClass.labelKey]='Test class';
  fixture.definitions.classes.push(extraClass);
  fixture.manifest.definitions.push({kind:'class',id:extraClass.id,version:extraClass.version});
  const extraMission = structuredClone(fixture.definitions.missions[1]!);
  extraMission.id='test.mission';
  extraMission.allowedClassIds=[extraClass.id];
  fixture.definitions.missions.push(extraMission);
  fixture.manifest.definitions.push({kind:'mission',id:extraMission.id,version:extraMission.version});
  assert.equal(validateCatalog(fixture).definitions.classes.length,2);
  assert.equal(validateCatalog(fixture).definitions.missions.length,5);
  assert.equal(baseline.definitions.classes.length,1);
  assert.deepEqual(await loadCatalog(),baseline);
});
