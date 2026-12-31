import crypto from 'node:crypto';
import argon2 from 'argon2';
import { Router, type Router as RouterType } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  COLLECTION_TERMS_VERSION,
  COLLECTION_PRIVACY_VERSION,
  KYC_DOCUMENT_SIDES,
  KYC_DOCUMENT_TYPES,
  MAX_KYC_DOCUMENT_BYTES,
  collectionPartnerOnboardingSchema,
  normalizeIndianPhone,
  type KycDocumentSide,
  type KycDocumentType,
} from '@pathline/validation';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  CollectionPartnerApplicationModel,
  PartnerKycDocumentModel,
} from '../../models/CollectionOnboarding.js';
import { ServiceAreaModel } from '../../models/Location.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { UserModel } from '../../models/User.js';
import {
  encryptDocumentBuffer,
  parseMultipartSingleFile,
  validateKycDocumentPayload,
} from '../../utils/documentSecurity.js';
import { sendPhleboSubmissionEmail } from '../../services/emailService.js';
import { sendSuccess } from '../../utils/response.js';

export const collectionOnboardingRouter: RouterType = Router();

const onboardingCheckLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const documentUploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const applicationSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

function buildApplicationReference(): string {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `PL-CP-${ym}-${randomHex}`;
}

collectionOnboardingRouter.get('/check-availability', onboardingCheckLimiter, async (req, res, next) => {
  try {
    const emailRaw = String(req.query.email ?? '').trim().toLowerCase();
    const phoneRaw = normalizeIndianPhone(String(req.query.phone ?? ''));

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw);
    const phoneValid = /^[6-9]\d{9}$/.test(phoneRaw);

    let emailConflict = false;
    let phoneConflict = false;

    if (emailValid) {
      const [existingUser, existingApp] = await Promise.all([
        UserModel.exists({ email: emailRaw, portalScope: 'agent' }),
        CollectionPartnerApplicationModel.exists({
          email: emailRaw,
          status: { $in: ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED'] },
        }),
      ]);
      emailConflict = Boolean(existingUser || existingApp);
    }

    if (phoneValid) {
      const [existingUser, existingApp, existingAgent] = await Promise.all([
        UserModel.exists({ phone: phoneRaw, portalScope: 'agent' }),
        CollectionPartnerApplicationModel.exists({
          phone: phoneRaw,
          status: { $in: ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED'] },
        }),
        CollectionAgentModel.exists({ phone: phoneRaw, approvalStatus: { $in: ['PENDING', 'APPROVED'] } }),
      ]);
      phoneConflict = Boolean(existingUser || existingApp || existingAgent);
    }

    sendSuccess(req, res, {
      emailAvailable: emailValid ? !emailConflict : null,
      phoneAvailable: phoneValid ? !phoneConflict : null,
      conflictDetected: emailConflict || phoneConflict,
    });
  } catch (err) {
    next(err);
  }
});

collectionOnboardingRouter.post('/documents', documentUploadLimiter, async (req, res, next) => {
  try {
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
      applicationId: null,
      documentType,
      side,
      originalName: validated.sanitizedName,
      sanitizedName: validated.sanitizedName,
      mimeType: validated.canonicalMime,
      extension: validated.extension,
      sizeBytes: file.buffer.length,
      sha256: validated.sha256,
      encryptedPayload,
      verificationStatus: 'PENDING',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    sendSuccess(
      req,
      res,
      {
        uploadToken: created.uploadToken,
        documentType: created.documentType,
        side: created.side,
        originalName: created.originalName,
        mimeType: created.mimeType,
        sizeBytes: created.sizeBytes,
        uploadedAt: (created as { createdAt?: Date }).createdAt ?? new Date(),
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

collectionOnboardingRouter.delete('/documents/:uploadToken', async (req, res, next) => {
  try {
    const { uploadToken } = req.params;
    const deleted = await PartnerKycDocumentModel.findOneAndDelete({
      uploadToken,
      applicationId: null,
    });
    if (!deleted) {
      throw new AppError('Draft upload not found or already attached.', 404, 'UPLOAD_NOT_FOUND');
    }
    sendSuccess(req, res, { deleted: true, uploadToken });
  } catch (err) {
    next(err);
  }
});

collectionOnboardingRouter.post('/applications', applicationSubmitLimiter, async (req, res, next) => {
  try {
    const idempotencyKey = req.header('Idempotency-Key')?.trim() || undefined;
    if (idempotencyKey) {
      const existingByKey = await CollectionPartnerApplicationModel.findOne({
        idempotencyKey,
      }).lean();
      if (existingByKey) {
        sendSuccess(req, res, {
          applicationReference: existingByKey.applicationReference,
          applicantName: existingByKey.fullName,
          status: existingByKey.status,
          preferredPincodes: existingByKey.preferredPincodes,
          submittedAt: existingByKey.submittedAt,
          notificationDispatched: false,
        });
        return;
      }
    }

    const parsed = collectionPartnerOnboardingSchema.parse(req.body);

    // 1. Prevent duplicate registrations on email or mobile without leaking internal data
    const [existingIdentityUser, existingApp, existingAgent] = await Promise.all([
      UserModel.findOne({ $or: [{ email: parsed.email }, { phone: parsed.phone }] }),
      CollectionPartnerApplicationModel.findOne({
        $or: [{ email: parsed.email }, { phone: parsed.phone }],
        status: { $in: ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'CORRECTION_REQUIRED', 'APPROVED'] },
      }).lean(),
      CollectionAgentModel.findOne({
        phone: parsed.phone,
        approvalStatus: { $in: ['PENDING', 'APPROVED'] },
      }).lean(),
    ]);

    if (existingApp) {
      throw new AppError(
        `An application (${existingApp.applicationReference}) already exists with this email or mobile number. Use Track Application or Unified Sign In.`,
        409,
        'DUPLICATE_APPLICATION',
      );
    }

    const alreadyAgent =
      existingIdentityUser &&
      (existingIdentityUser.portalScope === 'agent' ||
        (existingIdentityUser.portalScopes ?? []).includes('agent'));

    if (alreadyAgent || existingAgent) {
      throw new AppError(
        'An account with this email or mobile number already exists in the Collection Partner network. Please sign in or contact support.',
        409,
        'ACCOUNT_EXISTS',
      );
    }

    // 2. Revalidate all preferred service PIN codes against active Pathline serviceability & partner labs
    const [activeAreas, activeLabs] = await Promise.all([
      ServiceAreaModel.find({
        pincode: { $in: parsed.preferredPincodes },
        isActive: { $ne: false },
        $or: [{ homeCollectionAvailable: true }, { isServiceable: true }],
      })
        .populate('cityId')
        .lean(),
      LaboratoryModel.find({
        isActive: true,
        verificationStatus: 'APPROVED',
        pincodes: { $in: parsed.preferredPincodes },
      })
        .select('pincodes')
        .lean(),
    ]);

    const activePinSet = new Set([
      ...activeAreas
        .filter((area) => {
          const cityDoc = area.cityId as { isActive?: boolean } | null | undefined;
          return cityDoc?.isActive !== false;
        })
        .map((area) => area.pincode),
      ...activeLabs.flatMap((lab) => lab.pincodes ?? []),
    ]);

    const invalidPins = parsed.preferredPincodes.filter((pin) => !activePinSet.has(pin));
    if (invalidPins.length > 0) {
      throw new AppError(
        `Selected PIN code(s) are not currently eligible for collection coverage: ${invalidPins.join(', ')}`,
        400,
        'INVALID_SERVICE_PINCODES',
      );
    }

    // 3. Revalidate uploaded KYC documents in private storage
    const uploadTokens = Array.from(new Set(parsed.documents.map((d) => d.uploadToken)));
    const storedDocs = await PartnerKycDocumentModel.find({
      uploadToken: { $in: uploadTokens },
      applicationId: null,
    });

    const docByToken = new Map(storedDocs.map((d) => [d.uploadToken, d]));
    const docRefs = parsed.documents.map((docReq) => {
      const found = docByToken.get(docReq.uploadToken);
      if (
        !found ||
        found.documentType !== docReq.documentType ||
        found.side !== docReq.side
      ) {
        throw new AppError(
          `Uploaded document reference for ${docReq.documentType} is invalid or expired. Please re-upload.`,
          400,
          'INVALID_KYC_DOCUMENT',
        );
      }
      return {
        documentId: found._id,
        uploadToken: found.uploadToken,
        documentType: found.documentType,
        side: found.side,
        originalName: found.originalName,
        mimeType: found.mimeType,
        sizeBytes: found.sizeBytes,
        verificationStatus: 'PENDING' as const,
      };
    });

    const passwordHash = await argon2.hash(parsed.password);
    const effectiveRoleLabel =
      parsed.designation === 'Other'
        ? parsed.customDesignation?.trim() || 'Collection Specialist'
        : parsed.designation;

    // 4. Provision pending portal account + pending agent profile + onboarding application atomically
    let createdUserId: string | null = null;
    let reusedExistingUser = false;
    let createdAgentId: string | null = null;
    let createdAppId: string | null = null;

    try {
      if (existingIdentityUser) {
        reusedExistingUser = true;
        createdUserId = String(existingIdentityUser._id);
      } else {
        const user = await UserModel.create({
          email: parsed.email,
          phone: parsed.phone,
          fullName: parsed.fullName,
          passwordHash,
          role: 'COLLECTION_AGENT',
          roles: ['COLLECTION_AGENT'],
          portalScope: 'agent',
          portalScopes: ['agent'],
          scopeType: 'REGIONAL',
          assignedStates: [parsed.state],
          assignedCities: [parsed.city],
          assignedPincodes: [],
          permissions: [],
          assignedRegions: [parsed.state],
          mfaEnabled: false,
          status: 'INVITED',
        });
        createdUserId = String(user._id);
      }

      const agent = await CollectionAgentModel.create({
        userId: createdUserId,
        fullName: parsed.fullName,
        phone: parsed.phone,
        agentType: effectiveRoleLabel.toLowerCase().includes('courier')
          ? 'COURIER'
          : 'PHLEBOTOMIST',
        qualification: parsed.educationalQualification,
        state: parsed.state,
        city: parsed.city,
        zone: parsed.preferredPincodes.join(', '),
        pincodes: [],
        approvalStatus: 'PENDING',
        availability: 'OFFLINE',
        activeAssignments: 0,
        completedCollections: 0,
      });
      createdAgentId = String(agent._id);

      const applicationReference = buildApplicationReference();
      const consentTimestamp = new Date();
      const submittedAt = new Date();

      const application = await CollectionPartnerApplicationModel.create({
        applicationReference,
        idempotencyKey,
        fullName: parsed.fullName,
        phone: parsed.phone,
        email: parsed.email,
        passwordHash,
        dateOfBirth: new Date(`${parsed.dateOfBirth}T00:00:00.000Z`),
        gender: parsed.gender,
        residentialAddress: parsed.residentialAddress,
        city: parsed.city,
        state: parsed.state,
        residentialPincode: parsed.residentialPincode,
        designation: parsed.designation,
        customDesignation: parsed.customDesignation || undefined,
        specialization: parsed.specialization || undefined,
        totalExperienceYears: parsed.totalExperienceYears,
        educationalQualification: parsed.educationalQualification,
        certification: parsed.certification || undefined,
        professionalRegNumber: parsed.professionalRegNumber || undefined,
        engagementType: parsed.engagementType,
        preferredPincodes: parsed.preferredPincodes,
        approvedPincodes: [],
        languagesKnown: parsed.languagesKnown,
        regionalLanguages: parsed.regionalLanguages,
        vehicleLicenseStatus: parsed.vehicleLicenseStatus,
        drivingLicenseNumber: parsed.drivingLicenseNumber || undefined,
        declarationAccepted: parsed.declarationAccepted,
        termsAccepted: parsed.termsAccepted,
        consentTimestamp,
        termsVersion: parsed.termsVersion || COLLECTION_TERMS_VERSION,
        privacyPolicyVersion: parsed.privacyPolicyVersion || COLLECTION_PRIVACY_VERSION,
        documents: docRefs,
        status: 'PENDING_VERIFICATION',
        submittedAt,
        linkedUserId: createdUserId,
        linkedAgentId: agent._id,
        reviewHistory: [
          {
            fromStatus: 'NEW',
            toStatus: 'PENDING_VERIFICATION',
            actorId: createdUserId,
            actorName: parsed.fullName,
            actorRole: 'APPLICANT',
            note: 'Application submitted via Collection Partner onboarding form',
            timestamp: submittedAt,
          },
        ],
      });
      createdAppId = String(application._id);

      await PartnerKycDocumentModel.updateMany(
        { _id: { $in: storedDocs.map((d) => d._id) } },
        {
          $set: { applicationId: application._id },
          $unset: { expiresAt: '' },
        },
      );

      logger.info(
        {
          applicationReference: application.applicationReference,
          city: application.city,
          state: application.state,
          preferredPincodesCount: application.preferredPincodes.length,
        },
        'Collection partner onboarding application submitted',
      );

      const emailResult = await sendPhleboSubmissionEmail({
        to: application.email,
        fullName: application.fullName,
        applicationReference: application.applicationReference,
        city: application.city,
        state: application.state,
      }).catch(() => ({ sent: false }));

      sendSuccess(
        req,
        res,
        {
          applicationReference: application.applicationReference,
          applicantName: application.fullName,
          status: application.status,
          preferredPincodes: application.preferredPincodes,
          submittedAt: application.submittedAt,
          notificationDispatched: emailResult.sent,
        },
        201,
      );
    } catch (innerErr) {
      // Compensating cleanup if transaction-less Mongo standalone fails midway
      await Promise.allSettled([
        createdAppId ? CollectionPartnerApplicationModel.deleteOne({ _id: createdAppId }) : Promise.resolve(),
        createdAgentId ? CollectionAgentModel.deleteOne({ _id: createdAgentId }) : Promise.resolve(),
        createdUserId && !reusedExistingUser
          ? UserModel.deleteOne({ _id: createdUserId })
          : Promise.resolve(),
      ]);
      throw innerErr;
    }
  } catch (err) {
    next(err);
  }
});

collectionOnboardingRouter.post('/track', onboardingCheckLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        applicationReference: z.string().trim().min(6),
        contact: z.string().trim().min(5),
      })
      .parse(req.body);

    const refUpper = body.applicationReference.toUpperCase();
    const normalizedPhone = normalizeIndianPhone(body.contact);
    const normalizedEmail = body.contact.toLowerCase();

    const application = await CollectionPartnerApplicationModel.findOne({
      applicationReference: refUpper,
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
    }).lean();

    if (!application) {
      throw new AppError(
        'No matching application found. Verify your Application Reference ID and registered mobile number or email.',
        404,
        'APPLICATION_NOT_FOUND',
      );
    }

    sendSuccess(req, res, {
      applicationReference: application.applicationReference,
      applicantName: application.fullName,
      status: application.status,
      city: application.city,
      state: application.state,
      preferredPincodes: application.preferredPincodes,
      approvedPincodes: application.approvedPincodes,
      submittedAt: application.submittedAt,
      reviewedAt: application.reviewedAt ?? null,
      correctionReason: application.correctionReason ?? null,
      rejectionReason: application.rejectionReason ?? null,
      documents: application.documents.map((doc) => ({
        documentType: doc.documentType,
        side: doc.side,
        originalName: doc.originalName,
        verificationStatus: doc.verificationStatus,
        reviewerRemarks: doc.reviewerRemarks ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});
