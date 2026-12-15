import { z } from 'zod';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { indianPhoneSchema } from './primitives.js';

export const unifiedLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your registered email address or 10-digit mobile number.')
    .max(160),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  rememberMe: z.boolean().optional().default(true),
});

export const verifyMfaLoginSchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().trim().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  rememberMe: z.boolean().optional().default(true),
});

export const patientRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email address').max(160),
    phone: indianPhoneSchema,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/\d/, 'Password must contain at least one number'),
    dateOfBirth: z.string().date().optional(),
    gender: z.enum(['Male', 'Female', 'Other']).optional(),
  })
  .strict();

export const forgotPasswordSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Enter your registered email address or mobile number.')
    .max(160),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/\d/, 'Password must contain at least one number'),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: indianPhoneSchema.optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/\d/, 'Password must contain at least one number'),
});

export const workspaceSwitchSchema = z.object({
  portalScope: z.enum([
    PORTAL_AUDIENCES.CUSTOMER,
    PORTAL_AUDIENCES.AGENT,
    PORTAL_AUDIENCES.LABORATORY,
    PORTAL_AUDIENCES.ADMIN,
    PORTAL_AUDIENCES.SUPER_ADMIN,
  ]),
});

export const pkceAuthorizeSchema = z.object({
  codeChallenge: z.string().min(43).max(128),
  codeChallengeMethod: z.literal('S256').default('S256'),
  redirectUri: z.string().url(),
});

export const pkceTokenSchema = z.object({
  code: z.string().min(16),
  codeVerifier: z.string().min(43).max(128),
  redirectUri: z.string().url(),
});

export type UnifiedLoginInput = z.infer<typeof unifiedLoginSchema>;
export type PatientRegisterInput = z.infer<typeof patientRegisterSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
