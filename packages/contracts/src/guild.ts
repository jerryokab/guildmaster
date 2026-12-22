import { CommandError, exactFields, invalid, uuid } from './command.js';

export const bannerColors = ['red', 'blue', 'green', 'black', 'white', 'gold'] as const;
export const bannerPatterns = ['solid', 'striped', 'divided'] as const;
export const startRegionId = 'region.grasslands';
type Banner = { color: typeof bannerColors[number]; pattern: typeof bannerPatterns[number] };
export type FoundingPayload = { name: string; banner: Banner };
export type GuildView = FoundingPayload & {
  id: string;
  start_region_id: string;
  level: string;
  xp: string;
  gold_balance: string;
  revision: string;
  member_capacity: number;
  member_count: number;
};

function choice<T extends string>(value: unknown, options: readonly T[]): T {
  const match = options.find(option => option === value);
  if (match === undefined) throw new CommandError('INVALID_BANNER');
  return match;
}
function name(value: unknown): string {
  // Do not trim or normalize; reject every character outside ASCII alphanumerics.
  if (typeof value !== 'string' || value.length < 3 || value.length > 32 || /[^A-Za-z0-9]/.test(value)) {
    throw new CommandError('INVALID_GUILD_NAME');
  }
  return value;
}
function banner(raw: unknown): Banner {
  const value = exactFields(raw, ['color', 'pattern']);
  return { color: choice(value.color, bannerColors), pattern: choice(value.pattern, bannerPatterns) };
}
export function validateFoundingPayload(raw: unknown): FoundingPayload {
  const value = exactFields(raw, ['name','banner']);
  return { name: name(value.name), banner: banner(value.banner) };
}

function decimal(value: unknown, positive = false): string {
  if (typeof value !== 'string' || /[^0-9]/.test(value) || !value.length ||
      (value.length > 1 && value.startsWith('0')) || (positive && value === '0')) return invalid();
  return value;
}
function count(value: unknown, min: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) return invalid();
  return value;
}
// Decode the persisted receipt/read DTO, not a raw database row.
export function validateGuildView(raw: unknown): GuildView {
  const value = exactFields(raw, ['id','name','banner','start_region_id','level','xp','gold_balance','revision','member_capacity','member_count']);
  if (value.start_region_id !== startRegionId) return invalid();
  return {
    id: uuid(value.id), name: name(value.name), banner: banner(value.banner), start_region_id: value.start_region_id,
    level: decimal(value.level, true), xp: decimal(value.xp), gold_balance: decimal(value.gold_balance),
    revision: decimal(value.revision), member_capacity: count(value.member_capacity, 1),
    member_count: count(value.member_count, 0)
  };
}
