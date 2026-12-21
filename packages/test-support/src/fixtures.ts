import type { Clock, RandomSource } from '../../domain/src/ports.js';
import { assertTestEnvironment } from '../../application/src/environment.js';

export function createTestClock(initial: Date, environment = process.env.APP_ENV) {
  assertTestEnvironment(environment);
  const initialTime = initial.getTime();
  if (!Number.isFinite(initialTime)) throw new Error('Invalid initial time.');
  let current = initialTime;
  const clock: Clock = { now: () => new Date(current) };
  return {
    clock,
    advanceBy(milliseconds: number) {
      if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) throw new Error('Advance must be non-negative.');
      const next = new Date(current + milliseconds);
      if (!Number.isFinite(next.getTime())) throw new Error('Invalid resulting time.');
      current = next.getTime();
    },
    reset() { current = initialTime; }
  };
}
export function createTestRandom(values: readonly number[], environment = process.env.APP_ENV): RandomSource {
  assertTestEnvironment(environment);
  if (!values.length || values.some(value => !Number.isFinite(value) || value < 0 || value >= 1)) {
    throw new Error('Random fixture values must be in [0, 1).');
  }
  const fixture = [...values];
  let index = 0;
  return { next() {
    const value = fixture[index++];
    if (value === undefined) throw new Error('Random fixture exhausted.');
    return value;
  } };
}
