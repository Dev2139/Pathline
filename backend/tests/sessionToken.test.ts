import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { authenticatePortal } from '../src/middleware/auth.js';
import { verifySessionToken } from '../src/middleware/sessionToken.js';

const claims = { userId: '507f1f77bcf86cd799439011', portalScope: 'super-admin' };
const sign = (extra: object) => jwt.sign({ ...claims, ...extra }, env.JWT_ACCESS_SECRET);

describe('session token verification', () => {
  it('accepts a normal session token', () => {
    expect(verifySessionToken(sign({}))).toMatchObject(claims);
  });

  it.each(['mfa_pending', 'sms_otp_pending'])('rejects a %s challenge token', (stage) => {
    expect(() => verifySessionToken(sign({ stage }))).toThrow(jwt.JsonWebTokenError);
  });

  it('does not let a challenge token through the admin middleware', () => {
    const next = vi.fn();
    const req = { header: () => `Bearer ${sign({ stage: 'mfa_pending' })}`, cookies: {} };
    authenticatePortal(['super-admin'])(req as never, {} as never, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });
});
