import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Verify an access token used as a logged-in session.
 * MFA / SMS challenge tokens are signed with the same secret but carry a `stage`
 * claim; they only prove the first factor and must never work as a session.
 */
export function verifySessionToken(
  token: string,
  options?: jwt.VerifyOptions,
): string | jwt.JwtPayload {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, options) as string | jwt.JwtPayload;
  if (typeof payload === 'object' && 'stage' in payload) {
    throw new jwt.JsonWebTokenError('Challenge token cannot be used as a session');
  }
  return payload;
}
