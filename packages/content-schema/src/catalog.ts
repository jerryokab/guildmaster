import { boolean, dictionary, integer, list, literal, object, oneOf, reject, text, token } from './schema.js';
export { CatalogValidationError } from './schema.js';

const positive = integer(1);
const nonnegative = integer(0);
const percent = integer(0, 100);
const identity = { id: token, version: positive };
const label = { ...identity, labelKey: token };
const kind = oneOf('attribute', 'class', 'category', 'effect', 'mission');

const parseManifest = object({
  schemaVersion: literal(1),
  releaseId: token,
  rulesVersionId: token,
  saveSchemaVersion: positive,
  definitions: list(object({ kind, ...identity }))
});
export const parseMissionDefinition = object({
    ...identity,
    titleKey: token, offerKey: token, successKey: token, failureKey: token,
    categoryId: token, allowedClassIds: list(token),
    memberLevelMin: positive, guildLevelMin: positive,
    participants: object({ min: literal(1), max: literal(1) }),
    mainAttributes: list(object({ attributeId: token, weight: literal(1) })),
    difficulty: positive, durationSeconds: positive,
    repeatability: oneOf('intro_once', 'repeatable'), ruleType: literal('attribute_ratio'),
    successRewards: object({ gold: nonnegative, memberXp: nonnegative, guildXp: nonnegative }),
    failureRecoverySeconds: nonnegative
});
const parseDefinitions = object({
  attributes: list(object(label)),
  classes: list(object({
    ...label,
    recruitable: boolean,
    profile: object({
      totalMin: nonnegative, totalMax: nonnegative,
      attributes: list(object({ attributeId: token, min: nonnegative, typical: nonnegative, max: nonnegative }))
    })
  })),
  categories: list(object(label)),
  effects: list(object({ ...label, handler: literal('attribute_bonus') })),
  missions: list(parseMissionDefinition)
});
// Exact decimal exponents supported by ms1-rules-v1 (positive tenths 0.1–10).
export function isSupportedXpExponent(input: unknown): input is number {
  return typeof input === 'number' && Number.isFinite(input) && input >= 0.1 && input <= 10 &&
    Math.round(input * 10) / 10 === input;
}
function xpExponent(input: unknown, path: string): number {
  if (!isSupportedXpExponent(input)) reject(path, 'expected XP exponent in positive tenths 0.1–10');
  return input;
}
const curve = object({ base: positive, exponent: xpExponent });
const parseBalance = object({
  recruitment: object({
    candidateCount: positive, rotationSeconds: positive, standardPriceGold: nonnegative,
    firstPriceGold: literal(0), pricePercentPerPoint: percent, memberStartLevel: literal(1), memberStartXp: literal(0)
  }),
  guild: object({
    startingGold: literal(0), startingLevel: literal(1), startingXp: literal(0),
    capacitySteps: list(object({ level: positive, slots: positive }))
  }),
  xp: object({ member: curve, guild: curve }),
  training: object({
    gain: literal(1), priceGold: literal(0),
    points: list(object({ baseValue: positive, seconds: positive })), tailSecondsPerPoint: positive
  }),
  mission: object({
    failureMemberXpPercent: percent, boardSlots: integer(1, 5), urgentPercent: percent, declineRefillSeconds: positive
  }),
  chance: object({
    displayDecimals: integer(0, 1), risk: list(object({ minPercent: percent, labelKey: token }))
  })
});
const parseEnglish = object({
  locale: literal('en'), texts: dictionary(token, text), candidateNames: list(text)
});
const parseBundle = object({ manifest: parseManifest, definitions: parseDefinitions, balance: parseBalance, en: parseEnglish });

export type Catalog = ReturnType<typeof parseBundle>;
export type MissionDefinition = Catalog['definitions']['missions'][number];
export type ClassDefinition = Catalog['definitions']['classes'][number];
export type BalanceConfig = Catalog['balance'];

function uniqueKeys<T>(rows: readonly T[], key: (row: T) => string, path: string, field: string): Set<string> {
  const keys = new Set<string>();
  for (const [i, row] of rows.entries()) {
    const value = key(row);
    if (keys.has(value)) reject(path + '[' + i + ']' + field, 'duplicate identifier: ' + value);
    keys.add(value);
  }
  return keys;
}

function reference(keys: ReadonlySet<string>, key: string, path: string): void {
  if (!keys.has(key)) reject(path, 'unknown reference: ' + key);
}

function checkManifest(catalog: Catalog): void {
  const d = catalog.definitions;
  const rows = [
    ...d.attributes.map(x => ({ kind: 'attribute', ...x })),
    ...d.classes.map(x => ({ kind: 'class', ...x })),
    ...d.categories.map(x => ({ kind: 'category', ...x })),
    ...d.effects.map(x => ({ kind: 'effect', ...x })),
    ...d.missions.map(x => ({ kind: 'mission', ...x }))
  ];
  const expected = new Map(rows.map(x => [x.kind + '/' + x.id, x.version]));
  uniqueKeys(catalog.manifest.definitions, x => x.kind + '/' + x.id, 'catalog.manifest.definitions', '.id');
  for (const [i, item] of catalog.manifest.definitions.entries()) {
    const key = item.kind + '/' + item.id;
    const path = 'catalog.manifest.definitions[' + i + ']';
    if (!expected.has(key)) reject(path + '.id', 'unknown definition: ' + key);
    if (expected.get(key) !== item.version) reject(path + '.version', 'definition version mismatch');
    expected.delete(key);
  }
  if (expected.size !== 0) reject('catalog.manifest.definitions', 'missing definition: ' + expected.keys().next().value);
}

function checkOrdered<T>(
  rows: readonly T[], threshold: (row: T) => number, amount: (row: T) => number,
  path: string, thresholdField: string, amountField: string
): void {
  for (const [i, row] of rows.entries()) {
    const previous = rows[i - 1];
    if (previous === undefined) continue;
    if (threshold(row) <= threshold(previous)) reject(path + '[' + i + '].' + thresholdField, 'thresholds must strictly increase');
    if (amount(row) < amount(previous)) reject(path + '[' + i + '].' + amountField, 'values must not decrease');
  }
}

// No implicit defaults or partially valid result. No evaluation, DB mutation or rules execution.
export function validateCatalog(input: unknown): Catalog {
  const catalog = parseBundle(input, 'catalog');
  const { definitions: d, balance: b, en } = catalog;
  const attrs = uniqueKeys(d.attributes, x => x.id, 'catalog.definitions.attributes', '.id');
  const classes = uniqueKeys(d.classes, x => x.id, 'catalog.definitions.classes', '.id');
  const categories = uniqueKeys(d.categories, x => x.id, 'catalog.definitions.categories', '.id');
  uniqueKeys(d.effects, x => x.id, 'catalog.definitions.effects', '.id');
  uniqueKeys(d.missions, x => x.id, 'catalog.definitions.missions', '.id');
  uniqueKeys(en.candidateNames, x => x, 'catalog.en.candidateNames', '');
  const labels = new Set(Object.keys(en.texts));
  for (const [group, rows] of [
    ['attributes', d.attributes], ['classes', d.classes], ['categories', d.categories], ['effects', d.effects]
  ] as const) {
    for (const [i, row] of rows.entries()) reference(labels, row.labelKey, 'catalog.definitions.' + group + '[' + i + '].labelKey');
  }
  for (const [i, c] of d.classes.entries()) {
    const p = 'catalog.definitions.classes[' + i + '].profile';
    const profile = c.profile;
    const covered = uniqueKeys(profile.attributes, x => x.attributeId, p + '.attributes', '.attributeId');
    let lo = 0, hi = 0, center = 0;
    for (const [j, a] of profile.attributes.entries()) {
      const ap = p + '.attributes[' + j + ']';
      reference(attrs, a.attributeId, ap + '.attributeId');
      if (a.typical < a.min || a.typical > a.max) reject(ap + '.typical', 'must be within min/max');
      lo += a.min; hi += a.max; center += a.typical;
    }
    if (covered.size !== attrs.size) reject(p + '.attributes', 'profile must cover every catalog attribute');
    if (![lo, hi, center].every(Number.isSafeInteger)) reject(p, 'profile totals exceed safe integer range');
    if (profile.totalMin > profile.totalMax || profile.totalMin > hi || profile.totalMax < lo) reject(p, 'infeasible total range');
    if (center < profile.totalMin || center > profile.totalMax) reject(p, 'typical sum outside total range');
  }
  for (const [i, m] of d.missions.entries()) {
    const p = 'catalog.definitions.missions[' + i + ']';
    reference(categories, m.categoryId, p + '.categoryId');
    uniqueKeys(m.allowedClassIds, x => x, p + '.allowedClassIds', '');
    for (const [j, c] of m.allowedClassIds.entries()) reference(classes, c, p + '.allowedClassIds[' + j + ']');
    if (m.mainAttributes.length !== 1) reject(p + '.mainAttributes', 'exactly one main attribute supported');
    reference(attrs, m.mainAttributes[0]!.attributeId, p + '.mainAttributes[0].attributeId');
    for (const field of ['titleKey', 'offerKey', 'successKey', 'failureKey'] as const) reference(labels, m[field], p + '.' + field);
  }
  const capacity = b.guild.capacitySteps;
  if (capacity[0]!.level !== 1) reject('catalog.balance.guild.capacitySteps[0].level', 'must start at level 1');
  checkOrdered(capacity, x => x.level, x => x.slots, 'catalog.balance.guild.capacitySteps', 'level', 'slots');
  checkOrdered(b.training.points, x => x.baseValue, x => x.seconds, 'catalog.balance.training.points', 'baseValue', 'seconds');
  const risk = b.chance.risk;
  if (risk[0]!.minPercent !== 100 || risk.at(-1)!.minPercent !== 0) reject('catalog.balance.chance.risk', 'must cover 100 through 0 percent');
  for (const [i, row] of risk.entries()) {
    const path = 'catalog.balance.chance.risk[' + i + ']';
    if (i > 0 && row.minPercent >= risk[i - 1]!.minPercent) reject(path + '.minPercent', 'thresholds must strictly decrease');
    reference(labels, row.labelKey, path + '.labelKey');
  }
  checkManifest(catalog);
  return catalog;
}
