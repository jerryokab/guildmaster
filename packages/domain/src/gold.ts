// Exact signed PostgreSQL bigint amounts, never floating point.
export const maxGold = 9_223_372_036_854_775_807n;
const minDelta = -maxGold - 1n;

export function assertGoldDelta(delta: unknown): asserts delta is bigint {
  if (typeof delta !== 'bigint' || delta === 0n || delta < minDelta || delta > maxGold) {
    throw new RangeError('gold movement must be a nonzero signed bigint');
  }
}
export function checkedGoldBalance(balance: bigint, delta: bigint): bigint {
  if (typeof balance !== 'bigint' || balance < 0n || balance > maxGold) {
    throw new RangeError('invalid gold balance');
  }
  assertGoldDelta(delta);
  const next = balance + delta;
  if (next < 0n) throw new RangeError('insufficient gold');
  if (next > maxGold) throw new RangeError('gold balance overflow');
  return next;
}
