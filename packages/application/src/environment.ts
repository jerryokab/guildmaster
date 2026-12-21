export type AppEnvironment = 'development' | 'test' | 'production';

export function readEnvironment(value: string | undefined): AppEnvironment {
  if (value === 'development' || value === 'test' || value === 'production') return value;
  throw new Error('APP_ENV must be set explicitly.');
}

export function assertTestEnvironment(value: string | undefined): asserts value is 'test' {
  if (readEnvironment(value) !== 'test') throw new Error('Test helpers are available only in the test environment.');
}
