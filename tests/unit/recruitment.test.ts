import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../../packages/content-schema/src/load.js';
import { validateCatalog } from '../../packages/content-schema/src/catalog.js';
import { createCandidateGenerator, feasibleTuples, recruitmentPrice } from '../../packages/domain/src/recruitment.js';
import { validateHirePayload } from '../../packages/contracts/src/recruitment.js';

test('DEV-012 exact 85 feasible tuples and half-up prices',async()=>{
  const catalog=await loadCatalog();
  const p=catalog.definitions.classes[0]!.profile;
  const tuples=feasibleTuples(p);
  assert.equal(tuples.length,85);
  assert.equal(new Set(tuples.map(x=>x.join(','))).size,85);
  assert.deepEqual([18,19,20,21,22].map(n=>recruitmentPrice(30,5,n,20)),[27n,29n,30n,32n,33n]);
  assert.throws(()=>recruitmentPrice(30,100,1,20),/negative/);
  assert.throws(()=>feasibleTuples({...p,attributes:p.attributes.map(a=>({...a,max:10000}))}),/budget/);
});
test('DEV-012 10,000 seeded candidate profiles obey bounds, variation and prices',async()=>{
  const c=await loadCatalog();let seed=12345678;
  const random={next:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;}};
  const gen=createCandidateGenerator(c,random),seen=new Set<string>();
  const totals=new Set<number>();let n=0;
  while(n<10000){
    const pool=gen.generatePool();
    assert.equal(pool.length,3);assert.equal(new Set(pool.map(x=>x.name)).size,3);
    for(const x of pool){
      if(n++>=10000) break;
      assert.equal(x.classId,'class.knight');assert.equal(x.level,1);assert.equal(x.xp,0);
      const values=x.attributes.map(a=>a.value);
      assert.ok(values[0]!>=7&&values[0]!<=11&&values[1]!>=4&&values[1]!<=8&&values[2]!>=3&&values[2]!<=7);
      const total=values.reduce((a,b)=>a+b,0);assert.ok(total>=18&&total<=22);
      assert.equal(x.basePrice,recruitmentPrice(30,5,total,20));seen.add(values.join(','));totals.add(total);
      assert.ok(c.en.candidateNames.includes(x.name));
    }
  }
  assert.equal(seen.size,85);assert.equal(totals.size,5);
});
test('DEV-012 generic enabled class selection and centralized config',async()=>{
  const c=await loadCatalog(),extra=structuredClone(c.definitions.classes[0]!);
  extra.id='class.synthetic';extra.labelKey='class.synthetic.label';
  c.en.texts[extra.labelKey]='Synthetic';
  c.definitions.classes.push(extra);c.manifest.definitions.push({kind:'class',id:extra.id,version:extra.version});
  c.balance.recruitment.candidateCount=4;c.balance.recruitment.standardPriceGold=40;
  const validated=validateCatalog(c);
  const x=createCandidateGenerator(validated,{next:()=>0.99}).generatePool();
  assert.equal(x.length,4);assert.ok(x.every(y=>y.classId===extra.id&&y.basePrice===44n));
  c.definitions.classes.forEach(k=>{k.recruitable=false;});
  assert.throws(()=>createCandidateGenerator(validateCatalog(c),{next:()=>0}),/no recruitable/);
  assert.throws(()=>createCandidateGenerator(validated,{next:()=>1}).generatePool(),/draw/);
});
test('DEV-012 strict quote DTO rejects client stats, amount coercion and negative prices',()=>{
  assert.deepEqual(validateHirePayload({expected_price:'30'}),{expected_price:'30'});
  for(const raw of [{expected_price:30},{expected_price:'-1'},{expected_price:'030'},{expected_price:'30\n'},{expected_price:'9223372036854775808'},{expected_price:'0',strength:99}])
    assert.throws(()=>validateHirePayload(raw),/INVALID_REQUEST/);
});
