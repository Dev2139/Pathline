import argon2 from 'argon2';
import { dropReceiverSchema } from './dropReceiver.js';
import {validateBranch} from './catalogueChecks.js';
import { Router, type Request, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  buildRegionQuery,
  isResourceInRegion,
  recordAuditLog,
  requirePermission,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import { generateOpaqueToken, sha256Hex } from '../../services/identityService.js';
import {
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
} from '../../models/Catalogue.js';
import { BookingModel, MedicalReportModel } from '../../models/Operations.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { CustomerAccountModel, CustomerAddressModel } from '../../models/CustomerBooking.js';
import { ContactEnquiryModel, JobApplicationModel, JobOpeningModel } from '../../models/Website.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { ContentDocumentModel, ContentVersionModel } from '../../models/Content.js';
import { sanitizeCmsHtml } from '../../utils/cms.js';
import {
  CallbackRequestModel,
  RewardLedgerModel,
  TroubleshootingArticleModel,
} from '../../models/ControlTower.js';
import {
  CompensationRuleModel,
  PayoutModel,
} from '../../models/Earnings.js';
import { completePayout, rejectAgentPayout } from '../../services/earningsService.js';
import { AccountInvitationModel } from '../../models/Identity.js';
import { UserModel } from '../../models/User.js';

export const adminErpExtRouter: RouterType = Router();

const DELIVERED_STATUSES = [
  'SAMPLE_ACCEPTED',
  'SAMPLE_RECEIVED',
  'PROCESSING',
  'REPORT_PUBLISHED',
  'COMPLETED',
];

function getReqRegion(query: Record<string, unknown>) {
  return {
    state: query.state ? String(query.state) : undefined,
    city: query.city ? String(query.city) : undefined,
  };
}

function isGlobalPrincipal(req: Request): boolean {
  return (
    req.principal?.scopeType === 'GLOBAL' || req.principal?.portalScope === 'super-admin'
  );
}

async function resolveScopedCustomerIds(req: Request): Promise<mongoose.Types.ObjectId[] | null> {
  if (isGlobalPrincipal(req)) return null;
  const rFilter = buildRegionQuery(req.principal, getReqRegion(req.query));
  const bookingFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
    entityKind: 'BOOKING',
  });
  const [bookingCustomerIds, addrCustomerIds] = await Promise.all([
    BookingModel.find({ ...bookingFilter, customerId: { $ne: null } }).distinct('customerId'),
    CustomerAddressModel.find({ ...rFilter, isActive: true }).distinct('customerId'),
  ]);
  const map = new Map<string, mongoose.Types.ObjectId>();
  for (const id of [...bookingCustomerIds, ...addrCustomerIds]) {
    if (id && mongoose.Types.ObjectId.isValid(String(id))) {
      map.set(String(id), new mongoose.Types.ObjectId(String(id)));
    }
  }
  return Array.from(map.values());
}

function assertValidObjectId(id: string | string[] | undefined, label = 'Resource'): string {
  const normalized = Array.isArray(id) ? id[0] : id;
  if (!normalized || !mongoose.Types.ObjectId.isValid(normalized)) {
    throw new AppError(`Invalid ${label} id`, 400, 'VALIDATION_ERROR');
  }
  return normalized;
}

function remapServiceAreaFilter(filter: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(filter)) {
    if (k === 'city') {
      out.cityName = v;
    } else if (k === '$or' && Array.isArray(v)) {
      out.$or = v.map((clause) =>
        clause && typeof clause === 'object'
          ? remapServiceAreaFilter(clause as Record<string, unknown>)
          : clause,
      );
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function resolveInquiryRegionScope(req: Request): Promise<{
  allowedCities: string[];
  allowedAgentUserIds: mongoose.Types.ObjectId[];
}> {
  const rFilter = buildRegionQuery(req.principal, getReqRegion(req.query));
  const agentFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
    entityKind: 'AGENT',
  });
  const [cities, agents] = await Promise.all([
    CityModel.find(rFilter).select('name').lean(),
    CollectionAgentModel.find(agentFilter).select('userId').lean(),
  ]);
  const allowedCities = Array.from(
    new Set([
      ...cities.map((c) => c.name).filter(Boolean),
      ...(req.principal?.assignedCities ?? []),
    ]),
  );
  const allowedAgentUserIds = agents
    .map((a) => a.userId)
    .filter((id): id is mongoose.Types.ObjectId => Boolean(id));
  return { allowedCities, allowedAgentUserIds };
}

/* -------------------------------------------------------------------------- */
/* 1. Registered Patients Directory & Pay-At-Home Authorization               */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.get(
  '/patients',
  requirePermission('customers.read'),
  async (req, res, next) => {
    try {
      const q = String(req.query.q ?? '').trim();
      const rFilter = buildRegionQuery(req.principal, getReqRegion(req.query));
      const bookingFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'BOOKING',
      });
      const scopedIds = await resolveScopedCustomerIds(req);
      const clauses: Record<string, unknown>[] = [];
      if (scopedIds !== null) {
        clauses.push({ _id: { $in: scopedIds } });
      }
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        clauses.push({ $or: [{ fullName: regex }, { phone: regex }, { email: regex }] });
      }
      const filter = clauses.length > 0 ? { $and: clauses } : {};
      const accounts = await CustomerAccountModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();

      const ids = accounts.map((a) => a._id);
      const [addresses, orderAgg] = await Promise.all([
        CustomerAddressModel.find({
          customerId: { $in: ids },
          isActive: true,
          ...rFilter,
        })
          .sort({ isDefault: -1, createdAt: -1 })
          .lean(),
        BookingModel.aggregate<{
          _id: mongoose.Types.ObjectId;
          totalOrders: number;
          totalSpentPaise: number;
          completedOrders: number;
          pendingOrders: number;
          latestOrderAt: Date;
        }>([
          { $match: { customerId: { $in: ids }, ...bookingFilter } },
          {
            $group: {
              _id: '$customerId',
              totalOrders: { $sum: 1 },
              totalSpentPaise: { $sum: '$totalPaise' },
              completedOrders: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
              pendingOrders: {
                $sum: {
                  $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED', 'CANCELLED']] }, 0, 1],
                },
              },
              latestOrderAt: { $max: '$createdAt' },
            },
          },
        ]),
      ]);

      const addrByCustomer = new Map<string, (typeof addresses)[number]>();
      for (const a of addresses) {
        const key = String(a.customerId);
        if (!addrByCustomer.has(key)) addrByCustomer.set(key, a);
      }
      const aggByCustomer = new Map(orderAgg.map((o) => [String(o._id), o]));

      const enriched = accounts.map((acc) => {
        const key = String(acc._id);
        const addr = addrByCustomer.get(key);
        const stats = aggByCustomer.get(key);
        return {
          ...acc,
          primaryPincode: addr?.pincode ?? '',
          city: addr?.city ?? '',
          state: addr?.state ?? '',
          addressSummary: addr
            ? [addr.houseNumber, addr.buildingName, addr.street, addr.area].filter(Boolean).join(', ')
            : '',
          totalOrders: stats?.totalOrders ?? 0,
          completedOrders: stats?.completedOrders ?? 0,
          pendingOrders: stats?.pendingOrders ?? 0,
          totalSpentPaise: stats?.totalSpentPaise ?? 0,
          latestOrderAt: stats?.latestOrderAt ?? null,
        };
      });

      sendSuccess(req, res, enriched);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/patients',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          fullName: z.string().trim().min(2).max(120),
          phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
          email: z.string().trim().email().optional().or(z.literal('')),
          gender: z.enum(['Male', 'Female', 'Other']).optional(),
          city: z.string().trim().max(80).optional(),
          state: z.string().trim().max(80).optional(),
          pincode: z
            .string()
            .trim()
            .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code')
            .optional()
            .or(z.literal('')),
          addressLine: z.string().trim().max(240).optional(),
          payAtHomeAuthorized: z.boolean().optional(),
        })
        .parse(req.body);

      const normalizedPhone = body.phone.replace(/\D/g, '').slice(-10);
      const existing = await CustomerAccountModel.findOne({ phone: normalizedPhone }).lean();
      if (existing) {
        throw new AppError(
          'A patient account with this mobile number already exists.',
          409,
          'PHONE_EXISTS',
        );
      }

      const account = await CustomerAccountModel.create({
        fullName: body.fullName,
        phone: normalizedPhone,
        email: body.email || undefined,
        gender: body.gender || 'Male',
        status: 'ACTIVE',
        phoneVerifiedAt: new Date(),
        payAtHomeAuthorized: Boolean(body.payAtHomeAuthorized),
      });

      if (body.city && body.state && body.pincode) {
        await CustomerAddressModel.create({
          customerId: account._id,
          label: 'Home',
          houseNumber: body.addressLine || body.city,
          street: body.addressLine || body.city,
          area: body.city,
          city: body.city,
          state: body.state,
          pincode: body.pincode,
          isDefault: true,
        });
      }

      await recordAuditLog(req, {
        action: 'CREATE_PATIENT_ACCOUNT',
        resourceType: 'CustomerAccount',
        resourceId: String(account._id),
        summary: `Created patient ${account.fullName} (${account.phone})`,
      });

      sendSuccess(
        req,
        res,
        {
          ...account.toObject(),
          primaryPincode: body.pincode || '',
          city: body.city || '',
          state: body.state || '',
          addressSummary: body.addressLine || '',
          totalOrders: 0,
          completedOrders: 0,
          pendingOrders: 0,
          totalSpentPaise: 0,
          latestOrderAt: null,
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.get(
  '/patients/:id/orders',
  requirePermission('customers.read'),
  async (req, res, next) => {
    try {
      const patientId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(patientId)) {
        throw new AppError('Invalid patient id', 400, 'VALIDATION_ERROR');
      }
      const scopedIds = await resolveScopedCustomerIds(req);
      if (scopedIds !== null && !scopedIds.some((id) => String(id) === patientId)) {
        throw new AppError('Patient is outside your regional scope', 403, 'FORBIDDEN_REGION');
      }
      const bookingFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'BOOKING',
      });
      const orders = await BookingModel.find({
        ...bookingFilter,
        customerId: new mongoose.Types.ObjectId(patientId),
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      sendSuccess(req, res, orders);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/patients/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          fullName: z.string().trim().min(2).max(120).optional(),
          email: z.string().trim().email().optional().or(z.literal('')),
          gender: z.enum(['Male', 'Female', 'Other']).optional(),

          status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
        })
        .parse(req.body);

      const patientId = assertValidObjectId(req.params.id, 'patient');
      const scopedIds = await resolveScopedCustomerIds(req);
      if (scopedIds !== null && !scopedIds.some((id) => String(id) === patientId)) {
        throw new AppError('Patient is outside your regional scope', 403, 'FORBIDDEN_REGION');
      }

      const account = await CustomerAccountModel.findById(patientId);
      if (!account) throw new AppError('Patient account not found', 404, 'NOT_FOUND');

      if (body.fullName !== undefined) account.fullName = body.fullName;
      if (body.email !== undefined) account.email = body.email || undefined;
      if (body.gender !== undefined) account.gender = body.gender;
      if (body.status !== undefined) account.status = body.status;
      await account.save();

      await recordAuditLog(req, {
        action: 'UPDATE_PATIENT_ACCOUNT',
        resourceType: 'CustomerAccount',
        resourceId: String(account._id),
        summary: `Updated patient ${account.fullName || account.phone} (payAtHome=${Boolean(account.payAtHomeAuthorized)}, status=${account.status})`,
      });
      sendSuccess(req, res, account);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/patients/:id/pay-at-home',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const patientId = assertValidObjectId(req.params.id, 'patient');
      const { authorized,reason } = z.object({ authorized: z.boolean(),reason:z.string().trim().min(3).max(300) }).parse(req.body);
      const scopedIds = await resolveScopedCustomerIds(req);
      if (scopedIds !== null && !scopedIds.some((id) => String(id) === patientId)) {
        throw new AppError('Patient is outside your regional scope', 403, 'FORBIDDEN_REGION');
      }
      const updated = await CustomerAccountModel.findByIdAndUpdate(
        patientId,
        { $set: { payAtHomeAuthorized: authorized } },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Patient account not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'TOGGLE_PAY_AT_HOME',
        resourceType: 'CustomerAccount',
        resourceId: String(updated._id),
        summary: `${authorized ? 'Authorized' : 'Revoked'} Pay at Home ? ${reason}`,
      });
      sendSuccess(req,res,{_id:updated._id,payAtHomeAuthorized:authorized});
    } catch(err){next(err)}
  },
);

/* 2. Catalog Extensions (Recommended Toggle, Safe Delete, Order Builder)     */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.get(
  '/catalogue/order-options',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const rFilter = buildRegionQuery(req.principal, getReqRegion(req.query));
      const labFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'LAB',
      });
      const agentFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'AGENT',
      });

      const [tests, packages, labs, serviceAreas, agents] = await Promise.all([
        TestModel.find({ isActive: true })
          .select('code name categorySlug sampleType parameterCount mrpPaise pricePaise b2bCostPaise laboratoryName fastingRequired fastingHours reportTurnaroundHours isRecommended')
          .sort({ name: 1 })
          .lean(),
        HealthPackageModel.find({ isActive: true })
          .select('packageCode name slug categorySlug mrpPaise pricePaise b2bCostPaise parameterCount testCount includedTestNames laboratoryName fastingRequired fastingHours reportTurnaroundHours isRecommended')
          .sort({ displayOrder: 1, name: 1 })
          .lean(),
        LaboratoryModel.find({ ...labFilter, verificationStatus: 'APPROVED', isActive: true })
          .select('name city state branchArea pincodes')
          .sort({ name: 1 })
          .lean(),
        ServiceAreaModel.find({ ...remapServiceAreaFilter(rFilter), isActive: true })
          .select('pincode locality cityName state')
          .sort({ pincode: 1 })
          .limit(300)
          .lean(),
        CollectionAgentModel.find({ ...agentFilter, approvalStatus: 'APPROVED', agentType: 'PHLEBOTOMIST',kycVerified:true,availability:'ONLINE',qualification:/\S/ })
          .select('fullName city state zone pincodes availability')
          .sort({ availability: 1, fullName: 1 })
          .lean(),
      ]);

      sendSuccess(req, res, { tests, packages, labs, serviceAreas, agents });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/catalogue/tests/:id/recommended',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'test');
      const { isRecommended } = z.object({ isRecommended: z.boolean() }).parse(req.body);
      const updated = await TestModel.findByIdAndUpdate(
        id,
        { $set: { isRecommended } },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Test not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'TOGGLE_TEST_RECOMMENDED',
        resourceType: 'Test',
        resourceId: String(updated._id),
        summary: `Set test ${updated.code} recommended=${isRecommended}`,
      });
      emitSyncEvent('catalog:updated', { type: 'test', code: updated.code });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.delete(
  '/catalogue/tests/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'test');
      const updated = await TestModel.findByIdAndUpdate(
        id,
        { $set: { isActive: false } },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Test not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'ARCHIVE_TEST',
        resourceType: 'Test',
        resourceId: String(updated._id),
        summary: `Archived test ${updated.code} (${updated.name})`,
      });
      emitSyncEvent('catalog:updated', { type: 'test', code: updated.code });
      sendSuccess(req, res, { archived: true, id: String(updated._id) });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/catalogue/packages/:id/recommended',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'package');
      const { isRecommended } = z.object({ isRecommended: z.boolean() }).parse(req.body);
      const updated = await HealthPackageModel.findByIdAndUpdate(
        id,
        { $set: { isRecommended, featured: isRecommended } },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Package not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'TOGGLE_PACKAGE_RECOMMENDED',
        resourceType: 'HealthPackage',
        resourceId: String(updated._id),
        summary: `Set package ${updated.name} recommended=${isRecommended}`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: updated.slug });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.delete(
  '/catalogue/packages/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'package');
      const updated = await HealthPackageModel.findByIdAndUpdate(
        id,
        { $set: { isActive: false, publicationStatus: 'ARCHIVED' } },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Package not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'ARCHIVE_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(updated._id),
        summary: `Archived package ${updated.name}`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: updated.slug });
      sendSuccess(req, res, { archived: true, id: String(updated._id) });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.delete(
  '/catalogue/categories/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'category');
      const category = await HealthCategoryModel.findById(id).lean();
      if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');

      const mode = String(req.query.mode ?? 'auto').toLowerCase();
      const reassignToSlug = req.query.reassignToSlug ? String(req.query.reassignToSlug).trim().toLowerCase() : '';

      const [activeTestsCount, activePackagesCount] = await Promise.all([
        TestModel.countDocuments({
          isActive: true,
          $or: [{ categorySlug: category.slug }, { categorySlugs: category.slug }],
        }),
        HealthPackageModel.countDocuments({
          isActive: true,
          $or: [{ categorySlug: category.slug }, { displayCategories: category.slug }],
        }),
      ]);

      if (reassignToSlug) {
        const target = await HealthCategoryModel.findOne({ slug: reassignToSlug, isActive: true }).lean();
        if (!target || String(target._id) === id) {
          throw new AppError('Choose a different active target category for reassignment.', 400, 'INVALID_REASSIGNMENT');
        }
        await TestModel.updateMany(
          { categorySlug: category.slug },
          { $set: { categorySlug: target.slug } },
        );
        await HealthPackageModel.updateMany(
          { categorySlug: category.slug },
          { $set: { categorySlug: target.slug } },
        );
      } else if (mode === 'delete' && (activeTestsCount > 0 || activePackagesCount > 0)) {
        throw new AppError(
          `Cannot delete category "${category.name}" while ${activeTestsCount} active test(s) and ${activePackagesCount} active package(s) reference it. Archive it safely or reassign items first.`,
          409,
          'CATEGORY_IN_USE',
        );
      }

      const updated = await HealthCategoryModel.findByIdAndUpdate(
        id,
        { $set: { isActive: false } },
        { new: true },
      ).lean();
      await recordAuditLog(req, {
        action: 'ARCHIVE_CATEGORY',
        resourceType: 'HealthCategory',
        resourceId: String(updated!._id),
        summary: `Archived category ${updated!.name}${reassignToSlug ? ` after reassigning to ${reassignToSlug}` : ''}`,
      });
      emitSyncEvent('catalog:updated', { type: 'category', slug: updated!.slug });
      sendSuccess(req, res, { archived: true, id: String(updated!._id) });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 3. Partner Laboratories Edit + Territory PIN Toggle                        */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.patch(
  '/laboratories/:id',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2).optional(),
          brandName: z.string().trim().optional(),
          laboratoryCode:z.string().trim().min(2).toUpperCase().optional(),
          city:z.string().min(2).optional(),state:z.string().min(2).optional(),district:z.string().optional(),zoneTerritory:z.string().optional(),
          dropReceiver: dropReceiverSchema.optional(),
          contactPersonName:z.string().trim().optional(),contactPersonMobile:z.string().trim().optional(),contactPersonDesignation:z.string().trim().optional(),
          logoUrl: z
            .string()
            .max(1900000)
            .regex(/^(?:https?:\/\/.+|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/)
            .optional(),
          accreditationStatus:z.enum(['NABL','ISO_15189','CAP','PENDING_VERIFICATION','NOT_ACCREDITED']).optional(),
          laboratoryType: z.string().trim().optional(),
          branchArea: z.string().trim().optional(),
          address: z.string().trim().optional(),
          primaryPincode: z.string().regex(/^[1-9]\d{5}$/).optional(),
          pincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).optional(),
          accreditations: z.array(z.string()).optional(),
          contactEmail: z.string().email().optional().or(z.literal('')),
          contactPhone: z.string().trim().optional(),
          reportTurnaroundHours: z.coerce.number().int().min(1).max(240).optional(),
          commissionBps: z.coerce.number().int().min(0).max(5000).optional(),
          dailyCapacity: z.coerce.number().int().min(1).optional(),
        })
        .parse(req.body);

      const id = assertValidObjectId(req.params.id, 'laboratory');
      const lab = await LaboratoryModel.findById(id);
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, lab)) {
        throw new AppError('Laboratory is outside your assigned regional scope', 403, 'FORBIDDEN_REGION');
      }

      const ALLOWED_ACCREDITATIONS = new Set(['NABL', 'ISO_15189', 'CAP', 'ILAC']);
      if (body.accreditations !== undefined) {
        const cleaned = Array.from(
          new Set(
            body.accreditations
              .map((a) => a.trim().toUpperCase().replace(/\s+/g, '_'))
              .filter((a) => ALLOWED_ACCREDITATIONS.has(a)),
          ),
        );
        if (body.accreditations.length !== cleaned.length) {
          throw new AppError('Invalid accreditation value supplied. Allowed: NABL, ISO_15189, CAP, ILAC.', 400, 'INVALID_ACCREDITATION');
        }
        body.accreditations = cleaned;
      }
      if (body.brandName !== undefined && body.brandName.trim().length < 2) {
        throw new AppError('Diagnostics centre brand name must be at least 2 characters.', 400, 'INVALID_BRAND');
      }
      const target={...lab.toObject(),...body}
      if(!isResourceInRegion(req.principal,target))throw new AppError('Outside your assigned region',403,'FORBIDDEN_REGION')
      if(body.pincodes||body.primaryPincode||body.city||body.state) {
       const primary=target.primaryPincode??''
       body.pincodes=[...new Set([primary,...target.pincodes])]
       await validateBranch(target.state,target.city,primary,body.pincodes)
      }
      if(body.accreditationStatus&&body.accreditationStatus!==lab.accreditationStatus)lab.accreditations=[]
      Object.assign(lab, {
        ...body,
        ...(body.contactEmail === '' ? { contactEmail: undefined } : {}),
      });
      await lab.save();

      await recordAuditLog(req, {
        action: 'UPDATE_LABORATORY_DETAILS',
        resourceType: 'Laboratory',
        resourceId: String(lab._id),
        summary: `Updated laboratory details for ${lab.name}${body.dropReceiver ? ` (drop receiver ${body.dropReceiver.active ? "active" : "inactive"})` : ""}`,
      });
      emitSyncEvent('catalog:updated', { type: 'lab', id: String(lab._id) });
      sendSuccess(req, res, lab);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/territories/pincode/:id/status',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'service PIN');
      const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
      const area = await ServiceAreaModel.findById(id);
      if (!area) throw new AppError('Service PIN not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, { state: area.state ?? '', city: area.cityName ?? '' })) {
        throw new AppError('Service PIN is outside your assigned state.', 403, 'CROSS_STATE_FORBIDDEN');
      }
      area.isActive = isActive;
      area.isServiceable = isActive;
      await area.save();

      await recordAuditLog(req, {
        action: 'TOGGLE_SERVICE_PIN',
        resourceType: 'ServiceArea',
        resourceId: String(area._id),
        summary: `Set PIN ${area.pincode} isActive=${isActive}`,
      });
      emitSyncEvent('location:updated', { pincode: area.pincode });
      sendSuccess(req, res, area);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.delete(
  '/territories/pincode/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'service PIN');
      const area = await ServiceAreaModel.findById(id);
      if (!area) throw new AppError('Service PIN not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, { state: area.state ?? '', city: area.cityName ?? '' })) {
        throw new AppError('Service PIN is outside your assigned state.', 403, 'CROSS_STATE_FORBIDDEN');
      }
      area.isActive = false;
      area.isServiceable = false;
      await area.save();

      await recordAuditLog(req, {
        action: 'ARCHIVE_SERVICE_PIN',
        resourceType: 'ServiceArea',
        resourceId: String(area._id),
        summary: `Deactivated service PIN ${area.pincode}`,
      });
      emitSyncEvent('location:updated', { pincode: area.pincode });
      sendSuccess(req, res, { archived: true, id: String(area._id) });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 4. Collection Agents Extended Actions (Edit, PINs, Reset Access)           */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.patch(
  '/agents/:id',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          fullName: z.string().trim().min(2).optional(),
          phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
          qualification: z.string().trim().min(2).optional(),
          city: z.string().trim().min(2).optional(),
          zone: z.string().trim().min(2).optional(),
          employeeCode: z.string().trim().optional(),
          vehicleType: z.string().trim().optional(),
          vehicleNumber: z.string().trim().optional(),
          experienceYears: z.coerce.number().min(0).max(60).optional(),
          kycVerified: z.boolean().optional(),
          showAwardsSection: z.boolean().optional(),
        })
        .parse(req.body);

      const id = assertValidObjectId(req.params.id, 'collection agent');
      const agent = await CollectionAgentModel.findById(id);
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, agent)) {
        throw new AppError('Collection partner is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }

      Object.assign(agent, body);
      await agent.save();

      if (agent.userId && (body.fullName || body.phone)) {
        await UserModel.findByIdAndUpdate(agent.userId, {
          ...(body.fullName ? { fullName: body.fullName } : {}),
          ...(body.phone ? { phone: body.phone } : {}),
        });
      }

      await recordAuditLog(req, {
        action: 'UPDATE_AGENT_PROFILE',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Updated profile details for ${agent.fullName}`,
      });
      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/agents/:id/pincodes',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          pincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).default([]),
          authorizedLaboratoryIds: z
            .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
            .optional(),
        })
        .parse(req.body);

      const id = assertValidObjectId(req.params.id, 'collection agent');
      const agent = await CollectionAgentModel.findById(id);
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, agent)) {
        throw new AppError('Collection partner is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }

      agent.pincodes = Array.from(new Set(body.pincodes));
      if (body.authorizedLaboratoryIds) {
        agent.authorizedLaboratoryIds = body.authorizedLaboratoryIds.map(
          (id) => new mongoose.Types.ObjectId(id),
        );
      }
      await agent.save();

      if (agent.userId) {
        await UserModel.findByIdAndUpdate(agent.userId, {
          $set: { assignedPincodes: agent.pincodes },
        });
      }

      await dispatchNotification({
        recipientUserId: agent.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'PIN_COVERAGE_UPDATED',
        title: 'Service Coverage Zones Updated',
        message: `Your authorized dispatch PIN codes were updated (${agent.pincodes.join(', ') || 'None'}).`,
        entityType: 'CollectionAgent',
        entityId: String(agent._id),
      });

      await recordAuditLog(req, {
        action: 'UPDATE_AGENT_PINCODES',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Updated PINs for ${agent.fullName}: ${agent.pincodes.join(', ')}`,
      });
      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/agents/:id/reset-password',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'collection agent');
      const body = z
        .object({
          newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(128),
          confirmPassword: z.string().min(6).max(128),
        })
        .refine((v) => v.newPassword === v.confirmPassword, {
          message: 'New password and confirm password do not match.',
          path: ['confirmPassword'],
        })
        .parse(req.body);

      const agent = await CollectionAgentModel.findById(id).lean();
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, agent)) {
        throw new AppError('Collection partner is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }

      const user = await UserModel.findOne({
        $or: [{ _id: agent.userId }, { collectionAgentId: agent._id }],
      });
      if (!user) {
        throw new AppError('No portal user account linked to this phlebotomist.', 404, 'USER_NOT_FOUND');
      }

      user.passwordHash = await argon2.hash(body.newPassword);
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      await user.save();

      await recordAuditLog(req, {
        action: 'RESET_AGENT_PASSWORD_DIRECT',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Administrator directly set a new password and revoked active sessions for ${agent.fullName}`,
      });

      sendSuccess(req, res, {
        passwordUpdated: true,
        sessionsRevoked: true,
        email: user.email,
      });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/agents/:id/reset-access',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'collection agent');
      const agent = await CollectionAgentModel.findById(id).lean();
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, agent)) {
        throw new AppError('Collection partner is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }

      const user = await UserModel.findOne({
        $or: [{ _id: agent.userId }, { collectionAgentId: agent._id }],
      });
      if (!user) {
        throw new AppError('No portal user account linked to this phlebotomist.', 404, 'USER_NOT_FOUND');
      }

      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      await user.save();

      const rawToken = generateOpaqueToken(24);
      const adminObjId =
        req.principal?.userId && mongoose.Types.ObjectId.isValid(req.principal.userId)
          ? new mongoose.Types.ObjectId(req.principal.userId)
          : user._id;

      await AccountInvitationModel.create({
        tokenHash: sha256Hex(rawToken),
        userId: user._id,
        email: user.email ?? `${agent.phone}@agent.pathline.local`,
        invitedRole: user.role,
        invitedPortalScope: 'agent',
        invitedBy: adminObjId,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      });

      await dispatchNotification({
        recipientUserId: user._id,
        recipientPortalScope: 'agent',
        type: 'ACCOUNT_INVITATION',
        title: 'Portal Access Reset',
        message:
          'Your Pathline collection partner sessions were signed out by an administrator. Use the reset invitation to set a new password within 48 hours.',
        entityType: 'User',
        entityId: String(user._id),
        channels: ['IN_APP', 'EMAIL'],
      });

      await recordAuditLog(req, {
        action: 'RESET_AGENT_ACCESS',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Revoked active sessions & issued password reset invite for ${agent.fullName}`,
      });
      sendSuccess(req, res, {
        sessionsRevoked: true,
        inviteIssued: true,
        email: user.email,
      });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 5. Rewards, Withdrawals & 3-Tier Policy Workspace                          */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.get(
  '/rewards/workspace',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const agentFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'AGENT',
      });
      const agents = await CollectionAgentModel.find({
        ...agentFilter,
        agentType: 'PHLEBOTOMIST',
      })
        .select('fullName phone state city zone employeeCode approvalStatus completedCollections')
        .sort({ completedCollections: -1 })
        .lean();

      const agentIds = agents.map((a) => a._id);
      const [payouts, rewardsLedger, rule, bookingCounts] = await Promise.all([
        PayoutModel.find({ agentId: { $in: agentIds } })
          .sort({ createdAt: -1 })
          .limit(100)
          .lean(),
        RewardLedgerModel.find().sort({ createdAt: -1 }).limit(100).lean(),
        CompensationRuleModel.findOne({ isActive: true }).sort({ effectiveFrom: -1 }).lean(),
        BookingModel.aggregate<{
          _id: { agentId: mongoose.Types.ObjectId; leadSource: string };
          count: number;
        }>([
          {
            $match: {
              status: { $in: DELIVERED_STATUSES },
              $or: [
                { assignedAgentId: { $in: agentIds } },
                { createdByAgentId: { $in: agentIds } },
              ],
            },
          },
          {
            $group: {
              _id: {
                agentId: { $ifNull: ['$createdByAgentId', '$assignedAgentId'] },
                leadSource: { $ifNull: ['$leadSource', 'CUSTOMER_DIRECT'] },
              },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const agentMap = new Map(agents.map((a) => [String(a._id), a]));
      const milestoneStats = new Map<
        string,
        { goldCount: number; silverCount: number; leadCount: number }
      >();
      for (const row of bookingCounts) {
        const key = String(row._id.agentId);
        const cur = milestoneStats.get(key) ?? { goldCount: 0, silverCount: 0, leadCount: 0 };
        if (row._id.leadSource === 'AGENT_SELF_COLLECT') {
          cur.goldCount += row.count;
          cur.silverCount += row.count;
        } else if (row._id.leadSource === 'AGENT_LEAD_ONLY') {
          cur.leadCount += row.count;
        } else {
          cur.silverCount += row.count;
        }
        milestoneStats.set(key, cur);
      }

      const payoutsEnriched = payouts.map((p) => {
        const ag = agentMap.get(String(p.agentId));
        return {
          ...p,
          agentName: ag?.fullName ?? 'Collection Partner',
          agentPhone: ag?.phone ?? '',
          employeeCode: ag?.employeeCode ?? '',
          state: ag?.state ?? '',
          city: ag?.city ?? '',
        };
      });

      const awardsProgress = agents.map((ag) => {
        const st = milestoneStats.get(String(ag._id)) ?? {
          goldCount: 0,
          silverCount: 0,
          leadCount: 0,
        };
        return {
          agentId: String(ag._id),
          fullName: ag.fullName,
          employeeCode: ag.employeeCode ?? '',
          city: ag.city,
          state: ag.state,
          goldCount: st.goldCount,
          silverCount: st.silverCount + ag.completedCollections,
          leadCount: st.leadCount,
        };
      });

      sendSuccess(req, res, {
        payouts: payoutsEnriched,
        rewardsLedger,
        compensationRule: rule,
        awardsProgress,
      });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 6. Field Troubleshooting CRUD, Callbacks/Prescriptions, Inquiries, Reports */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.get(
  '/troubleshooting/all',
  requirePermission('bookings.read'),
  async (_req, res, next) => {
    try {
      const items = await TroubleshootingArticleModel.find()
        .sort({ displayOrder: 1, createdAt: 1 })
        .lean();
      sendSuccess(_req, res, items);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/troubleshooting',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().trim().min(2).max(160),
          category: z.string().trim().min(2).max(100),
          summary: z.string().trim().min(4).max(1000),
          steps: z.array(z.string().trim().min(1)).default([]),
          season: z.enum(['ALL', 'SUMMER', 'WINTER']).default('ALL'),
          iconKey: z.string().trim().optional(),
          displayOrder: z.coerce.number().int().min(1).default(10),
          published: z.boolean().default(true),
        })
        .parse(req.body);
      const created = await TroubleshootingArticleModel.create(body);
      await recordAuditLog(req, {
        action: 'CREATE_TROUBLESHOOTING_GUIDE',
        resourceType: 'TroubleshootingArticle',
        resourceId: String(created._id),
        summary: `Created SOP guide: ${created.title}`,
      });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/troubleshooting/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'troubleshooting guide');
      const body = z
        .object({
          title: z.string().trim().min(2).max(160).optional(),
          category: z.string().trim().min(2).max(100).optional(),
          summary: z.string().trim().min(4).max(1000).optional(),
          steps: z.array(z.string().trim().min(1)).optional(),
          season: z.enum(['ALL', 'SUMMER', 'WINTER']).optional(),
          iconKey: z.string().trim().optional(),
          displayOrder: z.coerce.number().int().min(1).optional(),
          published: z.boolean().optional(),
        })
        .parse(req.body);
      const updated = await TroubleshootingArticleModel.findByIdAndUpdate(
        id,
        { $set: body },
        { new: true },
      ).lean();
      if (!updated) throw new AppError('Troubleshooting guide not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'UPDATE_TROUBLESHOOTING_GUIDE',
        resourceType: 'TroubleshootingArticle',
        resourceId: String(updated._id),
        summary: `Updated SOP guide: ${updated.title}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.delete(
  '/troubleshooting/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'troubleshooting guide');
      const deleted = await TroubleshootingArticleModel.findByIdAndDelete(id).lean();
      if (!deleted) throw new AppError('Troubleshooting guide not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_TROUBLESHOOTING_GUIDE',
        resourceType: 'TroubleshootingArticle',
        resourceId: String(id),
        summary: `Deleted SOP guide: ${deleted.title}`,
      });
      sendSuccess(req, res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.get(
  '/callbacks',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const rFilter = buildRegionQuery(req.principal, getReqRegion(req.query));
      const rows = await CallbackRequestModel.find(rFilter)
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();
      sendSuccess(req, res, rows);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/callbacks/:id/status',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'callback');
      const { status, bookingNumber } = z
        .object({
          status: z.enum(['PENDING', 'CONTACTED', 'CONVERTED', 'CLOSED']),
          bookingNumber: z.string().trim().optional(),
        })
        .parse(req.body);
      const doc = await CallbackRequestModel.findById(id);
      if (!doc) throw new AppError('Callback/prescription lead not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, doc)) {
        throw new AppError('Lead is outside your assigned region', 403, 'FORBIDDEN_REGION');
      }
      if(status==='CONVERTED'||doc.status==='CONVERTED'||bookingNumber)throw new AppError('Conversion requires booking creation',409,'INVALID_LEAD');
      doc.status=status;
      await doc.save();

      await recordAuditLog(req, {
        action: 'UPDATE_CALLBACK_STATUS',
        resourceType: 'CallbackRequest',
        resourceId: String(doc._id),
        summary: `Set ${doc.requestCode} status=${status}`,
      });
      sendSuccess(req, res, doc);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.get(
  '/contact-inquiries',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const globalAccess = isGlobalPrincipal(req);
      let enquiryFilter: Record<string, unknown> = {};
      let ticketFilter: Record<string, unknown> = { requesterRole: 'COLLECTION_AGENT' };

      if (!globalAccess) {
        const { allowedCities, allowedAgentUserIds } = await resolveInquiryRegionScope(req);
        const myId = req.principal?.userId;
        enquiryFilter = myId
          ? {
              $or: [
                { assignedAdminId: new mongoose.Types.ObjectId(myId) },
                { assignedAdminId: null, city: { $in: allowedCities } },
              ],
            }
          : { city: { $in: allowedCities } };
        ticketFilter = {
          requesterRole: 'COLLECTION_AGENT',
          requesterUserId: { $in: allowedAgentUserIds },
        };
      }

      const [enquiries, agentTickets] = await Promise.all([
        ContactEnquiryModel.find(enquiryFilter).sort({ createdAt: -1 }).limit(100).lean(),
        SupportTicketModel.find(ticketFilter).sort({ createdAt: -1 }).limit(100).lean(),
      ]);

      const combined = [
        ...enquiries.map((e) => ({
          _id: String(e._id),
          kind: 'CONTACT' as const,
          senderType: 'PATIENT' as const,
          referenceNumber: e.referenceNumber,
          fullName: e.fullName,
          mobile: e.mobile,
          email: e.email,
          subject: e.subject,
          message: e.message,
          status: e.status,
          createdAt: (e as unknown as { createdAt?: Date }).createdAt,
        })),
        ...agentTickets.map((t) => ({
          _id: String(t._id),
          kind: 'TICKET' as const,
          senderType: 'TECHNICIAN' as const,
          referenceNumber: t.ticketNumber,
          fullName: t.requesterName || t.customerName,
          mobile: '',
          email: '',
          subject: t.subject,
          message: t.description || t.category,
          status: t.status,
          createdAt: (t as unknown as { createdAt?: Date }).createdAt,
        })),
      ].sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
      );

      sendSuccess(req, res, combined);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.patch(
  '/contact-inquiries/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'inquiry');
      const body = z
        .object({
          kind: z.enum(['CONTACT', 'TICKET']).default('CONTACT'),
          status: z.string().trim().min(2),
        })
        .parse(req.body);

      const globalAccess = isGlobalPrincipal(req);
      const scope = globalAccess ? null : await resolveInquiryRegionScope(req);

      if (body.kind === 'TICKET') {
        const ticket = await SupportTicketModel.findById(id);
        if (!ticket) throw new AppError('Ticket not found', 404, 'NOT_FOUND');
        if (
          scope &&
          (!ticket.requesterUserId ||
            !scope.allowedAgentUserIds.some((u) => String(u) === String(ticket.requesterUserId)))
        ) {
          throw new AppError('Ticket is outside your assigned region', 403, 'FORBIDDEN_REGION');
        }
        const mapped =
          body.status === 'RESOLVED' || body.status === 'CLOSED'
            ? 'RESOLVED'
            : body.status === 'IN_PROGRESS'
              ? 'IN_PROGRESS'
              : 'OPEN';
        ticket.status = mapped;
        await ticket.save();
        await recordAuditLog(req, {
          action: 'UPDATE_AGENT_SUPPORT_TICKET',
          resourceType: 'SupportTicket',
          resourceId: String(ticket._id),
          summary: `Updated technician ticket ${ticket.ticketNumber} status=${mapped}`,
        });
        sendSuccess(req, res, ticket);
        return;
      }

      const enquiry = await ContactEnquiryModel.findById(id);
      if (!enquiry) throw new AppError('Inquiry not found', 404, 'NOT_FOUND');
      if (scope) {
        const citySet = new Set(scope.allowedCities.map((c) => c.trim().toLowerCase()));
        if (!citySet.has((enquiry.city ?? '').trim().toLowerCase())) {
          throw new AppError('Inquiry is outside your assigned region', 403, 'FORBIDDEN_REGION');
        }
      }
      const valid = ['NEW', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(
        body.status,
      )
        ? (body.status as 'NEW' | 'UNDER_REVIEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED')
        : 'IN_PROGRESS';
      enquiry.status = valid;
      await enquiry.save();
      await recordAuditLog(req, {
        action: 'UPDATE_CONTACT_INQUIRY',
        resourceType: 'ContactEnquiry',
        resourceId: String(enquiry._id),
        summary: `Updated ${enquiry.referenceNumber} status=${valid}`,
      });
      sendSuccess(req, res, enquiry);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/reports/:id/resend-alert',
  requirePermission('reports.metadata.read'),
  async (req, res, next) => {
    try {
      const id = assertValidObjectId(req.params.id, 'report');
      const report = await MedicalReportModel.findById(id)
        .select('reportNumber bookingNumber bookingId testName status laboratoryName')
        .lean();
      if (!report) throw new AppError('Report metadata not found', 404, 'NOT_FOUND');

      const booking = await BookingModel.findOne({ bookingNumber: report.bookingNumber }).lean();
      if (booking && !isResourceInRegion(req.principal, booking)) {
        throw new AppError('Report is outside your assigned region', 403, 'FORBIDDEN_REGION');
      }

      if (booking && report.status === 'PUBLISHED') {
        await NotificationEventHandler.onReportDelivered({
          bookingId: booking._id,
          reportId: report._id,
          redeliveryKey: String(Date.now()),
        });
      }

      await dispatchNotification({
        recipientUserId: booking?.customerId ?? undefined,
        recipientPortalScope: 'customer',
        type: 'REPORT_ALERT_RESENT',
        title: `Diagnostic Report Notification (${report.reportNumber})`,
        message: `Your report for ${report.testName} (${report.bookingNumber}) from ${report.laboratoryName} is ${report.status.replace(/_/g, ' ')}.`,
        entityType: 'MedicalReport',
        entityId: String(report._id),
        channels: ['IN_APP'],
      });

      await recordAuditLog(req, {
        action: 'RESEND_REPORT_ALERT',
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        summary: `Re-sent SMS/app report notification for ${report.reportNumber}`,
      });
      sendSuccess(req, res, { notified: true, reportNumber: report.reportNumber });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 7. Payment Settlement (Cash-to-Lab & Agent Withdrawal Payouts)             */
/* -------------------------------------------------------------------------- */

adminErpExtRouter.get(
  '/payment-settlements/summary',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const region = getReqRegion(req.query);
      const bookingFilter = buildRegionQuery(req.principal, region, { entityKind: 'BOOKING' });
      const agentFilter = buildRegionQuery(req.principal, region, { entityKind: 'AGENT' });

      const [cashBookings, agents] = await Promise.all([
        BookingModel.find({
          $and: [bookingFilter, { $or: [
            { manualPayment: 'CASH_PAID' },
            { paymentCollectionMode: 'CASH' },
            { manualPayment: 'PAY_AT_COLLECTION' },
          ] }],
        })
          .sort({ createdAt: -1 })
          .limit(200)
          .select(
            'bookingNumber patientName customerName customerPhoneMasked city state laboratoryId laboratoryName assignedAgentName totalPaise paymentStatus manualPayment paymentCollectionMode paymentCollectionRef paymentCollectedAt cashSettledToLab cashSettledAt cashSettlementRef cashSettlementNote appointmentDate status createdAt',
          )
          .lean(),
        CollectionAgentModel.find(agentFilter)
          .select('fullName phone employeeCode state city payoutAccount')
          .lean(),
      ]);

      const agentIds = agents.map((a) => a._id);
      const agentMap = new Map(agents.map((a) => [String(a._id), a]));

      const payouts = await PayoutModel.find(
        agentIds.length > 0 ? { agentId: { $in: agentIds } } : { _id: null },
      )
        .sort({ createdAt: -1 })
        .limit(150)
        .lean();

      let totalCashCollectedPaise = 0;
      let totalDoorstepPendingPaise = 0;
      let labSettledPaise = 0;
      let labUnsettledPaise = 0;

      const labSummaryMap = new Map<
        string,
        {
          laboratoryName: string;
          laboratoryId?: string;
          orderCount: number;
          cashCollectedPaise: number;
          settledPaise: number;
          unsettledPaise: number;
          doorstepPendingPaise: number;
        }
      >();

      for (const b of cashBookings) {
        const isCashPaid =
          b.manualPayment === 'CASH_PAID' ||
          (b.paymentCollectionMode === 'CASH' && b.paymentStatus === 'PAID');
        const amount = b.totalPaise ?? 0;
        const labKey = b.laboratoryName || 'Unassigned Lab';
        const labRow = labSummaryMap.get(labKey) ?? {
          laboratoryName: labKey,
          laboratoryId: b.laboratoryId ? String(b.laboratoryId) : undefined,
          orderCount: 0,
          cashCollectedPaise: 0,
          settledPaise: 0,
          unsettledPaise: 0,
          doorstepPendingPaise: 0,
        };
        labRow.orderCount += 1;

        if (isCashPaid) {
          totalCashCollectedPaise += amount;
          labRow.cashCollectedPaise += amount;
          if (b.cashSettledToLab) {
            labSettledPaise += amount;
            labRow.settledPaise += amount;
          } else {
            labUnsettledPaise += amount;
            labRow.unsettledPaise += amount;
          }
        } else {
          totalDoorstepPendingPaise += amount;
          labRow.doorstepPendingPaise += amount;
        }

        labSummaryMap.set(labKey, labRow);
      }

      const enrichedPayouts = payouts.map((p) => {
        const ag = agentMap.get(String(p.agentId));
        return {
          _id: String(p._id),
          agentId: String(p.agentId),
          agentName: ag?.fullName ?? 'Collection Partner',
          agentPhone: ag?.phone ?? '',
          employeeCode: ag?.employeeCode ?? '',
          state: ag?.state ?? '',
          city: ag?.city ?? '',
          periodLabel: p.periodLabel,
          totalPaise: p.totalPaise,
          status: p.status,
          payoutMethod: p.payoutMethod ?? 'UPI',
          destinationMasked: p.destinationMasked ?? ag?.payoutAccount?.upiId ?? '',
          utr: p.utr,
          rejectionReason: p.rejectionReason,
          requestedAt: p.requestedAt,
          completedAt: p.completedAt,
          createdAt: (p as { createdAt?: Date }).createdAt,
        };
      });

      const pendingAgentPayoutsPaise = enrichedPayouts
        .filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING')
        .reduce((s, p) => s + (p.totalPaise ?? 0), 0);
      const paidAgentPayoutsPaise = enrichedPayouts
        .filter((p) => p.status === 'COMPLETED')
        .reduce((s, p) => s + (p.totalPaise ?? 0), 0);

      sendSuccess(req, res, {
        kpis: {
          totalCashCollectedPaise,
          totalDoorstepPendingPaise,
          labSettledPaise,
          labUnsettledPaise,
          cashOrdersCount: cashBookings.length,
          pendingAgentRequestsCount: enrichedPayouts.filter(
            (p) => p.status === 'PENDING' || p.status === 'PROCESSING',
          ).length,
          pendingAgentPayoutsPaise,
          paidAgentPayoutsPaise,
        },
        labSummaries: Array.from(labSummaryMap.values()).sort(
          (a, b) => b.unsettledPaise - a.unsettledPaise,
        ),
        cashOrders: cashBookings,
        agentPayouts: enrichedPayouts,
      });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/payment-settlements/cash/:bookingId/settle-lab',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const bookingId = req.params.bookingId;
      if (!mongoose.isValidObjectId(bookingId)) {
        throw new AppError('Invalid booking ID', 400, 'INVALID_ID');
      }
      const body = z
        .object({
          reference: z.string().trim().min(2).max(120),
          note: z.string().trim().max(300).optional(),
        })
        .parse(req.body);

      const booking = await BookingModel.findById(bookingId);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, booking)) {
        throw new AppError('Booking is outside your assigned region', 403, 'FORBIDDEN_REGION');
      }

      booking.cashSettledToLab = true;
      booking.cashSettledAt = new Date();
      booking.cashSettlementRef = body.reference;
      booking.cashSettlementNote = body.note;
      booking.cashSettledBy = req.principal?.userId;
      await booking.save();

      await recordAuditLog(req, {
        action: 'CASH_SETTLED_TO_LAB',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Settled cash ₹${((booking.totalPaise ?? 0) / 100).toFixed(2)} for ${booking.bookingNumber} with ${booking.laboratoryName} (Ref: ${body.reference})`,
      });

      sendSuccess(req, res, booking);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/payment-settlements/cash/bulk-settle-lab',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          laboratoryName: z.string().trim().min(1),
          reference: z.string().trim().min(2).max(120),
          note: z.string().trim().max(300).optional(),
        })
        .parse(req.body);

      const bookingFilter = buildRegionQuery(req.principal, getReqRegion(req.query), {
        entityKind: 'BOOKING',
      });

      const result = await BookingModel.updateMany(
        {
          laboratoryName: body.laboratoryName,
          $and: [bookingFilter, { $or: [
            { manualPayment: 'CASH_PAID' },
            { paymentCollectionMode: 'CASH', paymentStatus: 'PAID' },
          ] }],
          cashSettledToLab: { $ne: true },
        },
        {
          $set: {
            cashSettledToLab: true,
            cashSettledAt: new Date(),
            cashSettlementRef: body.reference,
            cashSettlementNote: body.note,
            cashSettledBy: req.principal?.userId,
          },
        },
      );

      await recordAuditLog(req, {
        action: 'CASH_BULK_SETTLED_TO_LAB',
        resourceType: 'Laboratory',
        resourceId: body.laboratoryName,
        summary: `Bulk settled ${result.modifiedCount} cash bookings for ${body.laboratoryName} (Ref: ${body.reference})`,
      });

      sendSuccess(req, res, { settledCount: result.modifiedCount });
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/payment-settlements/agent-payouts/:payoutId/pay',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const payoutId = String(req.params.payoutId ?? '');
      if (!mongoose.isValidObjectId(payoutId)) {
        throw new AppError('Invalid payout ID', 400, 'INVALID_ID');
      }
      const body = z
        .object({
          utr: z.string().trim().min(2).max(120),
        })
        .parse(req.body);

      const existing = await PayoutModel.findById(payoutId).lean();
      if (!existing) throw new AppError('Payout request not found', 404, 'NOT_FOUND');

      const agent = await CollectionAgentModel.findById(existing.agentId).lean();
      if (agent && !isResourceInRegion(req.principal, agent)) {
        throw new AppError('Agent is outside your assigned region', 403, 'FORBIDDEN_REGION');
      }

      const updated = await completePayout(payoutId, body.utr, req.principal!.userId);
      if (!updated) {
        throw new AppError('Payout request is already processed.', 409, 'ALREADY_PROCESSED');
      }

      await dispatchNotification({
        recipientUserId: agent?.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'PAYOUT_COMPLETED',
        title: `Payout Sent: ₹${(updated.totalPaise / 100).toFixed(2)}`,
        message: `Admin paid your withdrawal request (${updated.periodLabel}). Ref / UTR: ${body.utr}.`,
        entityType: 'Payout',
        entityId: String(updated._id),
      }).catch(() => undefined);

      emitSyncEvent('notification:new', { type: 'PAYOUT_COMPLETED', payoutId }, { agentId: String(existing.agentId) });

      await recordAuditLog(req, {
        action: 'AGENT_PAYOUT_PAID',
        resourceType: 'Payout',
        resourceId: String(updated._id),
        summary: `Marked withdrawal ₹${(updated.totalPaise / 100).toFixed(2)} paid for ${agent?.fullName ?? existing.agentId} (UTR: ${body.utr})`,
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminErpExtRouter.post(
  '/payment-settlements/agent-payouts/:payoutId/reject',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const payoutId = String(req.params.payoutId ?? '');
      if (!mongoose.isValidObjectId(payoutId)) {
        throw new AppError('Invalid payout ID', 400, 'INVALID_ID');
      }
      const body = z
        .object({
          reason: z.string().trim().min(2).max(300),
        })
        .parse(req.body);

      const existing = await PayoutModel.findById(payoutId).lean();
      if (!existing) throw new AppError('Payout request not found', 404, 'NOT_FOUND');

      const agent = await CollectionAgentModel.findById(existing.agentId).lean();
      if (agent && !isResourceInRegion(req.principal, agent)) {
        throw new AppError('Agent is outside your assigned region', 403, 'FORBIDDEN_REGION');
      }

      const updated = await rejectAgentPayout(payoutId, body.reason, req.principal!.userId);
      if (!updated) {
        throw new AppError('Payout request is already processed.', 409, 'ALREADY_PROCESSED');
      }

      await dispatchNotification({
        recipientUserId: agent?.userId ?? undefined,
        recipientPortalScope: 'agent',
        type: 'PAYOUT_REJECTED',
        title: `Withdrawal Request Returned`,
        message: `Your withdrawal request (${updated.periodLabel}) was rejected: ${body.reason}. Funds are restored to your wallet.`,
        entityType: 'Payout',
        entityId: String(updated._id),
      }).catch(() => undefined);

      await recordAuditLog(req, {
        action: 'AGENT_PAYOUT_REJECTED',
        resourceType: 'Payout',
        resourceId: String(updated._id),
        summary: `Rejected withdrawal for ${agent?.fullName ?? existing.agentId}: ${body.reason}`,
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* Team & Staff Access (Lab Operations Users & Support Admins)                */
/* -------------------------------------------------------------------------- */

const ALL_ADMIN_PERMISSIONS = [
  'agents.read',
  'analytics.read',
  'bookings.assign',
  'bookings.manage',
  'bookings.read',
  'catalogue.manage',
  'catalogue.publish',
  'catalogue.read',
  'collection_partners.manage',
  'customers.read',
  'finance.view',
  'laboratories.manage',
  'laboratories.read',
  'medical.review',
  'payments.read',
  'reports.metadata.read',
  'samples.read',
];

adminErpExtRouter.get('/staff', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {
      portalScope: 'admin',
      staffType: { $in: ['LAB_USER', 'SUPPORT_ADMIN'] },
    };
    if (req.principal?.role !== 'super-admin' && req.principal?.assignedStates?.length) {
      filter.assignedStates = { $in: req.principal.assignedStates };
    }
    const staff = await UserModel.find(filter)
      .select('fullName email phone role staffType allowedSections assignedStates assignedCities status createdAt')
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, staff);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.post('/staff', async (req, res, next) => {
  try {
    if (['lab-ops-staff', 'support-admin'].includes(req.principal?.role ?? '')) {
      throw new AppError('Restricted staff accounts cannot create other staff users.', 403, 'FORBIDDEN');
    }
    const body = z
      .object({
        fullName: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(160),
        phone: z.string().trim().max(20).optional(),
        password: z.string().min(6).max(100),
        staffType: z.enum(['LAB_USER', 'SUPPORT_ADMIN']),
        allowedSections: z.array(z.string().trim().min(1)).min(1, 'Select at least 1 section.'),
      })
      .parse(req.body);

    const normalizedEmail = body.email.toLowerCase();
    const existingEmail = await UserModel.exists({ email: normalizedEmail });
    if (existingEmail) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const digits = (body.phone ?? '').replace(/\D/g, '');
    const normalizedPhone = digits.length >= 10 ? digits.slice(-10) : undefined;
    if (normalizedPhone) {
      const existingPhone = await UserModel.exists({ phone: normalizedPhone });
      if (existingPhone) {
        throw new AppError('An account with this mobile number already exists.', 409, 'PHONE_EXISTS');
      }
    }

    const passwordHash = await argon2.hash(body.password);
    const created = await UserModel.create({
      fullName: body.fullName,
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      role: body.staffType === 'LAB_USER' ? 'lab-ops-staff' : 'support-admin',
      roles: [body.staffType === 'LAB_USER' ? 'lab-ops-staff' : 'support-admin'],
      portalScope: 'admin',
      portalScopes: ['admin'],
      scopeType: req.principal?.scopeType === 'GLOBAL' ? 'GLOBAL' : 'REGIONAL',
      assignedStates: req.principal?.assignedStates ?? [],
      assignedCities: req.principal?.assignedCities ?? [],
      assignedPincodes: req.principal?.assignedPincodes ?? [],
      permissions: ALL_ADMIN_PERMISSIONS,
      staffType: body.staffType,
      allowedSections: Array.from(new Set(body.allowedSections)),
      status: 'ACTIVE',
    });

    await recordAuditLog(req, {
      action: 'CREATE_ADMIN_STAFF',
      resourceType: 'User',
      resourceId: String(created._id),
      summary: `Created ${body.staffType} ${created.fullName} (${normalizedEmail}) with ${body.allowedSections.length} sections`,
    });

    sendSuccess(
      req,
      res,
      {
        _id: created._id,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        role: created.role,
        staffType: created.staffType,
        allowedSections: created.allowedSections,
        assignedStates: created.assignedStates,
        assignedCities: created.assignedCities,
        status: created.status,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.patch('/staff/:id', async (req, res, next) => {
  try {
    if (['lab-ops-staff', 'support-admin'].includes(req.principal?.role ?? '')) {
      throw new AppError('Restricted staff accounts cannot modify staff access.', 403, 'FORBIDDEN');
    }
    const body = z
      .object({
        fullName: z.string().trim().min(2).max(120).optional(),
        email: z.string().trim().email().max(160).optional(),
        phone: z.string().trim().max(20).optional().or(z.literal('')),
        password: z.string().min(6, 'Password must be at least 6 characters.').max(128).optional().or(z.literal('')),
        staffType: z.enum(['LAB_USER', 'SUPPORT_ADMIN']).optional(),
        allowedSections: z.array(z.string().trim().min(1)).min(1).optional(),
        status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
      })
      .parse(req.body);

    const staff = await UserModel.findById(req.params.id);
    if (!staff || !staff.staffType) {
      throw new AppError('Staff account not found.', 404, 'NOT_FOUND');
    }
    if (body.fullName !== undefined) staff.fullName = body.fullName;
    if (body.email !== undefined) {
      const normalizedEmail = body.email.trim().toLowerCase();
      if (normalizedEmail !== (staff.email ?? '').toLowerCase()) {
        const dup = await UserModel.exists({ _id: { $ne: staff._id }, email: normalizedEmail });
        if (dup) {
          throw new AppError('This login email / user ID is already in use.', 409, 'EMAIL_EXISTS');
        }
        staff.email = normalizedEmail;
      }
    }
    if (body.phone !== undefined) {
      const digits = body.phone.replace(/\D/g, '').slice(-10);
      if (digits) {
        const dup = await UserModel.exists({ _id: { $ne: staff._id }, phone: digits });
        if (dup) {
          throw new AppError('This mobile number is already in use.', 409, 'PHONE_EXISTS');
        }
        staff.phone = digits;
      } else {
        staff.phone = undefined;
      }
    }
    if (body.password && body.password.trim().length >= 6) {
      staff.passwordHash = await argon2.hash(body.password.trim());
    }
    if (body.staffType !== undefined) {
      staff.staffType = body.staffType;
      const mappedRole = body.staffType === 'LAB_USER' ? 'lab-ops-staff' : 'support-admin';
      staff.role = mappedRole;
      staff.roles = [mappedRole];
    }
    if (body.allowedSections !== undefined) {
      staff.allowedSections = Array.from(new Set(body.allowedSections));
    }
    if (body.status !== undefined) staff.status = body.status;
    await staff.save();

    await recordAuditLog(req, {
      action: 'UPDATE_ADMIN_STAFF',
      resourceType: 'User',
      resourceId: String(staff._id),
      summary: `Updated staff ${staff.fullName} (${staff.email}, status=${staff.status}, sections=${staff.allowedSections?.length ?? 0}${body.password ? ', password reset' : ''})`,
    });

    sendSuccess(req, res, {
      _id: staff._id,
      fullName: staff.fullName,
      email: staff.email,
      phone: staff.phone,
      role: staff.role,
      staffType: staff.staffType,
      allowedSections: staff.allowedSections,
      assignedStates: staff.assignedStates,
      assignedCities: staff.assignedCities,
      status: staff.status,
    });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POLICY PAGES & COMPLIANCE CMS (Regional & Super Admin)
// ─────────────────────────────────────────────────────────────────────────────
adminErpExtRouter.get('/policies', async (_req, res, next) => {
  try {
    const docs = await ContentDocumentModel.find({
      type: 'POLICY',
      archivedAt: null,
    })
      .sort({ title: 1 })
      .lean();

    const versionIds = docs
      .flatMap((d) => [d.draftVersion, d.publishedVersion])
      .filter((id): id is mongoose.Types.ObjectId => Boolean(id));
    const versions = await ContentVersionModel.find({ _id: { $in: versionIds } }).lean();
    const vMap = new Map(versions.map((v) => [String(v._id), v]));

    const items = docs.map((d) => {
      const draft = d.draftVersion ? vMap.get(String(d.draftVersion)) : null;
      const pub = d.publishedVersion ? vMap.get(String(d.publishedVersion)) : null;
      const activeVer = draft ?? pub;
      const meta = (activeVer?.meta ?? {}) as Record<string, unknown>;
      return {
        id: String(d._id),
        slug: d.slug,
        title: String(meta.title ?? d.title),
        category: String(meta.category ?? 'Legal'),
        audience: String(meta.audience ?? 'All Users'),
        scope: String(meta.scope ?? 'GLOBAL'),
        version: `v${pub?.versionNumber ?? draft?.versionNumber ?? 1}.0`,
        status: pub && (!draft || String(draft._id) === String(pub._id) || draft.isPublishedSnapshot)
          ? 'PUBLISHED'
          : 'DRAFT',
        effectiveDate: (activeVer?.effectiveDate ?? new Date())
          .toISOString()
          .slice(0, 10),
        html: String(activeVer?.content ?? ''),
        updatedAt: d.updatedAt,
      };
    });

    sendSuccess(_req, res, items);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.put('/policies/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!slug) throw new AppError('Policy slug is required.', 400, 'INVALID_SLUG');

    const body = z
      .object({
        title: z.string().trim().min(2).max(200),
        scope: z.string().trim().min(2).max(60).default('GLOBAL'),
        category: z.string().trim().max(60).optional(),
        audience: z.string().trim().max(60).optional(),
        effectiveDate: z.string().trim().min(4).max(30).optional(),
        html: z.string().max(200000),
        status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
      })
      .parse(req.body);

    const sanitized = sanitizeCmsHtml(body.html);
    const actor = req.principal?.email || req.principal?.fullName || 'admin';
    const now = new Date();
    const effDate = body.effectiveDate ? new Date(body.effectiveDate) : now;
    const validEffDate = Number.isNaN(effDate.getTime()) ? now : effDate;

    let doc = await ContentDocumentModel.findOne({ key: slug, type: 'POLICY' });
    if (!doc) {
      doc = await ContentDocumentModel.create({
        key: slug,
        slug,
        title: body.title,
        type: 'POLICY',
        language: 'en',
        createdBy: actor,
        updatedBy: actor,
      });
    }

    const lastVer = await ContentVersionModel.findOne({ document: doc._id })
      .sort({ versionNumber: -1 })
      .lean();
    const nextVersionNumber = (lastVer?.versionNumber ?? 0) + 1;

    const newVer = await ContentVersionModel.create({
      document: doc._id,
      versionNumber: nextVersionNumber,
      content: sanitized,
      contentFormat: 'html',
      effectiveDate: validEffDate,
      changeSummary: body.status === 'PUBLISHED' ? 'Published via Policy CMS' : 'Draft saved via Policy CMS',
      meta: {
        title: body.title,
        kind: 'policy',
        scope: body.scope,
        category: body.category ?? 'Legal',
        audience: body.audience ?? 'All Users',
        active: true,
        slug,
      },
      createdBy: actor,
      ...(body.status === 'PUBLISHED'
        ? {
            publishedBy: actor,
            publishedAt: now,
            approvedAt: now,
            isPublishedSnapshot: true,
          }
        : { isPublishedSnapshot: false }),
    });

    doc.title = body.title;
    doc.draftVersion = newVer._id;
    if (body.status === 'PUBLISHED') {
      doc.publishedVersion = newVer._id;
    }
    doc.updatedBy = actor;
    await doc.save();

    emitSyncEvent('catalog:updated', { type: 'content', slug });

    await recordAuditLog(req, {
      action: body.status === 'PUBLISHED' ? 'POLICY_PUBLISHED' : 'POLICY_DRAFT_SAVED',
      resourceType: 'ContentDocument',
      resourceId: String(doc._id),
      summary: `${body.status === 'PUBLISHED' ? 'Published' : 'Saved draft for'} policy "${body.title}" (${slug}) v${nextVersionNumber}.0`,
    });

    sendSuccess(req, res, {
      id: String(doc._id),
      slug: doc.slug,
      title: body.title,
      scope: body.scope,
      category: body.category ?? 'Legal',
      audience: body.audience ?? 'All Users',
      version: `v${nextVersionNumber}.0`,
      status: body.status,
      effectiveDate: validEffDate.toISOString().slice(0, 10),
      html: sanitized,
    });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CONSOLIDATED PORTAL BOOTSTRAP (1 single HTTP round-trip for ALL sections)
// ─────────────────────────────────────────────────────────────────────────────
const adminBootstrapCache = new Map<string, { data: unknown; expiresAt: number }>();

adminErpExtRouter.get('/bootstrap', async (req, res, next) => {
  try {
    const cacheKey = `${req.principal?.userId ?? 'anon'}:${req.principal?.portalScope ?? 'admin'}`;
    const cached = adminBootstrapCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && req.query.fresh !== '1') {
      res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
      sendSuccess(req, res, cached.data);
      return;
    }

    const globalAccess = isGlobalPrincipal(req);
    const rFilter = buildRegionQuery(req.principal);
    const bookingFilter = buildRegionQuery(req.principal, undefined, { entityKind: 'BOOKING' });
    const labFilter = buildRegionQuery(req.principal, undefined, { entityKind: 'LAB' });
    const agentFilter = buildRegionQuery(req.principal, undefined, { entityKind: 'AGENT' });

    let reportFilter: Record<string, unknown> = {};
    let enquiryFilter: Record<string, unknown> = {};
    let ticketFilter: Record<string, unknown> = { requesterRole: 'COLLECTION_AGENT' };
    let patientFilter: Record<string, unknown> = {};
    const staffFilter: Record<string, unknown> = { staffType: { $in: ['LAB_USER', 'SUPPORT_ADMIN'] } };

    if (!globalAccess) {
      const [scopedBookingNumbers, scopedCustomerIds, inquiryScope] = await Promise.all([
        BookingModel.find(bookingFilter).distinct('bookingNumber'),
        resolveScopedCustomerIds(req),
        resolveInquiryRegionScope(req),
      ]);
      reportFilter = { bookingNumber: { $in: scopedBookingNumbers } };
      patientFilter = { _id: { $in: scopedCustomerIds ?? [] } };
      const myId = req.principal?.userId;
      enquiryFilter =
        myId && mongoose.Types.ObjectId.isValid(myId)
          ? {
              $or: [
                { assignedAdminId: new mongoose.Types.ObjectId(myId) },
                { assignedAdminId: null, city: { $in: inquiryScope.allowedCities } },
              ],
            }
          : { city: { $in: inquiryScope.allowedCities } };
      ticketFilter = {
        requesterRole: 'COLLECTION_AGENT',
        requesterUserId: { $in: inquiryScope.allowedAgentUserIds },
      };
      if (req.principal?.assignedStates?.length) {
        staffFilter.assignedStates = { $in: req.principal.assignedStates };
      } else if (myId && mongoose.Types.ObjectId.isValid(myId)) {
        staffFilter._id = null;
      }
    }

    const [
      bookings,
      agents,
      labs,
      reports,
      callbacks,
      categories,
      tests,
      packages,
      supportTickets,
      contactInquiries,
      patients,
      troubleshooting,
      staff,
    ] = await Promise.all([
      BookingModel.find(bookingFilter).sort({ createdAt: -1 }).limit(100).lean(),
      CollectionAgentModel.find(agentFilter).sort({ createdAt: -1 }).lean(),
      LaboratoryModel.find(labFilter).sort({ createdAt: -1 }).lean(),
      MedicalReportModel.find(reportFilter).sort({ createdAt: -1 }).limit(100).lean(),
      CallbackRequestModel.find(rFilter).sort({ createdAt: -1 }).limit(100).lean(),
      HealthCategoryModel.find().sort({ displayOrder: 1, name: 1 }).lean(),
      TestModel.find().sort({ createdAt: -1 }).limit(200).lean(),
      HealthPackageModel.find().sort({ displayOrder: 1, createdAt: -1 }).limit(100).lean(),
      SupportTicketModel.find(ticketFilter).sort({ createdAt: -1 }).limit(100).lean(),
      ContactEnquiryModel.find(enquiryFilter).sort({ createdAt: -1 }).limit(100).lean(),
      CustomerAccountModel.find(patientFilter).sort({ createdAt: -1 }).limit(100).lean(),
      TroubleshootingArticleModel.find().sort({ createdAt: -1 }).limit(100).lean(),
      UserModel.find(staffFilter)
        .select('fullName email phone role staffType allowedSections assignedStates assignedCities status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const payload = {
      bookings,
      agents,
      labs,
      reports,
      callbacks,
      categories,
      tests,
      packages,
      supportTickets,
      contactInquiries,
      patients,
      troubleshooting,
      staff,
      loadedAt: new Date().toISOString(),
    };

    adminBootstrapCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 15_000 });
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    sendSuccess(req, res, payload);
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CAREERS & JOB APPLICATIONS MANAGEMENT (Admin & Super Admin)
// ─────────────────────────────────────────────────────────────────────────────
const adminJobSchema = z.object({
  title: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(140),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().default('Full-Time'),
  workMode: z.enum(['On-Site', 'Hybrid', 'Remote']).default('On-Site'),
  experienceRange: z.string().trim().default('1–3 Years'),
  description: z.string().trim().min(10).max(5000),
  salaryRange: z.string().trim().max(80).optional(),
  showSalary: z.boolean().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']).default('PUBLISHED'),
  isActive: z.boolean().optional(),
});

adminErpExtRouter.get('/careers/overview', async (_req, res, next) => {
  try {
    const [totalJobs, publishedJobs, totalApps, shortlistedApps] = await Promise.all([
      JobOpeningModel.countDocuments(),
      JobOpeningModel.countDocuments({ isActive: true }),
      JobApplicationModel.countDocuments(),
      JobApplicationModel.countDocuments({ status: 'SHORTLISTED' }),
    ]);
    sendSuccess(_req, res, { totalJobs, publishedJobs, totalApps, shortlistedApps });
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.get('/careers/jobs', async (_req, res, next) => {
  try {
    const items = await JobOpeningModel.find().sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(_req, res, items);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.post('/careers/jobs', async (req, res, next) => {
  try {
    const body = adminJobSchema.parse(req.body);
    const slug =
      body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      Date.now().toString(36).slice(-4);
    const created = await JobOpeningModel.create({
      ...body,
      slug,
      isActive: body.isActive ?? body.status === 'PUBLISHED',
    });
    await recordAuditLog(req, {
      action: 'CAREER_JOB_CREATED',
      resourceType: 'JobOpening',
      resourceId: String(created._id),
      summary: `Created career post "${created.title}" (${created.department})`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.patch('/careers/jobs/:id', async (req, res, next) => {
  try {
    const body = adminJobSchema.partial().parse(req.body);
    const update: Record<string, unknown> = { ...body };
    if (body.status !== undefined && body.isActive === undefined) {
      update.isActive = body.status === 'PUBLISHED';
    }
    const updated = await JobOpeningModel.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Job opening not found.', 404, 'NOT_FOUND');
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.delete('/careers/jobs/:id', async (req, res, next) => {
  try {
    const deleted = await JobOpeningModel.findByIdAndDelete(req.params.id).lean();
    if (!deleted) throw new AppError('Job opening not found.', 404, 'NOT_FOUND');
    sendSuccess(req, res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.get('/careers/applications', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const filter: Record<string, unknown> = status ? { status } : {};
    const items = await JobApplicationModel.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    sendSuccess(req, res, items);
  } catch (err) {
    next(err);
  }
});

adminErpExtRouter.patch('/careers/applications/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z
          .enum([
            'RECEIVED',
            'UNDER_REVIEW',
            'SHORTLISTED',
            'INTERVIEW_SCHEDULED',
            'SELECTED',
            'REJECTED',
            'WITHDRAWN',
            'CLOSED',
          ])
          .optional(),
        internalNotes: z.string().max(2000).optional(),
      })
      .parse(req.body);
    const updated = await JobApplicationModel.findByIdAndUpdate(
      req.params.id,
      { $set: body },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Application not found.', 404, 'NOT_FOUND');
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

// Preserve unused helper warnings check
export function _ensureCityModelLoaded() {
  return CityModel.modelName;
}
