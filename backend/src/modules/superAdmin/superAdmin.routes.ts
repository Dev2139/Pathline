import {oversight} from './oversight.js';
import { Router, type RequestHandler, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import argon2 from 'argon2';
import { DEFAULT_ROLE_PERMISSIONS } from '@pathline/shared-types';
import { authenticatePortal, recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { superAdminGovernanceExtRouter } from './superAdminGovernanceExt.routes.js';
import { superAdminCommandExtRouter } from './superAdminCommandExt.routes.js';
import { superAdminErpExtRouter } from './superAdminErpExt.routes.js';
import { superAdminCmsAndHealthRouter } from './superAdminCmsAndHealth.routes.js';
import {
  ACTIVE_LAB_QUERY,
  PRODUCTION_BOOKING_FILTER,
  SERVICEABLE_PIN_QUERY,
} from '../../services/superAdminMetricsService.js';
import { UserModel } from '../../models/User.js';
import { RoleModel } from '../../models/Role.js';
import { LaboratoryModel, CollectionAgentModel } from '../../models/Partner.js';
import { BookingModel, MedicalReportModel } from '../../models/Operations.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { PartnerApplicationModel } from '../../models/ControlTower.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { CouponModel, SettlementModel, TransactionModel } from '../../models/Finance.js';
import { AuditLogModel, FeatureFlagModel, PlatformSettingModel } from '../../models/Governance.js';
import {
  CATALOG_AVAILABILITY_SETTING_KEY,
  getCatalogAvailabilityMode,
  invalidateCatalogAvailabilityCache,
  setCatalogAvailabilityMode,
} from '../../services/catalogAvailabilityService.js';
import {
  AccountInvitationModel,
  EntityAssignmentHistoryModel,
} from '../../models/Identity.js';
import {
  generateOpaqueToken,
  revokeAllUserSessions,
  sha256Hex,
} from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import {
  computeRealPackageAnalytics,
  getPackageRankingConfig,
  validateRankingWeights,
} from '../../utils/packageRankingEngine.js';

export const superAdminRouter: RouterType = Router();
superAdminRouter.use(authenticatePortal(['super-admin']));

const superAdminDashboardCache = new Map<string, { data: unknown; expiresAt: number }>();

superAdminRouter.get('/dashboard', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const fromStr = req.query.from ? String(req.query.from) : undefined;
    const toStr = req.query.to ? String(req.query.to) : undefined;
    const cacheKey = `${fromStr ?? 'ALL'}:${toStr ?? 'ALL'}`;
    const cached = superAdminDashboardCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && req.query.fresh !== '1') {
      res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
      sendSuccess(req, res, cached.data);
      return;
    }

    const dateFilter: Record<string, unknown> = {};
    if (fromStr || toStr) {
      dateFilter.createdAt = {
        ...(fromStr ? { $gte: new Date(fromStr) } : {}),
        ...(toStr ? { $lte: new Date(`${toStr}T23:59:59.999Z`) } : {}),
      };
    }

    const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
      new Date(),
    );

    const [
      totalAdmins,
      activeAdmins,
      totalLaboratories,
      activeLabs,
      pendingLabApprovals,
      totalCollectionPartners,
      activeAgents,
      availableCollectionPartners,
      pendingAgentApprovals,
      registeredPatients,
      totalBookings,
      todayBookings,
      pendingCollections,
      samplesInTransit,
      reportsPending,
      completedBookings,
      pendingCollectionApps,
      pendingLegacyApps,
      serviceableCities,
      serviceablePincodes,
      txAgg,
      refundAgg,
      settlementAgg,
      cityAgg,
      bookingValue,
      topLabs,
      recentAudit,
    ] = await Promise.all([
      UserModel.countDocuments({ portalScope: 'admin' }),
      UserModel.countDocuments({ portalScope: 'admin', status: 'ACTIVE' }),
      LaboratoryModel.countDocuments(),
      LaboratoryModel.countDocuments(ACTIVE_LAB_QUERY),
      LaboratoryModel.countDocuments({ verificationStatus: 'PENDING' }),
      CollectionAgentModel.countDocuments(),
      CollectionAgentModel.countDocuments({ approvalStatus: 'APPROVED' }),
      CollectionAgentModel.countDocuments({ approvalStatus: 'APPROVED', availability: 'ONLINE' }),
      CollectionAgentModel.countDocuments({ approvalStatus: 'PENDING' }),
      CustomerAccountModel.countDocuments({ status: 'ACTIVE' }),
      BookingModel.countDocuments({ ...PRODUCTION_BOOKING_FILTER, ...dateFilter }),
      BookingModel.countDocuments({ ...PRODUCTION_BOOKING_FILTER, appointmentDate: todayIst }),
      BookingModel.countDocuments({
        ...PRODUCTION_BOOKING_FILTER,
        ...dateFilter,
        status: { $in: ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED'] },
      }),
      BookingModel.countDocuments({ ...PRODUCTION_BOOKING_FILTER, ...dateFilter, status: 'SAMPLE_IN_TRANSIT' }),
      MedicalReportModel.countDocuments({
        ...dateFilter,
        status: { $in: ['AWAITING_SAMPLE', 'PROCESSING', 'AWAITING_CLINICAL_REVIEW', 'DELAYED'] },
      }),
      BookingModel.countDocuments({
        ...PRODUCTION_BOOKING_FILTER,
        ...dateFilter,
        status: { $in: ['COMPLETED', 'REPORT_PUBLISHED'] },
      }),
      CollectionPartnerApplicationModel.countDocuments({
        status: { $in: ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'CORRECTION_REQUIRED'] },
      }),
      PartnerApplicationModel.countDocuments({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] } }),
      CityModel.countDocuments({ isActive: true }),
      ServiceAreaModel.distinct('pincode', SERVICEABLE_PIN_QUERY).then((pins) => pins.filter(Boolean).length),
      TransactionModel.aggregate([
        { $match: { status: 'SUCCESS', ...dateFilter } },
        {
          $group: {
            _id: null,
            grossPaise: { $sum: '$amountPaise' },
            commissionPaise: { $sum: '$commissionPaise' },
          },
        },
      ]),
      TransactionModel.aggregate([
        { $match: { status: 'REFUNDED', ...dateFilter } },
        { $group: { _id: null, refundedPaise: { $sum: '$amountPaise' } } },
      ]),
      SettlementModel.aggregate([
        { $match: { status: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] } } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            pendingPaise: { $sum: '$netPayablePaise' },
          },
        },
      ]),
      BookingModel.aggregate([
        { $match: { ...PRODUCTION_BOOKING_FILTER, ...dateFilter } },
        {
          $group: {
            _id: '$city',
            bookings: { $sum: 1 },
            revenuePaise: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$totalPaise', 0] } },
          },
        },
        { $sort: { bookings: -1 } },
      ]),
      BookingModel.aggregate([
        { $match: { ...PRODUCTION_BOOKING_FILTER, ...dateFilter, paymentStatus: { $ne: 'FAILED' } } },
        { $group: { _id: null, grossPaise: { $sum: '$totalPaise' } } },
      ]),
      LaboratoryModel.find(ACTIVE_LAB_QUERY).limit(5).lean(),
      AuditLogModel.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    const txGrossPaise = txAgg[0]?.grossPaise ?? 0;
    const grossBookingValuePaise = bookingValue[0]?.grossPaise ?? 0;
    const netPlatformRevenuePaise = txAgg[0]?.commissionPaise ?? 0;
    const refundsPaise = refundAgg[0]?.refundedPaise ?? 0;
    const pendingSettlementsPaise = settlementAgg[0]?.pendingPaise ?? 0;

    const payload = {
      kpis: {
        totalAdmins,
        activeAdmins,
        totalLaboratories,
        activeLabs,
        pendingLabApprovals,
        totalCollectionPartners,
        activeAgents,
        availableCollectionPartners,
        pendingAgentApprovals,
        registeredPatients,
        totalBookings,
        todayBookings,
        pendingCollections,
        samplesInTransit,
        reportsPending,
        completedBookings,
        pendingPartnerApplications: pendingCollectionApps + pendingLegacyApps,
        grossBookingValuePaise,
        collectedPaymentsPaise: txGrossPaise,
        refundsPaise,
        netPlatformRevenuePaise,
        pendingSettlementsCount: settlementAgg[0]?.count ?? 0,
        pendingSettlementsPaise,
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
    };
    superAdminDashboardCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 15_000 });
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    sendSuccess(req, res, payload);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/admins', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const filter: Record<string, unknown> = { portalScope: { $in: ['admin', 'super-admin'] } };
    if (status && status !== 'ALL') filter.status = status;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
    }

    const admins = await UserModel.find(filter)
      .select('-passwordHash -mfaSecret')
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, admins);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/admins/:id', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const admin = await UserModel.findById(req.params.id).select('-passwordHash -mfaSecret').lean();
    if (!admin || !['admin', 'super-admin'].includes(admin.portalScope)) {
      throw new AppError('Administrator not found', 404, 'NOT_FOUND');
    }

    const [labs, agents, bookingsCount, recentAudit] = await Promise.all([
      LaboratoryModel.find({
        $or: [
          { managingAdminId: admin._id },
          { authorizedAdminIds: admin._id },
          ...(admin.assignedLaboratoryIds?.length ? [{ _id: { $in: admin.assignedLaboratoryIds } }] : []),
        ],
      }).lean(),
      CollectionAgentModel.find({
        $or: [
          { managingAdminId: admin._id },
          { authorizedAdminIds: admin._id },
          ...(admin.assignedAgentIds?.length ? [{ _id: { $in: admin.assignedAgentIds } }] : []),
        ],
      }).lean(),
      BookingModel.countDocuments({
        $or: [
          { managingAdminId: admin._id },
          ...(admin.assignedStates?.length ? [{ state: { $in: admin.assignedStates } }] : []),
          ...(admin.assignedCities?.length ? [{ city: { $in: admin.assignedCities } }] : []),
        ],
      }),
      AuditLogModel.find({ actorId: String(admin._id) })
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    sendSuccess(req, res, {
      admin,
      assignedLaboratories: labs,
      assignedAgents: agents,
      bookingsCount,
      recentAudit,
    });
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post('/admins', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().email(),
        phone: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal('')),
        fullName: z.string().min(2),
        role: z.string().min(2).default('ADMIN'),
        portalScope: z.enum(['admin', 'super-admin']).default('admin'),
        scopeType: z.enum(['GLOBAL', 'REGIONAL']).default('REGIONAL'),
        assignedStates: z.array(z.string()).default([]),
        assignedCities: z.array(z.string()).default([]),
        assignedPincodes: z.array(z.string()).default([]),
        assignedRegions: z.array(z.string()).default([]),
        assignedLaboratoryIds: z.array(z.string()).default([]),
        assignedAgentIds: z.array(z.string()).default([]),
        permissions: z.array(z.string()).default([...(DEFAULT_ROLE_PERMISSIONS.ADMIN ?? [])]),
        canGiveDiscount: z.boolean().default(false),
        maxDiscountPercent: z.coerce.number().min(0).max(100).default(0),
        password: z.string().min(8).optional(),
        sendInvite: z.boolean().default(false),
      })
      .parse(req.body);

    const upperRole = body.role.toUpperCase();
    if (body.portalScope === 'super-admin' || upperRole === 'SUPER_ADMIN') {
      const existingSuper = await UserModel.findOne({
        $or: [{ role: 'SUPER_ADMIN' }, { portalScope: 'super-admin' }],
        status: 'ACTIVE',
      }).lean();
      if (existingSuper) {
        throw new AppError(
          'Only one active Super Admin account is permitted. Use ownership transfer instead.',
          409,
          'SINGLE_SUPER_ADMIN_REQUIRED',
        );
      }
    }

    const useInviteFlow = body.sendInvite || !body.password;
    const passwordHash = body.password ? await argon2.hash(body.password) : undefined;
    const labObjectIds = body.assignedLaboratoryIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    const agentObjectIds = body.assignedAgentIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const created = await UserModel.create({
      email: body.email.toLowerCase(),
      phone: body.phone || undefined,
      fullName: body.fullName,
      passwordHash,
      role: upperRole,
      roles: [upperRole],
      portalScope: body.portalScope,
      portalScopes: [body.portalScope],
      scopeType: body.portalScope === 'super-admin' ? 'GLOBAL' : body.scopeType,
      assignedStates: body.assignedStates,
      assignedCities: body.assignedCities,
      assignedPincodes: body.assignedPincodes,
      assignedRegions: body.assignedRegions,
      assignedLaboratoryIds: labObjectIds,
      assignedAgentIds: agentObjectIds,
      permissions: body.permissions,
      canGiveDiscount: body.canGiveDiscount,
      maxDiscountPercent: body.canGiveDiscount ? body.maxDiscountPercent : 0,
      mfaEnabled: false,
      status: useInviteFlow ? 'INVITED' : 'ACTIVE',
    });

    if (labObjectIds.length > 0) {
      await LaboratoryModel.updateMany(
        { _id: { $in: labObjectIds } },
        { $addToSet: { authorizedAdminIds: created._id } },
      );
    }
    if (agentObjectIds.length > 0) {
      await CollectionAgentModel.updateMany(
        { _id: { $in: agentObjectIds } },
        { $addToSet: { authorizedAdminIds: created._id } },
      );
    }

    let invitationExpiresAt: string | undefined;
    if (useInviteFlow) {
      const rawInvite = generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
      invitationExpiresAt = expiresAt.toISOString();
      await AccountInvitationModel.create({
        tokenHash: sha256Hex(rawInvite),
        userId: created._id,
        email: created.email!,
        invitedRole: upperRole,
        invitedPortalScope: body.portalScope,
        invitedBy: req.principal?.userId,
        expiresAt,
      });

      await dispatchNotification({
        recipientUserId: created._id,
        recipientPortalScope: body.portalScope,
        type: 'ACCOUNT_INVITATION',
        title: 'Admin Invitation Issued',
        message: `You have been invited to join Pathline Diagnostics as ${upperRole}. Complete activation before expiration.`,
        entityType: 'User',
        entityId: String(created._id),
        channels: ['IN_APP', 'EMAIL'],
      });
    }

    await recordAuditLog(req, {
      action: useInviteFlow ? 'INVITE_ADMIN' : 'CREATE_ADMIN',
      resourceType: 'User',
      resourceId: String(created._id),
      summary: `${useInviteFlow ? 'Invited' : 'Created'} ${body.portalScope} account ${created.email} (${upperRole})`,
    });

    sendSuccess(
      req,
      res,
      {
        id: String(created._id),
        email: created.email,
        fullName: created.fullName,
        role: created.role,
        status: created.status,
        invitationIssued: useInviteFlow,
        invitationExpiresAt,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/admins/:id', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().min(2).optional(),
        phone: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal('')),
        role: z.string().min(2).optional(),
        scopeType: z.enum(['GLOBAL', 'REGIONAL']).optional(),
        assignedStates: z.array(z.string()).optional(),
        assignedCities: z.array(z.string()).optional(),
        assignedPincodes: z.array(z.string()).optional(),
        assignedRegions: z.array(z.string()).optional(),
        permissions: z.array(z.string()).optional(),
        canGiveDiscount: z.boolean().optional(),
        maxDiscountPercent: z.coerce.number().min(0).max(100).optional(),
        password: z.string().min(8).optional(),
      })
      .parse(req.body);

    if (body.role?.toUpperCase() === 'SUPER_ADMIN') {
      throw new AppError(
        'Cannot assign SUPER_ADMIN directly. Use transfer-ownership.',
        400,
        'SINGLE_SUPER_ADMIN_REQUIRED',
      );
    }

    const updatePayload: Record<string, unknown> = { ...body };
    delete updatePayload.password;
    if (body.phone === '') {
      delete updatePayload.phone;
    }
    if (body.canGiveDiscount === false) {
      updatePayload.maxDiscountPercent = 0;
    }
    if (body.password) {
      updatePayload.passwordHash = await argon2.hash(body.password);
    }

    const updated = await UserModel.findByIdAndUpdate(req.params.id, updatePayload, { new: true })
      .select('-passwordHash -mfaSecret')
      .lean();
    if (!updated) throw new AppError('Administrator not found', 404, 'NOT_FOUND');

    await recordAuditLog(req, {
      action: 'UPDATE_ADMIN_PROFILE',
      resourceType: 'User',
      resourceId: String(updated._id),
      summary: `Updated admin profile/permissions for ${updated.email}`,
    });

    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/admins/:id/status', requirePermission('admins.manage'), async (req, res, next) => {
  try {
    const { status, reason } = z
      .object({
        status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED']),
        reason: z.string().max(400).optional(),
      })
      .parse(req.body);
    if (String(req.params.id) === req.principal?.userId && status !== 'ACTIVE') {
      throw new AppError('Cannot suspend your own active Super Admin account', 400, 'SELF_SUSPEND_BLOCKED');
    }

    const updated = await UserModel.findByIdAndUpdate(
      req.params.id,
      { status, ...(reason ? { suspendedReason: reason } : {}) },
      { new: true },
    )
      .select('-passwordHash -mfaSecret')
      .lean();
    if (!updated) throw new AppError('Administrator not found', 404, 'NOT_FOUND');

    if (status !== 'ACTIVE') {
      await revokeAllUserSessions(String(updated._id));
      await dispatchNotification({
        recipientUserId: updated._id,
        recipientPortalScope: updated.portalScope,
        type: 'ACCOUNT_SUSPENDED',
        title: 'Account Access Suspended',
        message: `Your Pathline administrative access was marked ${status}.${reason ? ` Reason: ${reason}` : ''}`,
        entityType: 'User',
        entityId: String(updated._id),
        channels: ['IN_APP', 'EMAIL'],
      });
    }

    await recordAuditLog(req, {
      action: 'UPDATE_ADMIN_STATUS',
      resourceType: 'User',
      resourceId: String(req.params.id),
      summary: `Set ${updated.email} status to ${status}${reason ? ` (${reason})` : ''}`,
    });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post(
  '/admins/:id/revoke-sessions',
  requirePermission('admins.manage'),
  async (req, res, next) => {
    try {
      const adminId = String(req.params.id);
      const target = await UserModel.findById(adminId).select('email').lean();
      if (!target) throw new AppError('Administrator not found', 404, 'NOT_FOUND');
      await revokeAllUserSessions(adminId);
      await recordAuditLog(req, {
        action: 'REVOKE_ADMIN_SESSIONS',
        resourceType: 'User',
        resourceId: adminId,
        summary: `Revoked all active sessions for ${target.email}`,
      });
      sendSuccess(req, res, { revoked: true });
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.delete(
  '/admins/:id',
  requirePermission('admins.manage'),
  async (req, res, next) => {
    try {
      const adminId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(adminId)) {
        throw new AppError('Invalid administrator ID', 400, 'INVALID_ID');
      }
      if (adminId === req.principal?.userId) {
        throw new AppError('Cannot delete your own active account', 400, 'SELF_DELETE_BLOCKED');
      }

      const target = await UserModel.findById(adminId);
      if (!target || !['admin', 'super-admin'].includes(target.portalScope)) {
        throw new AppError('Administrator not found', 404, 'NOT_FOUND');
      }
      if (target.role === 'SUPER_ADMIN' || target.portalScope === 'super-admin') {
        throw new AppError(
          'Cannot delete the Super Admin account. Transfer ownership first.',
          403,
          'SUPER_ADMIN_DELETE_BLOCKED',
        );
      }

      const deletedEmail = target.email;
      const deletedRole = target.role;
      await revokeAllUserSessions(adminId);
      await Promise.all([
        LaboratoryModel.updateMany(
          { authorizedAdminIds: target._id },
          { $pull: { authorizedAdminIds: target._id } },
        ),
        CollectionAgentModel.updateMany(
          { authorizedAdminIds: target._id },
          { $pull: { authorizedAdminIds: target._id } },
        ),
      ]);
      await target.deleteOne();

      await recordAuditLog(req, {
        action: 'DELETE_ADMIN_USER',
        resourceType: 'User',
        resourceId: adminId,
        summary: `Deleted ${deletedRole} account ${deletedEmail}`,
      });

      sendSuccess(req, res, { deleted: true, id: adminId });
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.post(
  '/transfer-ownership',
  requirePermission('admins.manage'),
  async (req, res, next) => {
    try {
      const { targetAdminId, confirmationPhrase } = z
        .object({
          targetAdminId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          confirmationPhrase: z.literal('TRANSFER SUPER ADMIN'),
        })
        .parse(req.body);
      void confirmationPhrase;

      const currentSuperId = req.principal?.userId;
      if (!currentSuperId || targetAdminId === currentSuperId) {
        throw new AppError('Select a different active Admin to transfer ownership.', 400, 'INVALID_TARGET');
      }

      const target = await UserModel.findById(targetAdminId);
      if (!target || target.status !== 'ACTIVE' || target.portalScope !== 'admin') {
        throw new AppError('Target must be an active Admin account.', 400, 'ELIGIBLE_ADMIN_REQUIRED');
      }

      // First demote current Super Admin so the single active SUPER_ADMIN unique partial index is preserved!
      await UserModel.findByIdAndUpdate(currentSuperId, {
        role: 'ADMIN',
        roles: ['ADMIN'],
        portalScope: 'admin',
        portalScopes: ['admin'],
        scopeType: 'REGIONAL',
        permissions: [...(DEFAULT_ROLE_PERMISSIONS.ADMIN ?? [])],
        $inc: { tokenVersion: 1 },
      });

      target.role = 'SUPER_ADMIN';
      target.roles = ['SUPER_ADMIN'];
      target.portalScope = 'super-admin';
      target.portalScopes = ['super-admin'];
      target.scopeType = 'GLOBAL';
      target.permissions = ['*'];
      target.assignedRegions = ['*'];
      target.tokenVersion = (target.tokenVersion ?? 0) + 1;
      await target.save();

      await revokeAllUserSessions(currentSuperId);
      await revokeAllUserSessions(targetAdminId);

      await recordAuditLog(req, {
        action: 'SUPER_ADMIN_OWNERSHIP_TRANSFER',
        resourceType: 'User',
        resourceId: targetAdminId,
        summary: `Transferred sole Super Admin ownership to ${target.email}`,
      });

      sendSuccess(req, res, {
        transferredTo: { id: String(target._id), email: target.email, fullName: target.fullName },
      });
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================================
// DYNAMIC ENTITY HIERARCHY ASSIGNMENTS (ADMIN <-> LABS, AGENTS <-> LABS)
// =========================================================================

superAdminRouter.post(
  '/assign-laboratory',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          laboratoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          adminId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          isPrimary: z.boolean().default(true),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);

      const [lab, admin] = await Promise.all([
        LaboratoryModel.findById(body.laboratoryId),
        UserModel.findOne({ _id: body.adminId, portalScope: 'admin', status: 'ACTIVE' }),
      ]);
      if (!lab) throw new AppError('Laboratory not found', 404, 'LAB_NOT_FOUND');
      if (!admin) throw new AppError('Active Admin not found', 404, 'ADMIN_NOT_FOUND');

      const prevAdminId = lab.managingAdminId;
      if (body.isPrimary) {
        if (prevAdminId && String(prevAdminId) !== body.adminId) {
          await UserModel.findByIdAndUpdate(prevAdminId, {
            $pull: { assignedLaboratoryIds: lab._id },
          });
        }
        lab.managingAdminId = admin._id;
      }
      if (!lab.authorizedAdminIds.some((id) => String(id) === body.adminId)) {
        lab.authorizedAdminIds.push(admin._id);
      }
      await lab.save();

      await UserModel.findByIdAndUpdate(admin._id, {
        $addToSet: { assignedLaboratoryIds: lab._id },
      });

      await EntityAssignmentHistoryModel.create({
        entityType: 'LABORATORY',
        entityId: lab._id,
        entityName: lab.name,
        fromAdminId: prevAdminId,
        toAdminId: admin._id,
        assignedBy: req.principal?.email ?? 'super-admin',
        reason: body.reason,
        isPrimary: body.isPrimary,
      });

      await recordAuditLog(req, {
        action: 'ASSIGN_LABORATORY_TO_ADMIN',
        resourceType: 'Laboratory',
        resourceId: String(lab._id),
        summary: `Assigned ${lab.name} (${body.isPrimary ? 'primary' : 'secondary'}) to ${admin.email}`,
      });

      await dispatchNotification({
        recipientUserId: admin._id,
        recipientPortalScope: 'admin',
        type: 'LAB_ASSIGNED',
        title: 'Laboratory Assigned',
        message: `${lab.name} (${lab.city}) has been assigned to your administrative scope.`,
        entityType: 'Laboratory',
        entityId: String(lab._id),
      });

      sendSuccess(req, res, lab);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.post(
  '/assign-agent',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          agentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          adminId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          isPrimary: z.boolean().default(true),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);

      const [agent, admin] = await Promise.all([
        CollectionAgentModel.findById(body.agentId),
        UserModel.findOne({ _id: body.adminId, portalScope: 'admin', status: 'ACTIVE' }),
      ]);
      if (!agent) throw new AppError('Collection partner not found', 404, 'AGENT_NOT_FOUND');
      if (!admin) throw new AppError('Active Admin not found', 404, 'ADMIN_NOT_FOUND');

      const prevAdminId = agent.managingAdminId;
      if (body.isPrimary) {
        if (prevAdminId && String(prevAdminId) !== body.adminId) {
          await UserModel.findByIdAndUpdate(prevAdminId, {
            $pull: { assignedAgentIds: agent._id },
          });
        }
        agent.managingAdminId = admin._id;
      }
      if (!agent.authorizedAdminIds.some((id) => String(id) === body.adminId)) {
        agent.authorizedAdminIds.push(admin._id);
      }
      await agent.save();

      await UserModel.findByIdAndUpdate(admin._id, {
        $addToSet: { assignedAgentIds: agent._id },
      });

      await EntityAssignmentHistoryModel.create({
        entityType: 'COLLECTION_PARTNER',
        entityId: agent._id,
        entityName: agent.fullName,
        fromAdminId: prevAdminId,
        toAdminId: admin._id,
        assignedBy: req.principal?.email ?? 'super-admin',
        reason: body.reason,
        isPrimary: body.isPrimary,
      });

      await recordAuditLog(req, {
        action: 'ASSIGN_AGENT_TO_ADMIN',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Assigned collection partner ${agent.fullName} to ${admin.email}`,
      });

      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.post(
  '/assign-agent-labs',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          agentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
          laboratoryIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).min(1),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);

      const agent = await CollectionAgentModel.findById(body.agentId);
      if (!agent) throw new AppError('Collection partner not found', 404, 'AGENT_NOT_FOUND');

      agent.authorizedLaboratoryIds = body.laboratoryIds.map(
        (id) => new mongoose.Types.ObjectId(id),
      );
      await agent.save();

      await EntityAssignmentHistoryModel.create({
        entityType: 'LAB_AGENT_LINK',
        entityId: agent._id,
        entityName: agent.fullName,
        relatedLabId: agent.authorizedLaboratoryIds[0],
        assignedBy: req.principal?.email ?? 'super-admin',
        reason: body.reason ?? `Linked ${body.laboratoryIds.length} authorized laboratories`,
        isPrimary: true,
      });

      await recordAuditLog(req, {
        action: 'LINK_AGENT_TO_LABORATORIES',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Authorized ${agent.fullName} for ${body.laboratoryIds.length} laboratories`,
      });

      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

superAdminRouter.get(
  '/assignment-history',
  requirePermission('audit.read'),
  async (req, res, next) => {
    try {
      const history = await EntityAssignmentHistoryModel.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      sendSuccess(req, res, history);
    } catch (err) {
      next(err);
    }
  },
);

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
      const { decision, reason } = z
        .object({
          decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);
      const lab = await LaboratoryModel.findByIdAndUpdate(
        req.params.id,
        {
          verificationStatus: decision,
          isActive: decision === 'APPROVED',
          ...(reason ? { suspensionReason: reason } : {}),
        },
        { new: true },
      ).lean();
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');

      const nextUserStatus = decision === 'APPROVED' ? 'ACTIVE' : 'SUSPENDED';
      const labUsers = await UserModel.find({
        $or: [{ laboratoryId: lab._id }, { laboratoryName: lab.name }],
        portalScope: 'laboratory',
      });
      for (const u of labUsers) {
        u.status = nextUserStatus;
        if (!u.laboratoryId) u.laboratoryId = lab._id;
        await u.save();
        if (nextUserStatus !== 'ACTIVE') {
          await revokeAllUserSessions(String(u._id));
        }
        await dispatchNotification({
          recipientUserId: u._id,
          recipientPortalScope: 'laboratory',
          type: 'LABORATORY_STATUS_CHANGED',
          title: `Laboratory Account ${decision}`,
          message: `${lab.name} status updated to ${decision}.${reason ? ` Note: ${reason}` : ''}`,
          entityType: 'Laboratory',
          entityId: String(lab._id),
        });
      }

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
      const { decision, reason } = z
        .object({
          decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);
      const agent = await CollectionAgentModel.findByIdAndUpdate(
        req.params.id,
        {
          approvalStatus: decision,
          ...(reason ? { suspensionReason: reason } : {}),
        },
        { new: true },
      ).lean();
      if (!agent) throw new AppError('Collection professional not found', 404, 'NOT_FOUND');

      const nextUserStatus = decision === 'APPROVED' ? 'ACTIVE' : 'SUSPENDED';
      const user = await UserModel.findOne({
        $or: [{ _id: agent.userId }, { collectionAgentId: agent._id }, { phone: agent.phone }],
      });
      if (user) {
        user.status = nextUserStatus;
        if (!user.collectionAgentId) user.collectionAgentId = agent._id;
        await user.save();
        if (nextUserStatus !== 'ACTIVE') {
          await revokeAllUserSessions(String(user._id));
        }
        await dispatchNotification({
          recipientUserId: user._id,
          recipientPortalScope: 'agent',
          type: 'COLLECTION_PARTNER_STATUS_CHANGED',
          title: `Collection Partner ${decision}`,
          message: `Your collection partner profile was marked ${decision}.${reason ? ` Note: ${reason}` : ''}`,
          entityType: 'CollectionAgent',
          entityId: String(agent._id),
        });
      }

      await CollectionPartnerApplicationModel.updateMany(
        { linkedAgentId: agent._id },
        {
          $set: {
            status:
              decision === 'APPROVED'
                ? 'APPROVED'
                : decision === 'REJECTED'
                  ? 'REJECTED'
                  : 'UNDER_REVIEW',
            ...(reason ? { reviewRemarks: reason } : {}),
          },
        },
      );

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

superAdminRouter.get('/patients', requirePermission('customers.read'), async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const filter: Record<string, unknown> = {};
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: regex }, { phone: regex }, { email: regex }];
    }
    const patients = await CustomerAccountModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, patients);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/bookings', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const status = String(req.query.status ?? '').trim();
    const city = String(req.query.city ?? '').trim();
    const filter: Record<string, unknown> = {};
    if (status && status !== 'ALL') filter.status = status;
    if (city && city !== 'ALL') filter.city = city;
    const bookings = await BookingModel.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    sendSuccess(req, res, bookings);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/finance/summary', requirePermission('settlements.manage'), async (req, res, next) => {
  try {
    const when = (field: string, matches: object, value: string) =>
      ({ [field]: { $sum: { $cond: [matches, value, 0] } } });
    const success = { $eq: ['$status', 'SUCCESS'] };
    const paid = { $eq: ['$status', 'PAID'] };
    const [[txs], [settlements], [bookings]] = await Promise.all([
      TransactionModel.aggregate([{ $group: {
        _id: null,
        ...when('collected', success, '$amountPaise'),
        ...when('refunds', { $eq: ['$status', 'REFUNDED'] }, '$amountPaise'),
        ...when('commission', success, '$commissionPaise'),
      } }]),
      SettlementModel.aggregate([{ $group: {
        _id: null,
        ...when('liabilities', { $not: [paid] }, '$netPayablePaise'),
        ...when('payouts', paid, '$netPayablePaise'),
      } }]),
      BookingModel.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        { $group: { _id: null, gross: { $sum: '$totalPaise' } } },
      ]),
    ]);

    sendSuccess(req, res, {
      grossBookingValuePaise: bookings?.gross ?? 0,
      collectedPaymentsPaise: txs?.collected ?? 0,
      refundsPaise: txs?.refunds ?? 0,
      platformCommissionPaise: txs?.commission ?? 0,
      labLiabilitiesPaise: settlements?.liabilities ?? 0,
      completedPayoutsPaise: settlements?.payouts ?? 0,
    });
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/settlements', requirePermission('settlements.manage'), async (req, res, next) => {
  try {
    const settlements = await SettlementModel.find().sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, settlements);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.post(
  '/settlements',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          laboratoryName: z.string().min(2),
          periodLabel: z.string().min(2),
          grossPaise: z.coerce.number().int().min(0),
          commissionBps: z.coerce.number().int().min(0).max(5000).default(1500),
        })
        .parse(req.body);
      const commissionPaise = Math.round((body.grossPaise * body.commissionBps) / 10000);
      const netPayablePaise = Math.max(0, body.grossPaise - commissionPaise);
      const created = await SettlementModel.create({
        settlementRef: `STL-${Date.now().toString().slice(-6)}`,
        laboratoryName: body.laboratoryName,
        periodLabel: body.periodLabel,
        grossPaise: body.grossPaise,
        commissionPaise,
        netPayablePaise,
        status: 'PENDING',
      });
      await recordAuditLog(req, {
        action: 'CREATE_SETTLEMENT',
        resourceType: 'Settlement',
        resourceId: String(created._id),
        summary: `Created settlement ${created.settlementRef} for ${body.laboratoryName}`,
      });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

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

superAdminRouter.post(
  '/settlements/:id/mark-paid',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const { payoutReference } = z.object({ payoutReference: z.string().min(3) }).parse(req.body);
      const settlement = await SettlementModel.findByIdAndUpdate(
        req.params.id,
        { status: 'PAID' },
        { new: true },
      ).lean();
      if (!settlement) throw new AppError('Settlement not found', 404, 'NOT_FOUND');

      await dispatchNotification({
        recipientPortalScope: 'laboratory',
        type: 'SETTLEMENT_PAID',
        title: `Settlement ${settlement.settlementRef} Paid`,
        message: `Payout of ₹${(settlement.netPayablePaise / 100).toFixed(2)} processed (Ref: ${payoutReference}).`,
        entityType: 'Settlement',
        entityId: String(settlement._id),
      });

      await recordAuditLog(req, {
        action: 'MARK_SETTLEMENT_PAID',
        resourceType: 'Settlement',
        resourceId: String(settlement._id),
        summary: `Marked settlement ${settlement.settlementRef} PAID (Ref: ${payoutReference})`,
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

superAdminRouter.get('/settings/catalog-availability', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const result = await getCatalogAvailabilityMode();
    sendSuccess(req, res, result);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/settings/catalog-availability', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({ mode: z.enum(['universal', 'territory_based']) })
      .parse(req.body);

    const updated = await setCatalogAvailabilityMode(body.mode);

    await recordAuditLog(req, {
      action: 'UPDATE_CATALOG_AVAILABILITY_MODE',
      resourceType: 'PlatformSetting',
      resourceId: CATALOG_AVAILABILITY_SETTING_KEY,
      summary: `Switched catalog availability mode to ${body.mode}`,
    });
    const { emitSyncEvent } = await import('../../sockets/realtime.js');
    emitSyncEvent('catalog:updated', { type: 'catalog-availability', mode: body.mode });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/settings/admin-discount-limit', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const setting = await PlatformSettingModel.findOne({ key: 'admin_max_discount_percent' }).lean();
    const raw = setting ? Number(setting.value) : 20;
    const maxDiscountPercent = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 20;
    sendSuccess(req, res, { maxDiscountPercent, updatedAt: (setting as { updatedAt?: Date } | null)?.updatedAt ?? null });
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/settings/admin-discount-limit', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({ maxDiscountPercent: z.coerce.number().min(0).max(100) })
      .parse(req.body);

    const rounded = Math.round(body.maxDiscountPercent * 100) / 100;
    const updated = await PlatformSettingModel.findOneAndUpdate(
      { key: 'admin_max_discount_percent' },
      {
        $set: {
          key: 'admin_max_discount_percent',
          category: 'FINANCE',
          value: String(rounded),
          description: 'Maximum additional percentage discount an Admin can apply when booking a manual order.',
        },
      },
      { upsert: true, new: true },
    ).lean();

    await recordAuditLog(req, {
      action: 'UPDATE_ADMIN_MAX_DISCOUNT_LIMIT',
      resourceType: 'PlatformSetting',
      resourceId: 'admin_max_discount_percent',
      summary: `Set maximum Admin manual booking discount to ${rounded}%`,
    });

    sendSuccess(req, res, {
      maxDiscountPercent: rounded,
      updatedAt: (updated as { updatedAt?: Date } | null)?.updatedAt ?? new Date(),
    });
  } catch (err) {
    next(err);
  }
});

superAdminRouter.get('/settings/collection-fee', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const { getHomeCollectionFeePolicy } = await import('../../services/collectionFeeService.js');
    const policy = await getHomeCollectionFeePolicy();
    sendSuccess(req, res, policy);
  } catch (err) {
    next(err);
  }
});

superAdminRouter.patch('/settings/collection-fee', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        freeThresholdPaise: z.coerce.number().int().min(0).max(100_000_000),
        feePaise: z.coerce.number().int().min(0).max(10_000_000),
      })
      .parse(req.body);
    const { setHomeCollectionFeePolicy } = await import('../../services/collectionFeeService.js');
    const updated = await setHomeCollectionFeePolicy(body);
    await recordAuditLog(req, {
      action: 'UPDATE_COLLECTION_FEE_POLICY',
      resourceType: 'PlatformSetting',
      resourceId: 'home_collection_fee',
      summary: `Updated home collection fee: ₹${(updated.feePaise / 100).toFixed(0)} below ₹${(updated.freeThresholdPaise / 100).toFixed(0)} (free at/above)`,
    });
    sendSuccess(req, res, updated);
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
            key: z.string().min(2).max(100).regex(/^[a-zA-Z0-9_.-]+$/).refine(k=>!/password|secret|api.?key|token|credential|mongo.?uri/i.test(k)),
              category: z.string().default('Catalog & Support'),
            value: z.string().max(2048),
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
      if (item.key === CATALOG_AVAILABILITY_SETTING_KEY) {
        invalidateCatalogAvailabilityCache();
      }
      updated.push(doc);
    }

    await recordAuditLog(req, {
      action: 'UPDATE_PLATFORM_SETTINGS',
      resourceType: 'PlatformSetting',
      resourceId: body.settings.map((s) => s.key).join(','),
      summary: 'Changed setting keys '+body.settings.map(s=>s.key).join(', '),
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

superAdminRouter.use(oversight);
superAdminRouter.use(superAdminGovernanceExtRouter);
superAdminRouter.use(superAdminCommandExtRouter);
superAdminRouter.use(superAdminErpExtRouter);
superAdminRouter.use(superAdminCmsAndHealthRouter);
