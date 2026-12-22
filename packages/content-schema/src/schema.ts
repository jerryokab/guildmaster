// Small strict parsers for trusted release files, not user commands.
export class CatalogValidationError extends Error {
  constructor(readonly path: string, message: string) {
    super(path + ': ' + message);
    this.name = 'CatalogValidationError';
  }
}

export function reject(path: string, message: string): never {
  throw new CatalogValidationError(path, message);
}

export type Parser<T> = (input: unknown, path: string) => T;
type Shape = Record<string, Parser<unknown>>;
type Parsed<S extends Shape> = { [K in keyof S]: ReturnType<S[K]> };

function plainRecord(input: unknown, path: string): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    reject(path, 'expected object');
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) reject(path, 'expected plain JSON object');
  return input as Record<string, unknown>;
}

export function object<S extends Shape>(shape: S): Parser<Parsed<S>> {
  return (input, path) => {
    const source = plainRecord(input, path);
    for (const key of Object.keys(source)) {
      if (!Object.hasOwn(shape, key)) reject(path + '.' + key, 'unknown field');
    }
    const pairs = Object.entries(shape).map(([key, parse]) => {
      const field = path + '.' + key;
      if (!Object.hasOwn(source, key)) reject(field, 'required field');
      return [key, parse(source[key], field)] as const;
    });
    // The parser for each key has run before rebuilding the object.
    return Object.fromEntries(pairs) as Parsed<S>;
  };
}

export function list<T>(parse: Parser<T>, min = 1): Parser<T[]> {
  return (input, path) => {
    if (!Array.isArray(input) || input.length < min) reject(path, 'expected array with at least ' + min + ' entries');
    return Array.from(input, (item, i) => parse(item, path + '[' + i + ']'));
  };
}

export function text(input: unknown, path: string): string {
  if (typeof input !== 'string' || input.trim() === '' || input.trim() !== input) reject(path, 'expected nonempty trimmed text');
  return input;
}

export function token(input: unknown, path: string): string {
  const value = text(input, path);
  if (!/^[A-Za-z0-9._-]+$/.test(value)) reject(path, 'expected stable ASCII identifier');
  return value;
}

export function dictionary<T>(keyParser: Parser<string>, valueParser: Parser<T>): Parser<Record<string, T>> {
  return (input, path) => {
    const entries = Object.entries(plainRecord(input, path));
    if (entries.length === 0) reject(path, 'expected nonempty dictionary');
    return Object.fromEntries(entries.map(([key, value]) => {
      const field = path + '.' + key;
      return [keyParser(key, field), valueParser(value, field)];
    }));
  };
}

export function integer(min: number, max = Number.MAX_SAFE_INTEGER): Parser<number> {
  return (input, path) => {
    if (typeof input !== 'number' || !Number.isSafeInteger(input) || input < min || input > max) {
      reject(path, 'expected safe integer in [' + min + ', ' + max + ']');
    }
    return input;
  };
}

export function positiveFinite(input: unknown, path: string): number {
  if (typeof input !== 'number' || !Number.isFinite(input) || input <= 0) reject(path, 'expected positive finite number');
  return input;
}

export function boolean(input: unknown, path: string): boolean {
  if (typeof input !== 'boolean') reject(path, 'expected boolean');
  return input;
}

export function literal<const T extends string | number>(expected: T): Parser<T> {
  return (input, path) => {
    if (input !== expected) reject(path, 'expected ' + JSON.stringify(expected));
    return expected;
  };
}

export function oneOf<const T extends readonly string[]>(...values: T): Parser<T[number]> {
  return (input, path) => {
    if (typeof input !== 'string' || !values.includes(input)) reject(path, 'expected one of ' + values.join(', '));
    return input as T[number];
  };
}
