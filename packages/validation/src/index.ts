import { z } from 'zod';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian PIN code');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const portalAudienceSchema = z.enum([
  PORTAL_AUDIENCES.CUSTOMER,
  PORTAL_AUDIENCES.AGENT,
  PORTAL_AUDIENCES.LABORATORY,
  PORTAL_AUDIENCES.ADMIN,
  PORTAL_AUDIENCES.SUPER_ADMIN,
]);

export const requestOtpSchema = z.object({
  phone: indianPhoneSchema,
  portal: portalAudienceSchema,
});

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  portal: portalAudienceSchema,
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export * from './collectionOnboarding.js';
