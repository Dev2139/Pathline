import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import { BookingModel, MedicalReportModel } from '../../models/Operations.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { PartnerApplicationModel, CallbackRequestModel } from '../../models/ControlTower.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

export const customerRouter: RouterType = Router();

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
});

customerRouter.post('/bookings', async (req, res, next) => {
  try {
    const body = createCustomerBookingSchema.parse(req.body);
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
      $or: [{ bookingNumber: req.params.id }, { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }],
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
      $or: [{ reportNumber: req.params.id }, { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }],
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
        applicantName: z.string().min(2),
        organizationName: z.string().optional(),
        phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
        email: z.string().email(),
        state: z.string().min(2),
        city: z.string().min(2),
        pincodes: z.array(z.string()).default([]),
        roleOrBranches: z.string().min(2),
      })
      .parse(req.body);

    const created = await PartnerApplicationModel.create({
      ...body,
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
        phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
        testOrPackage: z.string().optional(),
        state: z.string().default('Gujarat'),
        city: z.string().default('Ahmedabad'),
      })
      .parse(req.body);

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
