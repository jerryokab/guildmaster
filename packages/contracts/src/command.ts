import { createHash } from 'node:crypto';

export type JsonValue = null | boolean | string | number | JsonValue[] | JsonObject;
export interface JsonObject { [key: string]: JsonValue }
export type ErrorCode = 'INVALID_REQUEST' | 'UNAUTHENTICATED' | 'NOT_FOUND' | 'RECEIPT_CONFLICT' | 'UNAVAILABLE' | 'GUILD_EXISTS' | 'INVALID_GUILD_NAME' | 'INVALID_BANNER' | 'CANDIDATE_UNAVAILABLE' | 'GUILD_FULL' | 'PRICE_CHANGED' | 'INSUFFICIENT_GOLD' | 'MEMBER_BUSY' | 'MEMBER_UNAVAILABLE' | 'ACTIVITY_INVALID_STATE' | 'ACTIVITY_DUE' | 'EVENT_CONFLICT' | 'EVENT_CLAIM_LOST' | 'SYNCING' | 'OFFER_UNAVAILABLE' | 'CLASS_REQUIRED' | 'MEMBER_LEVEL_REQUIRED' | 'STALE_STATE';
export class CommandError extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}
export function invalid(): never { throw new CommandError('INVALID_REQUEST'); }
export function uuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return invalid();
  return value.toLowerCase();
}
export function plainObject(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) return invalid();
  return value as Record<string, unknown>;
}
export function exactFields(value: unknown, fields: readonly string[]): Record<string, unknown> {
  const object = plainObject(value);
  if (Object.keys(object).length !== fields.length || fields.some(key => !Object.hasOwn(object, key))) return invalid();
  return object;
}
export function canonicalJson(value: unknown): string {
  let nodes = 0;
  let characters = 0;
  function encode(input: unknown, depth: number): string {
    if (++nodes > 10000 || depth > 32) return invalid();
    if (input === null || typeof input === 'boolean') return JSON.stringify(input);
    if (typeof input === 'string') {
      characters += input.length;
      if (characters > 65536) return invalid();
      return JSON.stringify(input);
    }
    if (typeof input === 'number' && Number.isSafeInteger(input)) return JSON.stringify(input);
    if (Array.isArray(input)) {
      if (input.length > 10000 || Object.keys(input).length !== input.length) return invalid();
      const parts: string[] = [];
      for (let i = 0; i < input.length; i++) {
        if (!Object.hasOwn(input, i)) return invalid();
        parts.push(encode(input[i], depth + 1));
      }
      return '[' + parts.join(',') + ']';
    }
    const object = plainObject(input);
    return '{' + Object.keys(object).sort().map(key => {
      characters += key.length;
      if (characters > 65536) return invalid();
      return JSON.stringify(key) + ':' + encode(object[key], depth + 1);
    }).join(',') + '}';
  }
  return encode(value, 0);
}
export function jsonObject(value: unknown): JsonObject {
  plainObject(value);
  return JSON.parse(canonicalJson(value)) as JsonObject;
}
export interface CommandInput {
  readonly requestId: string;
  readonly payload: JsonObject;
}
export function parseCommand(body: unknown, validatePayload: (raw: unknown) => JsonObject): CommandInput {
  const envelope = exactFields(body, ['client_request_id', 'payload']);
  if (typeof envelope.client_request_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(envelope.client_request_id)) return invalid();
  return { requestId: envelope.client_request_id, payload: jsonObject(validatePayload(envelope.payload)) };
}
export function commandDigest(type: string, target: string | null, payload: JsonObject): string {
  if (!/^[a-z][a-z0-9_.-]{0,127}$/.test(type)) return invalid();
  return createHash('sha256').update(canonicalJson({ type, target: target === null ? null : uuid(target), payload })).digest('hex');
}
