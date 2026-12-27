import type { Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { CustomerAccountModel, type ICustomerAccount } from '../models/CustomerBooking.js';
import { UserModel } from '../models/User.js';
import { AppError } from './errorHandler.js';
import { verifySessionToken } from './sessionToken.js';

export const CUSTOMER_SESSION_COOKIE = 'pathline_customer_session';
const CUSTOMER_SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export function setCustomerSessionCookie(res: Response, customerId: string): string {
  const token = jwt.sign({ portalScope: 'customer' }, env.JWT_ACCESS_SECRET, {
    subject: customerId,
    expiresIn: '30d',
    audience: 'customer',
  });
  res.cookie(CUSTOMER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/v1',
    maxAge: CUSTOMER_SESSION_MAX_AGE,
  });
  return token;
}

export function clearCustomerSessionCookie(res: Response): void {
  res.clearCookie(CUSTOMER_SESSION_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/v1',
  });
}

export async function getAuthenticatedCustomer(req: Request): Promise<ICustomerAccount> {
  const bearer = req.header('Authorization');
  const token =
    req.cookies?.[CUSTOMER_SESSION_COOKIE] ??
    req.cookies?.pathline_session ??
    (bearer?.startsWith('Bearer ') ? bearer.slice(7).trim() : undefined);
  if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

  let decoded: JwtPayload & { customerAccountId?: string; userId?: string; tokenVersion?: number };
  try {
    const verified = verifySessionToken(token, { audience: 'customer' });
    if (typeof verified === 'string') {
      throw new AppError('Invalid customer session', 401, 'INVALID_TOKEN');
    }
    decoded = verified as typeof decoded;
  } catch {
    throw new AppError('Invalid or expired customer session', 401, 'INVALID_TOKEN');
  }

  if (decoded.portalScope !== 'customer' || typeof decoded.sub !== 'string') {
    throw new AppError('Customer session is not valid for this portal', 403, 'FORBIDDEN_PORTAL');
  }

  const lookupCustomerId = decoded.customerAccountId ?? decoded.sub;
  let customer = await CustomerAccountModel.findById(lookupCustomerId);
  if (!customer && decoded.userId) {
    customer = await CustomerAccountModel.findOne({ userId: decoded.userId });
  }
  if (!customer || customer.status !== 'ACTIVE') {
    throw new AppError('Customer account is unavailable', 401, 'UNAUTHORIZED');
  }

  if (customer.userId) {
    const user = await UserModel.findById(customer.userId).select('status tokenVersion').lean();
    if (user) {
      if (user.status !== 'ACTIVE') {
        throw new AppError('Customer account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
      }
      if (
        typeof decoded.tokenVersion === 'number' &&
        typeof user.tokenVersion === 'number' &&
        decoded.tokenVersion !== user.tokenVersion
      ) {
        throw new AppError('Session revoked. Sign in again.', 401, 'SESSION_REVOKED');
      }
    }
  }

  return customer;
}

export function toPublicCustomer(customer: ICustomerAccount) {
  return {
    id: String(customer._id),
    phone: customer.phone,
    fullName: customer.fullName ?? '',
    email: customer.email ?? '',
    dateOfBirth: customer.dateOfBirth?.toISOString().slice(0, 10) ?? '',
    gender: customer.gender ?? '',
    phoneVerified: Boolean(customer.phoneVerifiedAt),
    demoAccount: customer.isDemoAccount,
  };
}
