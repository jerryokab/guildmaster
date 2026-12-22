import type { Catalog } from '../../content-schema/src/catalog.js';
import type { RandomSource } from './ports.js';
import { maxGold } from './gold.js';

type ClassProfile = Catalog['definitions']['classes'][number]['profile'];
export type CandidateAttribute = { id: string; version: number; value: number };
export type GeneratedCandidate = {
  name: string; classId: string; classVersion: number; level: number; xp: number;
  attributes: CandidateAttribute[]; basePrice: bigint;
};
const workBudget = 100_000;
function integer(value: number, min = 0): number {
  if (!Number.isSafeInteger(value) || value < min) throw new RangeError('invalid recruitment integer');
  return value;
}
export function recruitmentPrice(standard: number, percent: number, total: number, typical: number): bigint {
  const factor = 100n + (BigInt(integer(total)) - BigInt(integer(typical))) * BigInt(integer(percent));
  if (factor < 0n) throw new RangeError('negative recruitment price factor');
  const price = (BigInt(integer(standard)) * factor + 50n) / 100n;
  if (price > maxGold) throw new RangeError('recruitment price exceeds bigint range');
  return price;
}
export function feasibleTuples(profile: ClassProfile): number[][] {
  const { attributes, totalMin, totalMax } = profile;
  if (!attributes.length || attributes.length > 32) throw new RangeError('unsupported profile width');
  integer(totalMin); integer(totalMax);
  let combinations = 1n;
  for (const a of attributes) {
    integer(a.min); integer(a.max); integer(a.typical);
    if (a.min > a.typical || a.typical > a.max) throw new RangeError('invalid profile range');
    combinations *= BigInt(a.max) - BigInt(a.min) + 1n;
    if (combinations * BigInt(attributes.length) > BigInt(workBudget)) throw new RangeError('profile exceeds generation work budget');
  }
  const out: number[][] = [], row: number[] = [];
  function visit(index: number, sum: number) {
    if (index === attributes.length) {
      if (sum >= totalMin && sum <= totalMax) out.push([...row]);
      return;
    }
    const a = attributes[index]!;
    for (let value = a.min; ; value++) {
      row.push(value); visit(index + 1, integer(sum + value)); row.pop();
      if (value === a.max) break;
    }
  }
  visit(0,0);
  if (!out.length) throw new RangeError('no feasible recruitment profile');
  return out;
}
function index(random: RandomSource, length: number): number {
  const draw = random.next();
  if (!Number.isFinite(draw) || draw < 0 || draw >= 1 || length < 1) throw new RangeError('invalid recruitment draw');
  return Math.floor(draw * length);
}
export function createCandidateGenerator(catalog: Catalog, random: RandomSource) {
  if (catalog.manifest.rulesVersionId !== 'ms1-rules-v1') throw new RangeError('unsupported rules version');
  const config = catalog.balance.recruitment;
  const count = integer(config.candidateCount,1);
  if (count > 1000) throw new RangeError('candidate pool exceeds work budget');
  const classes = catalog.definitions.classes.filter(c=>c.recruitable);
  if (!classes.length || !catalog.en.candidateNames.length) throw new RangeError('no recruitable classes or names');
  const profiles = classes.map(c => {
    const tuples = feasibleTuples(c.profile);
    const typical = c.profile.attributes.reduce((n,a)=>integer(n+a.typical),0);
    const prices = tuples.map(t=>recruitmentPrice(config.standardPriceGold,config.pricePercentPerPoint,t.reduce((a,b)=>a+b,0),typical));
    return { c, tuples, prices };
  });
  const attributes = new Map(catalog.definitions.attributes.map(a=>[a.id,a.version]));
  return {
    generatePool(): GeneratedCandidate[] {
      let names = [...catalog.en.candidateNames];
      return Array.from({length: count}, () => {
        if (!names.length) names = [...catalog.en.candidateNames];
        const name = names.splice(index(random,names.length),1)[0]!;
        const p = profiles[index(random,profiles.length)]!;
        const t = index(random,p.tuples.length);
        return {
          name, classId:p.c.id, classVersion:p.c.version, level:config.memberStartLevel, xp:config.memberStartXp,
          attributes:p.c.profile.attributes.map((a,i)=>{
            const version=attributes.get(a.attributeId);
            if (version===undefined) throw new RangeError('unknown recruitment attribute');
            return {id:a.attributeId,version,value:p.tuples[t]![i]!};
          }), basePrice:p.prices[t]!
        };
      });
    }
  };
}
