import crypto from 'node:crypto';
import type { IdTokenClaims, IdTokenVerifier } from '../../server/services/authService.ts';

/**
 * Isolated test-only Firebase ID token verifier for automated tests.
 * Never imported by runtime server or frontend code.
 */
export function createTestSsoVerifier() {
  const tokenMap = new Map<string, IdTokenClaims>();

  const register = (claims: IdTokenClaims): string => {
    const token = `mock-fb-idtoken-${crypto.randomBytes(16).toString('hex')}`;
    tokenMap.set(token, claims);
    return token;
  };

  const verifyIdToken: IdTokenVerifier = async (idToken: string) => {
    const claims = tokenMap.get(idToken);
    if (!claims) {
      throw new Error('INVALID_TEST_FIREBASE_TOKEN');
    }
    return claims;
  };

  return { register, verifyIdToken, tokenMap };
}
