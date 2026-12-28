import {loadComponents,supportsListing,type ListingScope} from '../../utils/listingCoverage.js';
import {requireCurrentTerms} from '../cms/publication.js';
import {mappedHomeFee} from '../../utils/franchiseCatalogue.js';
import { publicCatalogueFilter, standaloneTestFilter } from '../../models/Catalogue.js';
import { rateLimit } from 'express-rate-limit';
import { generateBookingCode } from '../../utils/bookingCode.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { routeCollection, notifyCollectionTeam } from '../../services/dedicatedCollection.js';
import { HealthPackageModel, TestModel } from '../../models/Catalogue.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { SmsNotificationRecordModel } from '../../models/SmsNotification.js';
import { customerTracking } from '../../services/customerTracking.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import {
  BookingPatientModel,
  CollectionSlotModel,
  CustomerAccountModel,
  CustomerAddressModel,
  CustomerBookingDraftModel,
  CustomerPatientModel,
  CustomerPaymentModel,
  SlotReservationModel,
} from '../../models/CustomerBooking.js';
import {
  CallbackRequestModel,
  CustomerReviewModel,
  PartnerApplicationModel,
} from '../../models/ControlTower.js';
import { AppError } from '../../middleware/errorHandler.js';
import { getAuthenticatedCustomer } from '../../middleware/customerAuth.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { decryptDocumentBuffer } from '../../utils/documentSecurity.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import {
  collectionPinVerifier,
  decryptCollectionPin,
  encryptCollectionPin,
  generateCollectionPin,
} from '../../utils/collectionPin.js';
import {
  findEligibleFranchiseLabs,
  isStateOperational,
} from '../../utils/franchiseCatalogue.js';
import { cartOrderRouter } from './cartOrder.routes.js';

export const customerRouter: RouterType = Router();
customerRouter.use(cartOrderRouter);

const patientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.enum([
    'Self',
    'Spouse',
    'Father',
    'Mother',
    'Son',
    'Daughter',
    'Brother',
    'Sister',
    'Grandfather',
    'Grandmother',
    'Other',
  ]),
  dateOfBirth: z
    .string()
    .date()
    .refine(
      (date) =>
        date <= new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()),
      'Date of birth cannot be in the future.',
    ),
  gender: z.enum(['Male', 'Female', 'Other']),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/)
    .optional()
    .or(z.literal('')),
  consentConfirmed: z.literal(true),
});

const addressSchema = z.object({
  label: z.enum(['Home', 'Office', 'Other']),
  houseNumber: z.string().trim().min(1).max(120),
  buildingName: z.string().trim().max(160).optional(),
  street: z.string().trim().min(2).max(240),
  area: z.string().trim().min(2).max(160),
  landmark: z.string().trim().max(160).optional(),
  pincode: z.string().regex(/^[1-9]\d{5}$/),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

function packagePrice(
  packageInfo: { pricePaise: number; twoMemberPricePaise?: number },
  memberCount: 1 | 2 | 3 | 4,
): number {
  return memberCount === 2
    ? (packageInfo.twoMemberPricePaise ?? packageInfo.pricePaise * 2)
    : packageInfo.pricePaise * memberCount;
}

function toAddressSummary(address: {
  houseNumber: string;
  buildingName?: string;
  street: string;
  area: string;
  landmark?: string;
}): string {
  return [address.houseNumber, address.buildingName, address.street, address.area, address.landmark]
    .filter(Boolean)
    .join(', ');
}

async function findServiceableLab(
  _laboratoryName: string,
  pincode: string,
  _businessModel?: 'COLLABORATION' | 'FRANCHISE',
  listing?:ListingScope|null,
): Promise<{
  lab: { _id: mongoose.Types.ObjectId; name: string };
  city: string;
  state: string;
} | null> {
  if (
    !env.TEST_UNIVERSAL_AREA_AVAILABILITY &&
    listing?.coveredPincodes?.length &&
    !listing.coveredPincodes.includes(pincode)
  ) {
    return null;
  }
  const serviceArea = await ServiceAreaModel.findOne({
    isServiceable: { $ne: false },
    pincode,
    isActive: true,
    homeCollectionAvailable: true,
  }).lean();
  const city = serviceArea ? await CityModel.findById(serviceArea.cityId).lean() : null;

  if (!env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
    if (!serviceArea || !city || !city.isActive) return null;
    if (!(await isStateOperational(city.state))) return null;
  }

  const matchingLabs = await findEligibleFranchiseLabs({
    pincode,
    limit: 0,
    labIds: env.TEST_UNIVERSAL_AREA_AVAILABILITY ? undefined : listing?.performingLaboratoryIds,
  });
  const tests=listing?await loadComponents([listing]):new Map();
  const lab=matchingLabs.find(l=>env.TEST_UNIVERSAL_AREA_AVAILABILITY||
    (l.state===serviceArea?.state&&(!listing||supportsListing(listing,l,pincode,tests))));
  if (!lab) return null;
  return {
    lab,
    city: city?.name || serviceArea?.cityName || lab.city,
    state: city?.state || serviceArea?.state || lab.state,
  };
}

async function getOwnedDraft(draftId: string, customerId: mongoose.Types.ObjectId) {
  if (!mongoose.isValidObjectId(draftId))
    throw new AppError('Booking draft not found.', 404, 'DRAFT_NOT_FOUND');
  const draft = await CustomerBookingDraftModel.findOne({
    _id: draftId,
    customerId,
    status: 'IN_PROGRESS',
    expiresAt: { $gt: new Date() },
  });
  if (!draft) throw new AppError('Booking draft not found or expired.', 404, 'DRAFT_NOT_FOUND');
  return draft;
}

async function releaseExpiredSlotReservations(): Promise<void> {
  const expired = await SlotReservationModel.find({
    status: 'HELD',
    expiresAt: { $lte: new Date() },
  })
    .limit(100)
    .lean();
  for (const reservation of expired) {
    const released = await SlotReservationModel.findOneAndUpdate(
      { _id: reservation._id, status: 'HELD', expiresAt: { $lte: new Date() } },
      { $set: { status: 'RELEASED' } },
    );
    if (released) {
      await CollectionSlotModel.updateOne(
        { _id: reservation.slotId, reservedCount: { $gt: 0 } },
        { $inc: { reservedCount: -1 } },
      );
    }
  }
}

customerRouter.get('/patients', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const patients = await CustomerPatientModel.find({
      customerId: customer._id,
      isActive: true,
    })
      .sort({ relationship: 1, createdAt: 1 })
      .lean();
    sendSuccess(req, res, patients);
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/patients', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = patientSchema.parse(req.body);
    if (body.relationship === 'Self') {
      throw new AppError(
        'Update your own details in the customer profile.',
        400,
        'SELF_PROFILE_ONLY',
      );
    }
    const patient = await CustomerPatientModel.create({
      ...body,
      phone: body.phone || undefined,
      dateOfBirth: new Date(`${body.dateOfBirth}T00:00:00.000Z`),
      customerId: customer._id,
      isActive: true,
    });
    sendSuccess(req, res, patient, 201);
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/patients/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = patientSchema.partial().parse(req.body);
    let patient = await CustomerPatientModel.findOne({
      _id: req.params.id,
      customerId: customer._id,
      isActive: true,
    });
    if (!patient && String(req.params.id) === String(customer._id)) {
      if (body.fullName !== undefined) customer.fullName = body.fullName;
      if (body.dateOfBirth !== undefined)
        customer.dateOfBirth = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
      if (body.gender !== undefined) customer.gender = body.gender;
      await customer.save();
      patient = await CustomerPatientModel.findOne({
        customerId: customer._id,
        relationship: 'Self',
        isActive: true,
      });
      if (!patient) {
        return sendSuccess(req, res, {
          _id: customer._id,
          customerId: customer._id,
          fullName: customer.fullName,
          relationship: 'Self',
          dateOfBirth: customer.dateOfBirth,
          gender: customer.gender,
          phone: customer.phone,
        });
      }
    }
    if (!patient) throw new AppError('Patient profile not found.', 404, 'PATIENT_NOT_FOUND');
    if (body.fullName !== undefined) patient.fullName = body.fullName;
    if (body.relationship !== undefined && patient.relationship !== 'Self') {
      patient.relationship = body.relationship;
    }
    if (body.dateOfBirth !== undefined)
      patient.dateOfBirth = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
    if (body.gender !== undefined) patient.gender = body.gender;
    if (body.phone !== undefined) patient.phone = body.phone || undefined;
    if (body.consentConfirmed !== undefined) patient.consentConfirmed = body.consentConfirmed;
    await patient.save();
    if (patient.relationship === 'Self') {
      if (body.fullName !== undefined) customer.fullName = body.fullName;
      if (body.dateOfBirth !== undefined)
        customer.dateOfBirth = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
      if (body.gender !== undefined) customer.gender = body.gender;
      await customer.save();
    }
    sendSuccess(req, res, patient);
  } catch (error) {
    next(error);
  }
});

customerRouter.delete('/patients/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const patient = await CustomerPatientModel.findOneAndUpdate(
      {
        _id: req.params.id,
        customerId: customer._id,
        isActive: true,
        relationship: { $ne: 'Self' },
      },
      { $set: { isActive: false } },
      { new: true },
    );
    if (!patient) throw new AppError('Patient profile not found.', 404, 'PATIENT_NOT_FOUND');
    sendSuccess(req, res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

customerRouter.get('/collection-pin', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    sendSuccess(req, res, {
      configured: !!customer.collectionPinUpdatedAt,
      maskedPin: '****',
      updatedAt: customer.collectionPinUpdatedAt,
    });
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/collection-pin/reveal', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const requestedBookingId =
      typeof req.body?.bookingId === 'string' && req.body.bookingId.trim()
        ? req.body.bookingId.trim()
        : undefined;
    const bookingQuery: Record<string, unknown> = {
      customerId: customer._id,
      assignedAgentId: { $ne: null },
      status: 'AGENT_ARRIVED',
      collectionMethod: { $ne: 'LAB_VISIT' },
    };
    if (requestedBookingId && /^[a-f\d]{24}$/i.test(requestedBookingId)) {
      bookingQuery._id = requestedBookingId;
    }
    const booking = await BookingModel.exists(bookingQuery);
    if (!booking) {
      throw new AppError(
        'PIN is available only after your collection agent arrives.',
        409,
        'INVALID_STAGE',
      );
    }

    const saveFreshPin = async () => {
      const fresh = generateCollectionPin();
      await CustomerAccountModel.updateOne(
        { _id: customer._id },
        {
          $set: {
            collectionPinCiphertext: encryptCollectionPin(fresh),
            collectionPinVerifier: collectionPinVerifier(fresh),
            collectionPinUpdatedAt: new Date(),
          },
        },
      );
      return fresh;
    };

    const record = await CustomerAccountModel.findById(customer._id).select(
      '+collectionPinCiphertext +collectionPinVerifier',
    );
    if (!record) {
      throw new AppError('Customer account not found.', 404, 'NOT_FOUND');
    }

    let pin: string;
    if (!record.collectionPinCiphertext) {
      pin = await saveFreshPin();
    } else {
      try {
        pin = decryptCollectionPin(record.collectionPinCiphertext);
        if (!/^\d{4}$/.test(pin)) {
          pin = await saveFreshPin();
        }
      } catch {
        // Recover seamlessly if encryption key rotated or stored ciphertext is malformed
        pin = await saveFreshPin();
      }
    }

    res.setHeader('Cache-Control', 'private, no-store');
    await recordAuditLog(req, {
      action: 'COLLECTION_PIN_REVEAL',
      resourceType: 'CustomerAccount',
      resourceId: String(customer._id),
      summary: 'Customer revealed collection verification PIN',
    });
    sendSuccess(req, res, { pin });
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/collection-pin/reset', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const pin = generateCollectionPin();
    customer.collectionPinCiphertext = encryptCollectionPin(pin);
    customer.collectionPinVerifier = collectionPinVerifier(pin);
    customer.collectionPinUpdatedAt = new Date();
    customer.collectionPinResetCount += 1;
    await customer.save();
    await recordAuditLog(req, {
      action: 'COLLECTION_PIN_RESET',
      resourceType: 'CustomerAccount',
      resourceId: String(customer._id),
      summary: 'Customer reset collection verification PIN',
    });
    res.setHeader('Cache-Control', 'private, no-store');
    sendSuccess(req, res, { pin, resetCount: customer.collectionPinResetCount });
  } catch (error) {
    next(error);
  }
});

function normalizeAddressKey(a: {
  line1?: string;
  area?: string;
  pincode?: string;
  buildingName?: string;
}): string {
  return [
    (a.line1 ?? a.buildingName ?? '').trim().toLowerCase().replace(/\s+/g, ' '),
    (a.area ?? '').trim().toLowerCase().replace(/\s+/g, ' '),
    (a.pincode ?? '').trim(),
  ].join('|');
}

customerRouter.get('/addresses', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const addresses = await CustomerAddressModel.find({
      customerId: customer._id,
      isActive: true,
    })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();

    // Collapse any previously created duplicate addresses into one clean entry per unique location
    const seen = new Set<string>();
    const unique = addresses.filter((addr) => {
      const key = normalizeAddressKey(addr);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    sendSuccess(req, res, unique);
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/addresses', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = addressSchema.parse(req.body);
    const area = await ServiceAreaModel.findOne({
      pincode: body.pincode,
      isActive: true,
      homeCollectionAvailable: true,
    }).lean();
    const city = area ? await CityModel.findById(area.cityId).lean() : null;
    if (!env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
      if (!area || !city || !city.isActive || !(await isStateOperational(city.state))) {
        throw new AppError(
          'Home collection is not available at this PIN code.',
          422,
          'AREA_NOT_SERVICEABLE',
        );
      }
    }
    const existingAddresses = await CustomerAddressModel.find({
      customerId: customer._id,
      isActive: true,
    }).lean();
    const incomingKey = normalizeAddressKey(body);
    const duplicate = existingAddresses.find((a) => normalizeAddressKey(a) === incomingKey);
    if (duplicate) {
      sendSuccess(req, res, duplicate, 200);
      return;
    }
    const existing = existingAddresses.length > 0;
    const address = await CustomerAddressModel.create({
      ...body,
      location:
        typeof body.lat === 'number' && typeof body.lng === 'number'
          ? { type: 'Point', coordinates: [body.lng, body.lat] }
          : undefined,
      city: city?.name || area?.cityName || body.area || 'Service Area',
      state: city?.state || area?.state || 'Uttarakhand',
      customerId: customer._id,
      isDefault: !existing,
      serviceable: Boolean(env.TEST_UNIVERSAL_AREA_AVAILABILITY),
      serviceabilityCheckedAt: new Date(),
      isActive: true,
    });
    sendSuccess(req, res, address, 201);
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/addresses/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = addressSchema.partial().parse(req.body);
    const address = await CustomerAddressModel.findOne({
      _id: req.params.id,
      customerId: customer._id,
      isActive: true,
    });
    if (!address) throw new AppError('Address not found.', 404, 'ADDRESS_NOT_FOUND');
    const pincode = body.pincode ?? address.pincode;
    const area = await ServiceAreaModel.findOne({
      pincode,
      isActive: true,
      homeCollectionAvailable: true,
    }).lean();
    const city = area ? await CityModel.findById(area.cityId).lean() : null;
    if (!env.TEST_UNIVERSAL_AREA_AVAILABILITY) {
      if (!area || !city || !city.isActive || !(await isStateOperational(city.state))) {
        throw new AppError(
          'Home collection is not available at this PIN code.',
          422,
          'AREA_NOT_SERVICEABLE',
        );
      }
    }
    Object.assign(address, body, {
      city: city?.name || area?.cityName || body.area || address.city,
      state: city?.state || area?.state || address.state || 'Uttarakhand',
      location:
        typeof body.lat === 'number' && typeof body.lng === 'number'
          ? { type: 'Point', coordinates: [body.lng, body.lat] }
          : address.location,
      serviceable: Boolean(env.TEST_UNIVERSAL_AREA_AVAILABILITY),
      serviceabilityCheckedAt: new Date(),
    });
    await address.save();
    sendSuccess(req, res, address);
  } catch (error) {
    next(error);
  }
});

customerRouter.delete('/addresses/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const address = await CustomerAddressModel.findOneAndUpdate(
      { _id: req.params.id, customerId: customer._id, isActive: true },
      { $set: { isActive: false, isDefault: false } },
      { new: true },
    );
    if (!address) throw new AppError('Address not found.', 404, 'ADDRESS_NOT_FOUND');
    sendSuccess(req, res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/booking-drafts', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        packageId: z.string().refine(mongoose.isValidObjectId).optional(),
        testId: z.string().refine(mongoose.isValidObjectId).optional(),
        memberCount: z.union([z.literal(1), z.literal(2)]).default(1),
      })
      .refine((v) => Boolean(v.packageId || v.testId), {
        message: 'Provide packageId or testId.',
      })
      .parse(req.body);

    if (body.testId) {
      const testInfo = await TestModel.findOne({ ...standaloneTestFilter,
        _id: body.testId,
        isActive: true,
      }).lean();
      if (!testInfo || testInfo.homeCollectionAvailable === false) {
        throw new AppError(
          'This diagnostic test is not available for home collection.',
          404,
          'TEST_UNAVAILABLE',
        );
      }
      const quotedTotalPaise =
        testInfo.pricePaise * body.memberCount + (testInfo.collectionChargesPaise ?? 0);
      if (!Number.isSafeInteger(quotedTotalPaise) || quotedTotalPaise < 100) {
        throw new AppError('Test pricing is not configured.', 503, 'TEST_PRICE_UNAVAILABLE');
      }
      const activeParams = (testInfo.parameterGroups ?? []).flatMap((g) =>
        g.isActive ? g.parameters.filter((p) => p.isActive).map((p) => p.name) : [],
      );
      const flatParams = (testInfo.parameters ?? [])
        .filter((p) => p.isActive)
        .map((p) => p.name);
      const includedTests =
        activeParams.length > 0
          ? activeParams
          : flatParams.length > 0
            ? flatParams
            : [testInfo.name];

      const draft = await CustomerBookingDraftModel.create({
        tokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
        customerId: customer._id,
        bookingKind: 'TEST',
        testId: testInfo._id,
        laboratoryId: testInfo.laboratoryId,
        memberCount: body.memberCount,
        quotedTotalPaise,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        currentStep: 1,
      });
      sendSuccess(
        req,
        res,
        {
          draftId: String(draft._id),
          bookingKind: 'TEST',
          package: {
            id: String(testInfo._id),
            name: testInfo.name,
            includedTests,
            fastingRequired: testInfo.fastingRequired,
            preparation: testInfo.preparation,
            reportTurnaroundHours: testInfo.reportTurnaroundHours,
          },
          memberCount: draft.memberCount,
          totalPaise: draft.quotedTotalPaise,
          paymentOptions: {
            payAtCollection: env.PAY_AT_COLLECTION_ENABLED,
            online: env.DEMO_ONLINE_PAYMENT_ENABLED,
          },
          currentStep: draft.currentStep,
        },
        201,
      );
      return;
    }

    const packageInfo = await HealthPackageModel.findOne({ ...publicCatalogueFilter,
      _id: body.packageId,
      isActive: true,
      homeCollection: true,
      publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
    }).lean();
    if (!packageInfo)
      throw new AppError(
        'This package is not available for home collection.',
        404,
        'PACKAGE_UNAVAILABLE',
      );
    const quotedTotalPaise =
      packagePrice(packageInfo, body.memberCount) + (packageInfo.collectionChargesPaise ?? 0);
    if (!Number.isSafeInteger(quotedTotalPaise) || quotedTotalPaise < 100) {
      throw new AppError('Package pricing is not configured.', 503, 'PACKAGE_PRICE_UNAVAILABLE');
    }
    const draft = await CustomerBookingDraftModel.create({
      tokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
      customerId: customer._id,
      bookingKind: 'PACKAGE',
      packageId: packageInfo._id,
      configurationVersion: packageInfo.configurationVersion ?? 1,
      memberCount: body.memberCount,
      quotedTotalPaise,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      currentStep: 1,
    });
    sendSuccess(
      req,
      res,
      {
        draftId: String(draft._id),
        bookingKind: 'PACKAGE',
        package: {
          id: String(packageInfo._id),
          name: packageInfo.name,
          includedTests: packageInfo.includedTestNames,
          fastingRequired: packageInfo.fastingRequired,
          preparation: packageInfo.preparation,
          reportTurnaroundHours: packageInfo.reportTurnaroundHours,
        },
        memberCount: draft.memberCount,
        totalPaise: draft.quotedTotalPaise,
        paymentOptions: {
          payAtCollection: env.PAY_AT_COLLECTION_ENABLED,
          online: env.DEMO_ONLINE_PAYMENT_ENABLED,
        },
        currentStep: draft.currentStep,
      },
      201,
    );
  } catch (error) {
    next(error);
  }
});

customerRouter.get('/booking-drafts/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    const [packageInfo, testInfo, patients, addresses] = await Promise.all([
      draft.packageId ? HealthPackageModel.findById(draft.packageId).lean() : Promise.resolve(null),
      draft.testId ? TestModel.findById(draft.testId).lean() : Promise.resolve(null),
      CustomerPatientModel.find({ customerId: customer._id, isActive: true }).lean(),
      CustomerAddressModel.find({ customerId: customer._id, isActive: true }).lean(),
    ]);
    const itemSummary = packageInfo
      ? {
          id: String(packageInfo._id),
          name: packageInfo.name,
          includedTests: packageInfo.includedTestNames,
          fastingRequired: packageInfo.fastingRequired,
          preparation: packageInfo.preparation,
          reportTurnaroundHours: packageInfo.reportTurnaroundHours,
        }
      : testInfo
        ? {
            id: String(testInfo._id),
            name: testInfo.name,
            includedTests: [testInfo.name],
            fastingRequired: testInfo.fastingRequired,
            preparation: testInfo.preparation,
            reportTurnaroundHours: testInfo.reportTurnaroundHours,
          }
        : null;
    if (!itemSummary)
      throw new AppError('This diagnostic item is no longer available.', 404, 'PACKAGE_UNAVAILABLE');
    const slot = draft.collectionSlotId
      ? await CollectionSlotModel.findById(draft.collectionSlotId).lean()
      : null;
    const reservation = slot
      ? await SlotReservationModel.findOne({
          draftId: draft._id,
          slotId: slot._id,
          status: 'HELD',
          expiresAt: { $gt: new Date() },
        }).lean()
      : null;
    sendSuccess(req, res, {
      draftId: String(draft._id),
      bookingKind: draft.bookingKind ?? (testInfo ? 'TEST' : 'PACKAGE'),
      package: itemSummary,
      memberCount: draft.memberCount,
      totalPaise: draft.quotedTotalPaise,
      patients,
      addresses,
      selectedPatientIds: draft.patientIds.map(String),
      selectedAddressId: draft.addressId ? String(draft.addressId) : null,
      selectedSlot: slot
        ? {
            id: String(slot._id),
            date: slot.date,
            startTime: slot.startTime,
            endTime: slot.endTime,
            remaining: Math.max(0, slot.capacity - slot.bookedCount - slot.reservedCount),
            reservationExpiresAt: reservation?.expiresAt.toISOString(),
          }
        : null,
      currentStep: draft.currentStep,
      paymentMethod: draft.paymentMethod,
      consentAccepted: draft.consentAccepted,
      paymentOptions: {
        payAtCollection: env.PAY_AT_COLLECTION_ENABLED,
        online: env.DEMO_ONLINE_PAYMENT_ENABLED,
      },
    });
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/booking-drafts/:id/patients', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    const { patientIds } = z
      .object({
        patientIds: z.array(z.string().refine(mongoose.isValidObjectId)).min(1).max(2),
      })
      .parse(req.body);
    if (patientIds.length !== draft.memberCount || new Set(patientIds).size !== patientIds.length) {
      throw new AppError(
        'Select one patient per package member.',
        400,
        'INVALID_PATIENT_SELECTION',
      );
    }
    const patients = await CustomerPatientModel.find({
      _id: { $in: patientIds },
      customerId: customer._id,
      isActive: true,
      consentConfirmed: true,
    }).lean();
    if (patients.length !== patientIds.length) {
      throw new AppError(
        'One or more patient profiles are unavailable.',
        400,
        'INVALID_PATIENT_SELECTION',
      );
    }
    draft.patientIds = patients.map((patient) => patient._id);
    draft.currentStep = Math.max(draft.currentStep, 2);
    await draft.save();
    sendSuccess(req, res, {
      patientIds: draft.patientIds.map(String),
      currentStep: draft.currentStep,
    });
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/booking-drafts/:id/address', async (req, res, next) => {
  let session: mongoose.ClientSession | undefined;
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    const body = z
      .object({ addressId: z.string().refine(mongoose.isValidObjectId) })
      .parse(req.body);
    const address = await CustomerAddressModel.findOne({
      _id: body.addressId,
      customerId: customer._id,
      isActive: true,
    });
    if (!address) throw new AppError('Address not found.', 404, 'ADDRESS_NOT_FOUND');
    const isTestDraft = draft.bookingKind === 'TEST' || Boolean(draft.testId);
    const packageInfo =
      !isTestDraft && draft.packageId
        ? await HealthPackageModel.findById(draft.packageId).lean()
        : null;
    const testInfo =
      isTestDraft && draft.testId ? await TestModel.findById(draft.testId).lean() : null;
    if (!packageInfo && !testInfo)
      throw new AppError('This diagnostic item is no longer available.', 404, 'PACKAGE_UNAVAILABLE');
    const targetLabName = packageInfo?.laboratoryName ?? testInfo!.laboratoryName;
    const resolvedModel =
      packageInfo?.businessModel ??
      (/franchise\s+network/i.test(targetLabName) ? 'FRANCHISE' : testInfo?.businessModel);
    const serviceability = await findServiceableLab(
      targetLabName,
      address.pincode,
      resolvedModel,packageInfo??testInfo,
    );
    if (!serviceability) {
      address.serviceable = false;
      address.serviceabilityCheckedAt = new Date();
      await address.save();
      throw new AppError(
        'Home collection for this package is not available at this address.',
        422,
        'PACKAGE_NOT_SERVICEABLE',
      );
    }
    const activeSession = await mongoose.startSession();
    session = activeSession;
    await activeSession.withTransaction(async () => {
      const currentDraft = await CustomerBookingDraftModel.findOne({
        _id: draft._id,
        customerId: customer._id,
        status: 'IN_PROGRESS',
        expiresAt: { $gt: new Date() },
      }).session(activeSession);
      if (!currentDraft)
        throw new AppError('Booking draft not found or expired.', 404, 'DRAFT_NOT_FOUND');
      const reservation = await SlotReservationModel.findOneAndUpdate(
        { draftId: currentDraft._id, status: 'HELD' },
        { $set: { status: 'RELEASED' } },
        { new: true, session: activeSession },
      );
      if (reservation) {
        await CollectionSlotModel.updateOne(
          { _id: reservation.slotId, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1 } },
          { session: activeSession },
        );
      }
      address.serviceable = true;
      address.serviceabilityCheckedAt = new Date();
      await address.save({ session: activeSession });
      const fee=(await mappedHomeFee(address.pincode))??packageInfo?.collectionChargesPaise??testInfo?.collectionChargesPaise??0
      currentDraft.quotedTotalPaise=(packageInfo?packagePrice(packageInfo,currentDraft.memberCount):testInfo!.pricePaise*currentDraft.memberCount)+fee
      currentDraft.addressId = address._id;
      currentDraft.laboratoryId = serviceability.lab._id;
      currentDraft.collectionSlotId = undefined;
      currentDraft.paymentMethod = undefined;
      currentDraft.currentStep = Math.max(currentDraft.currentStep, 3);
      await currentDraft.save({ session: activeSession });
      draft.addressId = currentDraft.addressId;
      draft.laboratoryId = currentDraft.laboratoryId;
      draft.collectionSlotId = undefined;
      draft.paymentMethod = undefined;
      draft.currentStep = currentDraft.currentStep;
    });
    sendSuccess(req, res, {
      addressId: String(address._id),
      city: serviceability.city,
      state: serviceability.state,
      laboratory: { id: String(serviceability.lab._id), name: serviceability.lab.name },
      currentStep: draft.currentStep,
    });
  } catch (error) {
    next(error);
  } finally {
    await session?.endSession();
  }
});

customerRouter.get('/booking-drafts/:id/slots', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    if (!draft.addressId || !draft.laboratoryId) {
      throw new AppError('Choose a serviceable collection address first.', 400, 'ADDRESS_REQUIRED');
    }
    await releaseExpiredSlotReservations();
    const now = new Date();
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    const date = String(req.query.date ?? today);
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date ||
      date < today
    ) {
      throw new AppError('Choose a valid collection date.', 400, 'INVALID_COLLECTION_DATE');
    }
    const address = await CustomerAddressModel.findOne({
      _id: draft.addressId,
      customerId: customer._id,
      isActive: true,
      serviceable: true,
    }).lean();
    if (!address)
      throw new AppError('Choose a serviceable collection address first.', 400, 'ADDRESS_REQUIRED');
    const timeNow = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now);
    const slots = await CollectionSlotModel.find({
      laboratoryId: draft.laboratoryId,
      pincode: address.pincode,
      date,
      isActive: true,
      $expr: { $lt: [{ $add: ['$reservedCount', '$bookedCount'] }, '$capacity'] },
      ...(date === today ? { startTime: { $gt: timeNow } } : {}),
    })
      .sort({ startTime: 1 })
      .lean();
    sendSuccess(
      req,
      res,
      slots.map((slot) => ({
        id: String(slot._id),
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        remaining: slot.capacity - slot.bookedCount - slot.reservedCount,
      })),
    );
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/booking-drafts/:id/slot', async (req, res, next) => {
  let session: mongoose.ClientSession | undefined;
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draftId = req.params.id;
    const { slotId } = z
      .object({ slotId: z.string().refine(mongoose.isValidObjectId) })
      .parse(req.body);
    if (customer.isDemoAccount) {
      const draft = await getOwnedDraft(draftId, customer._id);
      if (!draft.addressId || !draft.laboratoryId) {
        throw new AppError(
          'Booking draft or serviceable address not found.',
          404,
          'DRAFT_NOT_FOUND',
        );
      }
      const address = await CustomerAddressModel.findOne({
        _id: draft.addressId,
        customerId: customer._id,
        isActive: true,
        serviceable: true,
      }).lean();
      if (!address)
        throw new AppError('Choose a serviceable address first.', 400, 'ADDRESS_REQUIRED');
      const currentTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());
      const currentDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
        new Date(),
      );
      const slot = await CollectionSlotModel.findOne({
        _id: slotId,
        laboratoryId: draft.laboratoryId,
        pincode: address.pincode,
        isActive: true,
        $or: [
          { date: { $gt: currentDate } },
          { date: currentDate, startTime: { $gt: currentTime } },
        ],
        $expr: { $lt: [{ $add: ['$reservedCount', '$bookedCount'] }, '$capacity'] },
      });
      if (!slot)
        throw new AppError('That collection slot is no longer available.', 409, 'SLOT_UNAVAILABLE');
      draft.collectionSlotId = slot._id;
      draft.currentStep = Math.max(draft.currentStep, 4);
      await draft.save();
      sendSuccess(req, res, { slotId: String(slot._id), expiresAt: null, demoOnly: true });
      return;
    }
    await releaseExpiredSlotReservations();
    let response: { slotId: string; expiresAt: Date } | undefined;
    const activeSession = await mongoose.startSession();
    session = activeSession;
    await activeSession.withTransaction(async () => {
      const draft = await CustomerBookingDraftModel.findOne({
        _id: draftId,
        customerId: customer._id,
        status: 'IN_PROGRESS',
        expiresAt: { $gt: new Date() },
      }).session(activeSession);
      if (!draft || !draft.addressId || !draft.laboratoryId) {
        throw new AppError(
          'Booking draft or serviceable address not found.',
          404,
          'DRAFT_NOT_FOUND',
        );
      }
      const address = await CustomerAddressModel.findOne({
        _id: draft.addressId,
        customerId: customer._id,
        isActive: true,
        serviceable: true,
      }).session(activeSession);
      if (!address)
        throw new AppError('Choose a serviceable address first.', 400, 'ADDRESS_REQUIRED');
      const currentTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());
      const currentDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
        new Date(),
      );
      const priorReservation = await SlotReservationModel.findOne({
        draftId: draft._id,
        status: 'HELD',
      }).session(activeSession);
      if (
        priorReservation &&
        priorReservation.expiresAt > new Date() &&
        String(priorReservation.slotId) === slotId
      ) {
        response = { slotId, expiresAt: priorReservation.expiresAt };
        return;
      }
      if (priorReservation) {
        await CollectionSlotModel.updateOne(
          { _id: priorReservation.slotId, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1 } },
          { session: activeSession },
        );
        priorReservation.status = 'RELEASED';
        await priorReservation.save({ session: activeSession });
      }
      const slot = await CollectionSlotModel.findOneAndUpdate(
        {
          _id: slotId,
          laboratoryId: draft.laboratoryId,
          pincode: address.pincode,
          isActive: true,
          $or: [
            { date: { $gt: currentDate } },
            { date: currentDate, startTime: { $gt: currentTime } },
          ],
          $expr: { $lt: [{ $add: ['$reservedCount', '$bookedCount'] }, '$capacity'] },
        },
        { $inc: { reservedCount: 1 } },
        { new: true, session: activeSession },
      );
      if (!slot)
        throw new AppError('That collection slot is no longer available.', 409, 'SLOT_UNAVAILABLE');
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await SlotReservationModel.findOneAndUpdate(
        { draftId: draft._id },
        { $set: { slotId: slot._id, expiresAt, status: 'HELD' } },
        { upsert: true, new: true, setDefaultsOnInsert: true, session: activeSession },
      );
      draft.collectionSlotId = slot._id;
      draft.currentStep = Math.max(draft.currentStep, 4);
      await draft.save({ session: activeSession });
      response = { slotId: String(slot._id), expiresAt };
    });
    if (!response)
      throw new AppError('Unable to reserve collection slot.', 409, 'SLOT_UNAVAILABLE');
    sendSuccess(req, res, response);
  } catch (error) {
    next(error);
  } finally {
    await session?.endSession();
  }
});

customerRouter.patch('/booking-drafts/:id/payment-method', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    const { method } = z
      .object({ method: z.enum(['PAY_AT_COLLECTION', 'ONLINE']) })
      .parse(req.body);
    if (method === 'ONLINE' && !env.DEMO_ONLINE_PAYMENT_ENABLED) {
      throw new AppError(
        'Online payment is not available until a payment gateway is configured.',
        503,
        'PAYMENT_GATEWAY_NOT_CONFIGURED',
      );
    }
    if (!draft.collectionSlotId || !draft.patientIds.length || !draft.addressId) {
      throw new AppError(
        'Complete patient, address and collection-slot selection first.',
        400,
        'BOOKING_DETAILS_REQUIRED',
      );
    }
    if (!customer.isDemoAccount && method === 'PAY_AT_COLLECTION' && !env.PAY_AT_COLLECTION_ENABLED) {
      throw new AppError(
        'Pay at collection is not enabled for this service.',
        503,
        'PAYMENT_METHOD_UNAVAILABLE',
      );
    }
    draft.paymentMethod = method;
    draft.currentStep = Math.max(draft.currentStep, 5);
    await draft.save();
    sendSuccess(req, res, {
      method,
      currentStep: draft.currentStep,
      demoOnly: customer.isDemoAccount,
    });
  } catch (error) {
    next(error);
  }
});

customerRouter.patch('/booking-drafts/:id/consent', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const draft = await getOwnedDraft(req.params.id, customer._id);
    const { accepted } = z.object({ accepted: z.boolean() }).parse(req.body);
    draft.consentAccepted = accepted;
    draft.currentStep = Math.max(draft.currentStep, 6);
    await draft.save();
    sendSuccess(req, res, { accepted: draft.consentAccepted, currentStep: draft.currentStep });
  } catch (error) {
    next(error);
  }
});

customerRouter.post('/booking-drafts/:id/confirm', async (req, res, next) => {
  let session: mongoose.ClientSession | undefined;
  let booking: mongoose.Types.ObjectId | undefined;
  try {
    const customer = await getAuthenticatedCustomer(req);
    if (customer.isDemoAccount) {
      throw new AppError(
        'Demo accounts cannot create real bookings or payments.',
        403,
        'DEMO_BOOKING_DISABLED',
      );
    }
    await requireCurrentTerms('CUSTOMER',String(customer._id));
    const activeSession = await mongoose.startSession();
    session = activeSession;
    await activeSession.withTransaction(async () => {
      const draft = await CustomerBookingDraftModel.findOne({
        _id: req.params.id,
        customerId: customer._id,
        status: 'IN_PROGRESS',
        expiresAt: { $gt: new Date() },
      }).session(activeSession);
      if (!draft) throw new AppError('Booking draft not found or expired.', 404, 'DRAFT_NOT_FOUND');
      const draftMethodValid =
        (draft.paymentMethod === 'PAY_AT_COLLECTION' && env.PAY_AT_COLLECTION_ENABLED) ||
        (draft.paymentMethod === 'ONLINE' && env.DEMO_ONLINE_PAYMENT_ENABLED);
      if (!draft.consentAccepted || !draftMethodValid) {
        throw new AppError(
          'Required consent or payment option is not available.',
          400,
          'BOOKING_NOT_READY',
        );
      }
      if (
        !draft.addressId ||
        !draft.laboratoryId ||
        !draft.collectionSlotId ||
        draft.patientIds.length !== draft.memberCount
      ) {
        throw new AppError(
          'Complete all booking steps before confirmation.',
          400,
          'BOOKING_DETAILS_REQUIRED',
        );
      }
      const isTestDraft = draft.bookingKind === 'TEST' || Boolean(draft.testId);
      const packageInfo =
        !isTestDraft && draft.packageId
          ? await HealthPackageModel.findOne({ ...publicCatalogueFilter,
              _id: draft.packageId,
              isActive: true,
              homeCollection: true,
              publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
            }).session(activeSession)
          : null;
      const testInfo =
        isTestDraft && draft.testId
          ? await TestModel.findOne({ ...standaloneTestFilter,
              _id: draft.testId,
              isActive: true,
            }).session(activeSession)
          : null;
      if (!packageInfo && (!testInfo || testInfo.homeCollectionAvailable === false))
        throw new AppError('This item is no longer available.', 404, 'PACKAGE_UNAVAILABLE');
      const currentDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
        new Date(),
      );
      const currentTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());
      const [address, patients, lab, reservation, slot] = await Promise.all([
        CustomerAddressModel.findOne({
          _id: draft.addressId,
          customerId: customer._id,
          isActive: true,
          serviceable: true,
        }).session(activeSession),
        CustomerPatientModel.find({
          _id: { $in: draft.patientIds },
          customerId: customer._id,
          isActive: true,
          consentConfirmed: true,
        }).session(activeSession),
        LaboratoryModel.findOne({
          _id: draft.laboratoryId,
          isActive: true,
          verificationStatus: 'APPROVED',
        }).session(activeSession),
        SlotReservationModel.findOne({
          draftId: draft._id,
          slotId: draft.collectionSlotId,
          status: 'HELD',
          expiresAt: { $gt: new Date() },
        }).session(activeSession),
        CollectionSlotModel.findOne({
          _id: draft.collectionSlotId,
          isActive: true,
          $or: [
            { date: { $gt: currentDate } },
            { date: currentDate, startTime: { $gt: currentTime } },
          ],
        }).session(activeSession),
      ]);
      if (
        !address ||
        !patients.length ||
        patients.length !== draft.memberCount ||
        !lab ||
        !reservation ||
        !slot
      ) {
        throw new AppError(
          'Booking details or slot reservation are no longer valid.',
          409,
          'BOOKING_DETAILS_EXPIRED',
        );
      }
      const confirmedFee=(await mappedHomeFee(address.pincode))??packageInfo?.collectionChargesPaise??testInfo?.collectionChargesPaise??0
      const currentTotalPaise=(packageInfo?packagePrice(packageInfo,draft.memberCount):testInfo!.pricePaise*draft.memberCount)+confirmedFee
      if(currentTotalPaise!==draft.quotedTotalPaise)throw new AppError('Price changed. Review your updated quote.',409,'PRICE_CHANGED')
      const targetLabNameConfirm = packageInfo?.laboratoryName ?? testInfo!.laboratoryName;
      const resolvedModelConfirm =
        packageInfo?.businessModel ??
        (/franchise\s+network/i.test(targetLabNameConfirm)
          ? 'FRANCHISE'
          : testInfo?.businessModel);
      const currentServiceability = await findServiceableLab(
        targetLabNameConfirm,
        address.pincode,
        resolvedModelConfirm,packageInfo??testInfo,
      );
      if (
        !currentServiceability ||
        String(currentServiceability.lab._id) !== String(lab._id) ||
        String(slot.laboratoryId) !== String(lab._id) ||
        slot.pincode !== address.pincode
      ) {
        throw new AppError(
          'Package collection availability changed. Recheck your address and slot.',
          409,
          'PACKAGE_NOT_SERVICEABLE',
        );
      }
      const bookingNumber = generateBookingCode();
      const isDraftDemoOnline = draft.paymentMethod === 'ONLINE' && env.DEMO_ONLINE_PAYMENT_ENABLED;
      const demoRef = isDraftDemoOnline ? `DEMO-PAY-${bookingNumber}` : undefined;
      const created = await BookingModel.create(
        [
          {
            bookingNumber,
            customerId: customer._id,
            customerName: customer.fullName || patients[0]!.fullName,
            customerPhoneMasked: `+91-${customer.phone.slice(0, 2)}****${customer.phone.slice(-4)}`,
            patientName: patients.map((patient) => patient.fullName).join(', '),
            state: address.state,
            city: address.city,
            pincode: address.pincode,
            addressSummary: toAddressSummary(address),
            collectionLocation: address.location,
            laboratoryId: lab._id,
            laboratoryName: lab.name,
            testsSummary: packageInfo ? packageInfo.includedTestNames : [testInfo!.name],
            appointmentDate: slot.date,
            appointmentSlot: `${slot.startTime}-${slot.endTime}`,
            status: 'CONFIRMED',
            paymentStatus: isDraftDemoOnline ? 'PAID' : 'PENDING',
            paymentCollectionMode: isDraftDemoOnline ? 'UPI' : undefined,
            paymentCollectionRef: demoRef,
            paymentCollectedAt: isDraftDemoOnline ? new Date() : undefined,
            totalPaise: currentTotalPaise,
            packageId: packageInfo ? String(packageInfo._id) : undefined,
            configurationVersion: packageInfo
              ? (packageInfo.configurationVersion ?? 1)
              : (testInfo!.configurationVersion ?? 1),
            packageSnapshot: packageInfo
              ? {
                  name: packageInfo.name,preparation:packageInfo.preparation,
                  configurationVersion: packageInfo.configurationVersion ?? 1,
                  includedTests: packageInfo.includedTestNames,
                  parameterCount: packageInfo.parameterCount,
                  unitPricePaise: packageInfo.pricePaise,
                  collectionChargesPaise: confirmedFee,
                }
              : {
                  name: testInfo!.name,preparation:testInfo!.preparation,
                  configurationVersion: testInfo!.configurationVersion ?? 1,
                  includedTests: [testInfo!.name],
                  parameterCount: testInfo!.parameterCount,
                  unitPricePaise: testInfo!.pricePaise,
                  collectionChargesPaise: confirmedFee,
                },
            memberCount: draft.memberCount,
            statusHistory: [
              {
                from: 'PENDING_PAYMENT',
                to: 'CONFIRMED',
                actorId: String(customer._id),
                actorRole: 'CUSTOMER',
                reason: 'Customer confirmed package booking with pay-at-collection.',
                timestamp: new Date(),
              },
            ],
          },
        ],
        { session: activeSession },
      );
      const createdBooking = created[0]!;
      await routeCollection(createdBooking, activeSession);
      if (createdBooking.dedicatedAgentUserId) await createdBooking.save({ session: activeSession });
      booking = createdBooking._id;
      await BookingPatientModel.create(
        patients.map((patient, index) => ({
          bookingId: createdBooking._id,
          patientId: patient._id,
          fullName: patient.fullName,
          relationship: patient.relationship,
          dateOfBirth: patient.dateOfBirth,
          gender: patient.gender,
          sampleCode: `${bookingNumber}-S${index + 1}`,
        })),
        { session: activeSession },
      );
      const slotUpdate = await CollectionSlotModel.updateOne(
        { _id: slot._id, reservedCount: { $gt: 0 } },
        { $inc: { reservedCount: -1, bookedCount: 1 } },
        { session: activeSession },
      );
      if (slotUpdate.modifiedCount !== 1) {
        throw new AppError(
          'Collection slot capacity changed. Select another slot.',
          409,
          'SLOT_UNAVAILABLE',
        );
      }
      reservation.status = 'CONFIRMED';
      await reservation.save({ session: activeSession });
      await CustomerPaymentModel.create(
        [
          {
            bookingId: createdBooking._id,
            customerId: customer._id,
            method: draft.paymentMethod,
            amountPaise: currentTotalPaise,
            currency: 'INR',
            status: isDraftDemoOnline ? 'SUCCEEDED' : 'PENDING',
            gatewayOrderId: isDraftDemoOnline ? `DEMO-ORD-${bookingNumber}` : undefined,
            gatewayPaymentId: isDraftDemoOnline ? `DEMO-TXN-${bookingNumber}` : undefined,
            verifiedAt: isDraftDemoOnline ? new Date() : undefined,
          },
        ],
        { session: activeSession },
      );
      draft.status = 'CONFIRMED';
      draft.bookingId = createdBooking._id;
      await draft.save({ session: activeSession });
    });
    if (!booking)
      throw new AppError('Booking confirmation failed.', 500, 'BOOKING_CONFIRMATION_FAILED');
    const confirmed = await BookingModel.findOne({ _id: booking, customerId: customer._id }).lean();
    if (!confirmed)
      throw new AppError(
        'Confirmed booking could not be loaded.',
        500,
        'BOOKING_CONFIRMATION_FAILED',
      );
    await notifyCollectionTeam(confirmed);
    emitSyncEvent('booking:updated', {
      bookingId: String(confirmed._id),
      bookingNumber: confirmed.bookingNumber,
      city: confirmed.city,
      state: confirmed.state,
    });
    sendSuccess(req, res, { booking: customerTracking(confirmed,[]) }, 201);
  } catch (error) {
    next(error);
  } finally {
    await session?.endSession();
  }
});

customerRouter.post('/bookings', async (req, res, next) => {
  try {
    throw new AppError(
      'Use the authenticated package booking flow.',
      410,
      'LEGACY_BOOKING_FLOW_DISABLED',
    );
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/account-summary', async(req,res,next)=>{
  try{
    const customer=await getAuthenticatedCustomer(req);
    const [result]=await BookingModel.aggregate([
      {$match:{customerId:customer._id}},
      {$lookup:{from:MedicalReportModel.collection.name,localField:'bookingNumber',foreignField:'bookingNumber',
        pipeline:[{$project:{status:1,publishedAt:1}}],as:'reports'}},
      {$group:{
        _id:null,total:{$sum:1},
        active:{$sum:{$cond:[{$in:['$status',['COMPLETED','REPORT_PUBLISHED','CANCELLED','ASSIGNMENT_FAILED','COLLECTION_FAILED']]},0,1]}},
        completed:{$sum:{$cond:[{$in:['$status',['COMPLETED','REPORT_PUBLISHED']]},1,0]}},
        cancelled:{$sum:{$cond:[{$eq:['$status','CANCELLED']},1,0]}},
        availableReports:{$sum:{$cond:[{$in:['$status',['COMPLETED','REPORT_PUBLISHED']]},
          {$size:{$filter:{input:'$reports',as:'r',cond:{$and:[{$in:['$$r.status',['PUBLISHED','CORRECTED']]},{$eq:[{$type:'$$r.publishedAt'},'date']}]}}}},0]}},
        pendingReports:{$sum:{$size:{$filter:{input:'$reports',as:'r',cond:{$in:['$$r.status',['AWAITING_SAMPLE','PROCESSING','AWAITING_CLINICAL_REVIEW','DELAYED']]}}}}},
      }},
      {$project:{_id:0}},
    ]);
    res.setHeader('Cache-Control','private, no-store');
    sendSuccess(req,res,result??{total:0,active:0,completed:0,cancelled:0,availableReports:0,pendingReports:0});
  }catch(e){next(e)}
});

customerRouter.get('/bookings', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const bookings = await BookingModel.find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const samples = await SampleModel.find({
      bookingId: { $in: bookings.map(b => b._id) },
    }).select('bookingId bookingNumber laboratoryId collectedByAgentId status collectedAt receivedAt dropoffOtpVerifiedAt custodyEvents.eventType custodyEvents.timestamp').lean();
    res.setHeader('Cache-Control', 'private, no-store');
    sendSuccess(req, res, bookings.map(booking => customerTracking(booking,
      samples.filter(sample => String(sample.bookingId) === String(booking._id)))));
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/bookings/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const booking = await BookingModel.findOne({
      customerId: customer._id,
      $or: [
        { bookingNumber: req.params.id },
        { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null },
      ],
    }).lean();
    if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');
    const travelling = booking.collectionMethod !== 'LAB_VISIT' && booking.status === 'AGENT_EN_ROUTE';
    const [agent, samples, reports, notifications] = await Promise.all([
      travelling && booking.assignedAgentId
        ? CollectionAgentModel.findOne({ _id: booking.assignedAgentId, approvalStatus: 'APPROVED' })
            .select('fullName lastLocation').lean()
        : null,
      SampleModel.find({ bookingId: booking._id })
        .select('bookingId bookingNumber laboratoryId collectedByAgentId dropoffOtpVerifiedAt custodyEvents.eventType custodyEvents.timestamp sampleCode sampleType status collectedAt receivedAt updatedAt')
        .sort({ createdAt: -1 }).lean(),
      MedicalReportModel.find({bookingId:booking._id,bookingNumber:booking.bookingNumber,
        laboratoryId:booking.laboratoryId,customerId:customer._id}).select('status publishedAt processingCompletedAt').lean(),
      SmsNotificationRecordModel.find({bookingId:booking._id,recipientRole:'PATIENT',isTestDispatch:{$ne:true},
        templateKey:{$nin:['SAMPLE_PICK_OTP','SAMPLE_DROP_OTP']}}).select('-_id templateKey status sentAt deliveredAt createdAt')
        .sort({createdAt:-1}).limit(25).lean(),
    ]);
    const tracking = customerTracking(booking, samples);
    const {status} = tracking;
    const point = status === 'AGENT_EN_ROUTE' ? agent?.lastLocation : undefined;
    const age = Date.now() - (point?.updatedAt?.getTime() ?? 0);
    const agentLocation = point && point.bookingNumber === booking.bookingNumber &&
      age >= 0 && age < 120_000 && Number.isFinite(point.lat) && Number.isFinite(point.lng)
      ? { lat: point.lat, lng: point.lng, updatedAt: point.updatedAt }
      : undefined;
    res.setHeader('Cache-Control', 'private, no-store');
    sendSuccess(req, res, {
      ...tracking,notifications,
      reportIds:tracking.reportAvailable ? reports.filter(r=>r.publishedAt && ['PUBLISHED','CORRECTED'].includes(r.status)).map(r=>r._id):[],
      testingCompletedAt: reports.length && reports.every(r=>r.processingCompletedAt)
        ? new Date(Math.max(...reports.map(r=>r.processingCompletedAt!.getTime()))) : undefined,
      assignedAgentName: agent?.fullName || booking.assignedAgentName,
      agentLocation,
      samples: samples.filter(s=>s.bookingNumber===booking.bookingNumber && String(s.laboratoryId)===String(booking.laboratoryId)).map(({sampleCode,sampleType,status,collectedAt,receivedAt,updatedAt})=>({sampleCode,sampleType,status,collectedAt,receivedAt,updatedAt})),
    });
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reports', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const bookings = await BookingModel.find({ customerId: customer._id,status:{$in:['COMPLETED','REPORT_PUBLISHED']} })
      .select('bookingNumber')
      .lean();
    const reports = await MedicalReportModel.find({
      status: { $in: ['PUBLISHED', 'CORRECTED'] },
      publishedAt: { $ne: null },
      bookingNumber: { $in: bookings.map((booking) => booking.bookingNumber) },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(req, res, reports);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reports/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const report = await MedicalReportModel.findOne({
      status: { $in: ['PUBLISHED', 'CORRECTED'] }, publishedAt: { $ne: null },
      $or: [
        { reportNumber: req.params.id },
        { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null },
      ],
    }).lean();
    if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');
    const ownsBooking = await BookingModel.exists({
      bookingNumber: report.bookingNumber,
      ...(report.bookingId?{_id:report.bookingId}:{}),
      ...(report.publishedAt?{status:{$in:['COMPLETED','REPORT_PUBLISHED']}}:{}),
      customerId: customer._id,
    });
    if (!ownsBooking) throw new AppError('Report not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, report);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/reports/:id/download', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const report = await MedicalReportModel.findOne({
      $or: [
        { reportNumber: req.params.id },
        { _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null },
      ],
    })
      .select('+encryptedPayload')
      .lean();
    if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');

    const ownsBooking = await BookingModel.exists({
      bookingNumber: report.bookingNumber,
      ...(report.bookingId?{_id:report.bookingId}:{}),
      ...(report.publishedAt?{status:{$in:['COMPLETED','REPORT_PUBLISHED']}}:{}),
      customerId: customer._id,
    });
    if (!ownsBooking) throw new AppError('Report not found', 404, 'NOT_FOUND');

    if (!report.publishedAt || !['PUBLISHED', 'CORRECTED'].includes(report.status)) {
      throw new AppError(
        'Report is awaiting clinical verification and cannot be downloaded yet.',
        403,
        'REPORT_NOT_PUBLISHED',
      );
    }
    if (!report.encryptedPayload) {
      throw new AppError('Digital PDF copy is not attached yet.', 404, 'REPORT_FILE_NOT_FOUND');
    }

    let buf: Buffer;
    let contentType = report.mimeType || 'application/pdf';
    const rawPayload = report.encryptedPayload;
    if (/^https?:\/\//i.test(rawPayload)) {
      const upstream = await fetch(rawPayload, { signal: AbortSignal.timeout(20_000) });
      if (!upstream.ok) {
        throw new AppError('Unable to retrieve report file from cloud storage.', 502, 'REPORT_FETCH_FAILED');
      }
      const upstreamType = upstream.headers.get('content-type');
      if (upstreamType) contentType = upstreamType;
      buf = Buffer.from(await upstream.arrayBuffer());
    } else if (/^data:([^;]+);base64,/i.test(rawPayload)) {
      const match = rawPayload.match(/^data:([^;]+);base64,(.*)$/i);
      if (!match?.[2]) {
        throw new AppError('Report file data is corrupted.', 500, 'REPORT_DATA_INVALID');
      }
      contentType = match[1] || contentType;
      buf = Buffer.from(match[2], 'base64');
    } else {
      buf = decryptDocumentBuffer(rawPayload);
    }
    // Verify real MIME type from magic bytes so images/PDFs never download with wrong Content-Type
    if (buf.length >= 4) {
      if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
        contentType = 'application/pdf';
      } else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        contentType = 'image/png';
      } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        contentType = 'image/jpeg';
      } else if (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      ) {
        contentType = 'image/webp';
      }
    }

    const extByType: Record<string, string> = {
      'application/pdf': '.pdf',
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/webp': '.webp',
      'text/plain': '.txt',
    };
    const baseMime = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
    const properExt = extByType[baseMime] ?? '.pdf';
    const rawName = (report.originalFileName || `${report.reportNumber}${properExt}`).replace(/"/g, '');
    const safeName = rawName.toLowerCase().endsWith(properExt)
      ? rawName
      : `${rawName.replace(/\.[^.]+$/, '')}${properExt}`;

    await recordAuditLog(req, {
      action: 'CUSTOMER_DOWNLOAD_REPORT',
      resourceType: 'MedicalReport',
      resourceId: String(report._id),
      summary: `Authorized download of report ${report.reportNumber} by customer ${String(customer._id)}`,
    });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

customerRouter.get('/tickets', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const bookingNumbers = await BookingModel.find({ customerId: customer._id }).distinct('bookingNumber');
    const tickets = await SupportTicketModel.find({
      $or: [
        ...(bookingNumbers.length > 0 ? [{ bookingNumber: { $in: bookingNumbers } }] : []),
        ...(customer.fullName ? [{ customerName: customer.fullName }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

customerRouter.post('/tickets', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        bookingNumber: z.string().optional(),
        category: z.string().min(2),
        subject: z.string().min(3),
      })
      .parse(req.body);
    const created = await SupportTicketModel.create({
      customerName: customer.fullName || customer.phone,
      bookingNumber: body.bookingNumber,
      category: body.category,
      subject: body.subject,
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

    const validPincodes = Array.from(
      new Set([
        ...(body.primaryPincode ? [body.primaryPincode] : []),
        ...body.pincodes.filter((p) => /^[1-9][0-9]{5}$/.test(p)),
      ]),
    );
    if (!body.state.trim() || !body.city.trim() || validPincodes.length === 0) {
      throw new AppError(
        'Location (state, city, and at least one valid 6-digit PIN code) is required so your request can be routed to the assigned regional admin.',
        400,
        'LOCATION_REQUIRED',
      );
    }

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

const collectionSource = 'WEBSITE_HOME_COLLECTION';
const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const collectionRequest = z.object({
  source: z.literal(collectionSource),
  firstName: z.string().trim().min(1).max(70),
  lastName: z.string().trim().max(70).optional(),
  phone: z.string().max(20).transform(value => value.replace(/[ ()-]/g, '').replace(/^(?:\+91|91|0)(?=\d{10}$)/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$/)),
  email: z.string().trim().email().max(254).optional(),
  cityId: objectId,
  address: z.string().trim().max(300).optional(),
  preferredDate: z.string().date(),
  preferredTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  packageId: z.union([objectId, z.literal('other')]).optional(),
  otherRequirements: z.string().trim().max(1000).optional(),
});

const collectionLimit = rateLimit({
  windowMs: 15 * 60_000, limit: 8,
  skip: req => req.body?.source !== collectionSource,
  message: { success: false, error: { message: 'Too many requests. Please try again later.' } },
});

customerRouter.post('/callbacks', collectionLimit, async (req, res, next) => {
  try {
    if (req.body?.source === collectionSource) {
      const data = collectionRequest.parse(req.body);
      const when = Date.parse(data.preferredDate + 'T' + (data.preferredTime ?? '23:59') + ':59+05:30');
      if (!Number.isFinite(when) || when < Date.now()) {
        throw new AppError('Choose a future collection schedule.', 400, 'INVALID_SCHEDULE');
      }
      const city = await CityModel.findOne({ _id: data.cityId, isActive: true }).lean();
      if (!city || !(await isStateOperational(city.state)) || !await ServiceAreaModel.exists({
        isActive: { $ne: false },
        $and: [
          { $or: [{ cityId: city._id }, { citySlug: city.slug }] },
          { $or: [{ homeCollectionAvailable: true }, { isServiceable: true }] },
        ],
      })) throw new AppError('Choose a serviceable city.', 400, 'INVALID_CITY');

      const packageId = data.packageId === 'other' ? undefined : data.packageId;
      const pkg = packageId && await HealthPackageModel.findOne({ ...publicCatalogueFilter,
        _id: packageId, isActive: true, publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
        homeCollection: { $ne: false },
      }).select('name').lean();
      if (packageId && !pkg) throw new AppError('Package unavailable.', 400, 'INVALID_PACKAGE');

      // Unique requestCode makes retries atomic even across serverless instances.
      const requestCode = 'HC-' + createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 32);
      await CallbackRequestModel.updateOne({ requestCode }, { $setOnInsert: {
        ...data, packageId, requestCode, status: 'PENDING', city: city.name, state: city.state,
        fullName: [data.firstName, data.lastName].filter(Boolean).join(' '),
        testOrPackage: pkg ? pkg.name : data.packageId === 'other' ? 'Other' : 'Home Collection',
      } }, { upsert: true, runValidators: true });
      sendSuccess(req, res, { submitted: true }, 201);
      return;
    }
    const body = z
      .object({
        fullName: z.string().min(2),
        organizationName: z.string().optional(),
        phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
        testOrPackage: z.string().optional(),
        preferredTime: z.string().optional(),
        state: z.string().default('Uttarakhand'),
        city: z.string().default('Haldwani'),
        pincode: z
          .string()
          .regex(/^[1-9][0-9]{5}$/)
          .optional(),
        packageId: z.string().optional(),
        prescriptionId: z.string().trim().max(80).optional(),
        prescriptionFileName: z.string().trim().max(180).optional(),
        prescriptionMimeType: z.string().trim().max(80).optional(),
        prescriptionDataUrl: z.string().max(7_000_000).optional(),
        otherRequirements: z.string().trim().max(600).optional(),
        consentToContact: z.boolean().default(true),
      })
      .parse(req.body);

    const existing = await CallbackRequestModel.findOne({
      source: { $ne: collectionSource },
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

customerRouter.get('/payment-history',async(req,res,next)=>{
  try{
    const customer=await getAuthenticatedCustomer(req);
    const page=z.coerce.number().int().min(1).max(100000).parse(req.query.page??1);
    const filter={customerId:customer._id};
    const [items,total]=await Promise.all([
      CustomerPaymentModel.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*20).limit(20)
        .select('bookingId amountPaise status method createdAt').populate({path:'bookingId',match:filter,select:'bookingNumber'}).lean(),
      CustomerPaymentModel.countDocuments(filter),
    ]);
    res.setHeader('Cache-Control','private, no-store');
    sendSuccess(req,res,{items,total});
  }catch(e){next(e)}
});

customerRouter.get('/reviews', async (req, res, next) => {
  try {
    const reviews = await CustomerReviewModel.find({
      moderationStatus: 'APPROVED',
      consentToPublicDisplay: true,
    })
      .sort({ createdAt: -1 })
      .limit(24)
      .select(
        'displayName city state rating comment reviewTarget verifiedBooking createdAt isDevSeed',
      )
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
    const customer = await getAuthenticatedCustomer(req);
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

    const booking = await BookingModel.findOne({
      _id: body.bookingId,
      customerId: customer._id,
    }).lean();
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
      customerId: String(customer._id),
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
    const customer = await getAuthenticatedCustomer(req);
    const body = z.object({ consentToPublicDisplay: z.boolean() }).parse(req.body);
    const review = await CustomerReviewModel.findById(req.params.id);
    if (!review) {
      throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
    }
    if (String(review.customerId) !== String(customer._id)) {
      throw new AppError('You can only update consent on your own review', 403, 'FORBIDDEN');
    }
    review.consentToPublicDisplay = body.consentToPublicDisplay;
    await review.save();
    sendSuccess(req, res, review);
  } catch (err) {
    next(err);
  }
});
