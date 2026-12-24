import { saveReportStage } from './reportLifecycle.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { z } from 'zod';
import { UserModel } from '../../models/User.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import {
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
  standaloneTestFilter,
} from '../../models/Catalogue.js';
import { SettlementModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { assertCentralCatalogueWriteBlocked } from '../../utils/franchiseCatalogue.js';

import { recordAuditLog } from '../../middleware/auth.js';
import { createAuthenticatedSession, normalizePhoneInput } from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import { decryptDocumentBuffer, encryptDocumentBuffer } from '../../utils/documentSecurity.js';
import { LaboratoryModel } from '../../models/Partner.js';
import {
  authenticateLab,
  buildLabScopeQuery,
  LAB_FINANCE_ROLES,
  requireLabRoles,
  LAB_CLINICAL_ENTRY_ROLES,
  type LabTokenPayload,
} from './labAuth.js';
import { laboratoryWorkspaceRouter } from './laboratoryWorkspace.routes.js';

export const laboratoryRouter: RouterType = Router();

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
        laboratoryName: sessionResult.user.laboratoryName,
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
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const bookingScope = buildLabScopeQuery(principal);
    const nonBookingScope = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const [incomingBookings, pendingSamples, processingSamples, pendingReports, publishedReports] =
      await Promise.all([
        BookingModel.countDocuments(bookingScope),
        SampleModel.countDocuments({ ...nonBookingScope, status: { $in: ['COLLECTED', 'IN_TRANSIT'] } }),
        SampleModel.countDocuments({ ...nonBookingScope, status: { $in: ['RECEIVED', 'ACCEPTED'] } }),
        MedicalReportModel.countDocuments({
          ...nonBookingScope,
          status: { $in: ['PROCESSING', 'AWAITING_CLINICAL_REVIEW'] },
        }),
        MedicalReportModel.countDocuments({ ...nonBookingScope, status: 'PUBLISHED' }),
      ]);

    sendSuccess(req, res, {
      laboratoryName: principal.laboratoryName,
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
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const bookings = await BookingModel.find(buildLabScopeQuery(principal))
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, bookings);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/samples', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const samples = await SampleModel.find(buildLabScopeQuery(principal, { excludeInternalTest: false }))
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendSuccess(req, res, samples);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get('/reports', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const reports = await MedicalReportModel.find(
      buildLabScopeQuery(principal, { excludeInternalTest: false }),
    )
      .sort({ createdAt: -1 })
      .limit(100)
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
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
    });
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

    if (!['AWAITING_CLINICAL_REVIEW', 'APPROVED'].includes(report.status) || report.resultsIsDraft) {
      throw new AppError('Submit a final report for review first.', 409, 'INVALID_REPORT_STAGE');
    }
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
    const updatedBooking = await saveReportStage(report, principal, 'REPORT_PUBLISHED');

    if (updatedBooking.status==='COMPLETED' && updatedBooking.customerId) {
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
        channels: ['IN_APP', 'EMAIL'],
      }).catch(() => undefined);
    }

    if (updatedBooking.status==='COMPLETED') {
      await NotificationEventHandler.onReportDelivered({
        bookingId: updatedBooking._id,
        reportId: report._id,
      }).catch(() => undefined);
    }

    await recordAuditLog(req, {
      action: 'PUBLISH_MEDICAL_REPORT',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `Published report ${report.reportNumber} v${report.version} by ${principal.fullName}`,
    });

    emitSyncEvent('booking:updated', { bookingNumber: report.bookingNumber, status: updatedBooking.status });
    sendSuccess(req, res, { reportNumber: report.reportNumber, status: report.status, version: report.version });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/reports/:id/resend-notification', async (req, res, next) => {
  try {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    const report = await MedicalReportModel.findOne({
      _id: req.params.id,
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
    }).lean();
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');
    if (report.status !== 'PUBLISHED' || report.resultsIsDraft) {
      throw new AppError('Only published reports can trigger report delivery notifications.', 409, 'REPORT_NOT_PUBLISHED');
    }
    const booking = report.bookingId
      ? await BookingModel.findById(report.bookingId).select('_id').lean()
      : await BookingModel.findOne({ bookingNumber: report.bookingNumber }).select('_id').lean();
    if (!booking) throw new AppError('Associated booking not found.', 404, 'BOOKING_NOT_FOUND');

    await NotificationEventHandler.onReportDelivered({
      bookingId: booking._id,
      reportId: report._id,
      redeliveryKey: `resend-${Date.now()}`,
    });

    await recordAuditLog(req, {
      action: 'RESEND_REPORT_DELIVERY_SMS',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `${principal.fullName} triggered authorized report delivery re-notification for ${report.reportNumber}`,
    });
    sendSuccess(req, res, { queued: true, reportNumber: report.reportNumber });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/reports/:id/upload', requireLabRoles(LAB_CLINICAL_ENTRY_ROLES), async (req, res, next) => {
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
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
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
    report.status = 'AWAITING_CLINICAL_REVIEW';
    report.resultsIsDraft = false;
    report.verifiedAt = undefined;
    report.publishedAt = undefined;
    report.versions.push({
      version: report.version ?? 1,
      status: report.status,
      originalFileName: body.fileName,
      notes: body.notes ?? 'Report uploaded for clinical signatory review',
      actorId: principal.userId,
      actorName: principal.fullName,
      timestamp: new Date(),
    });
    await saveReportStage(report, principal, 'REPORT_UNDER_REVIEW');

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
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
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
    const [tests, packages, masterTests, diseaseCategories] = await Promise.all([
      TestModel.find({
        ...standaloneTestFilter,
        isActive: true,
        businessModel: 'FRANCHISE',
      })
        .sort({ code: 1, name: 1 })
        .lean(),
      HealthPackageModel.find({
        isActive: true,
        businessModel: 'FRANCHISE',
      })
        .sort({ displayOrder: 1, pricePaise: 1 })
        .lean(),
      TestModel.find({
        ...standaloneTestFilter,
        isActive: true,
        businessModel: 'FRANCHISE',
      })
        .select('code name slug shortName sampleType parameterCount parameters parameterGroups categorySlug pricePaise mrpPaise')
        .sort({ name: 1 })
        .lean(),
      HealthCategoryModel.find({ isActive: true })
        .select('name slug categoryType displayOrder')
        .sort({ displayOrder: 1, name: 1 })
        .lean(),
    ]);
    sendSuccess(req, res, {
      tests,
      packages,
      masterTests,
      diseaseCategories,
      readOnlyCatalogue: true,
    });
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/catalogue/tests', (_req, _res, next) => {
  try {
    assertCentralCatalogueWriteBlocked();
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch('/catalogue/tests/:id', (_req, _res, next) => {
  try {
    assertCentralCatalogueWriteBlocked();
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.delete('/catalogue/tests/:id', (_req, _res, next) => {
  try {
    assertCentralCatalogueWriteBlocked();
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/catalogue/packages', (_req, _res, next) => {
  try {
    assertCentralCatalogueWriteBlocked();
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch('/catalogue/packages/:id', (_req, _res, next) => {
  try {
    assertCentralCatalogueWriteBlocked();
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.get(
  '/settlements',
  requireLabRoles(LAB_FINANCE_ROLES, 'Financial settlements require Lab Owner, Manager, or Finance permissions.'),
  async (req, res, next) => {
    try {
      const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
      const settlements = await SettlementModel.find(
        buildLabScopeQuery(principal, { excludeInternalTest: false }),
      )
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(req, res, settlements);
    } catch (err) {
      next(err);
    }
  },
);

laboratoryRouter.use('/', laboratoryWorkspaceRouter);
