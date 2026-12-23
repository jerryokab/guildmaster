import { CommandError, type ErrorCode } from '../../../packages/contracts/src/command.js';

const statuses: Record<ErrorCode, number> = {
  INVALID_REQUEST: 400, UNAUTHENTICATED: 401, NOT_FOUND: 404, RECEIPT_CONFLICT: 409, UNAVAILABLE: 503, SYNCING: 503, OFFER_UNAVAILABLE: 409, CLASS_REQUIRED: 409, MEMBER_LEVEL_REQUIRED: 409, STALE_STATE: 409,
  GUILD_EXISTS: 409, INVALID_GUILD_NAME: 400, INVALID_BANNER: 400,
  CANDIDATE_UNAVAILABLE: 409, GUILD_FULL: 409, PRICE_CHANGED: 409, INSUFFICIENT_GOLD: 409,
  MEMBER_BUSY: 409, MEMBER_UNAVAILABLE: 409, ACTIVITY_INVALID_STATE: 409, ACTIVITY_DUE: 409, EVENT_CONFLICT: 409, EVENT_CLAIM_LOST: 409
};
export function commandErrorResponse(error: unknown, requestId: string) {
  const code = error instanceof CommandError && Object.hasOwn(statuses, error.code) ? error.code : 'INTERNAL_ERROR';
  return {
    status: code === 'INTERNAL_ERROR' ? 500 : statuses[code],
    body: { error: { code, messageKey: 'error.' + code.toLowerCase(), requestId } }
  };
}
