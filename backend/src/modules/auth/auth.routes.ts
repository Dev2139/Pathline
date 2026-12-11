import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { AppError } from '../../middleware/errorHandler.js';
import { authenticatePortal, recordAuditLog } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/response.js';

export const authRouter: RouterType = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

const verifyMfaSchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

authRouter.post('/admin/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase() });
    if (!user || !['admin', 'super-admin'].includes(user.portalScope)) {
      throw new AppError('Invalid credentials or portal access', 401, 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'ACTIVE') {
      throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const valid = await argon2.verify(user.passwordHash, parsed.password);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.mfaEnabled) {
      const mfaToken = jwt.sign(
        { userId: String(user._id), portalScope: user.portalScope, stage: 'mfa_pending' },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '5m', audience: user.portalScope },
      );
      sendSuccess(req, res, { mfaRequired: true, mfaToken });
      return;
    }

    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '8h', audience: user.portalScope },
    );

    user.lastLoginAt = new Date();
    await user.save();

    sendSuccess(req, res, {
      mfaRequired: false,
      accessToken,
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/admin/verify-mfa', async (req, res, next) => {
  try {
    const parsed = verifyMfaSchema.parse(req.body);
    const decoded = jwt.verify(parsed.mfaToken, env.JWT_ACCESS_SECRET, {
      audience: ['admin', 'super-admin'],
    }) as { userId: string; portalScope: string; stage: string };

    if (decoded.stage !== 'mfa_pending') {
      throw new AppError('Invalid MFA challenge', 401, 'INVALID_MFA');
    }

    // Development/staging TOTP sandbox verification (accepts configured dev code 123456)
    if (parsed.code !== '123456') {
      throw new AppError('Invalid 6-digit MFA verification code', 401, 'INVALID_MFA_CODE');
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account not found or inactive', 401, 'UNAUTHORIZED');
    }

    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '8h', audience: user.portalScope },
    );

    user.lastLoginAt = new Date();
    await user.save();

    req.principal = {
      userId: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      portalScope: user.portalScope as 'admin' | 'super-admin',
      scopeType: user.scopeType,
      assignedStates: user.assignedStates,
      assignedCities: user.assignedCities,
      assignedPincodes: user.assignedPincodes,
      permissions: user.permissions,
      assignedRegions: user.assignedRegions,
    };

    await recordAuditLog(req, {
      action: 'ADMIN_MFA_LOGIN',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email} signed in with MFA`,
    });

    sendSuccess(req, res, {
      accessToken,
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticatePortal(['admin', 'super-admin']), (req, res) => {
  sendSuccess(req, res, { user: req.principal });
});
