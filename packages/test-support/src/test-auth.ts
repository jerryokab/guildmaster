import { assertTestEnvironment } from '../../application/src/environment.js';
import type { SessionVerifier, VerifiedSession } from '../../application/src/principal.js';

// No production composition or HTTP login endpoint. Tokens live only in synthetic fixtures.
export function createTestVerifier(sessions: ReadonlyMap<string, VerifiedSession>, environment = process.env.APP_ENV): SessionVerifier {
  assertTestEnvironment(environment);
  return {
    async verify(token) {
      if (typeof token !== 'string') return undefined;
      const session = sessions.get(token);
      return session ? { ...session } : undefined;
    }
  };
}
