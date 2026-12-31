import { generateBookingCode } from '../../utils/bookingCode.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  HealthPackageModel,
  TestModel,
  publicCatalogueFilter,
  standaloneTestFilter,
} from '../../models/Catalogue.js';
import { buildActiveStateRegexList, isStateOperational } from '../../utils/franchiseCatalogue.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { BookingModel } from '../../models/Operations.js';
import {
  BookingPatientModel,
  CollectionSlotModel,
  CustomerAccountModel,
  CustomerAddressModel,
  CustomerOrderModel,
  CustomerPatientModel,
  CustomerPaymentModel,
} from '../../models/CustomerBooking.js';
import { AppError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { normalizePhoneInput } from '../../services/identityService.js';
import { dispatchBookingToAgents } from '../../services/dispatchService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import {
  collectionPinVerifier,
  encryptCollectionPin,
  generateCollectionPin,
} from '../../utils/collectionPin.js';
import { resolvePackageOffering } from '../../utils/catalogHelpers.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { sendSuccess } from '../../utils/response.js';
import { getAgentPrincipal } from './agentAuthContext.js';
import { afterResponse } from '../../utils/afterResponse.js';

export const agentRegisterOrderRouter: RouterType = Router();

const PUBLISHED_STATUSES = ['APPROVED', 'PUBLISHED'] as const;

function todayIst(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function nowTimeIst(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

function maskPhone(phone: string): string {
  return phone.replace(/^(\+91)?(\d{2})\d{4}(\d{4})$/, '$2••••$3');
}

const registerOrderSchema = z.object({
  routingMode: z.enum(['SELF_COLLECT', 'SAMPLE_ONLY', 'LEAD_ONLY_POOL']),
  items: z
    .array(
      z.object({
        itemType: z.enum(['PACKAGE', 'TEST']),
        itemId: z.string().min(1),
        memberCount: z.number().int().min(1).max(4).default(1),
      }),
    )
    .min(1)
    .max(10),
  patientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(15),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  gender: z.enum(['Male', 'Female', 'Other']).default('Other'),
  ageYears: z.number().int().min(1).max(120).default(32),
  addressSummary: z.string().trim().min(5).max(300),
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotId: z.string().min(1),
  paymentMethod: z.enum(['PAY_AT_COLLECTION', 'ONLINE']).default('ONLINE'),
  collectionInstructions: z.string().trim().max(400).optional(),
  patientConsentConfirmed: z.boolean().optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

agentRegisterOrderRouter.get('/catalog', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const itemTypeFilter =
      typeof req.query.type === 'string' ? req.query.type.toUpperCase() : 'ALL';
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    const cityName =
      (typeof req.query.city === 'string' && req.query.city.trim()) ||
      agent?.city ||
      principal.city;

    const requestedPincode =
      typeof req.query.pincode === 'string' && /^[1-9]\d{5}$/.test(req.query.pincode.trim())
        ? req.query.pincode.trim()
        : undefined;
    const activeStates = await buildActiveStateRegexList();
    let matchingLabs = await LaboratoryModel.find({
      isActive: true,
      verificationStatus: 'APPROVED',
      businessModel: 'FRANCHISE',
      state: { $in: activeStates },
      ...(requestedPincode
        ? { pincodes: requestedPincode }
        : cityName
          ? { city: new RegExp(`^${cityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          : {}),
    })
      .select('name city state reportTurnaroundHours pincodes')
      .lean();

    if (matchingLabs.length === 0 || env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
      const fallbackLabs = await LaboratoryModel.find({
        isActive: true,
        verificationStatus: 'APPROVED',
      })
        .select('name city state reportTurnaroundHours pincodes')
        .lean();
      if (fallbackLabs.length > 0) {
        const seen = new Set(matchingLabs.map((l) => String(l._id)));
        matchingLabs = [
          ...matchingLabs,
          ...fallbackLabs.filter((l) => !seen.has(String(l._id))),
        ];
      }
    }

    const labMap = new Map(matchingLabs.map((l) => [String(l._id), l]));

    const [packages, tests, serviceAreas] = await Promise.all([
      itemTypeFilter === 'TESTS'
        ? Promise.resolve([])
        : HealthPackageModel.find({
            ...publicCatalogueFilter,
            isActive: true,
            publicationStatus: { $in: PUBLISHED_STATUSES },
          })
            .sort({ displayOrder: 1, recommendationPriority: -1 })
            .limit(80)
            .lean(),
      itemTypeFilter === 'PACKAGES'
        ? Promise.resolve([])
        : TestModel.find({
            ...standaloneTestFilter,
            isActive: true,
          })
            .sort({ name: 1 })
            .limit(120)
            .lean(),
      ServiceAreaModel.find({
        isActive: true,
        homeCollectionAvailable: true,
        ...(agent?.city ? { cityName: new RegExp(`^${agent.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } : {}),
      })
        .select('pincode locality areaName cityName state')
        .limit(80)
        .lean(),
    ]);

    const mappedPackages = packages
      .map((pkg) => {
        const offering = resolvePackageOffering(pkg, {
          city: cityName,
          matchingLabs: matchingLabs as never,
        });
        return {
          itemType: 'PACKAGE' as const,
          id: String(pkg._id),
          slug: pkg.slug,
          code: pkg.packageCode ?? pkg.slug.toUpperCase(),
          name: pkg.name,
          category: pkg.categorySlug?.replace(/-/g, ' ') || 'Health Package',
          laboratoryId: offering.laboratoryId ? String(offering.laboratoryId) : undefined,
          laboratoryName: offering.laboratoryName,
          includedTestNames: pkg.includedTestNames ?? [],
          parameterCount: pkg.parameterCount ?? pkg.includedTestNames?.length ?? 1,
          fastingRequired: offering.fastingRequired ?? pkg.fastingRequired,
          fastingHours: offering.fastingHours ?? pkg.fastingHours,
          preparation: offering.preparation ?? pkg.preparation,
          sampleType: pkg.sampleTypes?.[0] || 'Blood',
          mrpPaise: offering.mrpPaise,
          pricePaise: offering.pricePaise,
          collectionChargesPaise: offering.collectionChargesPaise ?? 0,
          available:
            env.TEST_UNIVERSAL_AREA_AVAILABILITY ||
            (offering.available && offering.homeCollectionAvailable !== false),
        };
      })
      .filter((item) => item.available);

    const mappedTests = tests
      .map((t) => {
        const lab =
          (t.laboratoryId ? labMap.get(String(t.laboratoryId)) : undefined) ??
          matchingLabs.find((l) => l.name === t.laboratoryName) ??
          matchingLabs[0];
        return {
          itemType: 'TEST' as const,
          id: String(t._id),
          slug: t.slug,
          code: t.code,
          name: t.name,
          category: t.categorySlug?.replace(/-/g, ' ') || 'Diagnostic Test',
          laboratoryId: lab ? String(lab._id) : t.laboratoryId ? String(t.laboratoryId) : undefined,
          laboratoryName: lab?.name ?? t.laboratoryName,
          includedTestNames: [t.name],
          parameterCount: t.parameterCount ?? 1,
          fastingRequired: t.fastingRequired,
          fastingHours: t.fastingHours,
          preparation: t.preparation,
          sampleType: t.sampleType,
          mrpPaise: t.mrpPaise,
          pricePaise: t.pricePaise,
          collectionChargesPaise: t.collectionChargesPaise ?? 0,
          available:
            env.TEST_UNIVERSAL_AREA_AVAILABILITY ||
            (t.homeCollectionAvailable !== false && Boolean(lab)),
        };
      })
      .filter((item) => item.available);

    const combined = [...mappedPackages, ...mappedTests].filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.laboratoryName.toLowerCase().includes(q) ||
        item.includedTestNames.some((n) => n.toLowerCase().includes(q))
      );
    });

    sendSuccess(req, res, {
      items: combined,
      agentPincodes: agent?.pincodes ?? [],
      serviceableAreas: serviceAreas,
      payAtCollectionEnabled: false,
    });
  } catch (err) {
    next(err);
  }
});

agentRegisterOrderRouter.get('/slots', async (req, res, next) => {
  try {
    const pincode = typeof req.query.pincode === 'string' ? req.query.pincode.trim() : '';
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : todayIst();
    if (!/^[1-9]\d{5}$/.test(pincode) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError('Valid pincode and YYYY-MM-DD date are required.', 400, 'INVALID_QUERY');
    }

    const today = todayIst();
    if (date < today) {
      sendSuccess(req, res, []);
      return;
    }

    const labFilter: Record<string, unknown> = env.TEST_UNIVERSAL_AREA_AVAILABILITY
      ? {
          isActive: true,
          verificationStatus: 'APPROVED',
          businessModel: 'FRANCHISE',
        }
      : {
          pincodes: pincode,
          isActive: true,
          verificationStatus: 'APPROVED',
        };
    let lab =
      typeof req.query.laboratoryId === 'string' && mongoose.isValidObjectId(req.query.laboratoryId)
        ? await LaboratoryModel.findOne({ ...labFilter, _id: req.query.laboratoryId })
            .sort({ rating: -1 })
            .lean()
        : null;
    if (!lab) {
      lab = await LaboratoryModel.findOne(labFilter).sort({ rating: -1 }).lean();
    }
    if (!lab) {
      sendSuccess(req, res, []);
      return;
    }

    let slots = await CollectionSlotModel.find({
      laboratoryId: lab._id,
      pincode,
      date,
      isActive: true,
    })
      .sort({ startTime: 1 })
      .lean();

    if (slots.length === 0) {
      const defaults = [
        { startTime: '06:30', endTime: '07:30', capacity: 8 },
        { startTime: '07:30', endTime: '08:30', capacity: 8 },
        { startTime: '08:30', endTime: '09:30', capacity: 8 },
        { startTime: '09:30', endTime: '10:30', capacity: 6 },
        { startTime: '11:00', endTime: '12:00', capacity: 6 },
        { startTime: '16:00', endTime: '17:00', capacity: 6 },
        { startTime: '17:30', endTime: '18:30', capacity: 6 },
      ];
      for (const s of defaults) {
        await CollectionSlotModel.updateOne(
          { laboratoryId: lab._id, pincode, date, startTime: s.startTime, endTime: s.endTime },
          {
            $setOnInsert: {
              laboratoryId: lab._id,
              pincode,
              date,
              startTime: s.startTime,
              endTime: s.endTime,
              capacity: s.capacity,
              reservedCount: 0,
              bookedCount: 0,
              isActive: true,
            },
          },
          { upsert: true },
        );
      }
      slots = await CollectionSlotModel.find({
        laboratoryId: lab._id,
        pincode,
        date,
        isActive: true,
      })
        .sort({ startTime: 1 })
        .lean();
    }

    const nowTime = nowTimeIst();
    const open = slots
      .filter((s) => (date === today ? s.startTime > nowTime : true))
      .filter((s) => s.reservedCount + s.bookedCount < s.capacity)
      .map((s) => ({
        id: String(s._id),
        startTime: s.startTime,
        endTime: s.endTime,
        remaining: Math.max(0, s.capacity - s.reservedCount - s.bookedCount),
        laboratoryId: String(lab._id),
        laboratoryName: lab.name,
      }));

    sendSuccess(req, res, open);
  } catch (err) {
    next(err);
  }
});

agentRegisterOrderRouter.get('/lead-check', async (req, res, next) => {
  try {
    const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';
    const phone = normalizePhoneInput(rawPhone);
    if (!phone) {
      throw new AppError('Valid 10-digit Indian mobile number required.', 400, 'INVALID_PHONE');
    }

    const customer = await CustomerAccountModel.findOne({ phone }).select('_id fullName').lean();
    if (!customer) {
      sendSuccess(req, res, { hasRecentBookings: false, count: 0, latestBooking: null });
      return;
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recent = await BookingModel.find({
      customerId: customer._id,
      createdAt: { $gte: thirtyDaysAgo },
      status: { $ne: 'CANCELLED' },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('bookingNumber status appointmentDate leadSource createdByAgentName')
      .lean();

    sendSuccess(req, res, {
      hasRecentBookings: recent.length > 0,
      count: recent.length,
      existingCustomerName: customer.fullName ?? null,
      latestBooking: recent[0] ?? null,
    });
  } catch (err) {
    next(err);
  }
});

agentRegisterOrderRouter.post('/register-order', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = registerOrderSchema.parse(req.body);
    const normalizedPhone = normalizePhoneInput(body.phone);
    if (!normalizedPhone) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400, 'INVALID_PHONE');
    }

    if (body.paymentMethod !== 'ONLINE') {
      throw new AppError(
        'Only online payment is allowed for collection partner bookings. Doorstep and cash options are disabled.',
        400,
        'ONLINE_PAYMENT_ONLY',
      );
    }

    const today = todayIst();
    if (body.date < today) {
      throw new AppError('Collection date cannot be in the past.', 400, 'PAST_DATE_UNSUPPORTED');
    }

    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    if (!agent || agent.approvalStatus !== 'APPROVED') {
      throw new AppError('Only approved agents can register orders.', 403, 'FORBIDDEN');
    }

    const isSelfAssignedMode =
      body.routingMode === 'SELF_COLLECT' || body.routingMode === 'SAMPLE_ONLY';
    if (isSelfAssignedMode) {
      if (!agent.kycVerified || agent.agentType !== 'PHLEBOTOMIST') {
        throw new AppError('KYC verification required for self-collection.', 403, 'KYC_REQUIRED');
      }
      if (agent.pincodes.length > 0 && !agent.pincodes.includes(body.pincode)) {
        throw new AppError(
          `PIN ${body.pincode} is outside your assigned coverage PINs. Use Business Generation Only or request territory access.`,
          403,
          'OUTSIDE_SERVICE_AREA',
        );
      }
    }

    const areaMatch = env.TEST_UNIVERSAL_AREA_AVAILABILITY
      ? null
      : await ServiceAreaModel.findOne({
          pincode: body.pincode,
          isActive: true,
          homeCollectionAvailable: true,
        }).lean();
    const serviceArea =
      areaMatch ??
      (await ServiceAreaModel.findOne({
        pincode: body.pincode,
        isActive: true,
      }).lean());
    if (!serviceArea && !env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
      throw new AppError(`PIN ${body.pincode} is not currently serviceable.`, 409, 'LOCATION_UNAVAILABLE');
    }
    const cityDoc = serviceArea?.cityId
      ? await CityModel.findById(serviceArea.cityId).lean()
      : serviceArea?.citySlug
        ? await CityModel.findOne({ slug: serviceArea.citySlug }).lean()
        : null;
    const resolvedCity = serviceArea?.cityName || cityDoc?.name || agent.city;
    const resolvedState = serviceArea?.state || cityDoc?.state || agent.state;
    if (!(await isStateOperational(resolvedState))) {
      throw new AppError('Service is not currently active in this state.', 409, 'LOCATION_UNAVAILABLE');
    }

    let matchingLabs = await LaboratoryModel.find({
      pincodes: body.pincode,
      isActive: true,
      verificationStatus: 'APPROVED',
      businessModel: 'FRANCHISE',
    })
      .sort({ rating: -1 })
      .lean();
    if (matchingLabs.length === 0 && env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
      matchingLabs = await LaboratoryModel.find({
        isActive: true,
        verificationStatus: 'APPROVED',
        businessModel: 'FRANCHISE',
      })
        .sort({ rating: -1 })
        .limit(5)
        .lean();
    }
    if (matchingLabs.length === 0) {
      throw new AppError('No active laboratory serves this PIN code.', 409, 'LAB_UNAVAILABLE');
    }

    const pkgIds = body.items
      .filter((i) => i.itemType === 'PACKAGE' && mongoose.isValidObjectId(i.itemId))
      .map((i) => new mongoose.Types.ObjectId(i.itemId));
    const testIds = body.items
      .filter((i) => i.itemType === 'TEST' && mongoose.isValidObjectId(i.itemId))
      .map((i) => new mongoose.Types.ObjectId(i.itemId));

    const [pkgDocs, testDocs] = await Promise.all([
      pkgIds.length
        ? HealthPackageModel.find({
            ...publicCatalogueFilter,
            _id: { $in: pkgIds },
            isActive: true,
            publicationStatus: { $in: PUBLISHED_STATUSES },
          }).lean()
        : Promise.resolve([]),
      testIds.length
        ? TestModel.find({
            ...standaloneTestFilter,
            _id: { $in: testIds },
            isActive: true,
          }).lean()
        : Promise.resolve([]),
    ]);

    const pkgMap = new Map(pkgDocs.map((p) => [String(p._id), p]));
    const testMap = new Map(testDocs.map((t) => [String(t._id), t]));

    let subtotalPaise = 0;
    let collectionChargePaise = 0;
    const lineItems: Array<{
      itemType: 'PACKAGE' | 'TEST';
      itemId: mongoose.Types.ObjectId;
      name: string;
      slug: string;
      memberCount: 1 | 2 | 3 | 4;
      unitPricePaise: number;
      lineTotalPaise: number;
      laboratoryId: mongoose.Types.ObjectId;
      laboratoryName: string;
      includedTestNames: string[];
    }> = [];

    for (const rawItem of body.items) {
      const members = rawItem.memberCount as 1 | 2 | 3 | 4;
      if (rawItem.itemType === 'PACKAGE') {
        const pkg = pkgMap.get(rawItem.itemId);
        if (!pkg) throw new AppError('Selected package is unavailable.', 400, 'ITEM_UNAVAILABLE');
        const offering = resolvePackageOffering(pkg, {
          city: resolvedCity,
          matchingLabs: matchingLabs as never,
        });
        if (!offering.available || !offering.laboratoryId) {
          throw new AppError(`Package "${pkg.name}" unavailable for PIN ${body.pincode}.`, 409, 'ITEM_UNAVAILABLE');
        }
        const lineTotal = offering.pricePaise * members;
        subtotalPaise += lineTotal;
        collectionChargePaise = Math.max(collectionChargePaise, offering.collectionChargesPaise ?? 0);
        lineItems.push({
          itemType: 'PACKAGE',
          itemId: pkg._id as mongoose.Types.ObjectId,
          name: pkg.name,
          slug: pkg.slug,
          memberCount: members,
          unitPricePaise: offering.pricePaise,
          lineTotalPaise: lineTotal,
          laboratoryId: new mongoose.Types.ObjectId(String(offering.laboratoryId)),
          laboratoryName: offering.laboratoryName,
          includedTestNames: pkg.includedTestNames.length ? pkg.includedTestNames : [pkg.name],
        });
      } else {
        const test = testMap.get(rawItem.itemId);
        if (!test) throw new AppError('Selected test is unavailable.', 400, 'ITEM_UNAVAILABLE');
        const lab =
          matchingLabs.find((l) => String(l._id) === String(test.laboratoryId)) ?? matchingLabs[0]!;
        const lineTotal = test.pricePaise * members;
        subtotalPaise += lineTotal;
        collectionChargePaise = Math.max(collectionChargePaise, test.collectionChargesPaise ?? 0);
        lineItems.push({
          itemType: 'TEST',
          itemId: test._id as mongoose.Types.ObjectId,
          name: test.name,
          slug: test.slug,
          memberCount: members,
          unitPricePaise: test.pricePaise,
          lineTotalPaise: lineTotal,
          laboratoryId: lab._id as mongoose.Types.ObjectId,
          laboratoryName: lab.name,
          includedTestNames: [test.name],
        });
      }
    }

    const totalPayablePaise = subtotalPaise + collectionChargePaise;
    const primaryLabId = lineItems[0]!.laboratoryId;
    if (lineItems.some((l) => String(l.laboratoryId) !== String(primaryLabId))) {
      throw new AppError(
        'Select items serviced by the same laboratory in one order.',
        409,
        'MIXED_LAB_UNSUPPORTED',
      );
    }

    const birthDate = new Date();
    birthDate.setFullYear(birthDate.getFullYear() - body.ageYears);
    const cleanEmail = body.email?.trim().toLowerCase() || undefined;
    const explicitIdemKey = req.header('Idempotency-Key')?.trim() || body.idempotencyKey;

    if (explicitIdemKey) {
      const existingOrder = await CustomerOrderModel.findOne({
        idempotencyKey: explicitIdemKey,
      }).lean();
      if (existingOrder) {
        const existingBookings = await BookingModel.find({
          _id: { $in: existingOrder.bookingIds },
        }).lean();
        sendSuccess(req, res, {
          orderNumber: existingOrder.orderNumber,
          routingMode: body.routingMode,
          totalPaise: existingOrder.totalPaise,
          idempotentReplay: true,
          bookings: existingBookings.map((b) => ({
            id: String(b._id),
            bookingNumber: b.bookingNumber,
            status: b.status,
            laboratoryName: b.laboratoryName,
            appointmentDate: b.appointmentDate,
            appointmentSlot: b.appointmentSlot,
            leadSource: b.leadSource,
          })),
        });
        return;
      }
    }

    if (cleanEmail) {
      const emailOwner = await CustomerAccountModel.findOne({ email: cleanEmail })
        .select('phone')
        .lean();
      if (emailOwner && emailOwner.phone !== normalizedPhone) {
        throw new AppError(
          'This email address is already registered to a different mobile number.',
          409,
          'EMAIL_CONFLICT',
        );
      }
    }

    const idemKey =
      explicitIdemKey ||
      `AGT-${principal.agentId.slice(-6)}-${Date.now()}-${randomBytes(2).toString('hex')}`;

    const txOutcome = await mongoose.connection.transaction(async (session) => {
      const slot = await CollectionSlotModel.findOneAndUpdate(
        {
          _id: body.slotId,
          laboratoryId: primaryLabId,
          pincode: body.pincode,
          date: body.date,
          isActive: true,
          $expr: { $lt: [{ $add: ['$reservedCount', '$bookedCount'] }, '$capacity'] },
        },
        { $inc: { bookedCount: 1 } },
        { new: true, session },
      );
      if (!slot) {
        throw new AppError('Selected collection slot is full or expired.', 409, 'SLOT_UNAVAILABLE');
      }

      let customer = await CustomerAccountModel.findOne({ phone: normalizedPhone })
        .select('+collectionPinVerifier')
        .session(session);
      if (!customer) {
        const freshPin = generateCollectionPin();
        customer = new CustomerAccountModel({
          phone: normalizedPhone,
          fullName: body.patientName,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          gender: body.gender,
          dateOfBirth: birthDate,
          status: 'ACTIVE',
          collectionPinCiphertext: encryptCollectionPin(freshPin),
          collectionPinVerifier: collectionPinVerifier(freshPin),
          collectionPinUpdatedAt: new Date(),
        });
        await customer.save({ session });
      } else if (!customer.collectionPinVerifier) {
        const freshPin = generateCollectionPin();
        customer.collectionPinCiphertext = encryptCollectionPin(freshPin);
        customer.collectionPinVerifier = collectionPinVerifier(freshPin);
        customer.collectionPinUpdatedAt = new Date();
        await customer.save({ session });
      }

      let patientDoc = await CustomerPatientModel.findOne({
        customerId: customer._id,
        relationship: 'Self',
        isActive: true,
      }).session(session);
      if (!patientDoc) {
        patientDoc = new CustomerPatientModel({
          customerId: customer._id,
          fullName: body.patientName,
          relationship: 'Self',
          dateOfBirth: birthDate,
          gender: body.gender,
          phone: normalizedPhone,
          consentConfirmed: true,
          isActive: true,
        });
        await patientDoc.save({ session });
      }

      const addressDoc = new CustomerAddressModel({
        customerId: customer._id,
        label: 'Home',
        houseNumber: body.addressSummary.slice(0, 80),
        street: body.addressSummary,
        area: serviceArea?.locality || resolvedCity,
        pincode: body.pincode,
        city: resolvedCity,
        state: resolvedState,
        serviceable: true,
        isActive: true,
      });
      await addressDoc.save({ session });

      const orderNumber = `ORD-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
      const orderDoc = new CustomerOrderModel({
        orderNumber,
        customerId: customer._id,
        idempotencyKey: idemKey,
        addressId: addressDoc._id,
        addressSummary: body.addressSummary,
        city: resolvedCity,
        state: resolvedState,
        pincode: body.pincode,
        appointmentDate: slot.date,
        appointmentSlot: `${slot.startTime} – ${slot.endTime}`,
        collectionSlotId: slot._id,
        items: lineItems.map((item) => ({
          itemType: item.itemType,
          itemId: item.itemId,
          name: item.name,
          slug: item.slug,
          memberCount: item.memberCount,
          assignedPatients: [{ patientId: patientDoc!._id, fullName: body.patientName }],
          collectionMethod: 'HOME',
          laboratoryId: item.laboratoryId,
          laboratoryName: item.laboratoryName,
          unitPricePaise: item.unitPricePaise,
          groupDiscountPaise: 0,
          lineTotalPaise: item.lineTotalPaise,
          includedTestNames: item.includedTestNames,
        })),
        bookingIds: [],
        subtotalPaise,
        groupDiscountPaise: 0,
        couponDiscountPaise: 0,
        collectionChargesPaise: collectionChargePaise,
        taxPaise: 0,
        totalPaise: totalPayablePaise,
        paymentMethod: body.paymentMethod,
        paymentStatus: 'PENDING',
        status: 'CONFIRMED',
      });

      const createdBookings = [];
      for (let i = 0; i < lineItems.length; i++) {
        const item = lineItems[i]!;
        const bookingAmount =
          item.lineTotalPaise + (i === 0 ? collectionChargePaise : 0);
        const isSelfAssigned =
          body.routingMode === 'SELF_COLLECT' || body.routingMode === 'SAMPLE_ONLY';
        const resolvedLeadSource =
          body.routingMode === 'SELF_COLLECT'
            ? 'AGENT_SELF_COLLECT'
            : body.routingMode === 'SAMPLE_ONLY'
              ? 'AGENT_SAMPLE_ONLY'
              : 'AGENT_LEAD_ONLY';
        const bookingNumber = generateBookingCode();

        const bk = new BookingModel({
          collectionMethod: 'HOME',
          bookingNumber,
          customerId: customer._id,
          orderId: orderDoc._id,
          customerName: body.patientName,
          customerPhoneMasked: maskPhone(normalizedPhone),
          patientName: body.patientName,
          state: resolvedState,
          city: resolvedCity,
          pincode: body.pincode,
          addressSummary: body.addressSummary,
          laboratoryId: item.laboratoryId,
          laboratoryName: item.laboratoryName,
          assignedAgentId: isSelfAssigned ? agent._id : undefined,
          assignedAgentName: isSelfAssigned ? agent.fullName : undefined,
          createdByAgentId: agent._id,
          createdByAgentName: agent.fullName,
          leadSource: resolvedLeadSource,
          testsSummary: item.includedTestNames,
          appointmentDate: slot.date,
          appointmentSlot: `${slot.startTime} – ${slot.endTime}`,
          status: isSelfAssigned ? 'AGENT_ASSIGNED' : 'AGENT_ASSIGNMENT_PENDING',
          acceptanceStatus: 'ACCEPTED',
          acceptedAt: new Date(),
          paymentStatus: 'PENDING',
          totalPaise: bookingAmount,
          packageId: item.itemType === 'PACKAGE' ? String(item.itemId) : undefined,
          memberCount: item.memberCount,
          statusHistory: [
            {
              from: 'CONFIRMED',
              to: isSelfAssigned ? 'AGENT_ASSIGNED' : 'AGENT_ASSIGNMENT_PENDING',
              actorId: principal.userId,
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              reason: `${
                body.routingMode === 'SELF_COLLECT'
                  ? `Agent-registered Business & Sample Collection (${agent.fullName})`
                  : body.routingMode === 'SAMPLE_ONLY'
                    ? `Agent-registered Sample Collection Only (${agent.fullName})`
                    : `Agent-registered Business Generation lead submitted to PIN ${body.pincode} pool`
              }${body.collectionInstructions ? ` • Notes: ${body.collectionInstructions}` : ''}`,
              timestamp: new Date(),
            },
          ],
        });
        await bk.save({ session });

        await new BookingPatientModel({
          bookingId: bk._id,
          patientId: patientDoc._id,
          fullName: body.patientName,
          relationship: patientDoc.relationship,
          dateOfBirth: birthDate,
          gender: body.gender,
        }).save({ session });

        await new CustomerPaymentModel({
          bookingId: bk._id,
          customerId: customer._id,
          method: body.paymentMethod,
          amountPaise: bookingAmount,
          currency: 'INR',
          status: 'PENDING',
        }).save({ session });

        createdBookings.push(bk);
      }

      orderDoc.bookingIds = createdBookings.map((b) => b._id as mongoose.Types.ObjectId);
      await orderDoc.save({ session });

      if (body.routingMode === 'SELF_COLLECT' || body.routingMode === 'SAMPLE_ONLY') {
        await CollectionAgentModel.findByIdAndUpdate(
          agent._id,
          { $inc: { activeAssignments: createdBookings.length } },
          { session },
        );
      }

      return { orderDoc, createdBookings, slot };
    }).catch(async (err: unknown) => {
      if (
        explicitIdemKey &&
        err instanceof Error &&
        'code' in err &&
        err.code === 11000
      ) {
        const existingOrder = await CustomerOrderModel.findOne({
          idempotencyKey: explicitIdemKey,
        }).lean();
        if (existingOrder) {
          const existingBookings = await BookingModel.find({
            _id: { $in: existingOrder.bookingIds },
          }).lean();
          sendSuccess(req, res, {
            orderNumber: existingOrder.orderNumber,
            routingMode: body.routingMode,
            totalPaise: existingOrder.totalPaise,
            idempotentReplay: true,
            bookings: existingBookings.map((b) => ({
              id: String(b._id),
              bookingNumber: b.bookingNumber,
              status: b.status,
              laboratoryName: b.laboratoryName,
              appointmentDate: b.appointmentDate,
              appointmentSlot: b.appointmentSlot,
              leadSource: b.leadSource,
            })),
          });
          return null;
        }
      }
      throw err;
    });

    if (!txOutcome) return;
    const result = txOutcome;

    if (body.routingMode === 'LEAD_ONLY_POOL') {
      for (const bk of result.createdBookings) {
        await dispatchBookingToAgents(bk._id).catch(() => undefined);
      }
    }

    await afterResponse(async () => {
      for (const bk of result.createdBookings) {
        await NotificationEventHandler.onBookingConfirmed(bk._id).catch(() => undefined);
        if (
          (body.routingMode === 'SELF_COLLECT' || body.routingMode === 'SAMPLE_ONLY') &&
          bk.assignedAgentId
        ) {
          await NotificationEventHandler.onPhleboAssigned({
            bookingId: bk._id,
            agentId: bk.assignedAgentId,
            assignmentRevision: 'agent-register',
          }).catch(() => undefined);
        }
      }
    });

    await recordAuditLog(req, {
      action: 'AGENT_REGISTER_ORDER',
      resourceType: 'CustomerOrder',
      resourceId: String(result.orderDoc._id),
      summary: `${principal.fullName} booked ${result.orderDoc.orderNumber} (${body.routingMode}) for PIN ${body.pincode}`,
    });

    await dispatchNotification({
      recipientPortalScope: 'admin',
      type: 'AGENT_REGISTERED_ORDER',
      title: `Field Order ${result.orderDoc.orderNumber}`,
      message: `${principal.fullName} registered ${result.createdBookings.length} booking(s) for ${body.patientName} (PIN ${body.pincode}).`,
      entityType: 'CustomerOrder',
      entityId: String(result.orderDoc._id),
    }).catch(() => undefined);

    emitSyncEvent('booking:updated', {
      orderNumber: result.orderDoc.orderNumber,
      routingMode: body.routingMode,
    });

    sendSuccess(
      req,
      res,
      {
        orderNumber: result.orderDoc.orderNumber,
        routingMode: body.routingMode,
        totalPaise: result.orderDoc.totalPaise,
        bookings: result.createdBookings.map((b) => ({
          id: String(b._id),
          bookingNumber: b.bookingNumber,
          status: b.status,
          laboratoryName: b.laboratoryName,
          appointmentDate: b.appointmentDate,
          appointmentSlot: b.appointmentSlot,
          leadSource: b.leadSource,
        })),
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});
