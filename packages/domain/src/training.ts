import type { BalanceConfig } from '../../content-schema/src/catalog.js';

// Exact rational arithmetic and round up to a whole minute without float drift.
export function trainingDurationSeconds(config:BalanceConfig['training'],base:bigint):number{
  if(base<0n||config.points.length===0)throw new RangeError('Invalid training base or curve');
  const first=config.points[0]!,last=config.points[config.points.length-1]!;
  let numerator:bigint,denominator=1n;
  if(base<=BigInt(first.baseValue))numerator=BigInt(first.seconds);
  else if(base>=BigInt(last.baseValue))numerator=BigInt(last.seconds)+(base-BigInt(last.baseValue))*BigInt(config.tailSecondsPerPoint);
  else{
    const index=config.points.findIndex(p=>BigInt(p.baseValue)>=base);
    const lo=config.points[index-1]!,hi=config.points[index]!;
    denominator=BigInt(hi.baseValue-lo.baseValue);
    numerator=BigInt(lo.seconds)*denominator+(base-BigInt(lo.baseValue))*BigInt(hi.seconds-lo.seconds);
  }
  const divisor=60n*denominator;
  const seconds=((numerator+divisor-1n)/divisor)*60n;
  if(seconds<60n||seconds>BigInt(Number.MAX_SAFE_INTEGER)/1000n)throw new RangeError('Training duration outside supported timestamp range');
  return Number(seconds);
}
