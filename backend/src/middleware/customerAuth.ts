import type { Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { CustomerAccountModel, type ICustomerAccount } from '../models/CustomerBooking.js';
import { AppError } from './errorHandler.js';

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
    (bearer?.startsWith('Bearer ') ? bearer.slice(7).trim() : undefined);
  if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

  let decoded: JwtPayload;
  try {
    const verified = jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: 'customer' });
    if (typeof verified === 'string') {
      throw new AppError('Invalid customer session', 401, 'INVALID_TOKEN');
    }
    decoded = verified;
  } catch {
    throw new AppError('Invalid or expired customer session', 401, 'INVALID_TOKEN');
  }

  if (decoded.portalScope !== 'customer' || typeof decoded.sub !== 'string') {
    throw new AppError('Customer session is not valid for this portal', 403, 'FORBIDDEN_PORTAL');
  }

  const customer = await CustomerAccountModel.findById(decoded.sub);
  if (!customer || customer.status !== 'ACTIVE') {
    throw new AppError('Customer account is unavailable', 401, 'UNAUTHORIZED');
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
