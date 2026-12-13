import { Router, type Request, type Router as RouterType } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { HealthPackageModel } from '../../models/Catalogue.js';
import { BookingModel, MedicalReportModel } from '../../models/Operations.js';
import { SupportTicketModel } from '../../models/Finance.js';
import {
  CallbackRequestModel,
  CustomerReviewModel,
  PartnerApplicationModel,
} from '../../models/ControlTower.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

export const customerRouter: RouterType = Router();

function extractCustomerUserId(req: Request): string {
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId?: string };
    if (!decoded.userId) {
      throw new AppError('Invalid customer session token', 401, 'INVALID_TOKEN');
    }
    return decoded.userId;
  } catch {
    throw new AppError('Invalid or expired session token', 401, 'INVALID_TOKEN');
  }
}

const createCustomerBookingSchema = z.object({
  customerName: z.string().min(2),
  patientName: z.string().min(2),
  state: z.string().min(2),
  city: z.string().min(2),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/),
  addressSummary: z.string().min(3),
  laboratoryName: z.string().min(2),
  testsSummary: z.array(z.string()).min(1),
  appointmentDate: z.string().min(4),
  appointmentSlot: z.string().min(3),
  totalPaise: z.coerce.number().int().min(100),
  packageId: z.string().optional(),
  memberCount: z.union([z.literal(1), z.literal(2)]).default(1),
});

customerRouter.post('/bookings', async (req, res, next) => {
  try {
    const body = createCustomerBookingSchema.parse(req.body);
    if (body.packageId) {
      const pkg = await HealthPackageModel.findOne({ _id: body.packageId, isActive: true }).lean();
      if (!pkg) throw new AppError('Health package is unavailable', 404, 'PACKAGE_UNAVAILABLE');
      const expectedPrice = body.memberCount === 2
        ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2)
        : pkg.pricePaise;
      if (body.totalPaise !== expectedPrice) {
        throw new AppError('Package price has changed. Refresh checkout and confirm again.', 409, 'PRICE_CHANGED');
      }
    }
    const bookingNumber = `PL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const created = await BookingModel.create({
      ...body,
      customerPhoneMasked: '+91-98****0000',
      bookingNumber,
      status: 'AGENT_ASSIGNMENT_PENDING',
      paymentStatus: 'PAID',
      dispatchEligibleAt: new Date(),
      statusHistory: [
        {
          from: 'PENDING_PAYMENT',
          to: 'AGENT_ASSIGNMENT_PENDING',
          actorId: 'customer',
          actorRole: 'CUSTOMER',
          reason: 'Customer checkout confirmed',
          timestamp: new Date(),
        },
      ],
    });
    emitSyncEvent('booking:updated', {
      bookingId: String(created._id),
      bookingNumber: created.bookingNumber,
      city: created.city,
      state: created.state,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/bookings', async (req, res, next) => {
  try {
    const bookings = await BookingModel.find().sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(req, res, bookings);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/bookings/:id', async (req, res, next) => {
  try {
    const booking = await BookingModel.findOne({
      $or: [
        { bookingNumber: req.params.id },
        { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null },
      ],
    }).lean();
    if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, booking);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reports', async (req, res, next) => {
  try {
    const reports = await MedicalReportModel.find().sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(req, res, reports);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reports/:id', async (req, res, next) => {
  try {
    const report = await MedicalReportModel.findOne({
      $or: [
        { reportNumber: req.params.id },
        { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null },
      ],
    }).lean();
    if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, report);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/tickets', async (req, res, next) => {
  try {
    const tickets = await SupportTicketModel.find().sort({ createdAt: -1 }).limit(20).lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/tickets', async (req, res, next) => {
  try {
    const body = z
      .object({
        customerName: z.string().min(2).default('Customer'),
        category: z.string().min(2),
        subject: z.string().min(3),
      })
      .parse(req.body);
    const created = await SupportTicketModel.create({
      ...body,
      ticketNumber: `SUP-${Date.now().toString().slice(-6)}`,
      priority: 'MEDIUM',
      status: 'OPEN',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/partner-applications', async (req, res, next) => {
  try {
    const body = z
      .object({
        partnerType: z.enum(['COLLECTION_PARTNER', 'LABORATORY_PARTNER']),
        applyingRole: z.enum(['PHLEBOTOMIST', 'SPECIMEN_TRANSPORTATION']).optional(),
        applicantName: z.string().min(2),
        designation: z.string().optional(),
        organizationName: z.string().optional(),
        laboratoryType: z.string().optional(),
        branchCount: z.coerce.number().int().min(1).optional(),
        website: z.string().optional(),
        yearsOfOperation: z.coerce.number().int().min(0).optional(),
        phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
        alternatePhone: z
          .string()
          .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
          .optional()
          .or(z.literal('')),
        email: z.string().email(),
        state: z.string().min(2),
        city: z.string().min(2),
        primaryPincode: z
          .string()
          .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code')
          .optional(),
        laboratoryAddress: z.string().optional(),
        pincodes: z.array(z.string()).default([]),
        roleOrBranches: z.string().min(1).default('1 Branch'),
        qualification: z.string().optional(),
        otherQualification: z.string().optional(),
        collectionExperience: z.string().optional(),
        currentOrganization: z.string().optional(),
        transportationMode: z.string().optional(),
        drivingLicenceAvailable: z.boolean().optional(),
        vehicleAvailable: z.boolean().optional(),
        logisticsExperience: z.string().optional(),
        availabilityPreference: z.string().optional(),
        testingCategories: z.array(z.string()).default([]),
        accreditationStatus: z.string().optional(),
        dailyTestingCapacity: z.coerce.number().int().min(0).optional(),
        additionalInformation: z.string().max(1500).optional(),
        consentAccepted: z.boolean().optional(),
        privacyPolicyAccepted: z.boolean().optional(),
        marketingConsent: z.boolean().optional(),
      })
      .parse(req.body);

    if (body.applyingRole === 'PHLEBOTOMIST' && !body.qualification) {
      throw new AppError(
        'Qualification is required for clinical collection applicants',
        400,
        'QUALIFICATION_REQUIRED',
      );
    }
    if (body.applyingRole === 'SPECIMEN_TRANSPORTATION' && !body.transportationMode) {
      throw new AppError(
        'Transportation mode is required for specimen transportation applicants',
        400,
        'TRANSPORT_MODE_REQUIRED',
      );
    }

    const normalizedEmail = body.email.toLowerCase().trim();
    const duplicate = await PartnerApplicationModel.findOne({
      email: normalizedEmail,
      partnerType: body.partnerType,
      status: { $nin: ['REJECTED', 'WITHDRAWN'] },
      createdAt: { $gte: new Date(Date.now() - 5000) },
    }).lean();
    if (duplicate) {
      throw new AppError(
        `An active application (${duplicate.applicationCode}) already exists for this email address`,
        409,
        'DUPLICATE_APPLICATION',
      );
    }

    const created = await PartnerApplicationModel.create({
      ...body,
      alternatePhone: body.alternatePhone || undefined,
      email: normalizedEmail,
      consentTimestamp: body.consentAccepted ? new Date() : undefined,
      applicationCode: `APP-${Date.now().toString().slice(-6)}`,
      status: 'SUBMITTED',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/callbacks', async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().min(2),
        organizationName: z.string().optional(),
        phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
        testOrPackage: z.string().optional(),
        preferredTime: z.string().optional(),
        state: z.string().default('Gujarat'),
        city: z.string().default('Ahmedabad'),
        pincode: z.string().regex(/^[1-9][0-9]{5}$/).optional(),
        packageId: z.string().optional(),
        consentToContact: z.boolean().default(true),
      })
      .parse(req.body);

    const existing = await CallbackRequestModel.findOne({
      phone: body.phone,
      testOrPackage: body.testOrPackage,
      city: body.city,
      status: { $in: ['PENDING', 'CONTACTED'] },
      createdAt: { $gte: new Date(Date.now() - 30 * 60 * 1000) },
    }).lean();
    if (existing) {
      sendSuccess(req, res, existing, 200);
      return;
    }

    const created = await CallbackRequestModel.create({
      ...body,
      requestCode: `CB-${Date.now().toString().slice(-6)}`,
      status: 'PENDING',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reviews', async (req, res, next) => {
  try {
    const reviews = await CustomerReviewModel.find({
      moderationStatus: 'APPROVED',
      consentToPublicDisplay: true,
    })
      .sort({ createdAt: -1 })
      .limit(24)
      .select('displayName city state rating comment reviewTarget verifiedBooking createdAt isDevSeed')
      .lean();

    const totalCount = reviews.length;
    const averageRating =
      totalCount > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1))
        : 0;

    sendSuccess(req, res, {
      reviews,
      aggregate: { averageRating, totalCount },
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/reviews', async (req, res, next) => {
  try {
    const customerId = extractCustomerUserId(req);
    const body = z
      .object({
        bookingId: z.string().min(4),
        displayName: z.string().min(2).max(60),
        rating: z.coerce.number().int().min(1).max(5),
        comment: z.string().min(10).max(600),
        reviewTarget: z.enum(['PLATFORM', 'COLLECTION', 'LABORATORY']).default('PLATFORM'),
        consentToPublicDisplay: z.boolean().default(false),
      })
      .parse(req.body);

    const booking = await BookingModel.findById(body.bookingId).lean();
    if (!booking) {
      throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }
    if (!['COMPLETED', 'REPORT_PUBLISHED'].includes(booking.status)) {
      throw new AppError(
        'Reviews can be submitted after booking completion or report release',
        400,
        'BOOKING_NOT_ELIGIBLE',
      );
    }

    const sanitizedComment = body.comment.replace(/[<>]/g, '').trim();
    const existing = await CustomerReviewModel.findOne({
      bookingId: body.bookingId,
      reviewTarget: body.reviewTarget,
    });
    if (existing) {
      throw new AppError('A review already exists for this booking', 409, 'DUPLICATE_REVIEW');
    }

    const created = await CustomerReviewModel.create({
      bookingId: body.bookingId,
      customerId,
      displayName: body.displayName.replace(/[<>]/g, '').trim(),
      city: booking.city,
      state: booking.state,
      rating: body.rating,
      comment: sanitizedComment,
      reviewTarget: body.reviewTarget,
      verifiedBooking: true,
      consentToPublicDisplay: body.consentToPublicDisplay,
      moderationStatus: 'PENDING',
      isDevSeed: false,
    });

    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

customerRouter.patch('/reviews/:id/consent', async (req, res, next) => {
  try {
    const customerId = extractCustomerUserId(req);
    const body = z.object({ consentToPublicDisplay: z.boolean() }).parse(req.body);
    const review = await CustomerReviewModel.findById(req.params.id);
    if (!review) {
      throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
    }
    if (review.customerId !== customerId) {
      throw new AppError('You can only update consent on your own review', 403, 'FORBIDDEN');
    }
    review.consentToPublicDisplay = body.consentToPublicDisplay;
    await review.save();
    sendSuccess(req, res, review);
  } catch (err) {
    next(err);
  }
});
