import { Router, type NextFunction, type Request, type Response, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
} from '../../models/Catalogue.js';
import { SettlementModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { computePackageComposition, sanitizeCatalogHtml } from '../../utils/catalogHelpers.js';

import { extractBearerOrCookieToken, recordAuditLog } from '../../middleware/auth.js';
import { createAuthenticatedSession, normalizePhoneInput } from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { decryptDocumentBuffer, encryptDocumentBuffer } from '../../utils/documentSecurity.js';
import { LaboratoryModel } from '../../models/Partner.js';

export const laboratoryRouter: RouterType = Router();

interface LabTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'laboratory';
  laboratoryId?: string;
  laboratoryName: string;
  tokenVersion?: number;
}

function authenticateLab(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Laboratory authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      audience: 'laboratory',
    }) as LabTokenPayload;

    void (async () => {
      const user = await UserModel.findById(decoded.userId)
        .select('status tokenVersion laboratoryId laboratoryName role')
        .lean();
      if (
        !user ||
        user.status !== 'ACTIVE' ||
        (typeof decoded.tokenVersion === 'number' &&
          typeof user.tokenVersion === 'number' &&
          decoded.tokenVersion !== user.tokenVersion)
      ) {
        next(new AppError('Laboratory account is inactive or session revoked.', 403, 'ACCOUNT_INACTIVE'));
        return;
      }

      const lab = user.laboratoryId
        ? await LaboratoryModel.findById(user.laboratoryId).select('verificationStatus isActive name').lean()
        : null;
      if (lab && (lab.verificationStatus !== 'APPROVED' || !lab.isActive)) {
        next(new AppError('Laboratory organization is suspended or pending approval.', 403, 'LAB_NOT_APPROVED'));
        return;
      }

      (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal = {
        ...decoded,
        role: user.role ?? decoded.role,
        laboratoryId: lab ? String(lab._id) : decoded.laboratoryId,
        laboratoryName: lab?.name ?? decoded.laboratoryName,
      };
      next();
    })().catch(next);
  } catch {
    next(new AppError('Invalid or expired laboratory session', 401, 'INVALID_TOKEN'));
  }
}

laboratoryRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().min(3), password: z.string().min(6) })
      .parse(req.body);

    const normalizedPhone = normalizePhoneInput(email);
    const user = await UserModel.findOne({
      ...(email.includes('@') ? { email: email.toLowerCase() } : normalizedPhone ? { phone: normalizedPhone } : { email: email.toLowerCase() }),
      $or: [{ portalScope: 'laboratory' }, { portalScopes: 'laboratory' }],
    });
    if (!user || !user.passwordHash || user.status !== 'ACTIVE') {
      throw new AppError('Invalid laboratory credentials', 401, 'INVALID_CREDENTIALS');
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppError('Invalid laboratory credentials', 401, 'INVALID_CREDENTIALS');
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: 'laboratory',
      rememberMe: true,
    });

    sendSuccess(req, res, {
      accessToken: sessionResult.accessToken,
      staff: {
        id: sessionResult.user.id,
        fullName: user.fullName,
        email: user.email,
        role: sessionResult.user.role,
        laboratoryId: sessionResult.user.laboratoryId,
        laboratoryName: sessionResult.user.laboratoryName ?? 'Kaveri Pathology Lab (Demo)',
      },
      user: sessionResult.user,
    });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.use(authenticateLab as never);

laboratoryRouter.get('/profile', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const lab = principal.laboratoryId
      ? await LaboratoryModel.findById(principal.laboratoryId).lean()
      : await LaboratoryModel.findOne({ name: principal.laboratoryName }).lean();
    sendSuccess(req, res, { lab, staffRole: principal.role });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch('/profile', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    if (!['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER'].includes(principal.role)) {
      throw new AppError('Only laboratory owners or managers can edit organization profile.', 403, 'FORBIDDEN');
    }
    const body = z
      .object({
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().regex(/^[6-9]\d{9}$/).optional(),
        operatingHours: z.string().max(120).optional(),
        reportTurnaroundHours: z.coerce.number().int().min(1).max(240).optional(),
      })
      .parse(req.body);
    const lab = principal.laboratoryId
      ? await LaboratoryModel.findByIdAndUpdate(principal.laboratoryId, body, { new: true }).lean()
      : await LaboratoryModel.findOneAndUpdate({ name: principal.laboratoryName }, body, { new: true }).lean();
    if (!lab) throw new AppError('Laboratory profile not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, lab);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/branches', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    if (!['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER'].includes(principal.role)) {
      throw new AppError('Only laboratory owners or managers can add branches.', 403, 'FORBIDDEN');
    }
    const branch = z
      .object({
        branchCode: z.string().min(2).max(20),
        name: z.string().min(2).max(120),
        address: z.string().min(4),
        city: z.string().min(2),
        state: z.string().min(2),
        pincode: z.string().regex(/^[1-9]\d{5}$/),
        phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
        operatingHours: z.string().optional(),
      })
      .parse(req.body);

    const lab = principal.laboratoryId
      ? await LaboratoryModel.findById(principal.laboratoryId)
      : await LaboratoryModel.findOne({ name: principal.laboratoryName });
    if (!lab) throw new AppError('Laboratory organization not found', 404, 'NOT_FOUND');

    lab.branches.push({ ...branch, isActive: true });
    if (!lab.pincodes.includes(branch.pincode)) {
      lab.pincodes.push(branch.pincode);
    }
    await lab.save();
    sendSuccess(req, res, lab, 201);
  } catch (err) {
    next(err);
  }
});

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

    const report = await MedicalReportModel.findOne({
      _id: req.params.id,
      laboratoryName: principal.laboratoryName,
    });
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

    report.status = 'PUBLISHED';
    report.verifiedByUserId = new mongoose.Types.ObjectId(principal.userId);
    report.verifiedAt = report.verifiedAt ?? new Date();
    report.publishedByUserId = new mongoose.Types.ObjectId(principal.userId);
    report.publishedAt = new Date();
    report.versions.push({
      version: report.version ?? 1,
      status: 'PUBLISHED',
      originalFileName: report.originalFileName,
      notes: 'Clinically verified and released by authorized signatory',
      actorId: principal.userId,
      actorName: principal.fullName,
      timestamp: new Date(),
    });
    await report.save();

    const updatedBooking = await BookingModel.findOneAndUpdate(
      { bookingNumber: report.bookingNumber },
      { status: 'REPORT_PUBLISHED' },
      { new: true },
    ).lean();

    if (updatedBooking?.customerId) {
      const custUser = await UserModel.findOne({ customerAccountId: updatedBooking.customerId })
        .select('_id')
        .lean();
      await dispatchNotification({
        recipientUserId: custUser?._id,
        recipientPortalScope: 'customer',
        type: 'REPORT_PUBLISHED',
        title: `Diagnostic Report Ready (${report.reportNumber})`,
        message: `Your verified report for booking ${report.bookingNumber} has been published and is ready in My Reports.`,
        entityType: 'MedicalReport',
        entityId: String(report._id),
        channels: ['IN_APP', 'EMAIL', 'SMS'],
      });
    }

    await recordAuditLog(req, {
      action: 'PUBLISH_MEDICAL_REPORT',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `Published report ${report.reportNumber} v${report.version} by ${principal.fullName}`,
    });

    emitSyncEvent('booking:updated', { bookingNumber: report.bookingNumber, status: 'REPORT_PUBLISHED' });
    sendSuccess(req, res, report);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/reports/:id/upload', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const body = z
      .object({
        fileName: z.string().min(3).max(180),
        mimeType: z.enum(['application/pdf', 'text/plain']).default('application/pdf'),
        contentBase64: z.string().min(4),
        notes: z.string().max(400).optional(),
        isCorrection: z.boolean().default(false),
      })
      .parse(req.body);

    const report = await MedicalReportModel.findOne({
      _id: req.params.id,
      laboratoryName: principal.laboratoryName,
    });
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

    const rawBuf = Buffer.from(body.contentBase64, 'base64');
    if (rawBuf.length === 0 || rawBuf.length > 10 * 1024 * 1024) {
      throw new AppError('Report file must be between 1 byte and 10 MB.', 400, 'INVALID_FILE_SIZE');
    }

    const encrypted = encryptDocumentBuffer(rawBuf);
    const { createHash } = await import('node:crypto');
    const sha256 = createHash('sha256').update(rawBuf).digest('hex');

    if (report.status === 'PUBLISHED' || body.isCorrection) {
      report.version = (report.version ?? 1) + 1;
    }
    report.encryptedPayload = encrypted;
    report.originalFileName = body.fileName;
    report.mimeType = body.mimeType;
    report.sizeBytes = rawBuf.length;
    report.sha256 = sha256;
    report.uploadedByUserId = new mongoose.Types.ObjectId(principal.userId);
    report.status = report.status === 'PUBLISHED' && body.isCorrection ? 'CORRECTED' : 'AWAITING_CLINICAL_REVIEW';
    report.versions.push({
      version: report.version ?? 1,
      status: report.status,
      originalFileName: body.fileName,
      notes: body.notes ?? 'Report uploaded for clinical signatory review',
      actorId: principal.userId,
      actorName: principal.fullName,
      timestamp: new Date(),
    });
    await report.save();

    await recordAuditLog(req, {
      action: 'UPLOAD_MEDICAL_REPORT',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `Uploaded ${body.fileName} (v${report.version}) awaiting clinical verification`,
    });
    sendSuccess(req, res, {
      _id: report._id,
      reportNumber: report.reportNumber,
      version: report.version,
      status: report.status,
      originalFileName: report.originalFileName,
    });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/reports/:id/download', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const report = await MedicalReportModel.findOne({
      _id: req.params.id,
      laboratoryName: principal.laboratoryName,
    })
      .select('+encryptedPayload')
      .lean();
    if (!report || !report.encryptedPayload) {
      throw new AppError('Report PDF has not been uploaded yet.', 404, 'REPORT_FILE_NOT_FOUND');
    }
    const buf = decryptDocumentBuffer(report.encryptedPayload);
    res.setHeader('Content-Type', report.mimeType || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${(report.originalFileName || `${report.reportNumber}.pdf`).replace(/"/g, '')}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/catalogue', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
    const labRegex = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const [tests, packages, masterTests, diseaseCategories] = await Promise.all([
      TestModel.find({ laboratoryName: labRegex }).sort({ updatedAt: -1 }).lean(),
      HealthPackageModel.find({ laboratoryName: labRegex }).sort({ updatedAt: -1 }).lean(),
      TestModel.find({ isActive: true })
        .select('code name slug shortName sampleType parameterCount parameters parameterGroups categorySlug pricePaise mrpPaise')
        .sort({ name: 1 })
        .lean(),
      HealthCategoryModel.find({ isActive: true })
        .select('name slug categoryType displayOrder')
        .sort({ displayOrder: 1, name: 1 })
        .lean(),
    ]);
    sendSuccess(req, res, { tests, packages, masterTests, diseaseCategories });
  } catch (err) {
    next(err);
  }
});

const labParameterSchema = z.object({
  parameterCode: z.string().optional(),
  name: z.string().min(1),
  abbreviation: z.string().optional(),
  description: z.string().optional(),
  clinicalSignificance: z.string().optional(),
  unit: z.string().optional(),
  specimenType: z.string().optional(),
  method: z.string().optional(),
  methodology: z.string().optional(),
  referenceRange: z.string().optional(),
  referenceRangeNote: z.string().optional(),
  interpretationNotes: z.string().optional(),
  displayOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

function normalizeLabParameters(params: z.infer<typeof labParameterSchema>[]) {
  return params.map((p, idx) => ({
    parameterCode: p.parameterCode,
    name: p.name.trim(),
    abbreviation: p.abbreviation,
    description: p.description || p.clinicalSignificance,
    unit: p.unit,
    specimenType: p.specimenType,
    methodology: p.methodology || p.method,
    referenceRangeNote: p.referenceRangeNote || p.referenceRange,
    interpretationNotes: p.interpretationNotes || p.clinicalSignificance,
    displayOrder: p.displayOrder || idx + 1,
    isActive: p.isActive,
  }));
}

const labFaqSchema = z.object({
  question: z.string().min(2),
  answer: z.string().min(2),
  displayOrder: z.coerce.number().int().default(0),
  reviewStatus: z.enum(['DRAFT', 'PENDING_REVIEW', 'REVIEWED']).default('REVIEWED'),
  isActive: z.boolean().default(true),
});

async function syncLabTestCategories(testId: mongoose.Types.ObjectId, slugs: string[]) {
  const uniqueSlugs = Array.from(new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean)));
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
        $set: { categorySlug: cat.slug, isActive: true },
        $setOnInsert: { displayOrder: 99 },
      },
      { upsert: true },
    );
  }
}

async function cascadeTestParameterUpdateToPackages(testId: mongoose.Types.ObjectId) {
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

const labTestUpsertSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  shortName: z.string().optional(),
  aliases: z.array(z.string()).default([]),
  category: z.string().optional(),
  categorySlug: z.string().optional(),
  categorySlugs: z.array(z.string()).optional(),
  testType: z.enum(['INDIVIDUAL', 'PANEL', 'COMBINED_PANEL']).default('INDIVIDUAL'),
  sampleType: z.string().min(2).default('EDTA Whole Blood'),
  fastingRequired: z.boolean().default(false),
  fastingHours: z.coerce.number().int().min(0).optional(),
  preparation: z.string().default('No special preparation required.'),
  turnaroundHours: z.coerce.number().min(1).optional(),
  reportTurnaroundHours: z.coerce.number().min(1).optional(),
  pricePaise: z.coerce.number().min(100),
  mrpPaise: z.coerce.number().min(100).optional(),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  aboutTest: z.string().optional(),
  clinicalPurpose: z.string().optional(),
  indications: z.array(z.string()).default([]),
  whatItMeasures: z.string().optional(),
  generalResultInformation: z.string().optional(),
  limitations: z.string().optional(),
  homeCollectionAvailable: z.boolean().default(true),
  labVisitAvailable: z.boolean().default(true),
  parameters: z.array(labParameterSchema).default([]),
  faqs: z.array(labFaqSchema).default([]),
  status: z.enum(['ACTIVE', 'DRAFT', 'INACTIVE', 'ARCHIVED']).default('ACTIVE'),
  isActive: z.boolean().optional(),
});

laboratoryRouter.post('/catalogue/tests', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const body = labTestUpsertSchema.parse(req.body);
    const primarySlug =
      body.categorySlug ||
      (body.category
        ? body.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
        : 'blood-disorders-anemia');
    const categorySlugs = body.categorySlugs?.length ? body.categorySlugs : [primarySlug];
    const slugBase = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slugExists = await TestModel.exists({ slug: slugBase });
    const slug = slugExists ? `${slugBase}-${Date.now().toString().slice(-4)}` : slugBase;

    const normalizedParams = normalizeLabParameters(body.parameters);
    const activeParams = normalizedParams.filter((p) => p.isActive);
    const parameterCount = Math.max(1, activeParams.length);
    const shortDescription = sanitizeCatalogHtml(body.shortDescription || body.description || '');
    const turnaroundHours = body.reportTurnaroundHours ?? body.turnaroundHours ?? 24;

    const created = await TestModel.create({
      code: body.code.toUpperCase(),
      name: body.name.trim(),
      slug,
      shortName: body.shortName,
      aliases: body.aliases,
      categorySlug: primarySlug,
      categorySlugs,
      testType: activeParams.length > 1 ? 'PANEL' : body.testType,
      shortDescription,
      aboutTest: sanitizeCatalogHtml(body.aboutTest || shortDescription),
      clinicalPurpose: sanitizeCatalogHtml(body.clinicalPurpose || ''),
      indications: body.indications,
      whatItMeasures: sanitizeCatalogHtml(body.whatItMeasures || ''),
      generalResultInformation: sanitizeCatalogHtml(body.generalResultInformation || ''),
      limitations: sanitizeCatalogHtml(body.limitations || ''),
      sampleType: body.sampleType,
      parameterCount,
      fastingRequired: body.fastingRequired,
      fastingHours: body.fastingHours,
      preparation: body.preparation,
      reportTurnaroundHours: turnaroundHours,
      homeCollectionAvailable: body.homeCollectionAvailable,
      labVisitAvailable: body.labVisitAvailable,
      pricePaise: body.pricePaise,
      mrpPaise: body.mrpPaise ?? Math.round(body.pricePaise * 1.25),
      laboratoryName,
      clinicalReviewed: true,
      contentReviewStatus: 'REVIEWED',
      parameters: normalizedParams,
      parameterGroups:
        activeParams.length > 0
          ? [
              {
                groupId: 'primary',
                title: body.name.trim(),
                sampleType: body.sampleType,
                displayOrder: 1,
                isActive: true,
                parameters: activeParams,
              },
            ]
          : [],
      faqs: body.faqs,
      isActive: body.isActive ?? body.status === 'ACTIVE',
    });
    await syncLabTestCategories(created._id, categorySlugs);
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
    const body = labTestUpsertSchema.partial().parse(req.body);

    const existing = await TestModel.findOne({ _id: req.params.id, laboratoryName: labRegex });
    if (!existing) throw new AppError('Test not found for this laboratory', 404, 'NOT_FOUND');

    if (body.name !== undefined) existing.name = body.name.trim();
    if (body.shortName !== undefined) existing.shortName = body.shortName;
    if (body.aliases !== undefined) existing.aliases = body.aliases;
    if (body.categorySlug !== undefined || body.category !== undefined) {
      existing.categorySlug =
        body.categorySlug ||
        body.category!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }
    if (body.categorySlugs !== undefined) existing.categorySlugs = body.categorySlugs;
    if (body.sampleType !== undefined) existing.sampleType = body.sampleType;
    if (body.fastingRequired !== undefined) existing.fastingRequired = body.fastingRequired;
    if (body.fastingHours !== undefined) existing.fastingHours = body.fastingHours;
    if (body.preparation !== undefined) existing.preparation = body.preparation;
    if (body.reportTurnaroundHours !== undefined || body.turnaroundHours !== undefined) {
      existing.reportTurnaroundHours =
        body.reportTurnaroundHours ?? body.turnaroundHours ?? existing.reportTurnaroundHours;
    }
    if (body.pricePaise !== undefined) existing.pricePaise = body.pricePaise;
    if (body.mrpPaise !== undefined) existing.mrpPaise = body.mrpPaise;
    if (body.shortDescription !== undefined || body.description !== undefined) {
      existing.shortDescription = sanitizeCatalogHtml(
        body.shortDescription ?? body.description ?? '',
      );
    }
    if (body.aboutTest !== undefined) existing.aboutTest = sanitizeCatalogHtml(body.aboutTest);
    if (body.clinicalPurpose !== undefined)
      existing.clinicalPurpose = sanitizeCatalogHtml(body.clinicalPurpose);
    if (body.indications !== undefined) existing.indications = body.indications;
    if (body.whatItMeasures !== undefined)
      existing.whatItMeasures = sanitizeCatalogHtml(body.whatItMeasures);
    if (body.generalResultInformation !== undefined)
      existing.generalResultInformation = sanitizeCatalogHtml(body.generalResultInformation);
    if (body.limitations !== undefined) existing.limitations = sanitizeCatalogHtml(body.limitations);
    if (body.homeCollectionAvailable !== undefined)
      existing.homeCollectionAvailable = body.homeCollectionAvailable;
    if (body.labVisitAvailable !== undefined) existing.labVisitAvailable = body.labVisitAvailable;
    if (body.faqs !== undefined) existing.faqs = body.faqs;
    if (body.isActive !== undefined) existing.isActive = body.isActive;

    if (body.parameters !== undefined) {
      const normalizedParams = normalizeLabParameters(body.parameters);
      existing.parameters = normalizedParams;
      const activeParams = normalizedParams.filter((p) => p.isActive);
      existing.parameterGroups =
        activeParams.length > 0
          ? [
              {
                groupId: existing.parameterGroups?.[0]?.groupId || 'primary',
                title: existing.name,
                sampleType: existing.sampleType,
                displayOrder: 1,
                isActive: true,
                parameters: activeParams,
              },
            ]
          : [];
      existing.parameterCount = Math.max(1, activeParams.length);
      existing.configurationVersion = (existing.configurationVersion ?? 1) + 1;
    }

    await existing.save();
    if (body.categorySlug !== undefined || body.categorySlugs !== undefined || body.category !== undefined) {
      await syncLabTestCategories(
        existing._id,
        Array.from(new Set([existing.categorySlug, ...(existing.categorySlugs ?? [])].filter(Boolean))),
      );
    }
    if (body.parameters !== undefined) {
      await cascadeTestParameterUpdateToPackages(existing._id);
    }
    emitSyncEvent('catalog:updated', { type: 'test', id: String(existing._id) });
    sendSuccess(req, res, existing);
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

const labPackageUpsertSchema = z.object({
  name: z.string().min(2),
  shortName: z.string().optional(),
  aliases: z.array(z.string()).default([]),
  category: z.string().optional(),
  categorySlug: z.string().optional(),
  parameterCount: z.coerce.number().min(1).default(1),
  testsIncluded: z.array(z.string()).default([]),
  includedTestIds: z.array(z.string().refine(mongoose.isValidObjectId)).default([]),
  turnaroundHours: z.coerce.number().min(1).optional(),
  reportTurnaroundHours: z.coerce.number().int().min(1).optional(),
  fastingRequired: z.boolean().default(false),
  fastingHours: z.coerce.number().int().min(0).optional(),
  preparation: z.string().default('No special preparation details provided.'),
  recommendedPatientGroup: z.string().optional(),
  twoMemberPricePaise: z.coerce.number().int().min(100).optional(),
  collectionChargesPaise: z.coerce.number().int().min(0).default(0),
  homeCollection: z.boolean().default(true),
  labVisitAvailable: z.boolean().default(true),
  pricePaise: z.coerce.number().min(100),
  mrpPaise: z.coerce.number().min(100).optional(),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  medicalContentBlocks: z
    .array(
      z.object({
        blockId: z.string().optional(),
        sectionKey: z.string().default('overview'),
        heading: z.string().min(1),
        contentType: z
          .enum([
            'PARAGRAPH',
            'RICH_TEXT',
            'NUMBERED_LIST',
            'BULLET_LIST',
            'TABLE',
            'INFO_NOTE',
            'WARNING_NOTE',
          ])
          .default('PARAGRAPH'),
        content: z.string().default(''),
        listItems: z.array(z.string()).default([]),
        displayOrder: z.coerce.number().int().default(0),
        visibility: z.boolean().default(true),
      }),
    )
    .default([]),
  faqs: z
    .array(
      z.object({
        faqId: z.string().optional(),
        question: z.string().min(2),
        answer: z.string().min(2),
        displayOrder: z.coerce.number().int().default(0),
        isActive: z.boolean().default(true),
      }),
    )
    .default([]),
  isActive: z.boolean().default(true),
});

laboratoryRouter.post('/catalogue/packages', async (req, res, next) => {
  try {
    const { laboratoryName } = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const body = labPackageUpsertSchema.parse(req.body);
    const slugBase = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slugExists = await HealthPackageModel.exists({ slug: slugBase });
    const slug = slugExists ? `${slugBase}-${Date.now().toString().slice(-4)}` : slugBase;

    const objectIds = body.includedTestIds.map((id) => new mongoose.Types.ObjectId(id));
    const tests = objectIds.length
      ? await TestModel.find({ _id: { $in: objectIds }, isActive: true }).lean()
      : [];
    const comp = computePackageComposition(
      {
        name: body.name,
        includedTestNames: body.testsIncluded,
        includedTestIds: objectIds,
        includedTestsConfig: [],
      },
      tests,
    );

    const created = await HealthPackageModel.create({
      name: body.name.trim(),
      slug,
      shortName: body.shortName,
      aliases: body.aliases,
      categorySlug:
        body.categorySlug ||
        (body.category ?? 'full-body-checkup').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      includedTestIds: objectIds,
      includedTestsConfig: objectIds.map((id, idx) => ({
        testId: id,
        displayOrder: idx + 1,
        isRequired: true,
        isActive: true,
        configurationVersion: 1,
      })),
      includedTestNames:
        comp.includedTests.length > 0 ? comp.includedTests.map((t) => t.name) : body.testsIncluded,
      testCount: comp.testCount || body.testsIncluded.length,
      parameterCount: Math.max(1, comp.uniqueParameterCount || body.parameterCount),
      sampleTypes: comp.sampleTypes.length > 0 ? comp.sampleTypes : ['Blood'],
      mrpPaise: body.mrpPaise ?? Math.round(body.pricePaise * 1.3),
      pricePaise: body.pricePaise,
      fastingRequired: body.fastingRequired,
      fastingHours: body.fastingHours,
      preparation: body.preparation,
      recommendedPatientGroup: body.recommendedPatientGroup,
      reportTurnaroundHours: body.reportTurnaroundHours ?? body.turnaroundHours ?? 24,
      twoMemberPricePaise: body.twoMemberPricePaise,
      collectionChargesPaise: body.collectionChargesPaise,
      homeCollection: body.homeCollection,
      labVisitAvailable: body.labVisitAvailable,
      shortDescription: sanitizeCatalogHtml(body.shortDescription || body.description || ''),
      description: sanitizeCatalogHtml(body.description || body.shortDescription || ''),
      medicalContentBlocks: body.medicalContentBlocks.map((b, idx) => ({
        ...b,
        blockId: b.blockId || `${b.sectionKey || 'block'}-${idx + 1}`,
        content: sanitizeCatalogHtml(b.content),
        reviewStatus: 'PUBLISHED',
        version: 1,
      })),
      faqs: body.faqs.map((f, idx) => ({
        ...f,
        faqId: f.faqId || `faq-${idx + 1}`,
        reviewStatus: 'PUBLISHED',
      })),
      publicationStatus: 'PENDING_REVIEW',
      medicalReviewStatus: 'PENDING',
      laboratoryName,
      isActive: body.isActive,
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
    const body = labPackageUpsertSchema.partial().parse(req.body);

    const existing = await HealthPackageModel.findOne({ _id: req.params.id, laboratoryName: labRegex });
    if (!existing) throw new AppError('Package not found for this laboratory', 404, 'NOT_FOUND');

    if (body.name !== undefined) existing.name = body.name.trim();
    if (body.shortName !== undefined) existing.shortName = body.shortName;
    if (body.aliases !== undefined) existing.aliases = body.aliases;
    if (body.categorySlug !== undefined || body.category !== undefined) {
      existing.categorySlug =
        body.categorySlug ||
        body.category!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }
    if (body.includedTestIds !== undefined) {
      const objectIds = body.includedTestIds.map((id) => new mongoose.Types.ObjectId(id));
      const tests = objectIds.length
        ? await TestModel.find({ _id: { $in: objectIds }, isActive: true }).lean()
        : [];
      const comp = computePackageComposition(
        {
          name: existing.name,
          includedTestNames: [],
          includedTestIds: objectIds,
          includedTestsConfig: [],
        },
        tests,
      );
      const nextVer = (existing.configurationVersion ?? 1) + 1;
      existing.includedTestIds = objectIds;
      existing.includedTestsConfig = objectIds.map((id, idx) => ({
        testId: id,
        displayOrder: idx + 1,
        isRequired: true,
        isActive: true,
        configurationVersion: nextVer,
      }));
      existing.includedTestNames = comp.includedTests.map((t) => t.name);
      existing.testCount = comp.testCount;
      existing.parameterCount = Math.max(1, comp.uniqueParameterCount);
      if (comp.sampleTypes.length > 0) existing.sampleTypes = comp.sampleTypes;
      existing.configurationVersion = nextVer;
    } else if (body.testsIncluded !== undefined) {
      existing.includedTestNames = body.testsIncluded;
      existing.testCount = body.testsIncluded.length;
    }
    if (body.parameterCount !== undefined && body.includedTestIds === undefined) {
      existing.parameterCount = body.parameterCount;
    }
    if (body.fastingRequired !== undefined) existing.fastingRequired = body.fastingRequired;
    if (body.fastingHours !== undefined) existing.fastingHours = body.fastingHours;
    if (body.preparation !== undefined) existing.preparation = body.preparation;
    if (body.recommendedPatientGroup !== undefined)
      existing.recommendedPatientGroup = body.recommendedPatientGroup;
    if (body.reportTurnaroundHours !== undefined || body.turnaroundHours !== undefined) {
      existing.reportTurnaroundHours =
        body.reportTurnaroundHours ?? body.turnaroundHours ?? existing.reportTurnaroundHours;
    }
    if (body.twoMemberPricePaise !== undefined)
      existing.twoMemberPricePaise = body.twoMemberPricePaise;
    if (body.collectionChargesPaise !== undefined)
      existing.collectionChargesPaise = body.collectionChargesPaise;
    if (body.homeCollection !== undefined) existing.homeCollection = body.homeCollection;
    if (body.labVisitAvailable !== undefined) existing.labVisitAvailable = body.labVisitAvailable;
    if (body.pricePaise !== undefined) existing.pricePaise = body.pricePaise;
    if (body.mrpPaise !== undefined) existing.mrpPaise = body.mrpPaise;
    if (body.shortDescription !== undefined)
      existing.shortDescription = sanitizeCatalogHtml(body.shortDescription);
    if (body.description !== undefined)
      existing.description = sanitizeCatalogHtml(body.description);
    if (body.medicalContentBlocks !== undefined) {
      existing.medicalContentBlocks = body.medicalContentBlocks.map((b, idx) => ({
        ...b,
        blockId: b.blockId || `${b.sectionKey || 'block'}-${idx + 1}`,
        content: sanitizeCatalogHtml(b.content),
        reviewStatus: 'PUBLISHED',
        version: existing.configurationVersion ?? 1,
      }));
    }
    if (body.faqs !== undefined) {
      existing.faqs = body.faqs.map((f, idx) => ({
        ...f,
        faqId: f.faqId || `faq-${idx + 1}`,
        reviewStatus: 'PUBLISHED',
      }));
    }
    if (body.isActive !== undefined) existing.isActive = body.isActive;

    await existing.save();
    emitSyncEvent('catalog:updated', { type: 'package', id: String(existing._id) });
    sendSuccess(req, res, existing);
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
