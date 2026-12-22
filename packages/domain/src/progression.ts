import { isSupportedXpExponent, type BalanceConfig, type Catalog } from '../../content-schema/src/catalog.js';

export type ProgressionKind = 'member' | 'guild';
export interface ProgressionState { readonly level: number; readonly xp: number }
export interface ProgressionResult extends ProgressionState { readonly levelsGained: number }
const maximum = BigInt(Number.MAX_SAFE_INTEGER);
const maxThresholdPower = maximum ** 10n;
const maxTransitions = 10_000;

function safeInteger(value: unknown, min: number, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) {
    throw new RangeError(field + ' must be a safe integer >= ' + min);
  }
  return value;
}
function assertRules(catalog: Catalog): void {
  if (catalog.manifest.rulesVersionId !== 'ms1-rules-v1') throw new RangeError('unsupported rules version');
}
function getCurve(catalog: Catalog, kind: ProgressionKind): BalanceConfig['xp'][ProgressionKind] {
  assertRules(catalog);
  if (kind !== 'member' && kind !== 'guild') throw new RangeError('unsupported progression kind');
  const curve = catalog.balance.xp[kind];
  safeInteger(curve.base, 1, 'XP base');
  if (!isSupportedXpExponent(curve.exponent)) throw new RangeError('unsupported XP exponent');
  return curve;
}

// Exact ceil of base * level^(t/10). All comparisons are integer comparisons;
// the floating-point estimate is used only if proven to be the exact ceiling.
function threshold(curve: BalanceConfig['xp'][ProgressionKind], level: number): number {
  const t = BigInt(Math.round(curve.exponent * 10));
  const target = BigInt(curve.base) ** 10n * BigInt(level) ** t;
  if (target > maxThresholdPower) throw new RangeError('XP threshold outside safe integer domain');
  const estimate = Math.ceil(curve.base * level ** curve.exponent);
  if (Number.isSafeInteger(estimate) && estimate >= 1) {
    const n = BigInt(estimate);
    if (n ** 10n >= target && (n - 1n) ** 10n < target) return estimate;
  }
  let low = 1n;
  let high = maximum;
  while (low < high) {
    const mid = (low + high) / 2n;
    if (mid ** 10n >= target) high = mid;
    else low = mid + 1n;
  }
  return Number(low);
}
export function requiredXp(catalog: Catalog, kind: ProgressionKind, level: number): number {
  return threshold(getCurve(catalog, kind), safeInteger(level, 1, 'level'));
}

// One pure atomic calculation. Does not mutate state, stats, other entities or a database.
export function applyXp(catalog: Catalog, kind: ProgressionKind, state: ProgressionState, award: number): ProgressionResult {
  const curve = getCurve(catalog, kind);
  let level = safeInteger(state.level, 1, 'level');
  const xp = safeInteger(state.xp, 0, 'XP');
  safeInteger(award, 0, 'XP award');
  let required = threshold(curve, level);
  if (xp >= required) throw new RangeError('XP state is not normalized for this curve');
  let remaining = BigInt(xp) + BigInt(award);
  let levelsGained = 0;
  while (remaining >= BigInt(required)) {
    if (levelsGained >= maxTransitions) throw new RangeError('XP grant exceeds transition work budget');
    remaining -= BigInt(required);
    level = safeInteger(level + 1, 1, 'next level');
    levelsGained++;
    required = threshold(curve, level);
  }
  return { level, xp: Number(remaining), levelsGained };
}

// Last configured milestone remains in force until new milestones are added.
export function memberCapacity(catalog: Catalog, guildLevel: number): number {
  assertRules(catalog);
  safeInteger(guildLevel, 1, 'guild level');
  const steps = catalog.balance.guild.capacitySteps;
  if (!Array.isArray(steps) || steps[0]?.level !== 1) throw new RangeError('capacity must start at level 1');
  let previousLevel = 0;
  let previousSlots = 0;
  let capacity = 0;
  for (const step of steps) {
    const level = safeInteger(step.level, 1, 'capacity level');
    const slots = safeInteger(step.slots, 1, 'capacity slots');
    if (level <= previousLevel || slots < previousSlots) throw new RangeError('invalid capacity milestone order');
    if (level <= guildLevel) capacity = slots;
    previousLevel = level;
    previousSlots = slots;
  }
  return capacity;
}
