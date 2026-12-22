import { CommandError, uuid } from '../../contracts/src/command.js';

export interface VerifiedSession {
  readonly issuer: string;
  readonly subject: string;
  readonly expiresAt: number;
  readonly revoked: boolean;
}
// Trusted server port; never accept a verified session from an HTTP JSON body.
export interface SessionVerifier {
  verify(opaqueSession: unknown): Promise<VerifiedSession | undefined>;
}
export type AccountLookup = (issuer: string, subject: string) => Promise<string | undefined>;
export interface Principal { readonly accountId: string }
const issued = new WeakMap<Principal, number>();
function unauthenticated(): never { throw new CommandError('UNAUTHENTICATED'); }
export async function resolvePrincipal(verifier: SessionVerifier, lookup: AccountLookup, session: unknown): Promise<Principal> {
  if (session === undefined || session === null) return unauthenticated();
  const verified = await verifier.verify(session);
  if (!verified || verified.revoked !== false || typeof verified.issuer !== 'string' ||
      typeof verified.subject !== 'string' || !verified.issuer || !verified.subject ||
      !Number.isSafeInteger(verified.expiresAt) || verified.expiresAt <= Date.now()) return unauthenticated();
  const accountId = await lookup(verified.issuer, verified.subject);
  if (!accountId || verified.expiresAt <= Date.now()) return unauthenticated();
  const principal = Object.freeze({ accountId: uuid(accountId) });
  issued.set(principal, verified.expiresAt);
  return principal;
}
// Request-local capability, not a session or authorization token.
export function requirePrincipal(principal: Principal): string {
  const expiry = issued.get(principal);
  if (expiry === undefined || expiry <= Date.now()) return unauthenticated();
  return principal.accountId;
}
