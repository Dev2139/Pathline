import { Router, type RequestHandler, type Router as RouterType } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import { authenticatePortal, recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { UserModel } from '../../models/User.js';
import { RoleModel } from '../../models/Role.js';
import { LaboratoryModel, CollectionAgentModel } from '../../models/Partner.js';
import { BookingModel } from '../../models/Operations.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { CouponModel, SettlementModel, TransactionModel } from '../../models/Finance.js';
import { AuditLogModel, FeatureFlagModel, PlatformSettingModel } from '../../models/Governance.js';
import {
  computeRealPackageAnalytics,
  getPackageRankingConfig,
  validateRankingWeights,
} from '../../utils/packageRankingEngine.js';

export const superAdminRouter: RouterType = Router();
superAdminRouter.use(authenticatePortal(['super-admin']));

superAdminRouter.get('/dashboard', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const [
      totalBookings,
      completedBookings,
      activeLabs,
      pendingLabApprovals,
      activeAgents,
      pendingAgentApprovals,
      serviceableCities,
      serviceablePincodes,
      txAgg,
      cityAgg,
      topLabs,
      recentAudit,
    ] = await Promise.all([
      BookingModel.countDocuments(),
      BookingModel.countDocuments({ status: { $in: ['COMPLETED', 'REPORT_PUBLISHED'] } }),
      LaboratoryModel.countDocuments({ verificationStatus: 'APPROVED', isActive: true }),
      LaboratoryModel.countDocuments({ verificationStatus: 'PENDING' }),
      CollectionAgentModel.countDocuments({ approvalStatus: 'APPROVED' }),
      CollectionAgentModel.countDocuments({ approvalStatus: 'PENDING' }),
      CityModel.countDocuments({ isActive: true }),
      ServiceAreaModel.countDocuments({ isActive: true, homeCollectionAvailable: true }),
      TransactionModel.aggregate([
        { $match: { status: 'SUCCESS' } },
        {
          $group: {
            _id: null,
            grossPaise: { $sum: '$amountPaise' },
            commissionPaise: { $sum: '$commissionPaise' },
          },
        },
      ]),
      BookingModel.aggregate([
        {
          $group: {
            _id: '$city',
            bookings: { $sum: 1 },
            revenuePaise: { $sum: '$totalPaise' },
          },
        },
        { $sort: { bookings: -1 } },
      ]),
      LaboratoryModel.find({ verificationStatus: 'APPROVED' }).limit(5).lean(),
      AuditLogModel.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    sendSuccess(req, res, {
      kpis: {
        totalBookings,
        completedBookings,
        grossBookingValuePaise: txAgg[0]?.grossPaise ?? 0,
        netPlatformRevenuePaise: txAgg[0]?.commissionPaise ?? 0,
        activeLabs,
        pendingLabApprovals,
        activeAgents,
        pendingAgentApprovals,
        serviceableCities,
        serviceablePincodes,
      },
      cityPerformance: cityAgg.map((c: { _id: string; bookings: number; revenuePaise: number }) => ({
        city: c._id,
        bookings: c.bookings,
        revenuePaise: c.revenuePaise,
      })),
      topLabs,
      recentAudit,
    });
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/admins', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const admins = await UserModel.find({ portalScope: { $in: ['admin', 'super-admin'] } })
      .select('-passwordHash -mfaSecret')
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, admins);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post('/admins', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().email(),
        fullName: z.string().min(2),
        role: z.string().min(2),
        portalScope: z.enum(['admin', 'super-admin']),
        scopeType: z.enum(['GLOBAL', 'REGIONAL']).default('REGIONAL'),
        assignedStates: z.array(z.string()).default([]),
        assignedCities: z.array(z.string()).default([]),
        assignedPincodes: z.array(z.string()).default([]),
        assignedRegions: z.array(z.string()).default([]),
        permissions: z.array(z.string()).default(['bookings.read', 'analytics.read']),
        password: z.string().min(8),
      })
      .parse(req.body);

    const passwordHash = await argon2.hash(body.password);
    const created = await UserModel.create({
      email: body.email.toLowerCase(),
      fullName: body.fullName,
      passwordHash,
      role: body.role,
      portalScope: body.portalScope,
      scopeType: body.portalScope === 'super-admin' ? 'GLOBAL' : body.scopeType,
      assignedStates: body.assignedStates,
      assignedCities: body.assignedCities,
      assignedPincodes: body.assignedPincodes,
      assignedRegions: body.assignedRegions,
      permissions: body.permissions,
      mfaEnabled: true,
      status: 'ACTIVE',
    });

    await recordAuditLog(req, {
      action: 'CREATE_ADMIN',
      resourceType: 'User',
      resourceId: String(created._id),
      summary: `Created ${body.portalScope} account ${created.email} (${body.role})`,
    });

    sendSuccess(
      req,
      res,
      { id: String(created._id), email: created.email, fullName: created.fullName, role: created.role },
      201,
    );
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/admins/:id/status', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }).parse(req.body);
    if (String(req.params.id) === req.principal?.userId && status === 'SUSPENDED') {
      throw new AppError('Cannot suspend your own active Super Admin account', 400, 'SELF_SUSPEND_BLOCKED');
    }
    const updated = await UserModel.findByIdAndUpdate(req.params.id, { status }, { new: true })
      .select('-passwordHash -mfaSecret')
      .lean();
    if (!updated) throw new AppError('Administrator not found', 404, 'NOT_FOUND');

    await recordAuditLog(req, {
      action: 'UPDATE_ADMIN_STATUS',
      resourceType: 'User',
      resourceId: String(req.params.id),
      summary: `Set ${updated.email} status to ${status}`,
    });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/roles', requirePermission('roles.manage'), async (req, res, next) => {
  try {
    const roles = await RoleModel.find().sort({ portal: 1, name: 1 }).lean();
    sendSuccess(req, res, roles);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/roles/:id', requirePermission('roles.manage'), async (req, res, next) => {
  try {
    const { permissions } = z.object({ permissions: z.array(z.string()) }).parse(req.body);
    const role = await RoleModel.findByIdAndUpdate(req.params.id, { permissions }, { new: true }).lean();
    if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
    await recordAuditLog(req, {
      action: 'UPDATE_ROLE_PERMISSIONS',
      resourceType: 'Role',
      resourceId: String(role._id),
      summary: `Updated permissions for role ${role.code}`,
    });
    sendSuccess(req, res, role);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post(
  '/laboratories/:id/approve',
  requirePermission('laboratories.approve'),
  async (req, res, next) => {
    try {
      const { decision } = z.object({ decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']) }).parse(req.body);
      const lab = await LaboratoryModel.findByIdAndUpdate(
        req.params.id,
        { verificationStatus: decision, isActive: decision === 'APPROVED' },
        { new: true },
      ).lean();
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'LABORATORY_APPROVAL',
        resourceType: 'Laboratory',
        resourceId: String(lab._id),
        summary: `${lab.name} marked ${decision}`,
      });
      sendSuccess(req, res, lab);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.post(
  '/agents/:id/approve',
  requirePermission('agents.approve'),
  async (req, res, next) => {
    try {
      const { decision } = z.object({ decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']) }).parse(req.body);
      const agent = await CollectionAgentModel.findByIdAndUpdate(
        req.params.id,
        { approvalStatus: decision },
        { new: true },
      ).lean();
      if (!agent) throw new AppError('Collection professional not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'AGENT_APPROVAL',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `${agent.fullName} marked ${decision}`,
      });
      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.get('/settlements', requirePermission('settlements.manage'), async (req, res, next) => {
  try {
    const settlements = await SettlementModel.find().sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, settlements);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post(
  '/settlements/:id/approve',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const settlement = await SettlementModel.findByIdAndUpdate(
        req.params.id,
        { status: 'APPROVED' },
        { new: true },
      ).lean();
      if (!settlement) throw new AppError('Settlement not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'APPROVE_SETTLEMENT',
        resourceType: 'Settlement',
        resourceId: String(settlement._id),
        summary: `Approved settlement ${settlement.settlementRef}`,
      });
      sendSuccess(req, res, settlement);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.get('/coupons', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const coupons = await CouponModel.find().sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, coupons);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post('/coupons', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        code: z.string().min(3),
        discountType: z.enum(['PERCENT', 'FLAT']),
        value: z.coerce.number().int().positive(),
        minOrderPaise: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.body);
    const created = await CouponModel.create({ ...body, isActive: true });
    await recordAuditLog(req, {
      action: 'CREATE_COUPON',
      resourceType: 'Coupon',
      resourceId: String(created._id),
      summary: `Created coupon ${created.code}`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

const packageRankingConfigSchema = z.object({
  weights: z.object({
    audienceMatch: z.coerce.number().min(0).max(100),
    bookingPopularity: z.coerce.number().min(0).max(100),
    verifiedValue: z.coerce.number().min(0).max(100),
    packageCoverage: z.coerce.number().min(0).max(100),
    adminPriority: z.coerce.number().min(0).max(100),
  }),
  mostBooked: z.object({
    rollingDays: z.coerce.number().int().min(1).max(365),
    minBookingThreshold: z.coerce.number().int().min(1).max(1000),
    scope: z.enum(['LOCATION_WITH_NETWORK_FALLBACK', 'LOCATION_ONLY', 'NETWORK_WIDE']),
    maxBadges: z.coerce.number().int().min(0).max(10),
    badgesVisible: z.boolean(),
  }),
  bestValue: z.object({
    minUniqueTests: z.coerce.number().int().min(1).max(50),
    minSavingsPercent: z.coerce.number().int().min(0).max(90),
    maxBadges: z.coerce.number().int().min(0).max(10),
    badgesVisible: z.boolean(),
  }),
});

superAdminRouter.get(
  '/catalogue/ranking-config',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const config = await getPackageRankingConfig();
      sendSuccess(req, res, config);
    } catch (err) {
      next(err);
    }
  },
);

const handleUpdateRankingConfig: RequestHandler = async (req, res, next) => {
  try {
    const body = packageRankingConfigSchema.parse(req.body);
    if (!validateRankingWeights(body.weights)) {
      throw new AppError(
        'Recommendation scoring weights must total exactly 100%.',
        400,
        'INVALID_RANKING_WEIGHTS',
      );
    }
    await PlatformSettingModel.findOneAndUpdate(
      { key: 'package_ranking_config' },
      {
        $set: {
          category: 'Package Recommendation & Ranking',
          value: JSON.stringify(body),
          description: 'Super Admin recommendation weights, Most Booked thresholds & Best Value rules',
        },
      },
      { upsert: true, new: true },
    );
    await recordAuditLog(req, {
      action: 'UPDATE_PACKAGE_RANKING_CONFIG',
      resourceType: 'PlatformSetting',
      resourceId: 'package_ranking_config',
      summary: `Updated package ranking weights (${body.weights.audienceMatch}/${body.weights.bookingPopularity}/${body.weights.verifiedValue}/${body.weights.packageCoverage}/${body.weights.adminPriority}) & badge thresholds`,
    });
    const { emitSyncEvent } = await import('../../sockets/realtime.js');
    emitSyncEvent('catalog:updated', { type: 'ranking_config' });
    sendSuccess(req, res, body);
  } catch (err) {
    next(err);
  }
};

superAdminRouter.put(
  '/catalogue/ranking-config',
  requirePermission('settings.manage'),
  handleUpdateRankingConfig,
);

superAdminRouter.patch(
  '/catalogue/ranking-config',
  requirePermission('settings.manage'),
  handleUpdateRankingConfig,
);

superAdminRouter.get(
  '/catalogue/package-analytics',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const from = req.query.from ? String(req.query.from) : undefined;
      const to = req.query.to ? String(req.query.to) : undefined;
      const city = req.query.city ? String(req.query.city) : undefined;
      const analytics = await computeRealPackageAnalytics({ from, to, city });
      sendSuccess(req, res, analytics);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.get('/audit-logs', requirePermission('audit.read'), async (req, res, next) => {
  try {
    const logs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(150).lean();
    sendSuccess(req, res, logs);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/feature-flags', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const flags = await FeatureFlagModel.find().sort({ key: 1 }).lean();
    sendSuccess(req, res, flags);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/feature-flags/:key', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    const flag = await FeatureFlagModel.findOneAndUpdate(
      { key: req.params.key },
      { enabled, updatedBy: req.principal?.email ?? 'super-admin' },
      { new: true },
    ).lean();
    if (!flag) throw new AppError('Feature flag not found', 404, 'NOT_FOUND');
    await recordAuditLog(req, {
      action: 'TOGGLE_FEATURE_FLAG',
      resourceType: 'FeatureFlag',
      resourceId: flag.key,
      summary: `Feature flag ${flag.key} set to ${enabled}`,
    });
    sendSuccess(req, res, flag);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/settings', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const settings = await PlatformSettingModel.find().sort({ category: 1, key: 1 }).lean();
    sendSuccess(req, res, settings);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/settings', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        settings: z.array(
          z.object({
            key: z.string().min(2),
            category: z.string().default('Catalog & Support'),
            value: z.string(),
            description: z.string().optional(),
          }),
        ),
      })
      .parse(req.body);

    const updated = [];
    for (const item of body.settings) {
      const doc = await PlatformSettingModel.findOneAndUpdate(
        { key: item.key },
        {
          $set: {
            category: item.category,
            value: item.value,
            ...(item.description !== undefined ? { description: item.description } : {}),
          },
        },
        { upsert: true, new: true },
      ).lean();
      updated.push(doc);
    }

    await recordAuditLog(req, {
      action: 'UPDATE_PLATFORM_SETTINGS',
      resourceType: 'PlatformSetting',
      resourceId: body.settings.map((s) => s.key).join(','),
      summary: `Updated settings: ${body.settings.map((s) => `${s.key}=${s.value}`).join(', ')}`,
    });
    const { emitSyncEvent } = await import('../../sockets/realtime.js');
    emitSyncEvent('catalog:updated', { type: 'settings' });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post('/pricing-slabs', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { PricingRuleModel } = await import('../../models/ControlTower.js');
    const body = z
      .object({
        name: z.string().min(2),
        scope: z.enum(['GLOBAL', 'STATE', 'CITY', 'LABORATORY']),
        regionValue: z.string().default('All India'),
        markupPaise: z.coerce.number().int().min(0),
        commissionBps: z.coerce.number().int().min(0),
        collectionChargePaise: z.coerce.number().int().min(0),
        phleboPayoutPaise: z.coerce.number().int().min(0),
      })
      .parse(req.body);
    const created = await PricingRuleModel.create({ ...body, isActive: true });
    await recordAuditLog(req, {
      action: 'CREATE_PRICING_SLAB',
      resourceType: 'PricingRule',
      resourceId: String(created._id),
      summary: `Created pricing rule ${created.name}`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});
