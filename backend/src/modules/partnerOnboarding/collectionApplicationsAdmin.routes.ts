import crypto from 'node:crypto';
import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import {
  COLLECTION_APPLICATION_STATUSES,
  KYC_DOCUMENT_SIDES,
  KYC_DOCUMENT_TYPES,
  KYC_DOCUMENT_VERIFICATION_STATUSES,
  MAX_KYC_DOCUMENT_BYTES,
  pincodeSchema,
  type KycDocumentSide,
  type KycDocumentType,
} from '@pathline/validation';
import {
  encryptDocumentBuffer,
  maskIdentifier,
  decryptDocumentBuffer,
  parseMultipartSingleFile,
  validateKycDocumentPayload,
} from '../../utils/documentSecurity.js';
import {
  authenticatePortal,
  buildRegionQuery,
  isResourceInRegion,
  recordAuditLog,
  requirePermission,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  CollectionPartnerApplicationModel,
  PartnerKycDocumentModel,
} from '../../models/CollectionOnboarding.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { UserModel } from '../../models/User.js';
import { sendSuccess } from '../../utils/response.js';
import { sendPhleboActivationEmail } from '../../services/emailService.js';
import { dispatchNotification } from '../../services/notificationService.js';

export const collectionApplicationsAdminRouter: RouterType = Router();
collectionApplicationsAdminRouter.use(authenticatePortal(['admin', 'super-admin']));

collectionApplicationsAdminRouter.get(
  '/',
  requirePermission('agents.read'),
  async (req, res, next) => {
    try {
      const q = String(req.query.q ?? '').trim();
      const status = String(req.query.status ?? '').trim();
      const state = String(req.query.state ?? '').trim();
      const city = String(req.query.city ?? '').trim();
      const pincode = String(req.query.pincode ?? '').trim();
      const engagementType = String(req.query.engagementType ?? '').trim();

      const filter: Record<string, unknown> = buildRegionQuery(req.principal, {
        state: state && state !== 'ALL' ? state : undefined,
        city: city && city !== 'ALL' ? city : undefined,
      });

      if (status && status !== 'ALL') filter.status = status;
      if (engagementType && engagementType !== 'ALL') filter.engagementType = engagementType;
      if (pincode) filter.preferredPincodes = pincode;

      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [
          { fullName: regex },
          { phone: regex },
          { email: regex },
          { applicationReference: regex },
        ];
      }

      const rows = await CollectionPartnerApplicationModel.find(filter)
        .select('-passwordHash -drivingLicenseNumber')
        .sort({ submittedAt: -1 })
        .limit(100)
        .lean();

      const sanitized = rows.map((row) => ({
        ...row,
        verifiedDocCount: row.documents.filter((d) => d.verificationStatus === 'VERIFIED').length,
        totalDocCount: row.documents.length,
      }));

      sendSuccess(req, res, sanitized);
    } catch (err) {
      next(err);
    }
  },
);

collectionApplicationsAdminRouter.get(
  '/:id',
  requirePermission('agents.read'),
  async (req, res, next) => {
    try {
      const app = await CollectionPartnerApplicationModel.findById(req.params.id)
        .select('-passwordHash +drivingLicenseNumber')
        .lean();
      if (!app) {
        throw new AppError('Collection partner application not found.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region.', 403, 'REGION_FORBIDDEN');
      }

      sendSuccess(req, res, {
        ...app,
        drivingLicenseNumberMasked: app.drivingLicenseNumber
          ? maskIdentifier(app.drivingLicenseNumber)
          : null,
        drivingLicenseNumber: undefined,
      });
    } catch (err) {
      next(err);
    }
  },
);

collectionApplicationsAdminRouter.get(
  '/:id/documents/:docId',
  requirePermission('agents.read'),
  async (req, res, next) => {
    try {
      const app = await CollectionPartnerApplicationModel.findById(req.params.id)
        .select('state city applicationReference documents')
        .lean();
      if (!app) {
        throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region.', 403, 'REGION_FORBIDDEN');
      }

      const refExists = app.documents.some((d) => String(d.documentId) === req.params.docId);
      if (!refExists) {
        throw new AppError('Document is not associated with this application.', 404, 'DOCUMENT_NOT_FOUND');
      }

      const doc = await PartnerKycDocumentModel.findById(req.params.docId)
        .select('+encryptedPayload')
        .lean();
      if (!doc || !doc.encryptedPayload) {
        throw new AppError('Document binary not found.', 404, 'DOCUMENT_NOT_FOUND');
      }

      const plainBuffer = decryptDocumentBuffer(doc.encryptedPayload);

      await recordAuditLog(req, {
        action: 'VIEW_PARTNER_KYC_DOCUMENT',
        resourceType: 'PartnerKycDocument',
        resourceId: String(doc._id),
        summary: `Viewed ${doc.documentType} (${doc.side}) for ${app.applicationReference}`,
      });

      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${doc.sanitizedName.replace(/"/g, '')}"`,
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(plainBuffer);
    } catch (err) {
      next(err);
    }
  },
);

collectionApplicationsAdminRouter.patch(
  '/:id/documents/:docId/verify',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          verificationStatus: z.enum(KYC_DOCUMENT_VERIFICATION_STATUSES),
          reviewerRemarks: z.string().trim().max(500).optional(),
        })
        .parse(req.body);

      const app = await CollectionPartnerApplicationModel.findById(req.params.id);
      if (!app) {
        throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region.', 403, 'REGION_FORBIDDEN');
      }

      const docEntry = app.documents.find((d) => String(d.documentId) === req.params.docId);
      if (!docEntry) {
        throw new AppError('Document not found on application.', 404, 'DOCUMENT_NOT_FOUND');
      }

      const now = new Date();
      const reviewerName = req.principal?.fullName ?? 'Admin';
      docEntry.verificationStatus = body.verificationStatus;
      docEntry.reviewerRemarks = body.reviewerRemarks;
      docEntry.reviewedBy = reviewerName;
      docEntry.reviewedAt = now;

      app.reviewHistory.push({
        fromStatus: app.status,
        toStatus: app.status,
        actorId: req.principal?.userId ?? 'admin',
        actorName: reviewerName,
        actorRole: req.principal?.role ?? 'ADMIN',
        note: `Document ${docEntry.documentType} (${docEntry.side}) marked ${body.verificationStatus}${
          body.reviewerRemarks ? `: ${body.reviewerRemarks}` : ''
        }`,
        timestamp: now,
      });

      await Promise.all([
        app.save(),
        PartnerKycDocumentModel.findByIdAndUpdate(docEntry.documentId, {
          verificationStatus: body.verificationStatus,
          reviewerRemarks: body.reviewerRemarks,
          reviewedBy: reviewerName,
          reviewedAt: now,
        }),
        recordAuditLog(req, {
          action: 'VERIFY_PARTNER_KYC_DOCUMENT',
          resourceType: 'CollectionPartnerApplication',
          resourceId: String(app._id),
          summary: `${docEntry.documentType} -> ${body.verificationStatus} for ${app.applicationReference}`,
        }),
      ]);

      sendSuccess(req, res, {
        applicationReference: app.applicationReference,
        documentId: String(docEntry.documentId),
        verificationStatus: docEntry.verificationStatus,
        reviewerRemarks: docEntry.reviewerRemarks,
      });
    } catch (err) {
      next(err);
    }
  },
);

collectionApplicationsAdminRouter.post(
  '/:id/documents',
  requirePermission('agents.manage'),
  async (req, res, next) => {
    try {
      const app = await CollectionPartnerApplicationModel.findById(req.params.id);
      if (!app) {
        throw new AppError('Collection partner application not found.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region.', 403, 'REGION_FORBIDDEN');
      }

      const { fields, file } = await parseMultipartSingleFile(req, MAX_KYC_DOCUMENT_BYTES);
      const documentType = fields.documentType as KycDocumentType;
      const side = (fields.side || 'SINGLE') as KycDocumentSide;

      if (!KYC_DOCUMENT_TYPES.includes(documentType)) {
        throw new AppError('Invalid KYC document type.', 400, 'INVALID_DOCUMENT_TYPE');
      }
      if (!KYC_DOCUMENT_SIDES.includes(side)) {
        throw new AppError('Invalid KYC document side.', 400, 'INVALID_DOCUMENT_SIDE');
      }

      const validated = validateKycDocumentPayload({
        buffer: file.buffer,
        originalName: file.originalName,
        mimeType: file.mimeType,
        documentType,
        side,
        maxBytes: MAX_KYC_DOCUMENT_BYTES,
      });

      const uploadToken = `KYC-${crypto.randomUUID()}`;
      const encryptedPayload = encryptDocumentBuffer(file.buffer);

      const created = await PartnerKycDocumentModel.create({
        uploadToken,
        applicationId: app._id,
        documentType,
        side,
        originalName: validated.sanitizedName,
        sanitizedName: validated.sanitizedName,
        mimeType: validated.canonicalMime,
        extension: validated.extension,
        sizeBytes: file.buffer.length,
        sha256: validated.sha256,
        encryptedPayload,
        verificationStatus: 'VERIFIED',
        reviewedBy: req.principal?.userId,
        reviewedAt: new Date(),
      });

      // Replace existing entry of same documentType + side if present
      app.documents = app.documents.filter(
        (d) => !(d.documentType === documentType && d.side === side),
      );
      app.documents.push({
        documentId: created._id,
        uploadToken: created.uploadToken,
        documentType: created.documentType,
        side: created.side,
        originalName: created.originalName,
        mimeType: created.mimeType,
        sizeBytes: created.sizeBytes,
        verificationStatus: 'VERIFIED',
        reviewedAt: new Date(),
        reviewedBy: req.principal?.userId,
      });
      await app.save();

      await recordAuditLog(req, {
        action: 'ADMIN_UPLOAD_COLLECTION_DOCUMENT',
        resourceType: 'CollectionPartnerApplication',
        resourceId: String(app._id),
        summary: `Admin uploaded ${documentType} (${side}) for ${app.applicationReference}`,
      });

      sendSuccess(req, res, {
        documentId: String(created._id),
        documentType: created.documentType,
        side: created.side,
        originalName: created.originalName,
        mimeType: created.mimeType,
        sizeBytes: created.sizeBytes,
        verificationStatus: 'VERIFIED',
      }, 201);
    } catch (err) {
      next(err);
    }
  },
);

collectionApplicationsAdminRouter.patch(
  '/:id/status',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          status: z.enum(COLLECTION_APPLICATION_STATUSES),
          note: z.string().trim().max(800).optional(),
          approvedPincodes: z.array(pincodeSchema).optional(),
        })
        .parse(req.body);

      const app = await CollectionPartnerApplicationModel.findById(req.params.id);
      if (!app) {
        throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (!isResourceInRegion(req.principal, { state: app.state, city: app.city })) {
        throw new AppError('Application is outside your assigned region.', 403, 'REGION_FORBIDDEN');
      }

      if (body.status === 'CORRECTION_REQUIRED' && !body.note?.trim()) {
        throw new AppError(
          'Specify the required corrections in the remarks before requesting correction.',
          400,
          'CORRECTION_REASON_REQUIRED',
        );
      }

      if (body.status === 'REJECTED' && !body.note?.trim()) {
        throw new AppError(
          'Specify a rejection reason in the remarks.',
          400,
          'REJECTION_REASON_REQUIRED',
        );
      }

      const prevStatus = app.status;
      const now = new Date();
      const reviewerName = req.principal?.fullName ?? 'Admin';
      const approvedPins =
        body.approvedPincodes && body.approvedPincodes.length > 0
          ? Array.from(new Set(body.approvedPincodes))
          : app.preferredPincodes;

      app.status = body.status;
      app.reviewedAt = now;
      app.reviewedBy = reviewerName;
      if (body.note?.trim()) {
        app.reviewRemarks = body.note.trim();
      }
      if (body.status === 'CORRECTION_REQUIRED') {
        app.correctionReason = body.note?.trim();
      } else if (body.status === 'REJECTED') {
        app.rejectionReason = body.note?.trim();
      } else if (body.status === 'APPROVED') {
        app.approvedPincodes = approvedPins;
        app.correctionReason = undefined;
        app.rejectionReason = undefined;
      }

      app.reviewHistory.push({
        fromStatus: prevStatus,
        toStatus: body.status,
        actorId: req.principal?.userId ?? 'admin',
        actorName: reviewerName,
        actorRole: req.principal?.role ?? 'ADMIN',
        note:
          body.note?.trim() ||
          (body.status === 'APPROVED'
            ? `Approved with PIN coverage: ${approvedPins.join(', ')}`
            : undefined),
        timestamp: now,
      });

      await app.save();

      // Synchronize linked Technician Portal user & CollectionAgent activation state
      if (body.status === 'APPROVED') {
        const effectiveRoleLabel =
          app.designation === 'Other'
            ? app.customDesignation || 'Collection Specialist'
            : app.designation;

        if (app.linkedUserId) {
          await UserModel.findByIdAndUpdate(app.linkedUserId, {
            $set: {
              status: 'ACTIVE',
              assignedStates: [app.state],
              assignedCities: [app.city],
              assignedPincodes: approvedPins,
              assignedRegions: [app.state],
              ...(app.linkedAgentId ? { collectionAgentId: app.linkedAgentId } : {}),
            },
            $addToSet: {
              roles: 'COLLECTION_AGENT',
              portalScopes: 'agent',
              permissions: {
                $each: [
                  'agent:assignment:read:own',
                  'agent:assignment:act',
                  'specimen:collect',
                  'specimen:handover',
                  'collections.update',
                ],
              },
            },
          });
        }

        if (app.linkedAgentId) {
          const reviewerUserId =
            req.principal?.userId && /^[0-9a-fA-F]{24}$/.test(req.principal.userId)
              ? req.principal.userId
              : undefined;
          await CollectionAgentModel.findByIdAndUpdate(app.linkedAgentId, {
            $set: {
              approvalStatus: 'APPROVED',
              pincodes: approvedPins,
              zone: approvedPins.join(', '),
              qualification: app.educationalQualification,
              kycVerified: true,
              agentType: effectiveRoleLabel.toLowerCase().includes('courier')
                ? 'COURIER'
                : 'PHLEBOTOMIST',
              ...(reviewerUserId ? { managingAdminId: reviewerUserId } : {}),
            },
            ...(reviewerUserId ? { $addToSet: { authorizedAdminIds: reviewerUserId } } : {}),
          });
          if (reviewerUserId) {
            await UserModel.findByIdAndUpdate(reviewerUserId, {
              $addToSet: { assignedAgentIds: app.linkedAgentId },
            });
          }
          const agentDoc = await CollectionAgentModel.findById(app.linkedAgentId)
            .select('employeeCode userId')
            .lean();
          await Promise.allSettled([
            sendPhleboActivationEmail({
              to: app.email,
              fullName: app.fullName,
              applicationReference: app.applicationReference,
              employeeCode: agentDoc?.employeeCode,
            }),
            agentDoc?.userId
              ? dispatchNotification({
                  recipientUserId: agentDoc.userId,
                  recipientPortalScope: 'agent',
                  type: 'ACCOUNT_ACTIVATED',
                  title: 'Account Activated — Welcome to Pathline!',
                  message: `Your application (${app.applicationReference}) is approved. You can now accept sample collection requests.`,
                  entityType: 'CollectionAgent',
                  entityId: String(app.linkedAgentId),
                })
              : Promise.resolve(),
          ]);
        }
      } else if (body.status === 'REJECTED') {
        if (app.linkedUserId) {
          const linked = await UserModel.findById(app.linkedUserId).select('portalScope').lean();
          if (linked?.portalScope === 'agent') {
            await UserModel.findByIdAndUpdate(app.linkedUserId, { status: 'SUSPENDED' });
          }
        }
        if (app.linkedAgentId) {
          await CollectionAgentModel.findByIdAndUpdate(app.linkedAgentId, {
            approvalStatus: 'REJECTED',
            availability: 'OFFLINE',
          });
        }
      } else {
        // Pending / Under Review / Correction Required -> keep portal access blocked
        if (app.linkedUserId) {
          const linked = await UserModel.findById(app.linkedUserId).select('portalScope').lean();
          if (linked?.portalScope === 'agent') {
            await UserModel.findByIdAndUpdate(app.linkedUserId, { status: 'INVITED' });
          }
        }
        if (app.linkedAgentId) {
          await CollectionAgentModel.findByIdAndUpdate(app.linkedAgentId, {
            approvalStatus: 'PENDING',
            availability: 'OFFLINE',
          });
        }
      }

      await recordAuditLog(req, {
        action: 'UPDATE_COLLECTION_APPLICATION_STATUS',
        resourceType: 'CollectionPartnerApplication',
        resourceId: String(app._id),
        summary: `${app.applicationReference} status ${prevStatus} -> ${body.status}`,
      });

      sendSuccess(req, res, {
        _id: app._id,
        applicationReference: app.applicationReference,
        status: app.status,
        approvedPincodes: app.approvedPincodes,
        reviewedAt: app.reviewedAt,
        reviewedBy: app.reviewedBy,
      });
    } catch (err) {
      next(err);
    }
  },
);
