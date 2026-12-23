import type { BalanceConfig, Catalog, MissionDefinition } from '../../content-schema/src/catalog.js';

export interface AttributeValue {
  readonly attributeId: string;
  readonly value: number;
}
export interface ChanceRatio {
  readonly numerator: number;
  readonly denominator: number;
}
export interface MissionChance extends ChanceRatio {
  readonly attributeId: string;
  readonly base: number;
  readonly effective: number;
  readonly probability: number;
  readonly riskLabelKey: string;
  readonly displayPercent: string;
}
export interface MemberEligibilityInput {
  readonly classId: string;
  readonly level: number;
  readonly available: boolean;
}
export type DenialReason = 'CLASS_REQUIRED' | 'MEMBER_LEVEL_REQUIRED' | 'MEMBER_BUSY';

function integer(value: unknown, min: number, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) {
    throw new RangeError(field + ' must be a safe integer >= ' + min);
  }
  return value;
}
function token(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._-]+$/.test(value)) {
    throw new RangeError(field + ' must be a stable identifier');
  }
  return value;
}
function add(a: number, b: number): number {
  return integer(a + b, 0, 'effective attribute');
}
function mainAttribute(mission: MissionDefinition): string {
  if (mission.ruleType !== 'attribute_ratio' || mission.participants.min !== 1 || mission.participants.max !== 1 ||
      mission.mainAttributes.length !== 1 || mission.mainAttributes[0]?.weight !== 1) {
    throw new RangeError('unsupported mission rule');
  }
  return token(mission.mainAttributes[0].attributeId, 'main attribute');
}
function assertRatio(ratio: ChanceRatio): void {
  integer(ratio.numerator, 0, 'numerator');
  integer(ratio.denominator, 1, 'denominator');
  if (ratio.numerator > ratio.denominator) throw new RangeError('chance ratio exceeds one');
}
function validateRisk(config: BalanceConfig['chance'], texts: Catalog['en']['texts']): void {
  const decimals = integer(config.displayDecimals, 0, 'displayDecimals');
  if (decimals > 1) throw new RangeError('unsupported displayDecimals');
  if (config.risk[0]?.minPercent !== 100 || config.risk.at(-1)?.minPercent !== 0) {
    throw new RangeError('risk must cover 100 through 0');
  }
  let previous = 101;
  for (const row of config.risk) {
    const threshold = integer(row.minPercent, 0, 'risk threshold');
    const key = token(row.labelKey, 'risk label');
    if (threshold >= previous || !Object.hasOwn(texts, key) ||
        typeof texts[key] !== 'string' || texts[key].trim() === '') {
      throw new RangeError('invalid risk threshold or label');
    }
    previous = threshold;
  }
}
function formatChance(ratio: ChanceRatio, decimals: number): string {
  const tenthsOrWhole = BigInt(ratio.numerator) * 100n * (decimals === 1 ? 10n : 1n) / BigInt(ratio.denominator);
  if (decimals === 0) return String(tenthsOrWhole) + '%';
  const remainder = tenthsOrWhole % 10n;
  return String(tenthsOrWhole / 10n) + (remainder === 0n ? '' : '.' + String(remainder)) + '%';
}

// Accepts a validated catalog and mission/snapshot. No gear rules, IO, mutation or random draws.
export function evaluateMissionChance(
  catalog: Catalog, mission: MissionDefinition,
  baseValues: readonly AttributeValue[], bonuses: readonly AttributeValue[] = []
): MissionChance {
  return evaluateMissionChanceContext({
    rulesVersionId: catalog.manifest.rulesVersionId, attributeIds: catalog.definitions.attributes.map(a => a.id),
    chance: catalog.balance.chance, texts: catalog.en.texts
  }, mission, baseValues, bonuses);
}

export function evaluateMissionChanceContext(
  context: {rulesVersionId:string; attributeIds:readonly string[]; chance:BalanceConfig['chance']; texts:Catalog['en']['texts']},
  mission: MissionDefinition, baseValues: readonly AttributeValue[], bonuses: readonly AttributeValue[] = []
): MissionChance {
  if (context.rulesVersionId !== 'ms1-rules-v1') throw new RangeError('unsupported rules version');
  const attributeId = mainAttribute(mission);
  const difficulty = integer(mission.difficulty, 1, 'difficulty');
  const known = new Set(context.attributeIds);
  if (!known.has(attributeId)) throw new RangeError('unknown main attribute');
  if (!Array.isArray(baseValues) || !Array.isArray(bonuses)) throw new RangeError('expected attribute entries');
  const bases = new Map<string, number>();
  const effective = new Map<string, number>();
  for (const row of baseValues) {
    if (!row || typeof row !== 'object') throw new RangeError('invalid base attribute entry');
    const id = token(row.attributeId, 'base attribute ID');
    const value = integer(row.value, 0, 'base attribute');
    if (!known.has(id) || bases.has(id)) throw new RangeError('unknown or duplicate base attribute');
    bases.set(id, value);
    effective.set(id, value);
  }
  for (const row of bonuses) {
    if (!row || typeof row !== 'object') throw new RangeError('invalid bonus entry');
    const id = token(row.attributeId, 'bonus attribute ID');
    const value = integer(row.value, 0, 'attribute bonus');
    if (!known.has(id)) throw new RangeError('unknown bonus attribute');
    effective.set(id, add(effective.get(id) ?? 0, value));
  }
  const base = bases.get(attributeId);
  if (base === undefined) throw new RangeError('missing main base attribute');
  const total = effective.get(attributeId)!;
  const numerator = Math.min(total, difficulty);
  const ratio = { numerator, denominator: difficulty };
  const config = context.chance;
  validateRisk(config, context.texts);
  const risk = config.risk.find(row => 100n * BigInt(numerator) >= BigInt(row.minPercent) * BigInt(difficulty))!;
  return {
    ...ratio, attributeId, base, effective: total,
    probability: numerator / difficulty,
    riskLabelKey: risk.labelKey,
    displayPercent: formatChance(ratio, config.displayDecimals)
  };
}

// A numerical chance is independent of permission to start.
export function checkMemberEligibility(
  mission: MissionDefinition, member: MemberEligibilityInput
): { eligible: boolean; reasons: DenialReason[] } {
  const classId = token(member.classId, 'member class');
  const level = integer(member.level, 1, 'member level');
  const minimum = integer(mission.memberLevelMin, 1, 'minimum member level');
  if (typeof member.available !== 'boolean') throw new RangeError('availability must be boolean');
  if (!Array.isArray(mission.allowedClassIds) || mission.allowedClassIds.length === 0) {
    throw new RangeError('missing allowed classes');
  }
  for (const id of mission.allowedClassIds) token(id, 'allowed class');
  const reasons: DenialReason[] = [];
  if (!mission.allowedClassIds.includes(classId)) reasons.push('CLASS_REQUIRED');
  if (level < minimum) reasons.push('MEMBER_LEVEL_REQUIRED');
  if (!member.available) reasons.push('MEMBER_BUSY');
  return { eligible: reasons.length === 0, reasons };
}

// Generation filter only; do not treat it as permission to start an existing offer.
export function meetsGuildPoolLevel(mission: MissionDefinition, guildLevel: number): boolean {
  return integer(guildLevel, 1, 'guild level') >= integer(mission.guildLevelMin, 1, 'minimum guild level');
}

// Draws come from the server or a deterministic test fixture. No source/seed stored here.
export function drawSucceeds(ratio: ChanceRatio, draw: number): boolean {
  assertRatio(ratio);
  if (typeof draw !== 'number' || !Number.isFinite(draw) || draw < 0 || draw >= 1) {
    throw new RangeError('draw must be in [0,1)');
  }
  return draw < ratio.numerator / ratio.denominator;
}
