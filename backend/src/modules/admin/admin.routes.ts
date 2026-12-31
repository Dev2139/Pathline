import {publicCatalogueFilter} from '../../models/Catalogue.js';
import {syncOrder,transition} from '../../services/bookingLifecycle.js';
import { dropReceiverSchema } from './dropReceiver.js';
import {collectorFilter,testCollector} from '../../utils/controlledTesting.js';
import {validateBranch,validateListing,network,guardListing,packagePrice,checkParameterIds} from './catalogueChecks.js';
import { generateBookingCode } from '../../utils/bookingCode.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { PlatformSettingModel } from '../../models/Governance.js';
import {
  getHomeCollectionFeePolicy,
  setHomeCollectionFeePolicy,
} from '../../services/collectionFeeService.js';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import {
  authenticatePortal,
  buildRegionQuery,
  isResourceInRegion,
  recordAuditLog,
  requirePermission,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { stateOperationsExtRouter } from './stateOperationsExt.routes.js';
import { adminErpExtRouter } from './adminErpExt.routes.js';
import {
  adminCatalogUpgradeRouter,
  upsertClinicalParametersBatch,
} from './adminCatalogUpgrade.routes.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import { isCloudinaryConfigured, uploadDataUrlToCloudinary } from '../../services/cloudinaryService.js';
import { computePackageComposition, sanitizeCatalogHtml } from '../../utils/catalogHelpers.js';
import {
  collectionPinVerifier,
  encryptCollectionPin,
  generateCollectionPin,
} from '../../utils/collectionPin.js';
import { computeRealPackageAnalytics } from '../../utils/packageRankingEngine.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { collectionRoute, usesDedicatedCollection, routeCollection, notifyCollectionTeam } from '../../services/dedicatedCollection.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { ServiceAreaModel } from '../../models/Location.js';
import { UserModel } from '../../models/User.js';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
  standaloneTestFilter,
} from '../../models/Catalogue.js';
import { SupportTicketModel, TransactionModel } from '../../models/Finance.js';
import { BookingPatientModel, CustomerAccountModel, CollectionSlotModel } from '../../models/CustomerBooking.js';
import {
  CallbackRequestModel,
  CustomerReviewModel,
  EscalationModel,
  PartnerApplicationModel,
  PhleboAreaRequestModel,
  PricingRuleModel,
  RewardLedgerModel,
  TroubleshootingArticleModel,
} from '../../models/ControlTower.js';

export const adminRouter: RouterType = Router();
adminRouter.use(authenticatePortal(['admin', 'super-admin']));
adminRouter.use('/catalogue/:kind/:id',async(req,_res,next)=>{
  if(!['tests','packages'].includes(String(req.params.kind).toLowerCase()))return next();
  try {await guardListing(req);next()} catch(error){next(error)}
});
adminRouter.get('/catalogue/coverage',requirePermission('catalogue.read'),async(req,res,next)=>{
  try {
    const {states,labs,areas}=await network(req);
    res.set('Cache-Control','private, no-store');
    sendSuccess(req,res,{states,labs,areas});
  }catch(error){next(error)}
});

const DEFAULT_SLA_MINUTES = 10;

const collectionSlotSchema = z.object({
  laboratoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  date: z.string().date(),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  capacity: z.coerce.number().int().min(1).max(100),
});

adminRouter.get('/collection-slots', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), { entityKind: 'LAB' });
    const authorizedLabs = await LaboratoryModel.find(rFilter).select('_id').lean();
    const filter: Record<string, unknown> = {
      laboratoryId: { $in: authorizedLabs.map((l) => l._id) },
    };
    if (req.query.date) filter.date = String(req.query.date);
    if (req.query.pincode) filter.pincode = String(req.query.pincode);
    if (req.query.laboratoryId) {
      const requestedLabId = String(req.query.laboratoryId);
      if (!authorizedLabs.some((l) => String(l._id) === requestedLabId)) {
        throw new AppError('Laboratory is outside your assigned scope.', 403, 'FORBIDDEN_REGION');
      }
      filter.laboratoryId = requestedLabId;
    }
    const slots = await CollectionSlotModel.find(filter)
      .sort({ date: 1, startTime: 1 })
      .limit(200)
      .lean();
    sendSuccess(req, res, slots);
  } catch (error) {
    next(error);
  }
});

adminRouter.post(
  '/collection-slots',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = collectionSlotSchema.parse(req.body);
      const now = new Date();
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
      const timeNow = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(now);
      if (
        body.date < today ||
        (body.date === today && body.startTime <= timeNow) ||
        body.startTime >= body.endTime
      ) {
        throw new AppError(
          'Choose a future date and a valid time range.',
          400,
          'INVALID_COLLECTION_SLOT',
        );
      }
      const laboratory = await LaboratoryModel.findOne({
        _id: body.laboratoryId,
        isActive: true,
        verificationStatus: 'APPROVED',
        pincodes: body.pincode,
      }).lean();
      if (!laboratory) {
        throw new AppError(
          'Approved laboratory does not serve this PIN code.',
          422,
          'LAB_PINCODE_NOT_SERVICEABLE',
        );
      }
      if (!isResourceInRegion(req.principal, { ...laboratory, pincode: body.pincode })) {
        throw new AppError(
          'Cannot configure collection slots outside your assigned scope.',
          403,
          'FORBIDDEN_REGION',
        );
      }
      const overlap = await CollectionSlotModel.exists({
        laboratoryId: body.laboratoryId,
        pincode: body.pincode,
        date: body.date,
        isActive: true,
        startTime: { $lt: body.endTime },
        endTime: { $gt: body.startTime },
      });
      if (overlap)
        throw new AppError('This collection time overlaps an existing slot.', 409, 'SLOT_OVERLAP');
      const slot = await CollectionSlotModel.create({
        ...body,
        reservedCount: 0,
        bookedCount: 0,
        isActive: true,
      });
      await recordAuditLog(req, {
        action: 'CREATE_COLLECTION_SLOT',
        resourceType: 'CollectionSlot',
        resourceId: String(slot._id),
        summary: `Configured collection slot ${body.date} ${body.startTime}-${body.endTime} for ${body.pincode}`,
      });
      sendSuccess(req, res, slot, 201);
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/collection-slots/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          capacity: z.coerce.number().int().min(1).max(100).optional(),
          isActive: z.boolean().optional(),
        })
        .refine((value) => value.capacity !== undefined || value.isActive !== undefined)
        .parse(req.body);
      const slot = await CollectionSlotModel.findById(req.params.id);
      if (!slot) throw new AppError('Collection slot not found.', 404, 'SLOT_NOT_FOUND');
      const lab = await LaboratoryModel.findById(slot.laboratoryId).lean();
      if (lab && !isResourceInRegion(req.principal, { ...lab, pincode: slot.pincode })) {
        throw new AppError('Slot is outside your assigned regional scope.', 403, 'FORBIDDEN_REGION');
      }
      if (body.capacity !== undefined) {
        if (body.capacity < slot.reservedCount + slot.bookedCount) {
          throw new AppError(
            'Capacity cannot be lower than reserved and booked collections.',
            409,
            'CAPACITY_IN_USE',
          );
        }
        slot.capacity = body.capacity;
      }
      if (body.isActive !== undefined) slot.isActive = body.isActive;
      await slot.save();
      await recordAuditLog(req, {
        action: 'UPDATE_COLLECTION_SLOT',
        resourceType: 'CollectionSlot',
        resourceId: String(slot._id),
        summary: `Updated collection slot ${slot.date} ${slot.startTime}-${slot.endTime}`,
      });
      sendSuccess(req, res, slot);
    } catch (error) {
      next(error);
    }
  },
);

function getRequestedRegion(query: Record<string, unknown>) {
  return {
    state: query.state ? String(query.state) : undefined,
    city: query.city ? String(query.city) : undefined,
    pincode: query.pincode ? String(query.pincode) : undefined,
  };
}

const adminDashboardCache = new Map<string, { data: unknown; expiresAt: number }>();

adminRouter.get('/dashboard', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const reqRegion = getRequestedRegion(req.query);
    const cacheKey = `${req.principal?.userId ?? 'anon'}:${reqRegion?.state ?? 'ALL'}:${reqRegion?.city ?? 'ALL'}`;
    const cached = adminDashboardCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && req.query.fresh !== '1') {
      res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
      sendSuccess(req, res, cached.data);
      return;
    }

    const bookingFilter = buildRegionQuery(req.principal, reqRegion, { entityKind: 'BOOKING' });
    const labFilter = buildRegionQuery(req.principal, reqRegion, { entityKind: 'LAB' });
    const agentFilter = buildRegionQuery(req.principal, reqRegion, { entityKind: 'AGENT' });
    const slaCutoff = new Date(Date.now() - DEFAULT_SLA_MINUTES * 60_000);

    const [agentAgg, labAgg, bookingFacet, pendingReports] = await Promise.all([
      CollectionAgentModel.aggregate([
        { $match: agentFilter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            online: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$approvalStatus', 'APPROVED'] },
                      { $eq: ['$availability', 'ONLINE'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      LaboratoryModel.aggregate([
        { $match: labFilter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$verificationStatus', 'APPROVED'] },
                      { $eq: ['$isActive', true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      BookingModel.aggregate([
        { $match: bookingFilter },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalBookings: { $sum: 1 },
                  pendingAssignments: {
                    $sum: {
                      $cond: [{ $in: ['$status', ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING']] }, 1, 0],
                    },
                  },
                  activeCollections: {
                    $sum: {
                      $cond: [
                        { $in: ['$status', ['AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED']] },
                        1,
                        0,
                      ],
                    },
                  },
                  inTransit: {
                    $sum: { $cond: [{ $eq: ['$status', 'SAMPLE_IN_TRANSIT'] }, 1, 0] },
                  },
                  completedBookings: {
                    $sum: {
                      $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0],
                    },
                  },
                  slaBreachCount: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $in: ['$status', ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING']] },
                            { $lte: ['$dispatchEligibleAt', slaCutoff] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  authorizedRevenuePaise: {
                    $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$totalPaise', 0] },
                  },
                },
              },
            ],
            statusGroups: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            recentBookings: [{ $sort: { createdAt: -1 } }, { $limit: 8 }],
          },
        },
      ]),
      MedicalReportModel.countDocuments({
        status: { $in: ['PROCESSING', 'AWAITING_CLINICAL_REVIEW', 'DELAYED'] },
      }),
    ]);

    const totals = bookingFacet[0]?.totals?.[0] ?? {};
    const payload = {
      kpis: {
        assignedAgents: agentAgg[0]?.total ?? 0,
        assignedLabs: labAgg[0]?.total ?? 0,
        totalBookings: totals.totalBookings ?? 0,
        pendingAssignments: totals.pendingAssignments ?? 0,
        activeCollections: totals.activeCollections ?? 0,
        inTransit: totals.inTransit ?? 0,
        completedBookings: totals.completedBookings ?? 0,
        pendingReports,
        activeLabs: labAgg[0]?.active ?? 0,
        onlineAgents: agentAgg[0]?.online ?? 0,
        slaBreachCount: totals.slaBreachCount ?? 0,
        authorizedRevenuePaise: totals.authorizedRevenuePaise ?? 0,
      },
      statusDistribution: (bookingFacet[0]?.statusGroups ?? []).map(
        (g: { _id: string; count: number }) => ({
          status: g._id,
          count: g.count,
        }),
      ),
      recentBookings: bookingFacet[0]?.recentBookings ?? [],
      lastUpdated: new Date().toISOString(),
    };

    adminDashboardCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 15_000 });
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    sendSuccess(req, res, payload);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/sla-breaches', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query));
    const slaCutoff = new Date(Date.now() - DEFAULT_SLA_MINUTES * 60_000);

    const breached = await BookingModel.find({
      ...rFilter,
      status: { $in: ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'] },
      dispatchEligibleAt: { $lte: slaCutoff },
    })
      .sort({ dispatchEligibleAt: 1 })
      .lean();

    const nowMs = Date.now();
    // Many breaches share a pincode and city, so count matching agents once per pair.
    const agentCounts = new Map<string, Promise<number>>();
    const countAgents = (pincode: string, city: string) => {
      const key = `${pincode}|${city}`;
      let count = agentCounts.get(key);
      if (!count) {
        count = Promise.resolve(CollectionAgentModel.countDocuments({
          approvalStatus: 'APPROVED',
          agentType: 'PHLEBOTOMIST',
          $or: [{ pincodes: pincode }, { city }],
        }));
        agentCounts.set(key, count);
      }
      return count;
    };
    const enriched = await Promise.all(
      breached.map(async (b) => {
        const elapsedMinutes = Math.max(
          1,
          Math.floor((nowMs - new Date(b.dispatchEligibleAt).getTime()) / 60_000),
        );
        const matchingCount = await countAgents(b.pincode, b.city);
        return {
          ...b,
          elapsedMinutes,
          severity: elapsedMinutes >= 30 ? 'CRITICAL' : elapsedMinutes >= 15 ? 'HIGH' : 'MEDIUM',
          matchingPhlebotomistCount: matchingCount,
        };
      }),
    );

    sendSuccess(req, res, enriched);
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/matching-phlebotomists',
  requirePermission('agents.read'),
  async (req, res, next) => {
    try {
      const bookingId = String(req.query.bookingId ?? '');
      const booking = await BookingModel.findById(bookingId).lean();
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, booking)) {
        throw new AppError(
          'Booking is outside your assigned regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }

      const agents = await CollectionAgentModel.find({
        approvalStatus: 'APPROVED',
        agentType: 'PHLEBOTOMIST',
        $or: [{ pincodes: booking.pincode }, { city: booking.city }, { state: booking.state }],
      })
        .sort({ availability: 1, activeAssignments: 1 })
        .lean();

      const scored = agents.map((a) => ({
        ...a,
        pincodeMatch: a.pincodes.includes(booking.pincode),
        cityMatch: a.city === booking.city,
      }));

      sendSuccess(req, res, scored);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/lab-performance',
  requirePermission('laboratories.read'),
    async (req, res, next) => {
      try {
        const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query));
        const [labs, bookingStats, activeTestsTotal, activePackagesTotal] = await Promise.all([
          LaboratoryModel.find({$and:[rFilter,{businessModel:'FRANCHISE',state:{$in:await buildActiveStateRegexList()}}]}).select(hasPermission(req,'laboratories.manage') ? '+dropReceiver' : '').lean(),
          BookingModel.aggregate([
            { $match: rFilter },
            {
              $group: {
                _id: '$laboratoryName',
                bookings: { $sum: 1 },
                grossPaise: { $sum: '$totalPaise' },
                testsSold: { $sum: { $size: '$testsSummary' } },
              },
            },
          ]),
          TestModel.countDocuments({ ...standaloneTestFilter, isActive: true }),
          HealthPackageModel.countDocuments({
            isActive: true,
            businessModel: 'FRANCHISE',
            publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
          }),
        ]);

        const totalGross = bookingStats.reduce(
          (sum: number, s: { grossPaise: number }) => sum + s.grossPaise,
          0,
        );

        const rows = labs.map((lab) => {
          const stat = bookingStats.find((s: { _id: string }) => s._id === lab.name) ?? {
            bookings: 0,
            grossPaise: 0,
            testsSold: 0,
          };
          const commissionPaise = Math.round((stat.grossPaise * (lab.commissionBps ?? 1500)) / 10000);
          const labPayablePaise = Math.max(0, stat.grossPaise - commissionPaise);
          const contributionPct =
            totalGross > 0 ? Math.round((stat.grossPaise / totalGross) * 100) : 0;
          const inheritsCentral = lab.businessModel==='FRANCHISE' && lab.isActive && lab.verificationStatus === 'APPROVED';

          return {
            _id: lab._id,
            name: lab.name,
            brandName: lab.brandName || 'PATHLINE Diagnostics',
            logoUrl: lab.logoUrl,
            laboratoryCode: lab.laboratoryCode,
            laboratoryType: lab.laboratoryType || 'Franchise Diagnostic Centre',
            state: lab.state,
            district: lab.district,
            zoneTerritory: lab.zoneTerritory,
            city: lab.city,
            branchArea: lab.branchArea,
            address: lab.address,
            primaryPincode: lab.primaryPincode,
            pincodes: lab.pincodes,
            accreditations: lab.accreditations,
            accreditationStatus: lab.accreditationStatus || 'PENDING_VERIFICATION',
            contactEmail: lab.contactEmail,
            contactPhone: lab.contactPhone,
            contactPersonName: lab.contactPersonName,
            dropReceiver: lab.dropReceiver,
            contactPersonMobile: lab.contactPersonMobile,
            contactPersonDesignation: lab.contactPersonDesignation,
            verificationStatus: lab.verificationStatus,
            isActive: lab.isActive,
            reportTurnaroundHours: lab.reportTurnaroundHours,
            testsSold: stat.testsSold,
            testsCatalogCount: inheritsCentral ? activeTestsTotal : 0,
            packagesCatalogCount: inheritsCentral ? activePackagesTotal : 0,
            bookings: stat.bookings,
            grossPaise: stat.grossPaise,
            commissionPaise,
            labPayablePaise,
            contributionPct,
          };
        });

        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    },
);

adminRouter.get('/collection-enquiries', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const region = buildRegionQuery(req.principal, getRequestedRegion(req.query));
    const rows = await CallbackRequestModel.find({
      ...region, source: 'WEBSITE_HOME_COLLECTION', status: { $in: ['PENDING','CONTACTED'] },
    }).sort({createdAt: -1}).limit(100).lean();
    sendSuccess(req, res, rows);
  } catch (error) { next(error); }
});

adminRouter.patch('/collection-enquiries/:code', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z.discriminatedUnion('status', [
      z.object({status: z.literal('CONTACTED')}),
      z.object({status: z.literal('CONVERTED'), bookingNumber: z.string().trim().min(1).max(100)}),
    ]).parse(req.body);
    const filter = {
      ...buildRegionQuery(req.principal),
      source: 'WEBSITE_HOME_COLLECTION' as const,
      requestCode: req.params.code,
      status: body.status === 'CONTACTED' ? ('PENDING' as const) : ('CONTACTED' as const),
    };
    const enquiry = await CallbackRequestModel.findOne(filter).lean();
    if (!enquiry) throw new AppError('Enquiry unavailable or already processed.', 409, 'ENQUIRY_UNAVAILABLE');
    if (body.status === 'CONVERTED') {
      const account = await CustomerAccountModel.findOne({phone: enquiry.phone, status: 'ACTIVE', phoneVerifiedAt: {$ne:null}}).select('_id');
      const booking = account && await BookingModel.findOne({
        bookingNumber: body.bookingNumber, customerId: account._id, city: enquiry.city, state: enquiry.state,
        collectionMethod: { $ne: 'LAB_VISIT' }, status: { $nin: ['DRAFT','CANCELLED','PAYMENT_FAILED'] },
        ...(enquiry.packageId ? {packageId: enquiry.packageId} : {}),
      }).lean();
      if (!booking || !isResourceInRegion(req.principal, booking)) throw new AppError('Matching authorized booking required.', 409, 'BOOKING_MISMATCH');
    }
    const result = await CallbackRequestModel.findOneAndUpdate(filter, {$set: body}, {new:true});
    if (!result) throw new AppError('Enquiry already processed.', 409, 'ENQUIRY_UNAVAILABLE');
    await recordAuditLog(req, { action: 'ENQUIRY_' + body.status, resourceType: 'CallbackRequest', resourceId: String(result._id), summary: body.status });
    sendSuccess(req,res,{requestCode:result.requestCode, status:result.status, bookingNumber:result.bookingNumber});
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      next(new AppError('Booking already linked.', 409, 'ALREADY_LINKED'));
    } else next(error);
  }
});

adminRouter.get('/bookings', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), { entityKind: 'BOOKING' });
    const status = req.query.status ? String(req.query.status) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const clauses: Record<string, unknown>[] = [rFilter];
    if (status && status !== 'ALL') clauses.push({ status });
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      clauses.push({
        $or: [{ bookingNumber: regex }, { customerName: regex }, { laboratoryName: regex }],
      });
    }
    const page = z.coerce.number().int().min(1).max(100000).default(1).parse(req.query.page);
    const bookings = await BookingModel.find({ $and: clauses })
      .select('-handover -paymentCollectionRef -submissionKey')
      .sort({ createdAt: -1, _id:-1 }).skip((page-1)*100).limit(100).lean();

    const pkgIds = Array.from(
      new Set(
        bookings
          .filter((b) => !b.packageSnapshot?.name?.trim() && b.packageId)
          .map((b) => String(b.packageId)),
      ),
    );
    const pkgLookup = new Map<string, string>();
    if (pkgIds.length > 0) {
      const objIds = pkgIds.filter((id) => mongoose.isValidObjectId(id));
      const pkgs = await HealthPackageModel.find({
        $or: [
          ...(objIds.length ? [{ _id: { $in: objIds } }] : []),
          { slug: { $in: pkgIds } },
        ],
      })
        .select('_id slug name')
        .lean();
      for (const p of pkgs) {
        pkgLookup.set(String(p._id), p.name);
        if (p.slug) pkgLookup.set(p.slug, p.name);
      }
    }
    const enrichedBookings = bookings.map((row) => {
      const pkgName =
        row.packageSnapshot?.name?.trim() ||
        (row.packageId ? pkgLookup.get(String(row.packageId)) : undefined);
      if (!pkgName) return row;
      return {
        ...row,
        packageSnapshot: { ...(row.packageSnapshot ?? {}), name: pkgName },
      };
    });

    if(req.query.directory !== '1') return sendSuccess(req,res,enrichedBookings);
    const [patients,accounts] = await Promise.all([
      BookingPatientModel.find({bookingId:{$in:enrichedBookings.map(row=>row._id)}}).select('bookingId patientId fullName').lean(),
      CustomerAccountModel.find({_id:{$in:enrichedBookings.map(row=>row.customerId).filter((id): id is mongoose.Types.ObjectId => Boolean(id))}}).select('phone email').lean()
    ]);
    sendSuccess(req,res,enrichedBookings.map(row=>{
      const account=accounts.find(item=>item._id.equals(row.customerId));
      return {...row, phone:account?.phone,email:account?.email,
        patients:patients.filter(item=>item.bookingId.equals(row._id)).map(({patientId,fullName})=>({patientId,fullName}))};
    }));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/bookings/:id', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const booking = await BookingModel.findById(req.params.id).lean();
    if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
    if (!isResourceInRegion(req.principal, booking)) {
      throw new AppError(
        'Booking is outside your assigned regional scope',
        403,
        'FORBIDDEN_REGION',
      );
    }
    const samples = await SampleModel.find({ bookingId: booking._id }).lean();
    sendSuccess(req, res, { booking, samples });
  } catch (err) {
    next(err);
  }
});

async function reserveAgent(id:mongoose.Types.ObjectId,date:string,slot:string,session:mongoose.ClientSession,exclude?:mongoose.Types.ObjectId|null){
  const agent=await CollectionAgentModel.findOneAndUpdate({_id:id,availability:'ONLINE',approvalStatus:'APPROVED',...collectorFilter()},{$inc:{activeAssignments:1}},{session});
  if(!agent?.userId || !await UserModel.exists({_id:agent.userId,status:'ACTIVE'}).session(session) ||
    await BookingModel.exists({_id:{$ne:exclude??null},assignedAgentId:id,appointmentDate:date,appointmentSlot:{$in:[slot,slot.replaceAll(' ',''),slot.replace(/\s*-\s*/,' - ')]},status:{$nin:['CANCELLED','COMPLETED','COLLECTION_FAILED']}}).session(session))
    throw new AppError('Technician unavailable for this slot',409,'AGENT_UNAVAILABLE');
}

const manualBookingSchema = z.object({
  submissionKey:z.string().uuid(),
  sourceCallbackId:z.string().regex(/^[a-f0-9]{24}$/).optional(),
  receipt:z.string().trim().min(4).max(80).optional(),
  confirmed:z.boolean().optional(),
  email:z.string().email().optional(),
  customerName: z.string().min(2),
  customerPhone: z.string().trim().regex(/^[6-9]\d{9}$/),
  customerPhoneMasked: z.string().min(4),
  patientName: z.string().min(2),
  state: z.string().min(2),
  city: z.string().min(2),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/),
  addressSummary: z.string().min(4),
  laboratoryName: z.string().min(2),
  testsSummary: z.array(z.string()).default([]),
  testIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).default([]),
  packageIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).default([]),
  appointmentDate: z.string().min(4),
  appointmentSlot: z.string().min(3),
  totalPaise: z.coerce.number().int().min(100).optional(),
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  discountRemark: z.string().trim().max(300).optional(),
  paymentMode: z.enum(['CASH_PAID','MANUAL_UPI','PAY_AT_COLLECTION']),
  assignedAgentId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

adminRouter.get('/settings/admin-discount-limit', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    if (req.principal?.role === 'SUPER_ADMIN' || req.principal?.portalScope === 'super-admin') {
      sendSuccess(req, res, { canGiveDiscount: true, maxDiscountPercent: 100 });
      return;
    }
    const adminUser = req.principal?.userId
      ? await UserModel.findById(req.principal.userId).select('canGiveDiscount maxDiscountPercent').lean()
      : null;
    if (adminUser && typeof adminUser.canGiveDiscount === 'boolean') {
      const cap = adminUser.canGiveDiscount
        ? Math.min(100, Math.max(0, Number(adminUser.maxDiscountPercent ?? 0)))
        : 0;
      sendSuccess(req, res, { canGiveDiscount: adminUser.canGiveDiscount, maxDiscountPercent: cap });
      return;
    }
    const setting = await PlatformSettingModel.findOne({ key: 'admin_max_discount_percent' }).lean();
    const raw = setting ? Number(setting.value) : 20;
    const maxDiscountPercent = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 20;
    sendSuccess(req, res, { canGiveDiscount: maxDiscountPercent > 0, maxDiscountPercent });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings/collection-fee', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const policy = await getHomeCollectionFeePolicy();
    sendSuccess(req, res, policy);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings/collection-fee', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        freeThresholdPaise: z.coerce.number().int().min(0).max(100_000_000),
        feePaise: z.coerce.number().int().min(0).max(10_000_000),
      })
      .parse(req.body);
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

adminRouter.post(
  '/bookings/manual',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = manualBookingSchema.parse(req.body);
      if (!isResourceInRegion(req.principal, body)) {
        throw new AppError(
          'Cannot create booking outside your assigned regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }

      const rawPhone=body.customerPhone;
      let customerAccount=await CustomerAccountModel.findOne({phone:rawPhone});
      if(body.paymentMode==='PAY_AT_COLLECTION'&&!customerAccount?.payAtHomeAuthorized)
        throw new AppError('Pay at Home is not authorized',403,'PAY_AT_HOME_NOT_AUTHORIZED');
      const submissionKey=req.principal!.userId+'-'+body.submissionKey;
      const prior=await BookingModel.findOne({submissionKey}).select('-paymentCollectionRef').lean();
      if(prior && isResourceInRegion(req.principal,prior)) return sendSuccess(req,res,prior);
      if(body.paymentMode!=='PAY_AT_COLLECTION' && (!body.receipt || !body.confirmed))
        throw new AppError('Receipt or UTR and confirmation required',400,'PAYMENT_REFERENCE');
      const [selectedTests, selectedPackages, lab] = await Promise.all([
        body.testIds.length > 0
          ? TestModel.find({ _id: { $in: body.testIds }, isActive: true }).lean()
          : [],
        body.packageIds.length > 0
          ? HealthPackageModel.find({ _id: { $in: body.packageIds }, isActive: true }).lean()
          : [],
        LaboratoryModel.findOne({ name: body.laboratoryName,isActive:true,verificationStatus:'APPROVED' }).lean(),
      ]);

      if (lab && !isResourceInRegion(req.principal, lab)) {
        throw new AppError(
          'Cannot route manual order to a laboratory outside your regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }

      const derivedNames = [
        ...selectedPackages.map((p) => p.name),
        ...selectedTests.map((t) => t.name),
      ];
      if (!lab || selectedTests.length!==body.testIds.length || selectedPackages.length!==body.packageIds.length ||
        !await ServiceAreaModel.exists({pincode:body.pincode,isActive:true,state:body.state,cityName:body.city}))
        throw new AppError('Check service area, laboratory and catalog selection',400,'INVALID_ORDER');
      const testsSummary = derivedNames;
      const [startTime,endTime]=body.appointmentSlot.split(' - ');
      const start = Date.parse(body.appointmentDate+'T'+startTime+':00+05:30');
      if(!(start>Date.now()) || Date.parse(body.appointmentDate+'T'+endTime+':00+05:30')-start!==3600000)
        throw new AppError('Select a future one-hour slot',400,'INVALID_SLOT');
      if (testsSummary.length === 0) {
        throw new AppError('Select at least one test or package', 400, 'EMPTY_ORDER');
      }

      if(customerAccount && customerAccount.status!=='ACTIVE') throw new AppError('Inactive account',409,'INACTIVE');
      if (!customerAccount && rawPhone && body.paymentMode!=='PAY_AT_COLLECTION') {
        const freshPin = generateCollectionPin();
        customerAccount = await CustomerAccountModel.create({
          phone: rawPhone, email: body.email,
          fullName: body.customerName.trim(),
          status: 'ACTIVE',
          payAtHomeAuthorized: false,
          collectionPinCiphertext: encryptCollectionPin(freshPin),
          collectionPinVerifier: collectionPinVerifier(freshPin),
          collectionPinUpdatedAt: new Date(),
        });
      }

      const catalogTotal =
        selectedTests.reduce((sum, t) => sum + t.pricePaise, 0) +
        selectedPackages.reduce((sum, p) => sum + p.pricePaise, 0);
      if (catalogTotal < 100) {
        throw new AppError('Catalog price changed. Refresh and review.', 409, 'PRICE_CHANGED');
      }

      const discountPercent = Number(body.discountPercent ?? 0);
      const discountRemark = body.discountRemark?.trim() || undefined;
      if (discountPercent > 0) {
        if (!discountRemark || discountRemark.length < 3) {
          throw new AppError(
            'Please enter a remark explaining the additional discount.',
            400,
            'DISCOUNT_REMARK_REQUIRED',
          );
        }
        let maxDiscountPercent = 20;
        let canGiveDiscount = true;
        if (req.principal?.role === 'SUPER_ADMIN' || req.principal?.portalScope === 'super-admin') {
          maxDiscountPercent = 100;
        } else {
          const adminUser = req.principal?.userId
            ? await UserModel.findById(req.principal.userId).select('canGiveDiscount maxDiscountPercent').lean()
            : null;
          if (adminUser && typeof adminUser.canGiveDiscount === 'boolean') {
            canGiveDiscount = adminUser.canGiveDiscount;
            maxDiscountPercent = canGiveDiscount
              ? Math.min(100, Math.max(0, Number(adminUser.maxDiscountPercent ?? 0)))
              : 0;
          } else {
            const limitDoc = await PlatformSettingModel.findOne({ key: 'admin_max_discount_percent' }).lean();
            const rawLimit = limitDoc ? Number(limitDoc.value) : 20;
            maxDiscountPercent = Number.isFinite(rawLimit) ? Math.min(100, Math.max(0, rawLimit)) : 20;
          }
        }
        if (!canGiveDiscount || maxDiscountPercent <= 0) {
          throw new AppError(
            'Your account is not permitted to apply manual discounts. Contact Super Admin.',
            403,
            'DISCOUNT_NOT_ALLOWED',
          );
        }
        if (discountPercent > maxDiscountPercent) {
          throw new AppError(
            `Additional discount cannot exceed ${maxDiscountPercent}% (maximum allowed by Super Admin).`,
            400,
            'DISCOUNT_LIMIT_EXCEEDED',
          );
        }
      }

      const adminDiscountPaise =
        discountPercent > 0 ? Math.round((catalogTotal * discountPercent) / 100) : 0;
      const finalTotalPaise = Math.max(100, catalogTotal - adminDiscountPaise);
      if (typeof body.totalPaise === 'number' && Math.abs(body.totalPaise - finalTotalPaise) > 1) {
        throw new AppError('Catalog price or discount changed. Refresh and review.', 409, 'PRICE_CHANGED');
      }
      let assignedAgent: {
        _id: mongoose.Types.ObjectId;
        fullName: string;
        userId?: mongoose.Types.ObjectId;
        state: string;
        city: string;
        pincodes?: string[];
      } | null = null;
      if (body.assignedAgentId) {
        assignedAgent = await CollectionAgentModel.findOne({
          _id: body.assignedAgentId,
          approvalStatus: 'APPROVED',
          agentType: 'PHLEBOTOMIST',
          kycVerified: true, availability:'ONLINE',pincodes:body.pincode,qualification:/\S/,
          $or:[{'authorizedLaboratoryIds.0':{$exists:false}},{authorizedLaboratoryIds:lab._id}]
        })
          .select('_id fullName userId state city pincodes')
          .lean();

        if (!assignedAgent) {
          throw new AppError(
            'Selected phlebotomist is unavailable, unverified, or not qualified for doorstep collection.',
            400,
            'AGENT_NOT_ELIGIBLE',
          );
        }
        if (!isResourceInRegion(req.principal, assignedAgent)) {
          throw new AppError(
            'Cannot dispatch phlebotomist outside your assigned regional scope',
            403,
            'FORBIDDEN_REGION',
          );
        }
      }

      const bookingNumber = generateBookingCode();
      const initialStatus = assignedAgent ? 'AGENT_ASSIGNED' : 'AGENT_ASSIGNMENT_PENDING';
      const maskedDisplay = rawPhone
        ? `${rawPhone.slice(0, 2)}XXXX${rawPhone.slice(-4)}`
        : body.customerPhoneMasked;

      const created = await mongoose.connection.transaction(async session=>{
        const slot=await CollectionSlotModel.findOneAndUpdate({laboratoryId:lab._id,pincode:body.pincode,date:body.appointmentDate,startTime,endTime,isActive:true,
          $expr:{$lt:[{$add:['$reservedCount','$bookedCount']},'$capacity']}},{$inc:{bookedCount:1}},{session});
        if(!slot) throw new AppError('Collection slot unavailable',409,'SLOT_UNAVAILABLE');
        if(assignedAgent) await reserveAgent(assignedAgent._id,body.appointmentDate,body.appointmentSlot,session);
        if(body.sourceCallbackId){
          const lead=await CallbackRequestModel.findOne({_id:body.sourceCallbackId,phone:rawPhone,status:{$ne:'CONVERTED'}}).session(session);
          if(!lead || !isResourceInRegion(req.principal,lead)) throw new AppError('Invalid or converted lead',409,'INVALID_LEAD');
          lead.status='CONVERTED'; lead.bookingNumber=bookingNumber; await lead.save({session});
        }
        return new BookingModel({
        submissionKey,sourceCallbackId:body.sourceCallbackId,manualSlotId:slot._id,manualPayment:body.paymentMode,
        paymentCollectionRef:body.receipt,paymentCollectedAt:body.paymentMode==='CASH_PAID'||body.paymentMode==='MANUAL_UPI'?new Date():undefined,
        customerId: customerAccount?._id,
        customerName: body.customerName,
        customerPhoneMasked: maskedDisplay,
        patientName: body.patientName,
        state: body.state,
        city: body.city,
        pincode: body.pincode,
        addressSummary: body.addressSummary,
        laboratoryId: lab?._id,
        laboratoryName: body.laboratoryName,
        testsSummary,
        packageId: selectedPackages[0] ? String(selectedPackages[0]._id) : undefined,
        appointmentDate: body.appointmentDate,
        appointmentSlot: body.appointmentSlot,
        totalPaise: finalTotalPaise,
        originalTotalPaise: catalogTotal,
        adminDiscountPercent: discountPercent > 0 ? discountPercent : undefined,
        adminDiscountPaise: adminDiscountPaise > 0 ? adminDiscountPaise : undefined,
        adminDiscountRemark: discountPercent > 0 ? discountRemark : undefined,
        bookingNumber,
        acceptanceStatus: 'ACCEPTED',
        status: initialStatus,
        paymentStatus: body.paymentMode === 'CASH_PAID' || body.paymentMode === 'MANUAL_UPI' ? 'PAID' : 'PENDING',
        paymentCollectionMode:
          body.paymentMode === 'CASH_PAID'
            ? 'CASH'
            : body.paymentMode === 'MANUAL_UPI'
              ? 'UPI'
              : undefined,
        assignedAgentId: assignedAgent?._id,
        assignedAgentName: assignedAgent?.fullName,
        dispatchEligibleAt: new Date(),
        createdByAdminId: req.principal?.userId,
        statusHistory: [
          {
            from: 'DRAFT',
            to: initialStatus,
            actorId: req.principal!.userId,
            actorRole: req.principal!.role,
            reason: assignedAgent
              ? `Manual administrative booking assigned to ${assignedAgent.fullName}`
              : 'Manual administrative booking',
            timestamp: new Date(),
          },
        ],
      }).save({session});
      });

      if (assignedAgent) {
        await dispatchNotification({
          recipientUserId: assignedAgent.userId ?? undefined,
          recipientPortalScope: 'agent',
          type: 'ASSIGNMENT_DISPATCHED',
          title: `New Booking Assigned (${created.bookingNumber})`,
          message: `${created.patientName} • PIN ${created.pincode} • ${created.appointmentDate} ${created.appointmentSlot}`,
          entityType: 'Booking',
          entityId: String(created._id),
        });
      }

      await recordAuditLog(req, {
        action: 'CREATE_MANUAL_BOOKING',
        resourceType: 'Booking',
        resourceId: String(created._id),
        summary: `Manual booking ${created.bookingNumber} created for ${created.city}`,
      });
      emitSyncEvent('booking:updated', {
        bookingNumber: created.bookingNumber,
        status: created.status,
      });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/assign',
  requirePermission('bookings.assign'),
  async (req, res, next) => {
    try {
      const { agentId, allowReassign, reason } = z
        .object({ agentId: z.string().min(1), allowReassign: z.boolean().optional(),reason:z.string().trim().min(3).max(300).optional() })
        .parse(req.body);
      const [booking, agent] = await Promise.all([
        BookingModel.findById(req.params.id),
        CollectionAgentModel.findById(agentId),
      ]);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (booking.dedicatedAgentUserId) {
        throw new AppError('This collection already has a designated team.', 409, 'ALREADY_ASSIGNED');
      }
      // Allow the designated manager to route a still-unassigned order placed before activation.
      if (usesDedicatedCollection(booking) && req.principal!.userId === collectionRoute.admin &&
          agentId === collectionRoute.agent && booking.status === 'CONFIRMED') {
        const routed = await mongoose.connection.transaction(async session => {
          const current = await BookingModel.findById(booking._id).session(session).orFail();
          if (!usesDedicatedCollection(current)) throw new AppError('Booking unavailable', 409, 'INVALID_STAGE');
          await routeCollection(current, session);
          return current.save({ session });
        });
        await notifyCollectionTeam(routed);
        await recordAuditLog(req, { action: 'ASSIGN_AGENT', resourceType: 'Booking', resourceId: String(routed._id),
          summary: 'Assigned designated collection team to ' + routed.bookingNumber });
        return sendSuccess(req, res, routed);
      }
      if (!agent) {
        throw new AppError('Collection professional not found', 404, 'INVALID_AGENT');
      }
      if (booking.collectionMethod === 'LAB_VISIT') {
        throw new AppError(
          'Cannot assign a field phlebotomist to a lab-visit booking.',
          409,
          'AGENT_INELIGIBLE',
        );
      }
      // Relaxed for testing: allow admin to assign any phlebo to any booking regardless
      // of PIN code, city, state, KYC, qualification, availability, or acceptance status.
      booking.$where = { status: booking.status, assignedAgentId: booking.assignedAgentId ?? null };
      if (booking.assignedAgentId && !allowReassign) {
        throw new AppError('Booking already has an assigned phlebotomist', 409, 'ALREADY_ASSIGNED');
      }

      const previousAgent = booking.assignedAgentId;
      if (previousAgent && previousAgent.equals(agent._id)) {
        throw new AppError('Booking is already assigned to this phlebotomist.', 400, 'INVALID_DISPATCH');
      }
      const prevStatus = booking.status;
      booking.assignedAgentId = agent._id as typeof booking.assignedAgentId;
      booking.assignedAgentName = agent.fullName;
      booking.agentAcceptedAt = undefined;
      booking.status = 'AGENT_ASSIGNED';
      booking.statusHistory.push({
        from: prevStatus,
        to: 'AGENT_ASSIGNED',
        actorId: req.principal!.userId,
        actorRole: req.principal!.role,
        reason: reason ?? `Assigned to ${agent.fullName}`,
        timestamp: new Date(),
      });
      await mongoose.connection.transaction(async (session) => {
        await CollectionAgentModel.updateOne(
          { _id: agent._id },
          { $inc: { activeAssignments: 1 } },
          { session },
        );
        if (previousAgent) {
          await CollectionAgentModel.updateOne(
            { _id: previousAgent, activeAssignments: { $gt: 0 } },
            { $inc: { activeAssignments: -1 } },
            { session },
          );
        }
        await booking.save({ session });
      });

      await recordAuditLog(req, {
        action: previousAgent?'REASSIGN_AGENT':'ASSIGN_AGENT',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Assigned ${agent.fullName} to ${booking.bookingNumber} ${reason??""}`,
      });
      await NotificationEventHandler.onPhleboAssigned({
        bookingId: booking._id,
        agentId: agent._id,
        assignmentRevision: `${Date.now()}-${String(agent._id)}`,
      }).catch(() => undefined);
      emitSyncEvent('booking:updated', {
        bookingNumber: booking.bookingNumber,
        status: booking.status,
      });

      sendSuccess(req, res, booking);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/accept-sample',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const { labSampleRef, note } = z
        .object({
          labSampleRef: z.string().trim().min(2).max(100),
          note: z.string().trim().max(400).optional(),
        })
        .parse(req.body);

      const booking = await BookingModel.findById(req.params.id);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, booking)) {
        throw new AppError(
          'Booking is outside your assigned regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }

      if (!['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING'].includes(booking.status)) {
        throw new AppError(
          `Sample must be received at the laboratory before acceptance (current: ${booking.status}).`,
          409,
          'INVALID_STAGE',
        );
      }

      const now = new Date();
      const reason = `Lab ID / Accession: ${labSampleRef}${note ? ` • ${note}` : ''}`;

      if (booking.status === 'SAMPLE_RECEIVED') {
        booking.statusHistory.push({
          from: booking.status,
          to: 'SAMPLE_ACCEPTED',
          actorId: req.principal!.userId,
          actorName: req.principal!.fullName,
          actorRole: req.principal!.role,
          reason,
          timestamp: now,
        });
        booking.status = 'SAMPLE_ACCEPTED';
      } else {
        booking.statusHistory.push({
          from: booking.status,
          to: booking.status,
          actorId: req.principal!.userId,
          actorName: req.principal!.fullName,
          actorRole: req.principal!.role,
          reason,
          timestamp: now,
        });
      }
      await booking.save();

      await SampleModel.updateMany(
        { bookingId: booking._id },
        {
          $set: { status: 'ACCEPTED', acceptedAt: now },
          $push: {
            custodyEvents: {
              eventType: 'SAMPLE_ACCEPTED_BY_ADMIN',
              actorName: req.principal!.fullName || 'Admin',
              actorRole: req.principal!.role,
              notes: reason,
              timestamp: now,
            },
          },
        },
      );

      await recordAuditLog(req, {
        action: 'ADMIN_ACCEPT_SAMPLE',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Accepted sample for ${booking.bookingNumber} (Lab ID: ${labSampleRef})`,
      });

      emitSyncEvent('booking:updated', {
        bookingNumber: booking.bookingNumber,
        status: booking.status,
      });

      sendSuccess(req, res, {
        accepted: true,
        bookingId: String(booking._id),
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        labSampleRef,
      });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/bookings/:id/transition',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const { nextStatus, reason, appointmentDate, appointmentSlot } = z
        .object({
          nextStatus: z.string().min(1),
          reason: z.string().trim().min(3).max(300),
          appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
          appointmentSlot: z.string().trim().min(3).max(80).optional(),
        })
        .parse(req.body);

      const booking = await BookingModel.findById(req.params.id);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, booking)) {
        throw new AppError(
          'Booking is outside your assigned regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }

      if ((booking.dedicatedAgentUserId && nextStatus === 'AGENT_ASSIGNMENT_PENDING')
        || !['CANCELLED','RESCHEDULED','AGENT_ASSIGNMENT_PENDING','COLLECTION_FAILED','RECOLLECTION_REQUIRED'].includes(nextStatus)
        || (nextStatus === 'AGENT_ASSIGNMENT_PENDING' && (booking.collectionMethod === 'LAB_VISIT' || booking.acceptanceStatus !== 'ACCEPTED'))
        || !canTransitionBookingState(booking.status, nextStatus as BookingState)) {
        throw new AppError(
          `Invalid booking transition from ${booking.status} to ${nextStatus}`,
          400,
          'INVALID_TRANSITION',
        );
      }

      const prev = booking.status;
      booking.$where = {status: prev, assignedAgentId: booking.assignedAgentId ?? null};
      transition(booking,nextStatus as BookingState,{actorId:req.principal!.userId,actorRole:req.principal!.role,reason});
      if (nextStatus === 'RESCHEDULED') {
        if (appointmentDate) booking.appointmentDate = appointmentDate;
        if (appointmentSlot) booking.appointmentSlot = appointmentSlot;
      }
      await mongoose.connection.transaction(async session=>{
        await booking.save({session});
        if(nextStatus==='CANCELLED') await syncOrder(booking,session);
      });

      if (nextStatus === 'CANCELLED') {
        await NotificationEventHandler.onBookingCancelled(booking._id).catch(() => undefined);
      } else if (nextStatus === 'RESCHEDULED') {
        await NotificationEventHandler.onCollectionRescheduled({
          bookingId: booking._id,
          revisionKey: `${booking.appointmentDate}_${booking.appointmentSlot}_${Date.now()}`,
        }).catch(() => undefined);
      }

      await recordAuditLog(req, {
        action: 'BOOKING_TRANSITION',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `${booking.bookingNumber}: ${prev} -> ${nextStatus} ${reason}`,
      });

      sendSuccess(req, res, booking);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/laboratories', requirePermission('laboratories.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), { entityKind: 'LAB' });
    const labs = await LaboratoryModel.find({$and:[rFilter,{businessModel:'FRANCHISE',state:{$in:await buildActiveStateRegexList()}}]}).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, labs);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/laboratories',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2),
          brandName: z.string().trim().default('PATHLINE Diagnostics'),
          laboratoryCode: z.string().trim().min(2).optional(),
          laboratoryType: z.string().trim().default('Franchise Diagnostic Centre'),
          accreditationStatus: z
            .enum(['NABL', 'ISO_15189', 'CAP', 'PENDING_VERIFICATION', 'NOT_ACCREDITED'])
            .default('PENDING_VERIFICATION'),
          accreditations: z.array(z.string()).default([]),
          address: z.string().trim().min(4).optional(),
          state: z.string().trim().min(2),
          district: z.string().trim().optional(),
          zoneTerritory: z.string().trim().optional(),
          city: z.string().trim().min(2),
          branchArea: z.string().trim().min(2),
          primaryPincode: z.string().regex(/^[1-9]\d{5}$/).optional(),
          pincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).default([]),
          contactEmail: z.string().email().optional().or(z.literal('')),
          contactPhone: z.string().trim().min(8).max(16).optional(),
          dropReceiver: dropReceiverSchema.optional(),
          contactPersonName: z.string().trim().optional(),
          contactPersonMobile: z.string().trim().optional(),
          contactPersonDesignation: z.string().trim().optional(),
          logoUrl: z
            .string()
            .max(1900000)
            .regex(/^(?:https?:\/\/.+|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/)
            .optional(),
          commissionBps: z.coerce.number().int().min(0).max(5000).default(1500),
          activateImmediately: z.boolean().default(true),
        })
        .parse(req.body);

      if (!isResourceInRegion(req.principal, body)) {
        throw new AppError(
          'Cannot onboard laboratory outside your assigned regional scope.',
          403,
          'FORBIDDEN_REGION',
        );
      }

      const activeStateRegexes = await buildActiveStateRegexList();
      if (
        activeStateRegexes.length > 0 &&
        !activeStateRegexes.some((rx) => rx.test(body.state.trim()))
      ) {
        throw new AppError(
          `Franchise onboarding is currently restricted to active operational states only.`,
          400,
          'INACTIVE_OPERATIONAL_STATE',
        );
      }

      const allPins = Array.from(
        new Set([...(body.primaryPincode ? [body.primaryPincode] : []), ...body.pincodes]),
      );
      let resolvedCity = body.city;
      let resolvedDistrict = body.district;
      if (allPins.length > 0) {
        const matchedAreas = await ServiceAreaModel.find({
          pincode: { $in: allPins },
          isActive: { $ne: false },
        }).lean();
        if (allPins.length === 1 && matchedAreas.length === 0) {
          throw new AppError(
            `PIN code ${allPins[0]} was not found in active location zones.`,
            400,
            'PIN_NOT_FOUND',
          );
        }
        const primaryArea = matchedAreas.find((a) => a.pincode === (body.primaryPincode ?? allPins[0]));
        if (primaryArea) {
          resolvedCity = body.city || primaryArea.cityName || resolvedCity;
          resolvedDistrict = body.district || primaryArea.district;
        }
      }

      if(!body.primaryPincode||!body.laboratoryCode||!body.address||!body.brandName?.trim()||!body.laboratoryType)throw new AppError('Brand, code, type, address and primary PIN are required',400,'INVALID_BRANCH')
      await validateBranch(body.state,body.city,body.primaryPincode,allPins)
      const ALLOWED_ACCREDITATIONS = new Set(['NABL', 'ISO_15189', 'CAP', 'ILAC']);
      const normalizedAccreditations = Array.from(
        new Set(
          body.accreditations
            .map((a) => a.trim().toUpperCase().replace(/\s+/g, '_'))
            .filter((a) => ALLOWED_ACCREDITATIONS.has(a)),
        ),
      );
      if (body.accreditations.length !== normalizedAccreditations.length) {
        throw new AppError(
          'Invalid accreditation value supplied. Allowed: NABL, ISO_15189, CAP, ILAC.',
          400,
          'INVALID_ACCREDITATION',
        );
      }
      const labCode = body.laboratoryCode?.trim().toUpperCase();
      if (labCode && (await LaboratoryModel.exists({ laboratoryCode: labCode }))) {
        throw new AppError(`Laboratory code ${labCode} already exists.`, 409, 'DUPLICATE_LAB_CODE');
      }

      const slugBase = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const slug = (await LaboratoryModel.exists({ slug: slugBase }))
        ? `${slugBase}-${Date.now().toString().slice(-4)}`
        : slugBase;

      const resolvedAccreditations =
        normalizedAccreditations.length > 0
          ? normalizedAccreditations
          : ['NABL', 'ISO_15189', 'CAP'].includes(body.accreditationStatus)
            ? [body.accreditationStatus]
            : [];

      const approved = Boolean(body.activateImmediately);
      const created = await LaboratoryModel.create({
        ...body,
        brandName: body.brandName || 'PATHLINE Diagnostics',
        laboratoryCode: labCode,
        city: resolvedCity,
        district: resolvedDistrict,
        primaryPincode: body.primaryPincode ?? allPins[0],
        pincodes: allPins,
        accreditations: resolvedAccreditations,
        contactEmail: body.contactEmail || undefined,
        slug,
        managingAdminId: mongoose.Types.ObjectId.isValid(req.principal!.userId)
          ? new mongoose.Types.ObjectId(req.principal!.userId)
          : undefined,
        authorizedAdminIds: mongoose.Types.ObjectId.isValid(req.principal!.userId)
          ? [new mongoose.Types.ObjectId(req.principal!.userId)]
          : [],
        verificationStatus: approved ? 'APPROVED' : 'PENDING',
        isActive: approved,
        businessModel: 'FRANCHISE',
      });

      await recordAuditLog(req, {
        action: 'ADMIN_CREATE_LABORATORY',
        resourceType: 'Laboratory',
        resourceId: String(created._id),
        summary: `${body.dropReceiver ? "Configured drop receiver. " : ""}Registered franchise laboratory ${created.name} (${labCode || created.slug}) in ${created.city}, ${created.state}`,
      });
      emitSyncEvent('catalog:updated', { type: 'lab', id: String(created._id) });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/laboratories/:id/status',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const { decision, reason } = z
        .object({
          decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);
      const lab = await LaboratoryModel.findById(req.params.id);
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, lab)) {
        throw new AppError(
          'Laboratory is outside your assigned administrative scope',
          403,
          'FORBIDDEN_REGION',
        );
      }
      if(decision==='APPROVED')await validateBranch(lab.state,lab.city,lab.primaryPincode??lab.pincodes[0]??'',lab.pincodes)
      lab.verificationStatus = decision;
      lab.isActive = decision === 'APPROVED';
      if (reason) lab.suspensionReason = reason;
      await lab.save();

      await recordAuditLog(req, {
        action: 'ADMIN_LABORATORY_STATUS',
        resourceType: 'Laboratory',
        resourceId: String(lab._id),
        summary: `Updated ${lab.name} status to ${decision}`,
      });
      sendSuccess(req, res, lab);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/agents', requirePermission('agents.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), { entityKind: 'AGENT' });
    const agents = await CollectionAgentModel.find(rFilter).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, agents);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/bookings/:id/auto-assign',
  requirePermission('bookings.assign'),
  async (req, res, next) => {
    try {
      const booking = await BookingModel.findById(req.params.id);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, booking)) {
        throw new AppError('Booking is outside your assigned regional scope', 403, 'FORBIDDEN_REGION');
      }
      if (booking.collectionMethod === 'LAB_VISIT' || booking.acceptanceStatus !== 'ACCEPTED' || booking.status !== 'AGENT_ASSIGNMENT_PENDING') {
        throw new AppError('Booking is not dispatchable.', 409, 'INVALID_STAGE');
      }
      if (booking.assignedAgentId) {
        throw new AppError('Booking already has an assigned phlebotomist', 409, 'ALREADY_ASSIGNED');
      }

      const candidates = await CollectionAgentModel.find({
        approvalStatus: 'APPROVED',
        availability: 'ONLINE',
        agentType: 'PHLEBOTOMIST',
        kycVerified: true,
        _id: { $nin: booking.declinedAgentIds ?? [] },
        qualification: { $regex: /\S/ },
        $and: [
          { $or: [{ pincodes: booking.pincode }, { city: booking.city, 'pincodes.0': { $exists: false } }] },
          { $or: [{ authorizedLaboratoryIds: booking.laboratoryId }, { 'authorizedLaboratoryIds.0': { $exists: false } }] },
        ],
      })
        .sort({ activeAssignments: 1, completedCollections: -1 })
        .limit(5);

      const best =
        candidates.find((c) => c.pincodes.includes(booking.pincode)) ?? candidates[0] ?? null;

      if (!best) {
        throw new AppError(
          'No eligible online collection partner found for this PIN code and slot.',
          409,
          'NO_ELIGIBLE_AGENT',
        );
      }

      const updated = await BookingModel.findOneAndUpdate(
        { _id: booking._id, assignedAgentId: null, status: 'AGENT_ASSIGNMENT_PENDING', acceptanceStatus: 'ACCEPTED' },
        {
          $set: {
            assignedAgentId: best._id,
            assignedAgentName: best.fullName,
            status: 'AGENT_ASSIGNED',
          },
          $push: {
            statusHistory: {
              from: booking.status,
              to: 'AGENT_ASSIGNED',
              actorId: req.principal!.userId,
              actorRole: req.principal!.role,
              reason: `Intelligent auto-assign matched ${best.fullName}`,
              timestamp: new Date(),
            },
          },
        },
        { new: true },
      );

      if (!updated) {
        throw new AppError('Booking was already assigned concurrently.', 409, 'ALREADY_ASSIGNED');
      }

      await CollectionAgentModel.findByIdAndUpdate(best._id, { $inc: { activeAssignments: 1 } });

      await recordAuditLog(req, {
        action: 'AUTO_ASSIGN_AGENT',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Auto-assigned ${best.fullName} to ${booking.bookingNumber}`,
      });
      emitSyncEvent('booking:updated', {
        bookingNumber: updated.bookingNumber,
        status: updated.status,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/area-requests', requirePermission('agents.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query));
    const list = await PhleboAreaRequestModel.find(rFilter).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, list);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/area-requests/:id/review',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const { decision, note } = z
        .object({
          decision: z.enum(['APPROVED', 'REJECTED', 'ESCALATED']),
          note: z.string().optional(),
        })
        .parse(req.body);
      const areaReq = await PhleboAreaRequestModel.findById(req.params.id);
      if (!areaReq) throw new AppError('Area request not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, areaReq)) {
        throw new AppError(
          'Area request is outside your assigned regional scope',
          403,
          'FORBIDDEN_REGION',
        );
      }
      if(!['PENDING','ESCALATED'].includes(areaReq.status))throw new AppError('Already reviewed',409,'REVIEWED');
      if(decision==='REJECTED'&&(!note||note.trim().length<3))throw new AppError('Reason required',400,'INVALID_REASON');
      if(decision==='APPROVED'){
        const pins=await ServiceAreaModel.distinct('pincode',{isActive:true,state:areaReq.state,pincode:{$in:areaReq.requestedPincodes}});
        if(!areaReq.agentId||!pins.length||pins.length!==areaReq.requestedPincodes.length)throw new AppError('Verify service area and technician ID before approval',409,'INVALID_REQUEST');
      }
      areaReq.$where={status:areaReq.status};
      areaReq.status = decision;
      areaReq.reviewedBy = req.principal!.email;
      areaReq.reviewNote = note;
      const recipient=await mongoose.connection.transaction(async session=>{
      await areaReq.save({session});

      if (decision === 'APPROVED' && areaReq.requestedPincodes.length > 0) {
        const matchedAgent = await CollectionAgentModel.findOneAndUpdate(
          {
            _id: areaReq.agentId,
            state: areaReq.state,
          },
          { $addToSet: { pincodes: { $each: areaReq.requestedPincodes } } },
          { new: true,session },
        ).lean();
        if(!matchedAgent)throw new AppError('Technician unavailable',409,'INVALID_AGENT');
        if (matchedAgent.userId) {
          await UserModel.findByIdAndUpdate(matchedAgent.userId, {
            $addToSet: { assignedPincodes: { $each: areaReq.requestedPincodes } },
          },{session});
          return matchedAgent.userId;
        }
      }
      return null;
      });
      if(recipient){
          await dispatchNotification({
            recipientUserId: recipient,
            recipientPortalScope: 'agent',
            type: 'AREA_REQUEST_APPROVED',
            title: `Area PIN Request Approved (${areaReq.requestCode})`,
            message: `PINs added to your coverage: ${areaReq.requestedPincodes.join(', ')}.`,
            entityType: 'PhleboAreaRequest',
            entityId: String(areaReq._id),
          });
      }

      await recordAuditLog(req, {
        action: 'REVIEW_PHLEBO_AREA_REQUEST',
        resourceType: 'PhleboAreaRequest',
        resourceId: String(areaReq._id),
        summary: `${areaReq.requestCode} marked ${decision}`,
      });
      sendSuccess(req, res, areaReq);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/escalations', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query));
    const list = await EscalationModel.find(rFilter).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, list);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/escalations', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        bookingNumber: z.string().optional(),
        state: z.string().min(2),
        city: z.string().min(2),
        category: z.string().min(2),
        priority: z.enum(['MEDIUM', 'HIGH', 'CRITICAL']).default('HIGH'),
        description: z.string().min(4),
      })
      .parse(req.body);
    if (!isResourceInRegion(req.principal, body)) {
      throw new AppError(
        'Cannot raise escalation outside your assigned region',
        403,
        'FORBIDDEN_REGION',
      );
    }
    const created = await EscalationModel.create({
      ...body,
      escalationCode: `ESC-${Date.now().toString().slice(-6)}`,
      raisedBy: req.principal!.email,
      status: 'OPEN',
    });
    await recordAuditLog(req, {
      action: 'CREATE_ESCALATION',
      resourceType: 'Escalation',
      resourceId: String(created._id),
      summary: `Escalation ${created.escalationCode}: ${created.category}`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/pricing-slabs', requirePermission('catalogue.read'), async (req, res, next) => {
  try {
    const slabs = await PricingRuleModel.find().sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, slabs);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/troubleshooting', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const articles = await TroubleshootingArticleModel.find({ published: true }).lean();
    sendSuccess(req, res, articles);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/rewards', requirePermission('payments.read'), async (req, res, next) => {
  try {
    const entries = await RewardLedgerModel.find().sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(req, res, entries);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/samples', requirePermission('samples.read'), async (req, res, next) => {
  try {
    const bookingFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), {
      entityKind: 'BOOKING',
    });
    const scopedBookingNumbers = await BookingModel.find(bookingFilter).distinct('bookingNumber');
    const samples = await SampleModel.find({ bookingNumber: { $in: scopedBookingNumbers } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, samples);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/reports/upload', requirePermission('reports.metadata.read'), async (req, res, next) => {
  try {
    const body = z
      .object({
        bookingNumber: z.string().trim().min(3).max(60),
        customerId: z.string().trim().max(80).optional(),
        patientName: z.string().trim().max(120).optional(),
        testName: z.string().trim().max(240).optional(),
        fileName: z.string().trim().min(1).max(180),
        mimeType: z
          .enum(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'])
          .optional(),
        fileDataUrl: z
          .string()
          .min(40)
          .max(12_000_000)
          .refine(
            (val) =>
              /^data:(application\/pdf|image\/(png|jpeg|jpg|webp));base64,/i.test(val),
            { message: 'File must be a valid PDF, PNG, JPEG, or WebP document.' },
          ),
        note: z.string().trim().max(500).optional(),
      })
      .parse(req.body);

    const bookingFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), {
      entityKind: 'BOOKING',
    });
    const booking = await BookingModel.findOne({
      ...bookingFilter,
      bookingNumber: body.bookingNumber.toUpperCase(),
    });
    if (!booking) {
      throw new AppError(
        `Booking "${body.bookingNumber}" not found in your authorized territory.`,
        404,
        'BOOKING_NOT_FOUND',
      );
    }

    const base64Part = body.fileDataUrl.split(',')[1] ?? '';
    const sizeBytes = Math.round((base64Part.length * 3) / 4);
    const detectedMime =
      body.mimeType ||
      body.fileDataUrl.match(/^data:([^;]+);base64,/i)?.[1]?.toLowerCase() ||
      'application/pdf';

    const existingCount = await MedicalReportModel.countDocuments({
      bookingNumber: booking.bookingNumber,
    });
    const version = existingCount + 1;
    const reportNumber = `RPT-${new Date().getFullYear()}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;

    let storedPayload = body.fileDataUrl;
    let storedKey = `admin-upload:${reportNumber}`;
    if (isCloudinaryConfigured()) {
      try {
        const uploaded = await uploadDataUrlToCloudinary({
          dataUrl: body.fileDataUrl,
          visibility: 'public',
          category: 'reports',
          isPdf: detectedMime === 'application/pdf',
          preserveLossless: true,
        });
        if (uploaded.secureUrl) {
          storedPayload = uploaded.secureUrl;
          storedKey = `cloudinary:${uploaded.cloudinaryPublicId}`;
        }
      } catch {
        // Fall back to storing the data URL directly so admin upload is never blocked
      }
    }

    const report = await MedicalReportModel.create({
      reportNumber,
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      customerId: booking.customerId,
      laboratoryId: booking.laboratoryId,
      laboratoryName: booking.laboratoryName || 'Pathline Diagnostics',
      testName:
        body.testName ||
        booking.packageSnapshot?.name?.trim() ||
        (Array.isArray(booking.testsSummary) && booking.testsSummary.length > 0
          ? booking.testsSummary.slice(0, 3).join(', ')
          : 'Diagnostic Report'),
      patientReference:
        body.patientName ||
        booking.patientName ||
        body.customerId ||
        String(booking.customerId ?? booking.bookingNumber),
      status: 'PUBLISHED',
      version,
      storageKey: storedKey,
      encryptedPayload: storedPayload,
      originalFileName: body.fileName,
      mimeType: detectedMime,
      sizeBytes,
      publishedAt: new Date(),
    });

    if (!['COMPLETED', 'CANCELLED'].includes(booking.status)) {
      const fromStatus = booking.status;
      booking.status = 'COMPLETED';
      booking.statusHistory.push({
        from: fromStatus,
        to: 'COMPLETED',
        actorId: req.principal?.userId ?? 'admin',
        actorRole: 'ADMIN',
        reason: `Report ${reportNumber} uploaded and published by admin${body.note ? ` — ${body.note}` : ''}`,
        timestamp: new Date(),
      });
      await booking.save();
    }

    await recordAuditLog(req, {
      action: 'ADMIN_REPORT_UPLOADED',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `Uploaded & published report ${reportNumber} (v${version}) for booking ${booking.bookingNumber}`,
    });

    // Trigger REPORT_DELIVERY SMS to customer (non-blocking if provider rejects)
    await NotificationEventHandler.onReportDelivered({
      bookingId: booking._id,
      reportId: report._id,
    }).catch(() => undefined);

    emitSyncEvent('booking:updated', {
      bookingNumber: booking.bookingNumber,
      status: booking.status,
    });

    sendSuccess(
      req,
      res,
      {
        _id: report._id,
        reportNumber: report.reportNumber,
        bookingNumber: report.bookingNumber,
        patientReference: report.patientReference,
        testName: report.testName,
        version: report.version,
        status: report.status,
        originalFileName: report.originalFileName,
        mimeType: report.mimeType,
        sizeBytes: report.sizeBytes,
        publishedAt: report.publishedAt,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/reports/:id', requirePermission('reports.metadata.read'), async (req, res, next) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid report ID.', 400, 'INVALID_ID');
    }
    const body = z
      .object({
        testName: z.string().trim().min(1).max(240).optional(),
        patientReference: z.string().trim().min(1).max(120).optional(),
        status: z.enum(['PUBLISHED', 'CORRECTED', 'WITHDRAWN', 'APPROVED']).optional(),
        fileName: z.string().trim().min(1).max(180).optional(),
        mimeType: z
          .enum(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'])
          .optional(),
        fileDataUrl: z
          .string()
          .min(40)
          .max(12_000_000)
          .refine(
            (val) =>
              /^data:(application\/pdf|image\/(png|jpeg|jpg|webp));base64,/i.test(val),
            { message: 'File must be a valid PDF, PNG, JPEG, or WebP document.' },
          )
          .optional(),
      })
      .parse(req.body);

    const existing = await MedicalReportModel.findById(id);
    if (!existing) throw new AppError('Report not found.', 404, 'NOT_FOUND');

    const booking = await BookingModel.findOne({ bookingNumber: existing.bookingNumber }).lean();
    if (booking && !isResourceInRegion(req.principal, booking)) {
      throw new AppError('Report is outside your authorized territory.', 403, 'FORBIDDEN_REGION');
    }

    if (body.testName) existing.testName = body.testName;
    if (body.patientReference) existing.patientReference = body.patientReference;
    if (body.status) existing.status = body.status;

    if (body.fileDataUrl) {
      const detectedMime =
        body.mimeType ||
        body.fileDataUrl.match(/^data:([^;]+);base64,/i)?.[1]?.toLowerCase() ||
        'application/pdf';
      let storedPayload = body.fileDataUrl;
      let storedKey = existing.storageKey;
      if (isCloudinaryConfigured()) {
        try {
          const uploaded = await uploadDataUrlToCloudinary({
            dataUrl: body.fileDataUrl,
            visibility: 'public',
            category: 'reports',
            isPdf: detectedMime === 'application/pdf',
            preserveLossless: true,
          });
          if (uploaded.secureUrl) {
            storedPayload = uploaded.secureUrl;
            storedKey = `cloudinary:${uploaded.cloudinaryPublicId}`;
          }
        } catch {
          // Keep data URL fallback
        }
      }
      const base64Part = body.fileDataUrl.split(',')[1] ?? '';
      existing.encryptedPayload = storedPayload;
      existing.storageKey = storedKey;
      existing.originalFileName = body.fileName || existing.originalFileName;
      existing.mimeType = detectedMime;
      existing.sizeBytes = Math.round((base64Part.length * 3) / 4);
      existing.version = (existing.version ?? 1) + 1;
    }

    await existing.save();
    await recordAuditLog(req, {
      action: 'ADMIN_REPORT_UPDATED',
      resourceType: 'MedicalReport',
      resourceId: String(existing._id),
      summary: `Updated report ${existing.reportNumber} (${existing.bookingNumber})`,
    });
    sendSuccess(req, res, {
      _id: existing._id,
      reportNumber: existing.reportNumber,
      bookingNumber: existing.bookingNumber,
      patientReference: existing.patientReference,
      testName: existing.testName,
      version: existing.version,
      status: existing.status,
      originalFileName: existing.originalFileName,
      mimeType: existing.mimeType,
      sizeBytes: existing.sizeBytes,
      publishedAt: existing.publishedAt,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/reports/:id', requirePermission('reports.metadata.read'), async (req, res, next) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid report ID.', 400, 'INVALID_ID');
    }
    const existing = await MedicalReportModel.findById(id).lean();
    if (!existing) throw new AppError('Report not found.', 404, 'NOT_FOUND');

    const booking = await BookingModel.findOne({ bookingNumber: existing.bookingNumber }).lean();
    if (booking && !isResourceInRegion(req.principal, booking)) {
      throw new AppError('Report is outside your authorized territory.', 403, 'FORBIDDEN_REGION');
    }

    await MedicalReportModel.deleteOne({ _id: existing._id });
    await recordAuditLog(req, {
      action: 'ADMIN_REPORT_DELETED',
      resourceType: 'MedicalReport',
      resourceId: String(existing._id),
      summary: `Deleted report ${existing.reportNumber} (${existing.bookingNumber})`,
    });
    sendSuccess(req, res, { deleted: true, id: String(existing._id) });
  } catch (err) {
    next(err);
  }
});

// Operational report metadata ONLY (storageKey and encryptedPayload excluded by schema select:false)
adminRouter.get('/reports', requirePermission('reports.metadata.read'), async (req, res, next) => {
  try {
    const bookingFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), {
      entityKind: 'BOOKING',
    });
    const scopedBookings = await BookingModel.find(bookingFilter)
      .select('bookingNumber packageId packageSnapshot.name')
      .lean();
    const scopedBookingNumbers = scopedBookings.map((b) => b.bookingNumber);
    const missingPkgIds = Array.from(
      new Set(
        scopedBookings
          .filter((b) => !b.packageSnapshot?.name?.trim() && b.packageId)
          .map((b) => String(b.packageId)),
      ),
    );
    const pkgById = new Map<string, string>();
    if (missingPkgIds.length > 0) {
      const objIds = missingPkgIds.filter((id) => mongoose.isValidObjectId(id));
      const pkgs = await HealthPackageModel.find({
        $or: [
          ...(objIds.length ? [{ _id: { $in: objIds } }] : []),
          { slug: { $in: missingPkgIds } },
        ],
      })
        .select('_id slug name')
        .lean();
      for (const p of pkgs) {
        pkgById.set(String(p._id), p.name);
        if (p.slug) pkgById.set(p.slug, p.name);
      }
    }
    const pkgNameByBooking = new Map<string, string>();
    for (const b of scopedBookings) {
      const pkgName =
        b.packageSnapshot?.name?.trim() ||
        (b.packageId ? pkgById.get(String(b.packageId)) : undefined);
      if (pkgName) pkgNameByBooking.set(b.bookingNumber, pkgName);
    }
    const reports = await MedicalReportModel.find({ bookingNumber: { $in: scopedBookingNumbers } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(
      req,
      res,
      reports.map((r) => {
        const pkgName = pkgNameByBooking.get(r.bookingNumber);
        return pkgName ? { ...r, testName: pkgName } : r;
      }),
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.use(adminCatalogUpgradeRouter);

adminRouter.get('/catalogue/tests', requirePermission('catalogue.read'), async (req, res, next) => {
  try {
    const query = req.query.composition === 'true' ? { ...publicCatalogueFilter, isActive: true } : {};
    let scope: Awaited<ReturnType<typeof network>> | null = null;
    try {
      scope = await network(req);
    } catch (scopeErr) {
      if (!(scopeErr instanceof AppError && scopeErr.code === 'STATE_SCOPE')) {
        throw scopeErr;
      }
    }
    const allTests = await TestModel.find(query).sort({ createdAt: -1 }).lean();
    if (!scope) {
      sendSuccess(
        req,
        res,
        allTests.map((t) => ({
          ...t,
          eligibleFranchiseCount: 0,
          inheritedPinCount: t.coveredPincodes?.length ?? 0,
        })),
      );
      return;
    }
    const tests = allTests.filter(scope.visible);
    const coverage = await scope.counters(tests);
    sendSuccess(req, res, tests.map((t) => ({ ...t, ...coverage(t) })));
  } catch (err) {
    next(err);
  }
});

const testParameterSchema = z.object({
  clinicalParameterId:z.string().refine(mongoose.isValidObjectId).optional(),
  parameterCode: z.string().optional(),
  name: z.string().trim().min(1).max(200),
  abbreviation: z.string().optional(),
  description: z.string().optional(),
  unit: z.string().optional(),
  specimenType: z.string().optional(),
  methodology: z.string().optional(),
  referenceRangeNote: z.string().optional(),
  interpretationNotes: z.string().optional(),
  displayOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

const testParameterGroupSchema = z.object({
  groupId: z.string().min(1),
  title: z.string().min(1),
  sampleType: z.string().optional(),
  displayOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
  parameters: z.array(testParameterSchema).default([]),
});

const testFaqSchema = z.object({
  question: z.string().min(2),
  answer: z.string().min(2),
  displayOrder: z.coerce.number().int().default(0),
  reviewStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'REVIEWED']).default('REVIEWED'),
  isActive: z.boolean().default(true),
});

const testReferenceSchema = z.object({
  sourceName: z.string().min(2),
  sourceUrl: z.string().url(),
  sourceType: z.string().default('CLINICAL_REFERENCE'),
  verificationStatus: z.enum(['VERIFIED', 'MISMATCHED', 'INACCESSIBLE', 'PENDING']).default('PENDING'),
  reviewNotes: z.string().optional(),
});

const createTestSchema = z.object({
  code: z.string().trim().min(2),
  name: z.string().trim().min(2),
  shortName: z.string().optional(),
  aliases: z.array(z.string()).default([]),
  categorySlug: z.string().min(2),
  categorySlugs: z.array(z.string()).optional(),
  testType: z.enum(['INDIVIDUAL', 'PANEL', 'COMBINED_PANEL']).default('INDIVIDUAL'),
  shortDescription: z.string().optional(),
  aboutTest: z.string().optional(),
  clinicalPurpose: z.string().optional(),
  indications: z.array(z.string()).optional(),
  whatItMeasures: z.string().optional(),
  sampleType: z.string().trim().min(2),
  parameterCount: z.coerce.number().int().min(1),
  fastingRequired: z.boolean().default(false),
  fastingHours: z.coerce.number().int().min(1).optional(),
  preparation: z.string().default(''),
  generalResultInformation: z.string().optional(),
  limitations: z.string().optional(),
  reportTurnaroundHours: z.coerce.number().int().min(1),
  homeCollectionAvailable: z.boolean().default(true),
  labVisitAvailable: z.boolean().default(true),
  mrpPaise: z.coerce.number().int().min(100),
  pricePaise: z.coerce.number().int().min(100),
  b2bCostPaise: z.coerce.number().int().min(0).optional(),
  specialDiscountPercent: z.coerce.number().min(0).max(100).optional(),
  diagnosticBrand: z.string().trim().min(1,'Diagnostic brand is required').max(160),
  categoryId:z.string().refine(mongoose.isValidObjectId).optional(),
  performingLaboratoryIds: z.array(z.string().refine(mongoose.isValidObjectId)).optional(),
  isRecommended: z.boolean().optional(),
  coveredPincodes: z.array(z.string()).optional(),
  laboratoryName: z.string().min(2).default('PATHLINE Diagnostics'),
  isActive: z.boolean().optional(),
  contentReviewStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'REVIEWED']).default('REVIEWED'),
  parameters: z.array(testParameterSchema).refine(rows=>new Set(rows.map(r=>r.name.trim().replace(/\s+/g,' ').toLowerCase())).size===rows.length,'Duplicate clinical parameter').optional(),
  parameterGroups: z.array(testParameterGroupSchema).optional(),
  faqs: z.array(testFaqSchema).optional(),
  referenceSources: z.array(testReferenceSchema).optional(),
});

async function recalculatePackagesContainingTest(testId: mongoose.Types.ObjectId) {
  const affected = await HealthPackageModel.find({
    $or: [{ includedTestIds: testId }, { 'includedTestsConfig.testId': testId }],
  });
  for (const pkg of affected) {
    const queryIds = pkg.includedTestsConfig?.length
      ? pkg.includedTestsConfig.filter((c) => c.isActive).map((c) => c.testId)
      : pkg.includedTestIds;
    const tests = queryIds.length
      ? await TestModel.find({ _id: { $in: queryIds }, isActive: true }).lean()
      : [];
    const comp = computePackageComposition(pkg, tests);
    pkg.testCount = comp.testCount;
    pkg.parameterCount = comp.uniqueParameterCount || Math.max(1, pkg.parameterCount);
    pkg.includedTestNames = comp.includedTests.map((t) => t.name);
    if (comp.sampleTypes.length > 0) pkg.sampleTypes = comp.sampleTypes;
    pkg.configurationVersion = (pkg.configurationVersion ?? 1) + 1;
    await pkg.save();
  }
}

async function syncCategoryMappingsForTest(
  testId: mongoose.Types.ObjectId,
  categorySlugs: string[],
) {
  const uniqueSlugs = Array.from(new Set(categorySlugs.map((s) => s.trim().toLowerCase()).filter(Boolean)));
  const cats = await HealthCategoryModel.find({ slug: { $in: uniqueSlugs } }).lean();
  const catIds = cats.map((c) => c._id);
  await DiseaseCategoryTestMapModel.updateMany(
    { testId, categoryId: { $nin: catIds } },
    { $set: { isActive: false } },
  );
  for (const cat of cats) {
    await DiseaseCategoryTestMapModel.updateOne(
      { categoryId: cat._id, testId },
      {
        $set: {
          categorySlug: cat.slug,
          isActive: true,
        },
        $setOnInsert: { displayOrder: 99 },
      },
      { upsert: true },
    );
  }
}

adminRouter.post(
  '/catalogue/tests',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = createTestSchema.parse(req.body);
      await checkParameterIds(body.parameters);
      if(body.b2bCostPaise!==undefined&&!hasPermission(req,'finance.view'))throw new AppError('Finance permission required',403,'FORBIDDEN');
      const ownership=await validateListing(req,body);
      if (body.mrpPaise > 0 && body.pricePaise > body.mrpPaise) {
        throw new AppError('Selling price cannot exceed declared MRP.', 400, 'INVALID_PRICING');
      }
      const code = body.code.trim().toUpperCase();
      if (await TestModel.exists({ code })) {
        throw new AppError(`Test code "${code}" already exists.`, 409, 'DUPLICATE_TEST_CODE');
      }
      if (!(await HealthCategoryModel.exists({ slug: body.categorySlug }))) {
        throw new AppError(`Category "${body.categorySlug}" was not found.`, 400, 'INVALID_CATEGORY');
      }
      const slugBase = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const slug = (await TestModel.exists({ slug: slugBase }))
        ? `${slugBase}-${Date.now().toString().slice(-4)}`
        : slugBase;
      const categorySlugs = body.categorySlugs?.length
        ? body.categorySlugs
        : [body.categorySlug];
      const activeParamCount =
        body.parameterGroups?.length
          ? body.parameterGroups
              .filter((g) => g.isActive)
              .reduce((sum, g) => sum + g.parameters.filter((p) => p.isActive).length, 0)
          : body.parameters?.length
            ? body.parameters.filter((p) => p.isActive).length
            : body.parameterCount;
      const created = await TestModel.create({
        ...body,
        code,
        prePromoPricePaise:body.pricePaise,
        pricePaise:Math.round(body.pricePaise*(100-(body.specialDiscountPercent??0))/100),
        ...ownership,
        performingLaboratoryIds: (body.performingLaboratoryIds ?? []).map(
          (id) => new mongoose.Types.ObjectId(id),
        ),
        shortDescription: body.shortDescription ? sanitizeCatalogHtml(body.shortDescription) : '',
        aboutTest: body.aboutTest ? sanitizeCatalogHtml(body.aboutTest) : '',
        categorySlugs,
        parameterCount: Math.max(1, activeParamCount || body.parameterCount),
        slug,
        businessModel: 'FRANCHISE',
        isStandaloneBookable: true,
        clinicalReviewed: body.contentReviewStatus === 'REVIEWED',
        isActive: body.isActive ?? true,
      });
      if (body.parameters?.length) {
        await upsertClinicalParametersBatch(
          body.parameters.map((p) => ({
            name: p.name,
            abbreviation: p.abbreviation,
            specimenType: p.specimenType || body.sampleType,
            unit: p.unit,
            referenceRangeNote: p.referenceRangeNote,
            description: p.description,
          })),
        );
      }
      await syncCategoryMappingsForTest(created._id, categorySlugs);
      await recordAuditLog(req, {
        action: 'CREATE_TEST',
        resourceType: 'Test',
        resourceId: String(created._id),
        summary: `Created test ${created.code} (${created.name})`,
      });
      emitSyncEvent('catalog:updated', { type: 'test', code: created.code });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

const updateTestSchema = createTestSchema.partial().extend({
  isActive: z.boolean().optional(),
  showDoctorSection: z.boolean().optional(),
});

adminRouter.patch(
  '/catalogue/tests/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = updateTestSchema.parse(req.body);
      await checkParameterIds(body.parameters);
      const existing = await TestModel.findById(req.params.id);
      if (!existing) throw new AppError('Test not found', 404, 'NOT_FOUND');

      if(body.b2bCostPaise!==undefined&&!hasPermission(req,'finance.view'))throw new AppError('Finance permission required',403,'FORBIDDEN');
      Object.assign(existing,await validateListing(req,{...existing.toObject(),...body,categoryId:body.categoryId,
        ...('includedTestIds' in body && body.includedTestIds!==undefined ? {includedTestsConfig:[]} : {})}));
      const nextMrp = body.mrpPaise ?? existing.mrpPaise;
      const nextPrice = body.pricePaise ?? existing.prePromoPricePaise ?? existing.pricePaise;
      if (nextMrp > 0 && nextPrice > nextMrp) {
        throw new AppError('Selling price cannot exceed declared MRP.', 400, 'INVALID_PRICING');
      }

      if (body.code !== undefined) {
        const nextCode = body.code.trim().toUpperCase();
        if (nextCode !== existing.code && (await TestModel.exists({ code: nextCode, _id: { $ne: existing._id } }))) {
          throw new AppError(`Test code "${nextCode}" already exists.`, 409, 'DUPLICATE_TEST_CODE');
        }
        existing.code = nextCode;
      }

      if (body.name !== undefined) existing.name = body.name;
      if (body.shortName !== undefined) existing.shortName = body.shortName;
      if (body.aliases !== undefined) existing.aliases = body.aliases;
      if(body.categorySlug!==undefined&&body.categorySlug!==existing.categorySlug){
        existing.categorySlugs=[body.categorySlug,...(existing.categorySlugs??[]).filter(slug=>slug!==existing.categorySlug&&slug!==body.categorySlug)]
        existing.categorySlug=body.categorySlug
      }
      if (body.categorySlugs !== undefined) existing.categorySlugs = body.categorySlugs;
      if (body.testType !== undefined) existing.testType = body.testType;
      if (body.shortDescription !== undefined) existing.shortDescription = sanitizeCatalogHtml(body.shortDescription);
      if (body.aboutTest !== undefined) existing.aboutTest = sanitizeCatalogHtml(body.aboutTest);
      if (body.clinicalPurpose !== undefined) existing.clinicalPurpose = body.clinicalPurpose;
      if (body.indications !== undefined) existing.indications = body.indications;
      if (body.whatItMeasures !== undefined) existing.whatItMeasures = body.whatItMeasures;
      if (body.sampleType !== undefined) existing.sampleType = body.sampleType;
      if (body.fastingRequired !== undefined) existing.fastingRequired = body.fastingRequired;
      if (body.fastingHours !== undefined) existing.fastingHours = body.fastingHours;
      if (body.preparation !== undefined) existing.preparation = body.preparation;
      if (body.generalResultInformation !== undefined)
        existing.generalResultInformation = body.generalResultInformation;
      if (body.limitations !== undefined) existing.limitations = body.limitations;
      if (body.reportTurnaroundHours !== undefined)
        existing.reportTurnaroundHours = body.reportTurnaroundHours;
      if (body.homeCollectionAvailable !== undefined)
        existing.homeCollectionAvailable = body.homeCollectionAvailable;
      if (body.labVisitAvailable !== undefined) existing.labVisitAvailable = body.labVisitAvailable;
      if (body.mrpPaise !== undefined) existing.mrpPaise = body.mrpPaise;
      if(body.pricePaise!==undefined||body.specialDiscountPercent!==undefined){
        existing.prePromoPricePaise=nextPrice
        existing.pricePaise=Math.round(nextPrice*(100-(body.specialDiscountPercent??existing.specialDiscountPercent??0))/100)
      }
      if (body.b2bCostPaise !== undefined) existing.b2bCostPaise = body.b2bCostPaise;
      if (body.specialDiscountPercent !== undefined) existing.specialDiscountPercent = body.specialDiscountPercent;
      if (body.diagnosticBrand !== undefined) existing.diagnosticBrand = body.diagnosticBrand;
      if (body.performingLaboratoryIds !== undefined) {
        existing.performingLaboratoryIds = body.performingLaboratoryIds.map(
          (id) => new mongoose.Types.ObjectId(id),
        );
      }
      if (body.isRecommended !== undefined) existing.isRecommended = body.isRecommended;
      if (body.coveredPincodes !== undefined) existing.coveredPincodes = body.coveredPincodes;
      if (body.laboratoryName !== undefined) existing.laboratoryName = body.laboratoryName;
      if (body.parameters !== undefined) {
        existing.parameters = body.parameters;
        existing.configurationVersion = (existing.configurationVersion ?? 1) + 1;
        await upsertClinicalParametersBatch(
          body.parameters.map((p) => ({
            name: p.name,
            abbreviation: p.abbreviation,
            specimenType: p.specimenType || existing.sampleType,
            unit: p.unit,
            referenceRangeNote: p.referenceRangeNote,
            description: p.description,
          })),
        );
      }
      if (body.parameterGroups !== undefined) {
        existing.parameterGroups = body.parameterGroups;
        existing.configurationVersion = (existing.configurationVersion ?? 1) + 1;
      }
      if (body.faqs !== undefined) existing.faqs = body.faqs;
      if (body.referenceSources !== undefined) {
        existing.referenceSources = body.referenceSources.map((src) => ({
          ...src,
          lastVerifiedAt: new Date(),
        }));
      }
      if (body.contentReviewStatus !== undefined) {
        existing.contentReviewStatus = body.contentReviewStatus;
        existing.clinicalReviewed = body.contentReviewStatus === 'REVIEWED';
        if (body.contentReviewStatus === 'REVIEWED') {
          existing.reviewedBy = String(req.principal?.fullName ?? req.principal?.userId ?? 'Admin');
          existing.reviewedAt = new Date();
        }
      }
      if (body.isActive !== undefined) existing.isActive = body.isActive;
      if (body.showDoctorSection !== undefined) existing.showDoctorSection = body.showDoctorSection;

      const calcCount = existing.parameterGroups?.some((g) => g.isActive && g.parameters.some((p) => p.isActive))
        ? existing.parameterGroups
            .filter((g) => g.isActive)
            .reduce((sum, g) => sum + g.parameters.filter((p) => p.isActive).length, 0)
        : existing.parameters?.some((p) => p.isActive)
          ? existing.parameters.filter((p) => p.isActive).length
          : body.parameterCount ?? existing.parameterCount;
      existing.parameterCount = Math.max(1, calcCount);

      await existing.save();
      await recalculatePackagesContainingTest(existing._id);

      if (body.categorySlug !== undefined || body.categorySlugs !== undefined) {
        const mergedSlugs = Array.from(
          new Set([existing.categorySlug, ...(existing.categorySlugs ?? [])].filter(Boolean)),
        );
        await syncCategoryMappingsForTest(existing._id, mergedSlugs);
      }

      await recordAuditLog(req, {
        action: 'UPDATE_TEST',
        resourceType: 'Test',
        resourceId: String(existing._id),
        summary: `Updated test ${existing.code} (${existing.name})`,
      });
      emitSyncEvent('catalog:updated', { type: 'test', code: existing.code });
      sendSuccess(req, res, existing);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/catalogue/categories/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2).optional(),
          shortDescription: z.string().optional(),
          description: z.string().optional(),
          illustrationKey: z.string().optional(),
          displayOrder: z.coerce.number().int().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      if (body.name) {
        const dupName = await HealthCategoryModel.exists({
          _id: { $ne: req.params.id },
          name: new RegExp(`^${body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        });
        if (dupName) {
          throw new AppError(`Category "${body.name}" already exists.`, 409, 'DUPLICATE_CATEGORY');
        }
      }

      const updated = await HealthCategoryModel.findByIdAndUpdate(
        req.params.id,
        { $set: body },
        { new: true },
      );
      if (!updated) throw new AppError('Category not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'UPDATE_CATEGORY',
        resourceType: 'HealthCategory',
        resourceId: String(updated._id),
        summary: `Updated category ${updated.name}`,
      });
      emitSyncEvent('catalog:updated', { type: 'category', slug: updated.slug });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/catalogue/categories',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2),
          slug: z.string().trim().min(2).optional(),
          categoryType: z
            .enum(['DISEASE', 'HEALTH_CONCERN', 'ORGAN', 'LIFE_STAGE'])
            .default('DISEASE'),
          shortDescription: z.string().optional(),
          description: z.string().default(''),
          illustrationKey: z.string().default('default'),
          displayOrder: z.coerce.number().int().default(0),
          isActive: z.boolean().default(true),
        })
        .parse(req.body);

      const dupName = await HealthCategoryModel.exists({
        name: new RegExp(`^${body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (dupName) {
        throw new AppError(`Category "${body.name}" already exists.`, 409, 'DUPLICATE_CATEGORY');
      }

      const slugBase =
        body.slug ??
        body.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugBase))throw new AppError('Invalid category slug',400,'INVALID_SLUG')
      let slug=slugBase
      for(let i=2;await HealthCategoryModel.exists({slug});i++){
        if(body.slug)throw new AppError('Category slug already exists',409,'DUPLICATE_SLUG')
        slug=slugBase+'-'+i
      }

      const created = await HealthCategoryModel.create({ ...body, slug });
      await recordAuditLog(req, {
        action: 'CREATE_CATEGORY',
        resourceType: 'HealthCategory',
        resourceId: String(created._id),
        summary: `Created category ${created.name} (${created.categoryType})`,
      });
      emitSyncEvent('catalog:updated', { type: 'category', slug: created.slug });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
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

adminRouter.get(
  '/catalogue/packages',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      let scope: Awaited<ReturnType<typeof network>> | null = null;
      try {
        scope = await network(req);
      } catch (scopeErr) {
        if (!(scopeErr instanceof AppError && scopeErr.code === 'STATE_SCOPE')) {
          throw scopeErr;
        }
      }
      const allPackages = await HealthPackageModel.find()
        .select(hasPermission(req, 'finance.view') ? '+b2bCostPaise' : '')
        .sort({ displayOrder: 1, createdAt: -1 })
        .lean();
      if (!scope) {
        sendSuccess(
          req,
          res,
          allPackages.map((p) => ({
            ...p,
            eligibleFranchiseCount: 0,
            inheritedPinCount: p.coveredPincodes?.length ?? 0,
          })),
        );
        return;
      }
      const packages = allPackages.filter(scope.visible);
      const coverage = await scope.counters(packages);
      sendSuccess(req, res, packages.map((p) => ({ ...p, ...coverage(p) })));
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/catalogue/packages/:id',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const pkg = await HealthPackageModel.findById(req.params.id).select(hasPermission(req,'finance.view')?'+b2bCostPaise':'').lean();
      if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
      const queryIds = pkg.includedTestsConfig?.length
        ? pkg.includedTestsConfig.filter((c) => c.isActive).map((c) => c.testId)
        : pkg.includedTestIds;
      const tests = queryIds.length
        ? await TestModel.find({ _id: { $in: queryIds } }).lean()
        : [];
      const composition = computePackageComposition(pkg, tests);
      sendSuccess(req, res, {
        ...pkg,
        calculatedComposition: composition,
      });
    } catch (err) {
      next(err);
    }
  },
);

const packageContentBlockSchema = z.object({
  blockId: z.string().min(1),
  sectionKey: z.string().min(1),
  heading: z.string().min(1),
  contentType: z
    .enum(['PARAGRAPH', 'RICH_TEXT', 'NUMBERED_LIST', 'BULLET_LIST', 'TABLE', 'INFO_NOTE', 'WARNING_NOTE'])
    .default('PARAGRAPH'),
  content: z.string().default(''),
  listItems: z.array(z.string()).default([]),
  tableRows: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .default([]),
  displayOrder: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
  reviewStatus: z
    .enum(['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'])
    .default('PENDING_REVIEW'),
  version: z.coerce.number().int().default(1),
});

const packageFaqSchema = z.object({
  faqId: z.string().min(1),
  question: z.string().min(2),
  answer: z.string().min(2),
  displayOrder: z.coerce.number().int().default(0),
  reviewStatus: z
    .enum(['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'])
    .default('PENDING_REVIEW'),
  isActive: z.boolean().default(true),
});

const packageLocationOfferingSchema = z.object({
  city: z.string().min(1),
  state: z.string().optional(),
  laboratoryId: z.string().optional(),
  laboratoryName: z.string().optional(),
  sellingPricePaise: z.coerce.number().int().min(100),
  originalPricePaise: z.coerce.number().int().min(100).optional(),
  collectionChargesPaise: z.coerce.number().int().min(0).default(0),
  homeCollectionAvailable: z.boolean().default(true),
  labVisitAvailable: z.boolean().default(true),
  reportTurnaroundHours: z.coerce.number().int().min(1).optional(),
  fastingRequired: z.boolean().optional(),
  fastingHours: z.coerce.number().int().min(1).optional(),
  preparation: z.string().optional(),
  availabilityStatus: z.enum(['AVAILABLE', 'UNAVAILABLE']).default('AVAILABLE'),
  isActive: z.boolean().default(true),
});

const packageReferenceRangeSchema = z.object({
  parameterName: z.string().min(1),
  unit: z.string().optional(),
  lowerLimit: z.string().optional(),
  upperLimit: z.string().optional(),
  comparator: z.string().optional(),
  qualitativeReference: z.string().optional(),
  ageRange: z.string().optional(),
  applicableSex: z.string().optional(),
  physiologicalContext: z.string().optional(),
  methodology: z.string().optional(),
  approvalStatus: z.enum(['PENDING', 'APPROVED']).default('PENDING'),
});

const upsertPackageSchema = z.object({
  packageCode: z.string().trim().min(2).toUpperCase().optional(),
  name: z.string().trim().min(2),
  slug: z.string().min(2).optional(),
  shortName: z.string().optional(),
  aliases: z.array(z.string()).default([]),
  categorySlug: z.string().trim().min(2),
  businessModel: z.enum(['COLLABORATION', 'FRANCHISE']).default('FRANCHISE'),
  diagnosticBrand: z.string().trim().min(1,'Diagnostic brand is required').max(160),
  categoryId:z.string().refine(mongoose.isValidObjectId).optional(),
  performingLaboratoryIds: z.array(z.string().refine(mongoose.isValidObjectId)).optional(),
  laboratoryName: z.string().min(2).default('PATHLINE Diagnostics'),
  mrpPaise: z.coerce.number().int().min(100).max(900000000000),
  pricePaise: z.coerce.number().int().min(100).max(900000000000),
  specialDiscountPercent:z.number().min(0).max(100).refine(n=>Math.abs(n*100-Math.round(n*100))<1e-8).optional(),
  b2bCostPaise: z.coerce.number().int().min(0).optional(),
  isRecommended: z.boolean().optional(),
  coveredPincodes: z.array(z.string()).optional(),
  twoMemberPricePaise: z.coerce.number().int().min(100).optional(),
  collectionChargesPaise: z.coerce.number().int().min(0).default(0),
  fastingRequired: z.boolean().default(false),
  fastingHours: z.coerce.number().int().min(1).optional(),
  preparation: z.string().default('No special preparation details provided.'),
  recommendedPatientGroup: z.string().optional(),
  recommendedAudiences: z.array(z.string()).default(['Everyone']),
  displayCategories: z.array(z.string()).default([]),
  sexApplicability: z.enum(['ALL', 'MALE', 'FEMALE']).default('ALL'),
  clinicalEligibilityNotes: z.string().optional(),
  contraindications: z.string().optional(),
  maxMembers: z.coerce.number().int().min(1).max(4).default(4),
  memberPricingTiers: z
    .array(
      z.object({
        memberCount: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
        totalPricePaise: z.coerce.number().int().min(100),
        discountPercent: z.coerce.number().min(0).max(90).optional(),
      }),
    )
    .default([]),
  recommendationPriority: z.coerce.number().int().min(0).max(100).default(50),
  reportTurnaroundHours: z.coerce.number().int().min(1).default(24),
  homeCollection: z.boolean().default(true),
  labVisitAvailable: z.boolean().default(true),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  includedTestIds: z.array(z.string().refine(mongoose.isValidObjectId)).default([]),
  minimumAge: z.coerce.number().int().min(0).optional(),
  maximumAge: z.coerce.number().int().min(0).optional(),
  genderEligibility: z.string().optional(),
  featured: z.boolean().default(false),
  displayOrder: z.coerce.number().int().default(0),
  relatedPackageSlugs: z.array(z.string()).default([]),
  showDoctorSection: z.boolean().default(false),
  medicalContentBlocks: z.array(packageContentBlockSchema).default([]),
  faqs: z.array(packageFaqSchema).default([]),
  referenceRanges: z.array(packageReferenceRangeSchema).default([]),
  locationOfferings: z.array(packageLocationOfferingSchema).default([]),
  referenceSources: z.array(testReferenceSchema).default([]),
  seo: z
    .object({
      metaTitle: z.string().optional(),
      metaDescription: z.string().optional(),
      canonicalUrl: z.string().optional(),
      socialImage: z.string().optional(),
      indexable: z.boolean().default(true),
    })
    .optional(),
  publicationStatus: z
    .enum(['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'])
    .default('DRAFT'),
  medicalReviewStatus: z
    .enum(['NOT_REQUIRED', 'PENDING', 'CHANGES_REQUESTED', 'APPROVED'])
    .default('PENDING'),
  reviewNotes: z.string().optional(),
  isActive: z.boolean().default(true),
});

function hasPermission(req: { principal?: { permissions: string[] } }, perm: string): boolean {
  const perms = req.principal?.permissions ?? [];
  return perms.includes('*') || perms.includes(perm);
}

adminRouter.post(
  '/catalogue/packages',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = upsertPackageSchema.parse(req.body);
      if(!body.packageCode||body.businessModel!=='FRANCHISE')throw new AppError('Central package code required',400,'INVALID_PACKAGE')
      if(body.b2bCostPaise!==undefined&&!hasPermission(req,'finance.view'))throw new AppError('Finance permission required',403,'FORBIDDEN');
      const ownership=await validateListing(req,body);
      if (body.mrpPaise > 0 && body.pricePaise > body.mrpPaise) {
        throw new AppError('Bundle selling price cannot exceed official package MRP.', 400, 'INVALID_PRICING');
      }
      if (body.packageCode?.trim()) {
        const code = body.packageCode.trim().toUpperCase();
        if (await HealthPackageModel.exists({ packageCode: code })) {
          throw new AppError(`Package code "${code}" already exists.`, 409, 'DUPLICATE_PACKAGE_CODE');
        }
      }
      if (['PUBLISHED', 'APPROVED'].includes(body.publicationStatus) && !hasPermission(req, 'catalogue.publish')) {
        throw new AppError('Missing permission catalogue.publish to publish package directly.', 403, 'FORBIDDEN');
      }
      if(['APPROVED','PUBLISHED'].includes(body.publicationStatus)&&body.medicalReviewStatus!=='APPROVED')throw new AppError('Qualified medical approval required before publication',409,'MEDICAL_REVIEW_REQUIRED')
      if (body.medicalReviewStatus === 'APPROVED' && !hasPermission(req, 'medical.review')) {
        throw new AppError('Missing permission medical.review to approve medical content.', 403, 'FORBIDDEN');
      }

      const slugBase =
        body.slug ??
        body.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      const existingSlug = await HealthPackageModel.exists({ slug: slugBase });
      const slug = existingSlug ? `${slugBase}-${Date.now().toString().slice(-4)}` : slugBase;

      const objectIds = body.includedTestIds.map((id) => new mongoose.Types.ObjectId(id));
      const tests = objectIds.length
        ? await TestModel.find({ _id: { $in: objectIds }, isActive: true }).lean()
        : [];
      if(!objectIds.length||tests.length!==objectIds.length)throw new AppError('Select distinct active tests',400,'INVALID_COMPONENTS');
      const composition = computePackageComposition(
        {
          name: body.name,
          includedTestNames: [],
          includedTestIds: objectIds,
          includedTestsConfig: [],
        },
        tests,
      );

      const sanitizedBlocks = body.medicalContentBlocks.map((b) => ({
        ...b,
        content: sanitizeCatalogHtml(b.content),
      }));

      const created = await HealthPackageModel.create({
        ...body,
        prePromoPricePaise:body.pricePaise,
        pricePaise:packagePrice(body.pricePaise,body.specialDiscountPercent??0),
        ...ownership,
        performingLaboratoryIds: (body.performingLaboratoryIds ?? []).map(
          (id) => new mongoose.Types.ObjectId(id),
        ),
        description: body.description ? sanitizeCatalogHtml(body.description) : undefined,
        shortDescription: body.shortDescription ? sanitizeCatalogHtml(body.shortDescription) : undefined,
        slug,
        includedTestIds: objectIds,
        includedTestsConfig: objectIds.map((id, idx) => ({
          testId: id,
          displayOrder: idx + 1,
          isRequired: true,
          isActive: true,
          configurationVersion: 1,
        })),
        includedTestNames: composition.includedTests.map((t) => t.name),
        testCount: composition.testCount,
        parameterCount: Math.max(1, composition.uniqueParameterCount),
        sampleTypes: composition.sampleTypes,
        medicalContentBlocks: sanitizedBlocks,
        seo: body.seo ?? { indexable: true },
      });

      await recordAuditLog(req, {
        action: 'CREATE_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(created._id),
        summary: `Created package ${created.name} (${created.publicationStatus}, ${created.testCount} tests, ${created.parameterCount} parameters)`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: created.slug });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/catalogue/packages/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = upsertPackageSchema.partial().parse(req.body);
      const existing = await HealthPackageModel.findById(req.params.id);
      if (!existing) throw new AppError('Package not found', 404, 'NOT_FOUND');

      if (
        body.publicationStatus &&
        ['PUBLISHED', 'APPROVED'].includes(body.publicationStatus) &&
        !hasPermission(req, 'catalogue.publish')
      ) {
        throw new AppError('Missing permission catalogue.publish to publish package.', 403, 'FORBIDDEN');
      }
      if (body.medicalReviewStatus === 'APPROVED' && !hasPermission(req, 'medical.review')) {
        throw new AppError('Missing permission medical.review to approve medical review status.', 403, 'FORBIDDEN');
      }

      const prevPrice = existing.pricePaise;
      const prevVersion = existing.configurationVersion ?? 1;
      if(body.b2bCostPaise!==undefined&&!hasPermission(req,'finance.view'))throw new AppError('Finance permission required',403,'FORBIDDEN');
      Object.assign(existing,await validateListing(req,{...existing.toObject(),...body,categoryId:body.categoryId,
        ...('includedTestIds' in body && body.includedTestIds!==undefined ? {includedTestsConfig:[]} : {})}));
      if(body.packageCode&&await HealthPackageModel.exists({packageCode:body.packageCode,_id:{$ne:existing._id}}))throw new AppError('Package code already exists',409,'DUPLICATE_PACKAGE_CODE')
      const nextPkgMrp = body.mrpPaise ?? existing.mrpPaise;
      const nextPkgPrice = body.pricePaise ?? existing.prePromoPricePaise ?? existing.pricePaise;
      if (nextPkgMrp > 0 && nextPkgPrice > nextPkgMrp) {
        throw new AppError('Bundle selling price cannot exceed official package MRP.', 400, 'INVALID_PRICING');
      }

      if(body.businessModel&&body.businessModel!=='FRANCHISE')throw new AppError('Only central packages are supported',400,'INVALID_PACKAGE')
      if (body.packageCode !== undefined) existing.packageCode = body.packageCode;
      if (body.name !== undefined) existing.name = body.name;
      if (body.slug !== undefined) existing.slug = body.slug.toLowerCase();
      if (body.shortName !== undefined) existing.shortName = body.shortName;
      if (body.aliases !== undefined) existing.aliases = body.aliases;
      if (body.categorySlug !== undefined) existing.categorySlug = body.categorySlug;
      if (body.businessModel !== undefined) existing.businessModel = body.businessModel;
      if (body.diagnosticBrand !== undefined) existing.diagnosticBrand = body.diagnosticBrand;
      if (body.performingLaboratoryIds !== undefined) {
        existing.performingLaboratoryIds = body.performingLaboratoryIds.map(
          (id) => new mongoose.Types.ObjectId(id),
        );
      }
      if (body.laboratoryName !== undefined) existing.laboratoryName = body.laboratoryName;
      if (body.mrpPaise !== undefined) existing.mrpPaise = body.mrpPaise;
      if(body.pricePaise!==undefined||body.specialDiscountPercent!==undefined){
        existing.prePromoPricePaise=nextPkgPrice;
        existing.specialDiscountPercent=body.specialDiscountPercent??existing.specialDiscountPercent??0;
        existing.pricePaise=packagePrice(nextPkgPrice,existing.specialDiscountPercent);
      }
      if (body.b2bCostPaise !== undefined) existing.b2bCostPaise = body.b2bCostPaise;
      if (body.isRecommended !== undefined) existing.isRecommended = body.isRecommended;
      if (body.coveredPincodes !== undefined) existing.coveredPincodes = body.coveredPincodes;
      if (body.twoMemberPricePaise !== undefined) existing.twoMemberPricePaise = body.twoMemberPricePaise;
      if (body.collectionChargesPaise !== undefined) existing.collectionChargesPaise = body.collectionChargesPaise;
      if (body.fastingRequired !== undefined) existing.fastingRequired = body.fastingRequired;
      if (body.fastingHours !== undefined) existing.fastingHours = body.fastingHours;
      if (body.preparation !== undefined) existing.preparation = body.preparation;
      if (body.recommendedPatientGroup !== undefined) existing.recommendedPatientGroup = body.recommendedPatientGroup;
      if (body.recommendedAudiences !== undefined) existing.recommendedAudiences = body.recommendedAudiences;
      if (body.displayCategories !== undefined) existing.displayCategories = body.displayCategories;
      if (body.sexApplicability !== undefined) existing.sexApplicability = body.sexApplicability;
      if (body.clinicalEligibilityNotes !== undefined) existing.clinicalEligibilityNotes = body.clinicalEligibilityNotes;
      if (body.contraindications !== undefined) existing.contraindications = body.contraindications;
      if (body.maxMembers !== undefined) existing.maxMembers = body.maxMembers;
      if (body.memberPricingTiers !== undefined) existing.memberPricingTiers = body.memberPricingTiers;
      if (body.recommendationPriority !== undefined) existing.recommendationPriority = body.recommendationPriority;
      if (body.reportTurnaroundHours !== undefined) existing.reportTurnaroundHours = body.reportTurnaroundHours;
      if (body.homeCollection !== undefined) existing.homeCollection = body.homeCollection;
      if (body.labVisitAvailable !== undefined) existing.labVisitAvailable = body.labVisitAvailable;
      if (body.shortDescription !== undefined) existing.shortDescription = sanitizeCatalogHtml(body.shortDescription);
      if (body.description !== undefined) existing.description = sanitizeCatalogHtml(body.description);
      if (body.minimumAge !== undefined) existing.minimumAge = body.minimumAge;
      if (body.maximumAge !== undefined) existing.maximumAge = body.maximumAge;
      if (body.genderEligibility !== undefined) existing.genderEligibility = body.genderEligibility;
      if (body.featured !== undefined) existing.featured = body.featured;
      if (body.displayOrder !== undefined) existing.displayOrder = body.displayOrder;
      if (body.relatedPackageSlugs !== undefined) existing.relatedPackageSlugs = body.relatedPackageSlugs;
      if (body.showDoctorSection !== undefined) existing.showDoctorSection = body.showDoctorSection;
      if (body.isActive !== undefined) existing.isActive = body.isActive;
      if (body.seo !== undefined) existing.seo = body.seo;
      if (body.reviewNotes !== undefined) existing.reviewNotes = body.reviewNotes;

      if (body.includedTestIds !== undefined && JSON.stringify(body.includedTestIds)!==JSON.stringify(existing.includedTestIds.map(String))) {
        const objectIds = body.includedTestIds.map((id) => new mongoose.Types.ObjectId(id));
        const tests = objectIds.length
          ? await TestModel.find({ _id: { $in: objectIds }, isActive: true }).lean()
          : [];
        if(!objectIds.length||tests.length!==objectIds.length)throw new AppError('Select distinct active tests',400,'INVALID_COMPONENTS');
      const composition = computePackageComposition(
          {
            name: existing.name,
            includedTestNames: [],
            includedTestIds: objectIds,
            includedTestsConfig: [],
          },
          tests,
        );
        existing.includedTestIds = objectIds;
        existing.includedTestsConfig = objectIds.map((id, idx) => ({
          testId: id,
          displayOrder: idx + 1,
          isRequired: true,
          isActive: true,
          configurationVersion: prevVersion + 1,
        }));
        existing.includedTestNames = composition.includedTests.map((t) => t.name);
        existing.testCount = composition.testCount;
        existing.parameterCount = Math.max(1, composition.uniqueParameterCount);
        if (composition.sampleTypes.length > 0) existing.sampleTypes = composition.sampleTypes;
        existing.configurationVersion = prevVersion + 1;
      }

      if (body.medicalContentBlocks !== undefined) {
        existing.medicalContentBlocks = body.medicalContentBlocks.map((b) => ({
          ...b,
          content: sanitizeCatalogHtml(b.content),
          reviewStatus:
            !hasPermission(req, 'medical.review') && ['APPROVED', 'PUBLISHED'].includes(b.reviewStatus)
              ? 'PENDING_REVIEW'
              : b.reviewStatus,
        }));
      }

      if (body.faqs !== undefined) {
        existing.faqs = body.faqs.map((f) => ({
          ...f,
          reviewStatus:
            !hasPermission(req, 'medical.review') && ['APPROVED', 'PUBLISHED'].includes(f.reviewStatus)
              ? 'PENDING_REVIEW'
              : f.reviewStatus,
        }));
      }

      if (body.referenceRanges !== undefined) {
        existing.referenceRanges = body.referenceRanges.map((r) => ({
          ...r,
          approvalStatus:
            !hasPermission(req, 'medical.review') ? 'PENDING' : r.approvalStatus,
        }));
      }

      if (body.locationOfferings !== undefined) {
        existing.locationOfferings = body.locationOfferings.map((o) => ({
          ...o,
          laboratoryId: o.laboratoryId ? new mongoose.Types.ObjectId(o.laboratoryId) : undefined,
        }));
      }

      if (body.referenceSources !== undefined) {
        existing.referenceSources = body.referenceSources.map((src) => ({
          ...src,
          lastVerifiedAt: new Date(),
        }));
      }

      if (body.medicalReviewStatus !== undefined) {
        existing.medicalReviewStatus = body.medicalReviewStatus;
        if (body.medicalReviewStatus === 'APPROVED') {
          existing.reviewedBy = req.principal?.fullName ?? req.principal?.email ?? 'Reviewer';
          existing.reviewedAt = new Date();
        }
      }

      if (body.publicationStatus !== undefined) {
        if (
          ['PUBLISHED', 'APPROVED'].includes(body.publicationStatus) &&
          ['PENDING', 'CHANGES_REQUESTED'].includes(existing.medicalReviewStatus)
        ) {
          throw new AppError(
            'Package requires qualified medical review approval before publication.',
            409,
            'MEDICAL_REVIEW_REQUIRED',
          );
        }
        existing.publicationStatus = body.publicationStatus;
      }

      await existing.save();

      await recordAuditLog(req, {
        action: 'UPDATE_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(existing._id),
        summary: `Updated package ${existing.name} (price: ${prevPrice} -> ${existing.pricePaise}, v${existing.configurationVersion}, status: ${existing.publicationStatus})`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: existing.slug });
      sendSuccess(req, res, existing);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/catalogue/packages/:id/medical-review',
  requirePermission('medical.review'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          medicalReviewStatus: z.enum(['APPROVED', 'CHANGES_REQUESTED', 'PENDING']),
          reviewNotes: z.string().optional(),
          approveBlocksAndFaqs: z.boolean().default(true),
        })
        .parse(req.body);
      const existing = await HealthPackageModel.findById(req.params.id);
      if (!existing) throw new AppError('Package not found', 404, 'NOT_FOUND');

      const reviewerName = req.principal?.fullName ?? req.principal?.email ?? 'Medical Reviewer';
      existing.medicalReviewStatus = body.medicalReviewStatus;
      existing.reviewedBy = reviewerName;
      existing.reviewedAt = new Date();
      if (body.reviewNotes !== undefined) existing.reviewNotes = body.reviewNotes;

      if (body.medicalReviewStatus === 'APPROVED' && body.approveBlocksAndFaqs) {
        existing.medicalContentBlocks = (existing.medicalContentBlocks ?? []).map((b) => ({
          ...b,
          reviewStatus: b.reviewStatus === 'ARCHIVED' ? 'ARCHIVED' : 'PUBLISHED',
          reviewedBy: reviewerName,
          reviewedAt: new Date(),
        }));
        existing.faqs = (existing.faqs ?? []).map((f) => ({
          ...f,
          reviewStatus: f.reviewStatus === 'ARCHIVED' ? 'ARCHIVED' : 'PUBLISHED',
        }));
      }

      await existing.save();
      await recordAuditLog(req, {
        action: 'MEDICAL_REVIEW_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(existing._id),
        summary: `Medical review set to ${body.medicalReviewStatus} by ${reviewerName} for ${existing.name}`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: existing.slug });
      sendSuccess(req, res, existing);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/catalogue/packages/:id/publish',
  requirePermission('catalogue.publish'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          publicationStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED']),
        })
        .parse(req.body);
      const existing = await HealthPackageModel.findById(req.params.id);
      if (!existing) throw new AppError('Package not found', 404, 'NOT_FOUND');
      if (
        body.publicationStatus === 'PUBLISHED' &&
        ['PENDING', 'CHANGES_REQUESTED'].includes(existing.medicalReviewStatus)
      ) {
        throw new AppError(
          'Package medical review must be approved before publishing.',
          409,
          'MEDICAL_REVIEW_REQUIRED',
        );
      }
      existing.publicationStatus = body.publicationStatus;
      if (body.publicationStatus === 'PUBLISHED') existing.isActive = true;
      await existing.save();

      await recordAuditLog(req, {
        action: 'PUBLISH_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(existing._id),
        summary: `Set publicationStatus=${body.publicationStatus} for ${existing.name}`,
      });
      emitSyncEvent('catalog:updated', { type: 'package', slug: existing.slug });
      sendSuccess(req, res, existing);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/catalogue/packages/:id/duplicate',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const source = await HealthPackageModel.findById(req.params.id).lean();
      if (!source) throw new AppError('Package not found', 404, 'NOT_FOUND');
      const stamp = Date.now().toString().slice(-4);
      const { _id, ...rest } = source;
      void _id;
      const duplicated = await HealthPackageModel.create({
        ...rest,
        packageCode:undefined, name: `${source.name} (Draft Copy)`,
        slug: `${source.slug}-copy-${stamp}`,
        publicationStatus: 'DRAFT',
        medicalReviewStatus: 'PENDING',
        featured: false,
      });
      await recordAuditLog(req, {
        action: 'DUPLICATE_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(duplicated._id),
        summary: `Duplicated package ${source.name} as draft ${duplicated.slug}`,
      });
      sendSuccess(req, res, duplicated, 201);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/catalogue/categories',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const [categories, activeTests, activePackages, catMaps] = await Promise.all([
        HealthCategoryModel.find().sort({ displayOrder: 1, name: 1 }).lean(),
        TestModel.find({ isActive: true, isStandaloneBookable: { $ne: false } })
          .select('_id categorySlug categorySlugs')
          .lean(),
        HealthPackageModel.find({ isActive: true })
          .select('_id categorySlug displayCategories')
          .lean(),
        DiseaseCategoryTestMapModel.find({ isActive: true }).select('categorySlug testId').lean(),
      ]);

      const testsByCat = new Map<string, Set<string>>();
      for (const t of activeTests) {
        const slugs = Array.from(new Set([t.categorySlug, ...(t.categorySlugs ?? [])].filter(Boolean)));
        for (const s of slugs) {
          const key = s.toLowerCase();
          if (!testsByCat.has(key)) testsByCat.set(key, new Set());
          testsByCat.get(key)!.add(String(t._id));
        }
      }
      const activeIds=new Set(activeTests.map(t=>String(t._id)));
      for (const m of catMaps) {
        if(!activeIds.has(String(m.testId)))continue;
        const key = String(m.categorySlug).toLowerCase();
        if (!testsByCat.has(key)) testsByCat.set(key, new Set());
        testsByCat.get(key)!.add(String(m.testId));
      }

      const pkgsByCat = new Map<string, Set<string>>();
      for (const p of activePackages) {
        const slugs = Array.from(new Set([p.categorySlug, ...(p.displayCategories ?? [])].filter(Boolean)));
        for (const s of slugs) {
          const key = s.toLowerCase();
          if (!pkgsByCat.has(key)) pkgsByCat.set(key, new Set());
          pkgsByCat.get(key)!.add(String(p._id));
        }
      }

      const enriched = categories.map((cat) => {
        const key = cat.slug.toLowerCase();
        return {
          ...cat,
          testsCount: testsByCat.get(key)?.size ?? 0,
          packagesCount: pkgsByCat.get(key)?.size ?? 0,
        };
      });

      sendSuccess(req, res, enriched);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/finance/transactions',
  requirePermission('payments.read'),
  async (req, res, next) => {
    try {
      const bookingFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), {
        entityKind: 'BOOKING',
      });
      const scopedBookingNumbers = await BookingModel.find(bookingFilter).distinct('bookingNumber');
      const txs = await TransactionModel.find({ bookingNumber: { $in: scopedBookingNumbers } })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      sendSuccess(req, res, txs);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/support/tickets', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const bookingFilter = buildRegionQuery(req.principal, getRequestedRegion(req.query), {
      entityKind: 'BOOKING',
    });
    const scopedBookingNumbers = await BookingModel.find(bookingFilter).distinct('bookingNumber');
    const tickets = await SupportTicketModel.find({
      $or: [
        { bookingNumber: { $in: scopedBookingNumbers } },
        ...(req.principal?.scopeType === 'GLOBAL' || req.principal?.portalScope === 'super-admin'
          ? [{}]
          : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/global-search', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      sendSuccess(req, res, { bookings: [], labs: [], tests: [] });
      return;
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const rFilter = buildRegionQuery(req.principal);
    const [bookings, labs, tests] = await Promise.all([
      BookingModel.find({
        $and: [buildRegionQuery(req.principal, undefined, { entityKind: 'BOOKING' }), { $or: [{ bookingNumber: regex }, { customerName: regex }] }],
      })
        .limit(5)
        .select('bookingNumber customerName status city state')
        .lean(),
      LaboratoryModel.find({ $and: [rFilter, { name: regex }] })
        .limit(5)
        .select('name city state verificationStatus')
        .lean(),
      TestModel.find({ $or: [{ name: regex }, { code: regex }] })
        .limit(5)
        .select('code name pricePaise')
        .lean(),
    ]);
    sendSuccess(req, res, { bookings, labs, tests });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reviews', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const rFilter = buildRegionQuery(req.principal);
    const reviews = await CustomerReviewModel.find(rFilter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, reviews);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/reviews/:id/moderate',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          moderationStatus: z.enum(['APPROVED', 'REJECTED', 'PENDING']),
          moderationNote: z.string().max(300).optional(),
        })
        .parse(req.body);

      const review = await CustomerReviewModel.findById(req.params.id);
      if (!review) {
        throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: review.state, city: review.city })) {
        throw new AppError('Review is outside your assigned region', 403, 'REGION_FORBIDDEN');
      }

      review.moderationStatus = body.moderationStatus;
      review.moderationNote = body.moderationNote;
      review.moderatedBy = req.principal?.email;
      review.moderatedAt = new Date();
      await review.save();

      await recordAuditLog(req, {
        action: 'MODERATE_REVIEW',
        resourceType: 'CustomerReview',
        resourceId: String(review._id),
        summary: `Set review ${review._id} moderation status to ${body.moderationStatus}`,
      });

      sendSuccess(req, res, review);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/partner-applications',
  requirePermission('laboratories.read'),
  async (req, res, next) => {
    try {
      const rFilter = buildRegionQuery(req.principal);
      const rows = await PartnerApplicationModel.find(rFilter)
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      sendSuccess(req, res, rows);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/partner-applications/:id/status',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          status: z.enum([
            'SUBMITTED',
            'UNDER_REVIEW',
            'CONTACTED',
            'DOCUMENTS_PENDING',
            'VERIFICATION_IN_PROGRESS',
            'COMMERCIAL_DISCUSSION',
            'APPROVED',
            'ONBOARDING_IN_PROGRESS',
            'ACTIVATED',
            'REJECTED',
            'WITHDRAWN',
          ]),
        })
        .parse(req.body);

      const app = await PartnerApplicationModel.findById(req.params.id);
      if (!app) {
        throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region', 403, 'REGION_FORBIDDEN');
      }
      app.status = body.status;
      await app.save();
      await recordAuditLog(req, {
        action: 'UPDATE_PARTNER_APPLICATION_STATUS',
        resourceType: 'PartnerApplication',
        resourceId: String(app._id),
        summary: `Updated ${app.applicationCode} status to ${body.status}`,
      });
      sendSuccess(req, res, app);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/catalogue/tests/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const deleted = await TestModel.findByIdAndDelete(req.params.id).lean();
      if (!deleted) throw new AppError('Test not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_TEST',
        resourceType: 'Test',
        resourceId: String(deleted._id),
        summary: `Deleted diagnostic test "${deleted.name}" (${deleted.code ?? ''})`,
      });
      sendSuccess(req, res, { id: String(deleted._id), deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/catalogue/packages/:id',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const deleted = await HealthPackageModel.findByIdAndDelete(req.params.id).lean();
      if (!deleted) throw new AppError('Package not found', 404, 'NOT_FOUND');
      await recordAuditLog(req, {
        action: 'DELETE_PACKAGE',
        resourceType: 'HealthPackage',
        resourceId: String(deleted._id),
        summary: `Deleted health package "${deleted.name}"`,
      });
      sendSuccess(req, res, { id: String(deleted._id), deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.use(stateOperationsExtRouter);
adminRouter.use(adminErpExtRouter);
