import { Router, type NextFunction, type Request, type Response, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { TestModel, HealthPackageModel } from '../../models/Catalogue.js';
import { SettlementModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

export const laboratoryRouter: RouterType = Router();

interface LabTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'laboratory';
  laboratoryName: string;
}

function authenticateLab(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    next(new AppError('Laboratory authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      audience: 'laboratory',
    }) as LabTokenPayload;
    (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal = decoded;
    next();
  } catch {
    next(new AppError('Invalid or expired laboratory session', 401, 'INVALID_TOKEN'));
  }
}

laboratoryRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().email(), password: z.string().min(6) })
      .parse(req.body);

    const user = await UserModel.findOne({ email: email.toLowerCase(), portalScope: 'laboratory' });
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Invalid laboratory credentials', 401, 'INVALID_CREDENTIALS');
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppError('Invalid laboratory credentials', 401, 'INVALID_CREDENTIALS');
    }

    const laboratoryName = user.laboratoryName ?? 'Kaveri Pathology Lab (Demo)';
    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: 'laboratory',
        laboratoryName,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '12h', audience: 'laboratory' },
    );

    sendSuccess(req, res, {
      accessToken,
      staff: {
        id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        laboratoryName,
      },
    });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.use(authenticateLab as never);

laboratoryRouter.get('/dashboard', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const [incomingBookings, pendingSamples, processingSamples, pendingReports, publishedReports] =
      await Promise.all([
        BookingModel.countDocuments({ laboratoryName }),
        SampleModel.countDocuments({ laboratoryName, status: { $in: ['COLLECTED', 'IN_TRANSIT'] } }),
        SampleModel.countDocuments({ laboratoryName, status: { $in: ['RECEIVED', 'ACCEPTED'] } }),
        MedicalReportModel.countDocuments({
          laboratoryName,
          status: { $in: ['PROCESSING', 'AWAITING_CLINICAL_REVIEW'] },
        }),
        MedicalReportModel.countDocuments({ laboratoryName, status: 'PUBLISHED' }),
      ]);

    sendSuccess(req, res, {
      laboratoryName,
      kpis: {
        incomingBookings,
        pendingSamples,
        processingSamples,
        pendingReports,
        publishedReports,
      },
    });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/bookings', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const bookings = await BookingModel.find({ laboratoryName }).sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(req, res, bookings);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/samples', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const samples = await SampleModel.find({ laboratoryName }).sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(req, res, samples);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/samples/:id/action', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const { action, reason } = z
      .object({
        action: z.enum(['RECEIVE', 'ACCEPT', 'REJECT']),
        reason: z.string().optional(),
      })
      .parse(req.body);

    const sample = await SampleModel.findOne({
      _id: req.params.id,
      laboratoryName: principal.laboratoryName,
    });
    if (!sample) throw new AppError('Sample not found for this laboratory', 404, 'NOT_FOUND');

    const statusMap = {
      RECEIVE: 'RECEIVED',
      ACCEPT: 'ACCEPTED',
      REJECT: 'REJECTED',
    } as const;
    sample.status = statusMap[action];
    sample.currentCustodyHolder = principal.laboratoryName;
    sample.custodyEvents.push({
      eventType: `LAB_${action}`,
      actorName: principal.fullName,
      actorRole: principal.role,
      notes: reason,
      timestamp: new Date(),
    });
    await sample.save();

    const bookingStatusMap = {
      RECEIVE: 'SAMPLE_RECEIVED',
      ACCEPT: 'PROCESSING',
      REJECT: 'RECOLLECTION_REQUIRED',
    } as const;

    await BookingModel.findByIdAndUpdate(sample.bookingId, {
      status: bookingStatusMap[action],
    });

    if (action === 'ACCEPT') {
      await MedicalReportModel.findOneAndUpdate(
        { bookingNumber: sample.bookingNumber },
        {
          reportNumber: `REP-${Date.now().toString().slice(-6)}`,
          bookingNumber: sample.bookingNumber,
          laboratoryName: principal.laboratoryName,
          testName: sample.sampleType,
          patientReference: sample.bookingNumber,
          status: 'AWAITING_CLINICAL_REVIEW',
          version: 1,
          storageKey: `private/reports/${sample.bookingNumber}.pdf`,
        },
        { upsert: true },
      );
    }

    emitSyncEvent('booking:updated', { bookingNumber: sample.bookingNumber });
    sendSuccess(req, res, sample);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/reports', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const reports = await MedicalReportModel.find({ laboratoryName })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(req, res, reports);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/reports/:id/publish', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    if (!['LAB_SIGNATORY', 'LAB_OWNER'].includes(principal.role)) {
      throw new AppError(
        'Only an Authorized Report Signatory can publish clinical reports',
        403,
        'SIGNATORY_REQUIRED',
      );
    }

    const report = await MedicalReportModel.findOneAndUpdate(
      { _id: req.params.id, laboratoryName: principal.laboratoryName },
      { status: 'PUBLISHED', publishedAt: new Date() },
      { new: true },
    ).lean();
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

    await BookingModel.findOneAndUpdate(
      { bookingNumber: report.bookingNumber },
      { status: 'REPORT_PUBLISHED' },
    );

    emitSyncEvent('booking:updated', { bookingNumber: report.bookingNumber, status: 'REPORT_PUBLISHED' });
    sendSuccess(req, res, report);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/catalogue', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
    const labRegex = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const [tests, packages] = await Promise.all([
      TestModel.find({ laboratoryName: labRegex }).sort({ updatedAt: -1 }).lean(),
      HealthPackageModel.find({ laboratoryName: labRegex }).sort({ updatedAt: -1 }).lean(),
    ]);
    sendSuccess(req, res, { tests, packages });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/catalogue/tests', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const body = z
      .object({
        name: z.string().min(2),
        code: z.string().min(2),
        category: z.string().min(2).default('Blood Health'),
        sampleType: z.string().min(2).default('Blood (EDTA)'),
        fastingRequired: z.boolean().default(false),
        turnaroundHours: z.number().min(1).default(24),
        pricePaise: z.number().min(100),
        mrpPaise: z.number().min(100).optional(),
        description: z.string().optional(),
        status: z.enum(['ACTIVE', 'DRAFT', 'INACTIVE', 'ARCHIVED']).default('ACTIVE'),
      })
      .parse(req.body);

    const created = await TestModel.create({
      ...body,
      mrpPaise: body.mrpPaise ?? Math.round(body.pricePaise * 1.25),
      laboratoryName,
      isActive: body.status === 'ACTIVE',
    });
    emitSyncEvent('catalog:updated', { type: 'test', id: String(created._id) });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch('/catalogue/tests/:id', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
    const labRegex = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const body = z
      .object({
        name: z.string().min(2).optional(),
        category: z.string().min(2).optional(),
        sampleType: z.string().min(2).optional(),
        fastingRequired: z.boolean().optional(),
        turnaroundHours: z.number().min(1).optional(),
        pricePaise: z.number().min(100).optional(),
        mrpPaise: z.number().min(100).optional(),
        description: z.string().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);

    const updated = await TestModel.findOneAndUpdate(
      { _id: req.params.id, laboratoryName: labRegex },
      { $set: body },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Test not found for this laboratory', 404, 'NOT_FOUND');
    emitSyncEvent('catalog:updated', { type: 'test', id: String(updated._id) });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.delete('/catalogue/tests/:id', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
    const labRegex = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const deleted = await TestModel.findOneAndDelete({
      _id: req.params.id,
      laboratoryName: labRegex,
    }).lean();
    if (!deleted) throw new AppError('Test not found for this laboratory', 404, 'NOT_FOUND');
    emitSyncEvent('catalog:updated', { type: 'test', id: String(deleted._id) });
    sendSuccess(req, res, { deletedId: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/catalogue/packages', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const body = z
      .object({
        name: z.string().min(2),
        category: z.string().min(2).default('Full Body Checkup'),
        parameterCount: z.number().min(1).default(30),
        testsIncluded: z.array(z.string()).default([]),
        turnaroundHours: z.number().min(1).default(24),
        fastingRequired: z.boolean().default(false),
        fastingHours: z.number().int().min(1).optional(),
        preparation: z.string().optional(),
        recommendedPatientGroup: z.string().optional(),
        reportTurnaroundHours: z.number().int().min(1).optional(),
        twoMemberPricePaise: z.number().int().min(100).optional(),
        homeCollection: z.boolean().default(true),
        pricePaise: z.number().min(100),
        mrpPaise: z.number().min(100).optional(),
        description: z.string().optional(),
      })
      .parse(req.body);

    const created = await HealthPackageModel.create({
      name: body.name,
      slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      categorySlug: body.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      parameterCount: body.parameterCount,
      includedTestNames: body.testsIncluded,
      mrpPaise: body.mrpPaise ?? Math.round(body.pricePaise * 1.3),
      pricePaise: body.pricePaise,
      fastingRequired: body.fastingRequired,
      fastingHours: body.fastingHours,
      preparation: body.preparation ?? 'No special preparation details provided.',
      recommendedPatientGroup: body.recommendedPatientGroup,
      reportTurnaroundHours: body.reportTurnaroundHours ?? body.turnaroundHours,
      twoMemberPricePaise: body.twoMemberPricePaise,
      homeCollection: body.homeCollection,
      laboratoryName,
      isActive: true,
    });
    emitSyncEvent('catalog:updated', { type: 'package', id: String(created._id) });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch('/catalogue/packages/:id', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
    const labRegex = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const body = z
      .object({
        name: z.string().min(2).optional(),
        category: z.string().min(2).optional(),
        parameterCount: z.number().min(1).optional(),
        testsIncluded: z.array(z.string()).optional(),
        fastingRequired: z.boolean().optional(),
        fastingHours: z.number().int().min(1).optional(),
        preparation: z.string().optional(),
        recommendedPatientGroup: z.string().optional(),
        reportTurnaroundHours: z.number().int().min(1).optional(),
        twoMemberPricePaise: z.number().int().min(100).optional(),
        homeCollection: z.boolean().optional(),
        pricePaise: z.number().min(100).optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);

    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.category !== undefined) update.categorySlug = body.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (body.parameterCount !== undefined) update.parameterCount = body.parameterCount;
    if (body.testsIncluded !== undefined) update.includedTestNames = body.testsIncluded;
    if (body.fastingRequired !== undefined) update.fastingRequired = body.fastingRequired;
    if (body.fastingHours !== undefined) update.fastingHours = body.fastingHours;
    if (body.preparation !== undefined) update.preparation = body.preparation;
    if (body.recommendedPatientGroup !== undefined) update.recommendedPatientGroup = body.recommendedPatientGroup;
    if (body.reportTurnaroundHours !== undefined) update.reportTurnaroundHours = body.reportTurnaroundHours;
    if (body.twoMemberPricePaise !== undefined) update.twoMemberPricePaise = body.twoMemberPricePaise;
    if (body.homeCollection !== undefined) update.homeCollection = body.homeCollection;
    if (body.pricePaise !== undefined) update.pricePaise = body.pricePaise;
    if (body.isActive !== undefined) update.isActive = body.isActive;

    const updated = await HealthPackageModel.findOneAndUpdate(
      { _id: req.params.id, laboratoryName: labRegex },
      { $set: update },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Package not found for this laboratory', 404, 'NOT_FOUND');
    emitSyncEvent('catalog:updated', { type: 'package', id: String(updated._id) });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/settlements', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const settlements = await SettlementModel.find({ laboratoryName }).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, settlements);
  } catch (err) {
    next(err);
  }
});
