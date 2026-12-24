import {emitSyncEvent} from '../../sockets/realtime.js';
import { Router, type Router as RouterType } from 'express';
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
import { buildCsvDocument } from '../../utils/csvExport.js';
import { CityModel, ServiceAreaModel, StateModel } from '../../models/Location.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { HealthPackageModel, TestModel, standaloneTestFilter } from '../../models/Catalogue.js';
import { SettlementModel, SupportTicketModel, TransactionModel } from '../../models/Finance.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';
import { AuditLogModel } from '../../models/Governance.js';
import { EscalationModel } from '../../models/ControlTower.js';
import { UserModel } from '../../models/User.js';
import { AccountInvitationModel } from '../../models/Identity.js';
import { generateOpaqueToken, sha256Hex } from '../../services/identityService.js';
import { runSlaEscalationSweep } from '../../services/slaService.js';
import { dispatchNotification } from '../../services/notificationService.js';

export const stateOperationsExtRouter: RouterType = Router();

function resolveAuthorizedPrimaryState(
  principal: Express.Request['principal'],
  requestedState?: string,
): string | undefined {
  if (!principal) return undefined;
  if (principal.scopeType === 'GLOBAL' || principal.portalScope === 'super-admin') {
    return requestedState && requestedState !== 'ALL' ? requestedState : undefined;
  }
  const assigned = principal.assignedStates[0];
  if (requestedState && requestedState !== 'ALL' && !principal.assignedStates.includes(requestedState)) {
    throw new AppError(
      'Cross-state operations are forbidden for State Admin accounts.',
      403,
      'CROSS_STATE_FORBIDDEN',
    );
  }
  return assigned;
}

stateOperationsExtRouter.get(
  '/analytics',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const bookingFilter = buildRegionQuery(
        req.principal,
        {
          state: req.query.state ? String(req.query.state) : undefined,
          city: req.query.city ? String(req.query.city) : undefined,
        },
        { entityKind: 'BOOKING' },
      );

      const [cityDistribution, trends, statusDistribution, labSummary] = await Promise.all([
        BookingModel.aggregate([
          { $match: bookingFilter },
          {
            $group: {
              _id: '$city',
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
              completed: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
          { $sort: { bookings: -1 } },
        ]),
        BookingModel.aggregate([
          { $match: bookingFilter },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 30 },
        ]),
        BookingModel.aggregate([
          { $match: bookingFilter },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        BookingModel.aggregate([
          { $match: bookingFilter },
          {
            $group: {
              _id: '$laboratoryName',
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
            },
          },
          { $sort: { bookings: -1 } },
        ]),
      ]);

      sendSuccess(req, res, {
        cityDistribution: cityDistribution.map((c) => ({
          city: c._id,
          bookings: c.bookings,
          revenuePaise: c.revenuePaise,
          completed: c.completed,
        })),
        trends: trends.map((t) => ({ date: t._id, bookings: t.bookings, revenuePaise: t.revenuePaise })),
        statusDistribution: statusDistribution.map((s) => ({ status: s._id, count: s.count })),
        labSummary: labSummary.map((l) => ({
          laboratoryName: l._id,
          bookings: l.bookings,
          revenuePaise: l.revenuePaise,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

stateOperationsExtRouter.get(
  '/control-tower',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const targetState = resolveAuthorizedPrimaryState(
        req.principal,
        req.query.state ? String(req.query.state) : undefined,
      );
      await runSlaEscalationSweep(targetState).catch(() => null);

      const bookingFilter = buildRegionQuery(req.principal, { state: targetState }, { entityKind: 'BOOKING' });
      const escFilter = buildRegionQuery(req.principal, { state: targetState });

      const [unassignedBookings, failedCollections, delayedReports, openEscalations] = await Promise.all([
        BookingModel.find({
          ...bookingFilter,
          status: { $in: ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'] },
        })
          .sort({ dispatchEligibleAt: 1 })
          .limit(20)
          .lean(),
        BookingModel.find({
          ...bookingFilter,
          status: { $in: ['COLLECTION_FAILED', 'ASSIGNMENT_FAILED'] },
        })
          .sort({ updatedAt: -1 })
          .limit(20)
          .lean(),
        MedicalReportModel.find({
          status: 'DELAYED',
          bookingNumber: { $in: await BookingModel.find(bookingFilter).distinct('bookingNumber') },
        })
          .limit(20)
          .lean(),
        EscalationModel.find({ ...escFilter, status: { $ne: 'RESOLVED' } })
          .sort({ createdAt: -1 })
          .limit(30)
          .lean(),
      ]);

      sendSuccess(req, res, {
        unassignedBookings,
        failedCollections,
        delayedReports,
        openEscalations,
      });
    } catch (err) {
      next(err);
    }
  },
);

stateOperationsExtRouter.post('/sla/sweep', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const targetState = resolveAuthorizedPrimaryState(
      req.principal,
      req.body?.state ? String(req.body.state) : undefined,
    );
    const result = await runSlaEscalationSweep(targetState);
    sendSuccess(req, res, result);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.get(
  '/laboratories/:id/detail',
  requirePermission('laboratories.read'),
  async (req, res, next) => {
    try {
      const lab = await LaboratoryModel.findById(req.params.id).lean();
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, lab)) {
        throw new AppError('Laboratory is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }

      const labFilter = { $or: [{ laboratoryId: lab._id }, { laboratoryName: lab.name }] };
      const hidden = await BookingModel.find({
        ...labFilter, dedicatedAgentUserId: { $ne: null }, managingAdminId: { $ne: req.principal!.userId },
      }).distinct('bookingNumber');
      const visible = { ...labFilter, bookingNumber: { $nin: hidden } };
      const [tests, packages, bookings, samples, reports, agents, settlements] = await Promise.all([
        TestModel.find({ laboratoryName: lab.name }).lean(),
        HealthPackageModel.find({ laboratoryName: lab.name }).lean(),
        BookingModel.find(visible)
          .sort({ createdAt: -1 })
          .limit(40)
          .lean(),
        SampleModel.find(visible)
          .sort({ createdAt: -1 })
          .limit(40)
          .lean(),
        MedicalReportModel.find(visible)
          .sort({ createdAt: -1 })
          .limit(40)
          .lean(),
        CollectionAgentModel.find({
          $or: [{ authorizedLaboratoryIds: lab._id }, { city: lab.city, state: lab.state }],
        }).lean(),
        SettlementModel.find({ laboratoryName: lab.name }).sort({ createdAt: -1 }).lean(),
      ]);

      sendSuccess(req, res, {
        laboratory: lab,
        tests,
        packages,
        bookings,
        samples,
        reports,
        agents,
        settlements,
      });
    } catch (err) {
      next(err);
    }
  },
);

stateOperationsExtRouter.get('/territories', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const activeStateRegexes = await buildActiveStateRegexList();
    const rFilter = buildRegionQuery(req.principal, {
      state: req.query.state ? String(req.query.state) : undefined,
      city: req.query.city ? String(req.query.city) : undefined,
    });
    const stateScopeFilter =
      { $and: [rFilter, {state: {$in:activeStateRegexes}}] };

    const [cities, areas, labs, agents, activeTests, activePackages] = await Promise.all([
      CityModel.find({ ...stateScopeFilter, isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
      ServiceAreaModel.find(stateScopeFilter).sort({ pincode: 1, locality: 1 }).lean(),
      LaboratoryModel.find({
        ...buildRegionQuery(req.principal, undefined, { entityKind: 'LAB' }),
        ...(activeStateRegexes.length > 0 ? { state: { $in: activeStateRegexes } } : {}),
      })
        .select('name city state pincodes verificationStatus isActive businessModel')
        .lean(),
      CollectionAgentModel.find({
        ...buildRegionQuery(req.principal, undefined, { entityKind: 'AGENT' }),
        ...(activeStateRegexes.length > 0 ? { state: { $in: activeStateRegexes } } : {}),
      })
        .select('fullName city state pincodes approvalStatus availability')
        .lean(),
      TestModel.find({ ...standaloneTestFilter, isActive: true }).select('performingLaboratoryIds coveredPincodes').lean(),
      HealthPackageModel.find({
        isActive: true,
        businessModel: 'FRANCHISE',
        publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
      }).select('performingLaboratoryIds coveredPincodes').lean(),
    ]);

    const enrichedAreas = areas.map((area) => {
      const serving = labs.filter(
        (l) =>
          l.businessModel === 'FRANCHISE' && l.verificationStatus === 'APPROVED' &&
          l.isActive !== false &&
          Array.isArray(l.pincodes) &&
          l.pincodes.includes(area.pincode),
      );
      const coveringLabsCount=serving.length
      const available=(item:{performingLaboratoryIds?:readonly unknown[],coveredPincodes?:string[]})=>{
       if(item.coveredPincodes?.length&&!item.coveredPincodes.includes(area.pincode))return false
       const ids=item.performingLaboratoryIds?.map(String)
       return !ids?.length||serving.some(l=>ids.includes(String(l._id)))
      }
      const coveringAgentsCount = agents.filter(
        (a) =>
          a.approvalStatus === 'APPROVED' &&
          Array.isArray(a.pincodes) &&
          a.pincodes.includes(area.pincode),
      ).length;
      const isBookable = area.isActive !== false && area.isServiceable !== false && coveringLabsCount > 0;
      const status =
        area.isActive === false
          ? 'INACTIVE'
          : isBookable
            ? 'ACTIVE'
            : 'PENDING_COVERAGE';

      return {
        ...area,
        locality: area.locality || area.areaName || area.cityName || area.pincode,
        coveringLabsCount,
        coveringAgentsCount,
        catalogTestsCount: isBookable ? activeTests.filter(available).length : 0,
        catalogPackagesCount: isBookable ? activePackages.filter(available).length : 0,
        status,
      };
    });

    sendSuccess(req, res, { cities, areas: enrichedAreas });
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.post('/territories/city', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().trim().min(2),
        district: z.string().trim().optional(),
        state: z.string().trim().optional(),
      })
      .parse(req.body);

    const assignedState = resolveAuthorizedPrimaryState(req.principal, body.state);
    if (!assignedState) {
      throw new AppError('State context is required to register a city.', 400, 'STATE_REQUIRED');
    }

    const slug = `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${assignedState.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const city = await CityModel.findOneAndUpdate(
      { slug },
      {
        name: body.name,
        slug,
        state: assignedState,
        district: body.district,
        landmarkName: `${body.name} Medical Hub`,
        landmarkIconKey: 'city-default',
        isActive: true,
      },
      { upsert: true, new: true },
    );

    await recordAuditLog(req, {
      action: 'CREATE_STATE_CITY',
      resourceType: 'City',
      resourceId: String(city._id),
      summary: `Registered ${city.name} in ${assignedState}`,
    });
    sendSuccess(req, res, city, 201);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.post('/territories/pincode', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        cityId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        pincode: z.string().regex(/^[1-9]\d{5}$/),
        locality: z.string().trim().min(2),
        zoneRegion:z.string().trim().optional(),isActive:z.boolean().default(true),
        district: z.string().trim().optional(),
      })
      .parse(req.body);

    const city = await CityModel.findById(body.cityId);
    if (!city) throw new AppError('City not found', 404, 'CITY_NOT_FOUND');
    resolveAuthorizedPrimaryState(req.principal, city.state);

    // Ensure valid submitted city and its state are activated automatically
    if (!city.isActive) {
      city.isActive = true;
      await city.save();
    }
    const stateDoc = await StateModel.findOne({
      name: new RegExp(`^${city.state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (!stateDoc) {
      const code = city.state
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 2)
        .toUpperCase() || 'IN';
      await StateModel.updateOne(
        { name: city.state },
        {
          $setOnInsert: { name: city.state, code },
          $set: { operationalStatus: 'ACTIVE' },
        },
        { upsert: true },
      ).catch(() => undefined);
    } else if (stateDoc.operationalStatus !== 'ACTIVE') {
      stateDoc.operationalStatus = 'ACTIVE';
      await stateDoc.save();
    }
    if(await ServiceAreaModel.exists({pincode:body.pincode,$or:[{locality:body.locality},{areaName:body.locality}]}).collation({locale:'en',strength:2}))throw new AppError('PIN and locality already registered',409,'DUPLICATE_PIN_LOCALITY')
    const area=await ServiceAreaModel.create({...body,cityId:city._id,citySlug:city.slug,cityName:city.name,state:city.state,district:city.district||body.district,areaName:body.locality,isServiceable:body.isActive})
    emitSyncEvent('location:updated',{pincode:area.pincode});

    await recordAuditLog(req, {
      action: 'CREATE_SERVICE_PINCODE',
      resourceType: 'ServiceArea',
      resourceId: String(area._id),
      summary: `Added PIN ${area.pincode} (${city.name}, ${city.state})`,
    });
    sendSuccess(req, res, area, 201);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.post('/agents', requirePermission('collection_partners.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().min(2),
        email: z.string().email(),
        phone: z.string().regex(/^[6-9]\d{9}$/),
        city: z.string().min(2),
        zone: z.string().min(2),
        pincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).default([]),
        agentType: z.enum(['PHLEBOTOMIST', 'COURIER']).default('PHLEBOTOMIST'),
        qualification: z.string().default('DMLT Certified Phlebotomist'),
        state: z.string().optional(),
      })
      .parse(req.body);

    const effectiveState = resolveAuthorizedPrimaryState(req.principal, body.state);
    if (!effectiveState) {
      throw new AppError('Assigned state is required.', 400, 'STATE_REQUIRED');
    }

    const adminObjId =
      req.principal?.userId && mongoose.Types.ObjectId.isValid(req.principal.userId)
        ? new mongoose.Types.ObjectId(req.principal.userId)
        : undefined;

    const agent = await CollectionAgentModel.create({
      fullName: body.fullName,
      phone: body.phone,
      agentType: body.agentType,
      qualification: body.qualification,
      state: effectiveState,
      city: body.city,
      zone: body.zone,
      pincodes: body.pincodes,
      approvalStatus: 'APPROVED',
      availability: 'ONLINE',
      kycVerified: true,
      managingAdminId: adminObjId,
      authorizedAdminIds: adminObjId ? [adminObjId] : [],
    });

    const user = await UserModel.create({
      email: body.email.toLowerCase(),
      phone: body.phone,
      fullName: body.fullName,
      role: 'COLLECTION_PARTNER',
      roles: ['COLLECTION_PARTNER'],
      portalScope: 'agent',
      portalScopes: ['agent'],
      scopeType: 'REGIONAL',
      assignedStates: [effectiveState],
      assignedCities: [body.city],
      assignedPincodes: body.pincodes,
      collectionAgentId: agent._id,
      status: 'INVITED',
    });

    agent.userId = user._id;
    await agent.save();

    if (adminObjId) {
      await UserModel.findByIdAndUpdate(adminObjId, { $addToSet: { assignedAgentIds: agent._id } });
    }

    const rawInvite = generateOpaqueToken(32);
    await AccountInvitationModel.create({
      tokenHash: sha256Hex(rawInvite),
      userId: user._id,
      email: user.email!,
      invitedRole: 'COLLECTION_PARTNER',
      invitedPortalScope: 'agent',
      invitedBy: adminObjId ?? user._id,
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });

    await recordAuditLog(req, {
      action: 'STATE_ADMIN_INVITE_AGENT',
      resourceType: 'CollectionAgent',
      resourceId: String(agent._id),
      summary: `Invited collection partner ${agent.fullName} in ${effectiveState}`,
    });

    sendSuccess(req, res, { agent, invitationIssued: true }, 201);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.patch(
  '/agents/:id/status',
  requirePermission('collection_partners.manage'),
  async (req, res, next) => {
    try {
      const { approvalStatus } = z
        .object({ approvalStatus: z.enum(['APPROVED', 'SUSPENDED', 'REJECTED']) })
        .parse(req.body);
      const agent = await CollectionAgentModel.findById(req.params.id);
      if (!agent) throw new AppError('Collection partner not found', 404, 'NOT_FOUND');
      if (!isResourceInRegion(req.principal, agent)) {
        throw new AppError('Collection partner is outside your assigned state.', 403, 'FORBIDDEN_REGION');
      }
      agent.approvalStatus = approvalStatus;
      if (approvalStatus !== 'APPROVED') agent.availability = 'OFFLINE';
      await agent.save();

      if (agent.userId) {
        await UserModel.findByIdAndUpdate(agent.userId, {
          status: approvalStatus === 'APPROVED' ? 'ACTIVE' : 'SUSPENDED',
          $inc: { tokenVersion: 1 },
        });
      }

      await recordAuditLog(req, {
        action: 'UPDATE_AGENT_STATUS',
        resourceType: 'CollectionAgent',
        resourceId: String(agent._id),
        summary: `Set ${agent.fullName} approvalStatus=${approvalStatus}`,
      });
      sendSuccess(req, res, agent);
    } catch (err) {
      next(err);
    }
  },
);

stateOperationsExtRouter.get('/settlements', requirePermission('payments.read'), async (req, res, next) => {
  try {
    const labFilter = buildRegionQuery(req.principal, undefined, { entityKind: 'LAB' });
    const labs = await LaboratoryModel.find(labFilter).distinct('name');
    const settlements = await SettlementModel.find({ laboratoryName: { $in: labs } })
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, settlements);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.post('/settlements/prepare', requirePermission('payments.read'), async (req, res, next) => {
  try {
    const body = z
      .object({
        laboratoryId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        periodLabel: z.string().min(2),
      })
      .parse(req.body);
    const lab = await LaboratoryModel.findById(body.laboratoryId).lean();
    if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
    if (!isResourceInRegion(req.principal, lab)) {
      throw new AppError('Laboratory is outside your assigned state.', 403, 'FORBIDDEN_REGION');
    }

    const bookings = await BookingModel.find({
      laboratoryName: lab.name,
      status: { $in: ['REPORT_PUBLISHED', 'COMPLETED'] },
      paymentStatus: 'PAID',
    }).lean();

    const grossPaise = bookings.reduce((s, b) => s + (b.totalPaise ?? 0), 0);
    const commissionPaise = Math.round((grossPaise * (lab.commissionBps ?? 1500)) / 10000);
    const netPayablePaise = Math.max(0, grossPaise - commissionPaise);

    const created = await SettlementModel.create({
      settlementRef: `STL-ST-${Date.now().toString().slice(-6)}`,
      laboratoryName: lab.name,
      periodLabel: body.periodLabel,
      grossPaise,
      commissionPaise,
      netPayablePaise,
      status: 'UNDER_REVIEW',
    });

    await dispatchNotification({
      recipientPortalScope: 'super-admin',
      type: 'SETTLEMENT_PREPARED',
      title: `Settlement Prepared (${created.settlementRef})`,
      message: `${lab.name} (${lab.state}) settlement prepared for Super Admin approval.`,
      entityType: 'Settlement',
      entityId: String(created._id),
    });

    await recordAuditLog(req, {
      action: 'PREPARE_STATE_SETTLEMENT',
      resourceType: 'Settlement',
      resourceId: String(created._id),
      summary: `Prepared settlement ${created.settlementRef} for ${lab.name}`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.patch('/support/tickets/:id', requirePermission('bookings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
        escalateToSuperAdmin: z.boolean().optional(),
        note: z.string().max(400).optional(),
      })
      .parse(req.body);
    const ticket = await SupportTicketModel.findByIdAndUpdate(
      req.params.id,
      { status: body.status },
      { new: true },
    );
    if (!ticket) throw new AppError('Ticket not found', 404, 'NOT_FOUND');

    if (body.escalateToSuperAdmin) {
      const state = resolveAuthorizedPrimaryState(req.principal) ?? 'Gujarat';
      await EscalationModel.create({
        escalationCode: `TKT-ESC-${Date.now().toString().slice(-6)}`,
        bookingNumber: ticket.bookingNumber,
        state,
        city: state,
        category: 'Support Ticket Escalation',
        priority: 'HIGH',
        description: `${ticket.ticketNumber}: ${ticket.subject}${body.note ? ` (${body.note})` : ''}`,
        raisedBy: req.principal?.email ?? 'state-admin',
        status: 'OPEN',
      });
    }

    await recordAuditLog(req, {
      action: 'UPDATE_SUPPORT_TICKET',
      resourceType: 'SupportTicket',
      resourceId: String(ticket._id),
      summary: `Updated ${ticket.ticketNumber} status=${body.status}`,
    });
    sendSuccess(req, res, ticket);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.get('/activity-logs', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const filter =
      req.principal?.scopeType === 'GLOBAL' || req.principal?.portalScope === 'super-admin'
        ? {}
        : { actorId: req.principal?.userId };
    const logs = await AuditLogModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(req, res, logs);
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.get('/bookings/paginated', requirePermission('bookings.read'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const rFilter = buildRegionQuery(
      req.principal,
      {
        state: req.query.state ? String(req.query.state) : undefined,
        city: req.query.city ? String(req.query.city) : undefined,
      },
      { entityKind: 'BOOKING' },
    );
    const clauses: Record<string, unknown>[] = [rFilter];
    if (req.query.status && String(req.query.status) !== 'ALL') {
      clauses.push({ status: String(req.query.status) });
    }
    if (req.query.q) {
      const regex = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      clauses.push({
        $or: [{ bookingNumber: regex }, { customerName: regex }, { laboratoryName: regex }],
      });
    }

    const filter = { $and: clauses };
    const [items, total] = await Promise.all([
      BookingModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      BookingModel.countDocuments(filter),
    ]);

    sendSuccess(req, res, {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

stateOperationsExtRouter.get('/export/:resource', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const resource = String(req.params.resource);
    const bookingFilter = buildRegionQuery(req.principal, undefined, { entityKind: 'BOOKING' });
    let csv = '';

    if (resource === 'bookings') {
      const rows = await BookingModel.find(bookingFilter).sort({ createdAt: -1 }).limit(1000).lean();
      csv = buildCsvDocument(
        [
          { header: 'Booking Number', key: 'bookingNumber' },
          { header: 'Patient', key: 'patientName' },
          { header: 'State', key: 'state' },
          { header: 'City', key: 'city' },
          { header: 'PIN Code', key: 'pincode' },
          { header: 'Laboratory', key: 'laboratoryName' },
          { header: 'Agent', key: 'assignedAgentName' },
          { header: 'Status', key: 'status' },
          { header: 'Total (INR)', key: 'totalInr' },
        ],
        rows.map((r) => ({ ...r, totalInr: (r.totalPaise / 100).toFixed(2) })),
      );
    } else if (resource === 'transactions') {
      const scopedBookingNumbers = await BookingModel.find(bookingFilter).distinct('bookingNumber');
      const rows = await TransactionModel.find({ bookingNumber: { $in: scopedBookingNumbers } })
        .sort({ createdAt: -1 })
        .lean();
      csv = buildCsvDocument(
        [
          { header: 'Transaction Ref', key: 'transactionRef' },
          { header: 'Booking', key: 'bookingNumber' },
          { header: 'Method', key: 'method' },
          { header: 'Amount (INR)', key: 'amountInr' },
          { header: 'Status', key: 'status' },
        ],
        rows.map((r) => ({ ...r, amountInr: (r.amountPaise / 100).toFixed(2) })),
      );
    } else {
      throw new AppError('Unsupported export resource', 400, 'UNSUPPORTED_EXPORT');
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="pathline-state-${resource}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});
