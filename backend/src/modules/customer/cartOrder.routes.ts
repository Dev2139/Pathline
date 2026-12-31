import {componentKeys,loadComponents, supportsListing, type BranchScope} from '../../utils/listingCoverage.js';
import {requireCurrentTerms} from '../cms/publication.js';
import {mappedHomeFee} from '../../utils/franchiseCatalogue.js';
import { publicCatalogueFilter, standaloneTestFilter } from '../../models/Catalogue.js';
import { generateBookingCode } from '../../utils/bookingCode.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { HealthPackageModel, TestModel } from '../../models/Catalogue.js';
import { CouponModel } from '../../models/Finance.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import {customerTracking} from '../../services/customerTracking.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { LaboratoryModel } from '../../models/Partner.js';
import {
  BookingPatientModel,
  CollectionSlotModel,
  CustomerAddressModel,
  CustomerCartModel,
  CustomerOrderModel,
  CustomerPatientModel,
  CustomerPaymentModel,
} from '../../models/CustomerBooking.js';
import { AppError } from '../../middleware/errorHandler.js';
import { getAuthenticatedCustomer } from '../../middleware/customerAuth.js';
import { UserModel } from '../../models/User.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import { routeCollection, notifyCollectionTeam } from '../../services/dedicatedCollection.js';
import { fetchCashfreeOrderStatus, getCashfreeConfig } from '../../services/cashfreeService.js';
import { isUniversalCatalogEnabled } from '../../services/catalogAvailabilityService.js';
import {
  computeHomeCollectionFeePaise,
  getHomeCollectionFeePolicy,
} from '../../services/collectionFeeService.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { resolvePackageOffering } from '../../utils/catalogHelpers.js';
import { computeMemberPricingTiers } from '../../utils/packageRankingEngine.js';
import {
  buildActiveStateRegexList,
  findEligibleFranchiseLabs,
  isStateOperational,
} from '../../utils/franchiseCatalogue.js';
import { afterResponse } from '../../utils/afterResponse.js';

export const cartOrderRouter: RouterType = Router();

const PUBLISHED_STATUSES = ['APPROVED', 'PUBLISHED'] as const;

function maskPhone(phone: string): string {
  return phone.replace(/^(\+91)?(\d{2})\d{4}(\d{4})$/, '$2••••$3');
}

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

interface RawCartInputItem {
  itemKey?: string;
  itemType: 'PACKAGE' | 'TEST';
  itemId: string;
  memberCount: number;
  assignedPatientIds?: string[];
  collectionMethod?: 'HOME' | 'LAB_VISIT';
  city?: string;
  pincode?: string;
}

async function evaluateCartServerSide(
  customerId: mongoose.Types.ObjectId,
  rawItems: RawCartInputItem[],
  couponCode?: string,
  location?: { city?: string; pincode?: string },
) {
  const pkgIds = rawItems
    .filter((i) => i.itemType === 'PACKAGE' && mongoose.isValidObjectId(i.itemId))
    .map((i) => new mongoose.Types.ObjectId(i.itemId));
  const testIds = rawItems
    .filter((i) => i.itemType === 'TEST' && mongoose.isValidObjectId(i.itemId))
    .map((i) => new mongoose.Types.ObjectId(i.itemId));

  const [packages, directTests, ownedPatients, dbCoupon] = await Promise.all([
    pkgIds.length
      ? HealthPackageModel.find({ ...publicCatalogueFilter,
          _id: { $in: pkgIds },
          isActive: true,
          publicationStatus: { $in: PUBLISHED_STATUSES },
        }).lean()
      : Promise.resolve([]),
    testIds.length
      ? TestModel.find({ ...standaloneTestFilter, _id: { $in: testIds }, isActive: true }).lean()
      : Promise.resolve([]),
    CustomerPatientModel.find({ customerId, isActive: true }).lean(),
    couponCode
      ? CouponModel.findOne({ code: couponCode.trim().toUpperCase(), isActive: true }).lean()
      : Promise.resolve(null),
  ]);

  const pkgMap = new Map(packages.map((p) => [String(p._id), p]));
  const testMap = new Map(directTests.map((t) => [String(t._id), t]));
  const patientMap = new Map(ownedPatients.map((p) => [String(p._id), p]));

  // Load test names referenced by packages for overlap detection
  const components=await loadComponents(packages);
  const includedTestNameById = new Map([...components.values()].map(t=>[String(t._id),t.name]));

  // Check city labs if city/pincode specified
  const matchingLabsCache = new Map<
    string,
    Array<{ _id: unknown; name: string; city: string; state: string; businessModel: string; pincodes: string[] }>
  >();
  const getLabsForCity = async (cityName?: string, pincode?: string) => {
    const cacheKey = `${cityName ?? ''}:${pincode ?? ''}`;
    if (matchingLabsCache.has(cacheKey)) return matchingLabsCache.get(cacheKey)!;
    const labs = await findEligibleFranchiseLabs({
      city: cityName,
      pincode,
      limit: 0,
    });
    matchingLabsCache.set(cacheKey, labs);
    return labs;
  };

  const evaluatedItems: Array<{
    itemKey: string;
    itemType: 'PACKAGE' | 'TEST';
    itemId: string;
    slug: string;
    name: string;
    code?: string;
    category?: string;
    shortDescription?: string;
    sampleTypes?: string[];
    reportTurnaroundHours?: number;
    fastingHours?: number;
    parameterCount?: number;
    testCount?: number;
    includedTestDetails?: Array<{
      id: string;
      name: string;
      sampleType?: string;
      parameterCount: number;
      parameters: string[];
    }>;
    memberCount: 1 | 2 | 3 | 4;
    maxMembers: number;
    assignedPatientIds: string[];
    assignedPatients: Array<{ id: string; fullName: string; relationship: string }>;
    collectionMethod: 'HOME' | 'LAB_VISIT';
    laboratoryId?: string;
    laboratoryName: string;
    unitPricePaise: number;
    originalUnitPricePaise: number;
    groupDiscountPaise: number;
    lineTotalPaise: number;
    collectionChargePaise: number;
    fastingRequired: boolean;
    preparation: string;
    includedTestNames: string[];
    includedTestIds: string[];
    available: boolean;
    memberPricingTiers: ReturnType<typeof computeMemberPricingTiers>;
  }> = [];

  let subtotalPaise = 0;
  let originalSubtotalPaise = 0;
  let groupDiscountPaise = 0;
  let maxCollectionChargePaise = 0;

  // Per-patient test map for accurate overlap detection
  const patientTestsSeen = new Map<
    string,
    Map<string, { testName: string; sourceNames: Set<string> }>
  >();

  const universalCatalog = await isUniversalCatalogEnabled();
  for (const raw of rawItems) {
    const effectiveCity = location?.city || raw.city;
    const effectivePin = location?.pincode || raw.pincode;
    const listing=raw.itemType==='PACKAGE'?pkgMap.get(raw.itemId):testMap.get(raw.itemId)
    const eligible=(lab:BranchScope)=>universalCatalog||!!listing&&supportsListing(listing,lab,effectivePin,components);
    const assignedIds = Array.from(new Set((raw.assignedPatientIds ?? []).filter((id) => patientMap.has(id))));
    const assignedPatients = assignedIds.map((id) => {
      const p = patientMap.get(id)!;
      return { id: String(p._id), fullName: p.fullName, relationship: p.relationship };
    });

    if (raw.itemType === 'PACKAGE') {
      const pkg = pkgMap.get(raw.itemId);
      if (!pkg) continue;
      const rawCityLabs = await getLabsForCity(effectiveCity, effectivePin);
      const labs = rawCityLabs.filter(eligible);
      const offering = resolvePackageOffering(pkg, {
        collectionMethod: raw.collectionMethod === 'LAB_VISIT' ? 'LAB_VISIT' : 'HOME',
        universal: universalCatalog,
        city: universalCatalog && labs.length === 0 ? undefined : effectiveCity,
        matchingLabs: labs as never,
      });
      const chosenLab = labs.find(lab => offering.laboratoryId
        ? String(lab._id) === String(offering.laboratoryId) : lab.name === offering.laboratoryName) ?? (universalCatalog ? labs[0] : undefined);
      const tiers = computeMemberPricingTiers(pkg, offering.pricePaise, offering.mrpPaise);
      const maxMembers = Math.max(1, Math.min(4, pkg.maxMembers ?? 4));
      const memberCount = Math.max(1, Math.min(maxMembers, raw.memberCount)) as 1 | 2 | 3 | 4;
      const tier = tiers.find((t) => t.memberCount === memberCount) ?? tiers[0]!;
      const itemGroupDiscount = Math.max(0, offering.pricePaise * memberCount - tier.totalPricePaise);
      const isAvailable = universalCatalog
        ? pkg.isActive !== false && pkg.pricePaise >= 100
        : (effectiveCity || effectivePin ? offering.available : true) &&
          (raw.collectionMethod === 'LAB_VISIT'
            ? offering.labVisitAvailable !== false
            : offering.homeCollectionAvailable !== false);

      subtotalPaise += tier.totalPricePaise;
      originalSubtotalPaise += tier.originalPricePaise;
      groupDiscountPaise += itemGroupDiscount;
      if (raw.collectionMethod !== 'LAB_VISIT') maxCollectionChargePaise = Math.max(maxCollectionChargePaise, offering.collectionChargesPaise ?? 0);

      const incTestIds = componentKeys(pkg).map(key=>String(components.get(key)?._id??key));
      const incTestNames =
        pkg.includedTestNames?.length > 0
          ? pkg.includedTestNames
          : incTestIds.map((id) => includedTestNameById.get(id) ?? '').filter(Boolean);
      const includedTestDetails = incTestIds.map((id, idx) => {
        const comp = components.get(id);
        const rawParams = Array.isArray(comp?.parameters) ? comp.parameters : [];
        const paramNames = rawParams
          .map((p) => (typeof p === 'string' ? p : p?.name || ''))
          .filter(Boolean);
        return {
          id,
          name: comp?.name ?? incTestNames[idx] ?? 'Included Test',
          sampleType: comp?.sampleType ?? undefined,
          parameterCount: paramNames.length,
          parameters: paramNames,
        };
      });
      const sampleTypes = Array.from(
        new Set(
          [
            ...(Array.isArray(pkg.sampleTypes) ? pkg.sampleTypes : []),
            ...includedTestDetails.map((d) => d.sampleType).filter(Boolean),
          ].map(String),
        ),
      );
      const parameterCount =
        pkg.parameterCount ??
        (includedTestDetails.reduce((sum, d) => sum + (d.parameterCount || 0), 0) || incTestNames.length);

      for (const pid of assignedIds) {
        if (!patientTestsSeen.has(pid)) patientTestsSeen.set(pid, new Map());
        const map = patientTestsSeen.get(pid)!;
        for (const tid of incTestIds) {
          const tName = includedTestNameById.get(tid) ?? 'Included Test';
          const entry = map.get(tid) ?? { testName: tName, sourceNames: new Set<string>() };
          entry.sourceNames.add(pkg.name);
          map.set(tid, entry);
        }
      }

      evaluatedItems.push({
        itemKey: raw.itemKey || `PACKAGE:${String(pkg._id)}`,
        itemType: 'PACKAGE',
        itemId: String(pkg._id),
        slug: pkg.slug,
        name: pkg.name,
        category: pkg.categorySlug ?? undefined,
        shortDescription: pkg.shortDescription ?? undefined,
        sampleTypes,
        reportTurnaroundHours: pkg.reportTurnaroundHours ?? undefined,
        fastingHours: pkg.fastingHours ?? undefined,
        parameterCount,
        testCount: incTestIds.length || incTestNames.length,
        includedTestDetails,
        memberCount,
        maxMembers,
        assignedPatientIds: assignedIds,
        assignedPatients,
        collectionMethod: raw.collectionMethod ?? 'HOME',
        laboratoryId: chosenLab ? String(chosenLab._id) : undefined,
        laboratoryName: offering.laboratoryName,
        unitPricePaise: offering.pricePaise,
        originalUnitPricePaise: offering.mrpPaise,
        groupDiscountPaise: itemGroupDiscount,
        lineTotalPaise: tier.totalPricePaise,
        collectionChargePaise: offering.collectionChargesPaise ?? 0,
        fastingRequired: offering.fastingRequired ?? pkg.fastingRequired,
        preparation: offering.preparation ?? pkg.preparation,
        includedTestNames: incTestNames,
        includedTestIds: incTestIds,
        available: isAvailable,
        memberPricingTiers: tiers,
      });
    } else {
      const test = testMap.get(raw.itemId);
      if (!test) continue;
      const memberCount = Math.max(1, Math.min(4, raw.memberCount)) as 1 | 2 | 3 | 4;
      const rawMatching = await getLabsForCity(effectiveCity, effectivePin);
      const chosenLab = rawMatching.find(eligible);
      const lineTotal = test.pricePaise * memberCount;
      const origTotal = Math.max(test.pricePaise, test.mrpPaise ?? test.pricePaise) * memberCount;

      subtotalPaise += lineTotal;
      originalSubtotalPaise += origTotal;
      if (raw.collectionMethod !== 'LAB_VISIT') maxCollectionChargePaise = Math.max(maxCollectionChargePaise, test.collectionChargesPaise ?? 0);

      for (const pid of assignedIds) {
        if (!patientTestsSeen.has(pid)) patientTestsSeen.set(pid, new Map());
        const map = patientTestsSeen.get(pid)!;
        const tid = String(test._id);
        const entry = map.get(tid) ?? { testName: test.name, sourceNames: new Set<string>() };
        entry.sourceNames.add(test.name);
        map.set(tid, entry);
      }

      evaluatedItems.push({
        itemKey: raw.itemKey || `TEST:${String(test._id)}`,
        itemType: 'TEST',
        itemId: String(test._id),
        slug: test.slug,
        name: test.name,
        code: test.code ?? undefined,
        category: test.categorySlug ?? undefined,
        shortDescription: test.shortDescription ?? undefined,
        sampleTypes: test.sampleType ? [test.sampleType] : [],
        reportTurnaroundHours: test.reportTurnaroundHours ?? undefined,
        fastingHours: test.fastingHours ?? undefined,
        parameterCount: Array.isArray(test.parameters) ? test.parameters.length : 1,
        testCount: 1,
        includedTestDetails: [
          {
            id: String(test._id),
            name: test.name,
            sampleType: test.sampleType ?? undefined,
            parameterCount: Array.isArray(test.parameters) ? test.parameters.length : 0,
            parameters: Array.isArray(test.parameters)
              ? test.parameters
                  .map((p) => (typeof p === 'string' ? p : p?.name || ''))
                  .filter(Boolean)
              : [],
          },
        ],
        memberCount,
        maxMembers: 4,
        assignedPatientIds: assignedIds,
        assignedPatients,
        collectionMethod: raw.collectionMethod ?? 'HOME',
        laboratoryId: chosenLab ? String(chosenLab._id) : undefined,
        laboratoryName: test.laboratoryName,
        unitPricePaise: test.pricePaise,
        originalUnitPricePaise: Math.max(test.pricePaise, test.mrpPaise ?? test.pricePaise),
        groupDiscountPaise: 0,
        lineTotalPaise: lineTotal,
        collectionChargePaise: test.collectionChargesPaise ?? 0,
        fastingRequired: Boolean(test.fastingRequired),
        preparation: test.preparation ?? 'No special preparation required.',
        includedTestNames: [test.name],
        includedTestIds: [String(test._id)],
        available: universalCatalog
          ? test.isActive !== false && test.pricePaise >= 100
          : (!(effectiveCity || effectivePin) || !!chosenLab) &&
            (raw.collectionMethod === 'LAB_VISIT'
              ? test.labVisitAvailable !== false
              : test.homeCollectionAvailable !== false),
        memberPricingTiers: computeMemberPricingTiers({
          pricePaise: test.pricePaise,
          mrpPaise: test.mrpPaise ?? test.pricePaise,
          maxMembers: 4,
          memberPricingTiers: [],
        }),
      });
    }
  }

  // Coupon discount evaluation strictly server-side
  const normalizedCoupon = couponCode?.trim().toUpperCase();
  let couponDiscountPaise = 0;
  if (normalizedCoupon && subtotalPaise > 0) {
    if (dbCoupon) {
      if (subtotalPaise >= (dbCoupon.minOrderPaise ?? 0)) {
        couponDiscountPaise =
          dbCoupon.discountType === 'PERCENT'
            ? Math.min(Math.round((subtotalPaise * dbCoupon.value) / 100), subtotalPaise)
            : Math.min(dbCoupon.value, subtotalPaise);
      }
    }
  }

  // Collect overlap list for each individual patient
  const overlaps: Array<{
    patientId: string;
    patientName: string;
    testId: string;
    testName: string;
    packageNames: string[];
  }> = [];
  for (const [pid, testsById] of patientTestsSeen.entries()) {
    const patient = patientMap.get(pid);
    for (const [tid, info] of testsById.entries()) {
      if (info.sourceNames.size > 1) {
        overlaps.push({
          patientId: pid,
          patientName: patient?.fullName ?? 'Assigned Patient',
          testId: tid,
          testName: info.testName,
          packageNames: Array.from(info.sourceNames),
        });
      }
    }
  }

  const allHome = evaluatedItems.every((i) => i.collectionMethod === 'HOME');
  const allLab = evaluatedItems.every((i) => i.collectionMethod === 'LAB_VISIT');
  const hasFasting = evaluatedItems.some((i) => i.fastingRequired);
  const feePolicy = await getHomeCollectionFeePolicy();
  const netSubtotalForFee = Math.max(0, subtotalPaise - couponDiscountPaise);
  const collectionChargesPaise = computeHomeCollectionFeePaise(
    netSubtotalForFee,
    allLab || evaluatedItems.length === 0,
    feePolicy,
  );
  const taxPaise = 0; // Diagnostic laboratory services exempt in India
  const totalPayablePaise = Math.max(
    0,
    subtotalPaise + collectionChargesPaise + taxPaise - couponDiscountPaise,
  );

  const uniquePatients = new Set(evaluatedItems.flatMap((i) => i.assignedPatientIds));

  return {
    items: evaluatedItems,
    summary: {
      totalPackages: evaluatedItems.filter((i) => i.itemType === 'PACKAGE').length,
      totalTests: evaluatedItems.filter((i) => i.itemType === 'TEST').length,
      totalPatients: Math.max(
        uniquePatients.size,
        evaluatedItems.reduce((sum, i) => sum + i.memberCount, 0),
      ),
      subtotalPaise,
      originalSubtotalPaise,
      groupDiscountPaise,
      couponDiscountPaise,
      collectionChargesPaise,
      freeCollectionThresholdPaise: feePolicy.freeThresholdPaise,
      collectionFeePolicyPaise: feePolicy.feePaise,
      taxPaise,
      totalPayablePaise,
      couponCode: couponDiscountPaise > 0 ? normalizedCoupon : undefined,
    },
    overlaps,
    collectionGrouping: {
      canShareSingleAppointment: allHome || allLab,
      requiresFastingSlot: hasFasting,
      notes: !allHome && !allLab
        ? 'Home collection and Walk-in Lab Visit items are grouped into separate collection fulfillment steps.'
        : hasFasting
          ? 'Fasting items included — morning collection slots (6:30 AM – 10:30 AM) are recommended.'
          : 'All selected items can share one convenient collection appointment.',
    },
  };
}

cartOrderRouter.get('/cart', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const cart = await CustomerCartModel.findOne({ customerId: customer._id }).lean();
    const evaluated = await evaluateCartServerSide(
      customer._id,
      (cart?.items ?? []).map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart?.couponCode,
      { city: cart?.city, pincode: cart?.pincode },
    );
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

const cartAddSchema = z.object({
  itemType: z.enum(['PACKAGE', 'TEST']).default('PACKAGE'),
  itemId: z.string().refine(mongoose.isValidObjectId),
  memberCount: z.coerce.number().int().min(1).max(4).default(1),
  assignedPatientIds: z.array(z.string().refine(mongoose.isValidObjectId)).default([]),
  collectionMethod: z.enum(['HOME', 'LAB_VISIT']).default('HOME'),
  city: z.string().optional(),
  pincode: z.string().optional(),
});

cartOrderRouter.post('/cart/items', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = cartAddSchema.parse(req.body);
    const itemKey = `${body.itemType}:${body.itemId}`;

    let name = '';
    let slug = '';
    if (body.itemType === 'PACKAGE') {
      const pkg = await HealthPackageModel.findOne({ ...publicCatalogueFilter,
        _id: body.itemId,
        isActive: true,
        publicationStatus: { $in: PUBLISHED_STATUSES },
      }).lean();
      if (!pkg) throw new AppError('Package not found or unavailable.', 404, 'PACKAGE_NOT_FOUND');
      name = pkg.name;
      slug = pkg.slug;
    } else {
      const test = await TestModel.findOne({ ...standaloneTestFilter, _id: body.itemId, isActive: true }).lean();
      if (!test) throw new AppError('Test not found or unavailable.', 404, 'TEST_NOT_FOUND');
      name = test.name;
      slug = test.slug;
    }

    let cart = await CustomerCartModel.findOne({ customerId: customer._id });
    if (!cart) {
      cart = await CustomerCartModel.create({
        customerId: customer._id,
        items: [],
        city: body.city,
        pincode: body.pincode,
      });
    }

    const existingIdx = cart.items.findIndex((i) => i.itemKey === itemKey);
    const nextItem = {
      itemKey,
      itemType: body.itemType,
      itemId: new mongoose.Types.ObjectId(body.itemId),
      slug,
      name,
      memberCount: body.memberCount as 1 | 2 | 3 | 4,
      assignedPatientIds: body.assignedPatientIds.map((id) => new mongoose.Types.ObjectId(id)),
      collectionMethod: body.collectionMethod,
      city: body.city,
      pincode: body.pincode,
      addedAt: new Date(),
    };
    if (existingIdx >= 0) {
      cart.items[existingIdx] = nextItem;
    } else {
      cart.items.push(nextItem);
    }
    if (body.city) cart.city = body.city;
    if (body.pincode) cart.pincode = body.pincode;
    await cart.save();

    const evaluated = await evaluateCartServerSide(
      customer._id,
      cart.items.map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart.couponCode,
      { city: cart.city, pincode: cart.pincode },
    );
    sendSuccess(req, res, evaluated, 201);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.patch('/cart/items/:itemKey', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        memberCount: z.coerce.number().int().min(1).max(4).optional(),
        assignedPatientIds: z.array(z.string().refine(mongoose.isValidObjectId)).optional(),
        collectionMethod: z.enum(['HOME', 'LAB_VISIT']).optional(),
      })
      .parse(req.body);

    const cart = await CustomerCartModel.findOne({ customerId: customer._id });
    if (!cart) throw new AppError('Cart not found.', 404, 'CART_NOT_FOUND');
    const target = cart.items.find(
      (i) => i.itemKey === req.params.itemKey || String(i.itemId) === req.params.itemKey,
    );
    if (!target) throw new AppError('Cart item not found.', 404, 'CART_ITEM_NOT_FOUND');

    if (body.memberCount !== undefined) target.memberCount = body.memberCount as 1 | 2 | 3 | 4;
    if (body.assignedPatientIds !== undefined) {
      target.assignedPatientIds = body.assignedPatientIds.map((id) => new mongoose.Types.ObjectId(id));
    }
    if (body.collectionMethod !== undefined) target.collectionMethod = body.collectionMethod;
    await cart.save();

    const evaluated = await evaluateCartServerSide(
      customer._id,
      cart.items.map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart.couponCode,
      { city: cart.city, pincode: cart.pincode },
    );
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.delete('/cart/items/:itemKey', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const cart = await CustomerCartModel.findOne({ customerId: customer._id });
    if (cart) {
      cart.items = cart.items.filter(
        (i) => i.itemKey !== req.params.itemKey && String(i.itemId) !== req.params.itemKey,
      );
      await cart.save();
    }
    const evaluated = await evaluateCartServerSide(
      customer._id,
      (cart?.items ?? []).map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart?.couponCode,
      { city: cart?.city, pincode: cart?.pincode },
    );
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.post('/cart/coupon', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const { couponCode } = z.object({ couponCode: z.string().nullable() }).parse(req.body);
    const cart = await CustomerCartModel.findOneAndUpdate(
      { customerId: customer._id },
      { $set: { couponCode: couponCode ? couponCode.trim().toUpperCase() : undefined } },
      { upsert: true, new: true },
    );
    const evaluated = await evaluateCartServerSide(
      customer._id,
      cart.items.map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart.couponCode,
      { city: cart.city, pincode: cart.pincode },
    );
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.post('/cart/merge', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        items: z.array(cartAddSchema).default([]),
        couponCode: z.string().nullable().optional(),
        city: z.string().optional(),
        pincode: z.string().optional(),
      })
      .parse(req.body);

    let cart = await CustomerCartModel.findOne({ customerId: customer._id });
    if (!cart) {
      cart = await CustomerCartModel.create({ customerId: customer._id, items: [] });
    }
    const existingKeys = new Set(cart.items.map((i) => i.itemKey));
    for (const incoming of body.items) {
      const itemKey = `${incoming.itemType}:${incoming.itemId}`;
      if (existingKeys.has(itemKey)) continue;
      if (incoming.itemType === 'PACKAGE') {
        const pkg = await HealthPackageModel.findOne({
          ...publicCatalogueFilter,
          _id: incoming.itemId,
          isActive: true,
          publicationStatus: { $in: PUBLISHED_STATUSES },
        })
          .select('name slug')
          .lean();
        if (!pkg) continue;
        cart.items.push({
          itemKey,
          itemType: 'PACKAGE',
          itemId: new mongoose.Types.ObjectId(incoming.itemId),
          slug: pkg.slug,
          name: pkg.name,
          memberCount: incoming.memberCount as 1 | 2 | 3 | 4,
          assignedPatientIds: [],
          collectionMethod: incoming.collectionMethod,
          city: incoming.city ?? body.city,
          pincode: incoming.pincode ?? body.pincode,
          addedAt: new Date(),
        });
      } else {
        const test = await TestModel.findOne({
          ...standaloneTestFilter,
          _id: incoming.itemId,
          isActive: true,
        })
          .select('name slug')
          .lean();
        if (!test) continue;
        cart.items.push({
          itemKey,
          itemType: 'TEST',
          itemId: new mongoose.Types.ObjectId(incoming.itemId),
          slug: test.slug,
          name: test.name,
          memberCount: incoming.memberCount as 1 | 2 | 3 | 4,
          assignedPatientIds: [],
          collectionMethod: incoming.collectionMethod,
          city: incoming.city ?? body.city,
          pincode: incoming.pincode ?? body.pincode,
          addedAt: new Date(),
        });
      }
      existingKeys.add(itemKey);
    }
    if (body.couponCode && !cart.couponCode) {
      cart.couponCode = body.couponCode.trim().toUpperCase();
    }
    if (body.city) cart.city = body.city;
    if (body.pincode) cart.pincode = body.pincode;
    await cart.save();

    const evaluated = await evaluateCartServerSide(
      customer._id,
      cart.items.map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      })),
      cart.couponCode,
      { city: cart.city, pincode: cart.pincode },
    );
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.post('/cart/validate-checkout', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        items: z.array(cartAddSchema).optional(),
        couponCode: z.string().nullable().optional(),
        city: z.string().optional(),
        pincode: z.string().optional(),
      })
      .parse(req.body);

    let sourceItems = body.items;
    let coupon = body.couponCode ?? undefined;
    if (!sourceItems) {
      const cart = await CustomerCartModel.findOne({ customerId: customer._id }).lean();
      sourceItems = (cart?.items ?? []).map((i) => ({
        itemKey: i.itemKey,
        itemType: i.itemType,
        itemId: String(i.itemId),
        memberCount: i.memberCount,
        assignedPatientIds: (i.assignedPatientIds ?? []).map(String),
        collectionMethod: i.collectionMethod,
        city: i.city,
        pincode: i.pincode,
      }));
      coupon = coupon ?? cart?.couponCode;
    }

    const evaluated = await evaluateCartServerSide(customer._id, sourceItems, coupon, {
      city: body.city,
      pincode: body.pincode,
    });
    sendSuccess(req, res, evaluated);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.get('/collection-slots', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    void customer;
    const date = req.query.date ? String(req.query.date) : todayIst();
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : '';
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      throw new AppError('Valid 6-digit pincode is required to load collection slots.', 400, 'INVALID_PINCODE');
    }
    const today = todayIst();
    if (date < today) {
      sendSuccess(req, res, []);
      return;
    }

    const activeStates = await buildActiveStateRegexList();
    let lab = null;
    if (await isUniversalCatalogEnabled()) {
      lab = await LaboratoryModel.findOne({
        ...(typeof req.query.laboratoryId === 'string' && mongoose.isValidObjectId(req.query.laboratoryId)
          ? { _id: req.query.laboratoryId }
          : {}),
        isActive: true,
        verificationStatus: 'APPROVED',
        businessModel: 'FRANCHISE',
      })
        .sort({ rating: -1 })
        .lean();
      if (!lab) {
        lab = await LaboratoryModel.findOne({ isActive: true, verificationStatus: 'APPROVED' })
          .sort({ rating: -1 })
          .lean();
      }
    } else {
      const area = await ServiceAreaModel.findOne({
        pincode,
        isActive: true,
        homeCollectionAvailable: true,
        state: { $in: activeStates },
      }).lean();
      if (!area) {
        sendSuccess(req, res, []);
        return;
      }
      lab = await LaboratoryModel.findOne({
        ...(typeof req.query.laboratoryId === 'string' && mongoose.isValidObjectId(req.query.laboratoryId)
          ? { _id: req.query.laboratoryId }
          : {}),
        businessModel: 'FRANCHISE',
        state: { $in: activeStates },
        pincodes: pincode,
        isActive: true,
        verificationStatus: 'APPROVED',
      })
        .sort({ rating: -1 })
        .lean();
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
    const toMinutes = (hhmm: string) => {
      const parts = (hhmm || '00:00').split(':');
      const h = Number(parts[0] ?? 0);
      const m = Number(parts[1] ?? 0);
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
    };
    const minTodayStartMinutes = toMinutes(nowTime) + 60;
    const available = slots
      .filter((s) => s.startTime <= '16:00' && s.endTime <= '17:00')
      .filter((s) => (date === today ? toMinutes(s.startTime) >= minTodayStartMinutes : true))
      .filter((s) => s.reservedCount + s.bookedCount < s.capacity)
      .map((s) => ({
        id: String(s._id),
        date: s.date,
        startTime: s.startTime,
        endTime: s.endTime,
        label: `${s.startTime} – ${s.endTime}`,
        remainingCapacity: Math.max(0, s.capacity - s.reservedCount - s.bookedCount),
        laboratoryId: String(s.laboratoryId),
        laboratoryName: lab.name,
      }));

    sendSuccess(req, res, available);
  } catch (err) {
    next(err);
  }
});

const checkoutOrderSchema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  addressId: z.string().refine(mongoose.isValidObjectId),
  slotId: z.string().refine(mongoose.isValidObjectId),
  paymentMethod: z.enum(['PAY_AT_COLLECTION', 'ONLINE']).default('ONLINE'),
  cashfreeOrderId: z.string().min(4).max(80).optional(),
  couponCode: z.string().nullable().optional(),
  expectedTotalPaise: z.coerce.number().int().min(0).optional(),
  consentAccepted: z.literal(true),
  items: z.array(cartAddSchema).min(1),
});

cartOrderRouter.post('/orders/checkout', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    if (customer.isDemoAccount) {
      throw new AppError(
        'Demo accounts cannot place real diagnostic orders.',
        403,
        'DEMO_BOOKING_DISABLED',
      );
    }

    const body = checkoutOrderSchema.parse(req.body);

    const existingOrder = await CustomerOrderModel.findOne({
      customerId: customer._id,
      idempotencyKey: body.idempotencyKey,
    }).lean();
    if (existingOrder) {
      const bookings = await BookingModel.find({ customerId: customer._id, _id: { $in: existingOrder.bookingIds } }).lean();
      sendSuccess(req, res, { order: existingOrder, bookings:bookings.map(b=>customerTracking(b,[])), idempotentReplay: true });
      return;
    }

    await requireCurrentTerms('CUSTOMER',String(customer._id));
    if (body.paymentMethod !== 'ONLINE') {
      throw new AppError(
        'Only online payment is available for customer bookings. Pay at doorstep and cash options are disabled.',
        400,
        'ONLINE_PAYMENT_ONLY',
      );
    }

    const cfConfig = getCashfreeConfig();
    if (body.paymentMethod === 'ONLINE' && !cfConfig.available && !env.DEMO_ONLINE_PAYMENT_ENABLED) {
      throw new AppError(
        'Online payment gateway is currently unavailable. Please try again shortly or contact support.',
        503,
        'PAYMENT_GATEWAY_NOT_CONFIGURED',
      );
    }

    const address = await CustomerAddressModel.findOne({
      _id: body.addressId,
      customerId: customer._id,
      isActive: true,
    }).lean();
    if (!address) throw new AppError('Collection address not found.', 404, 'ADDRESS_NOT_FOUND');

    const cityDoc = await CityModel.findOne({
      name: new RegExp(`^${address.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      isActive: true,
    }).lean();
    const strictAreaValid =
      Boolean(cityDoc) &&
      (await isStateOperational(cityDoc!.state)) &&
      Boolean(
        await ServiceAreaModel.exists({
          pincode: address.pincode,
          isActive: true,
          isServiceable: { $ne: false },
          $or: [{ cityId: cityDoc!._id }, { citySlug: cityDoc!.slug }],
          ...(body.items.some((item) => item.collectionMethod === 'HOME')
            ? { homeCollectionAvailable: true }
            : {}),
        }),
      );
    const universalCatalog = await isUniversalCatalogEnabled();
    if (!universalCatalog && !strictAreaValid) {
      throw new AppError('Address outside service area.', 409, 'LOCATION_UNAVAILABLE');
    }
    const resolvedState = cityDoc?.state || address.state;
    if(!resolvedState)throw new AppError('Verify the state for this address.',409,'LOCATION_UNAVAILABLE');

    const evaluated = await evaluateCartServerSide(
      customer._id,
      body.items,
      body.couponCode ?? undefined,
      { city: address.city, pincode: address.pincode },
    );

    if (evaluated.items.length !== body.items.length || !evaluated.items.length) {
      throw new AppError('Selected items are currently unavailable.', 400, 'CART_EMPTY');
    }
    if (!universalCatalog && evaluated.items.some((i) => !i.available)) {
      throw new AppError(
        'One or more selected packages are not available in this service area.',
        409,
        'LOCATION_UNAVAILABLE',
      );
    }
    const packagedTests=new Set(evaluated.items.filter(i=>i.itemType==='PACKAGE')
      .flatMap(i=>i.assignedPatientIds.flatMap(id=>i.includedTestIds.map(t=>id+':'+t))));
    for (const item of evaluated.items) {
      if(item.itemType==='TEST'&&item.assignedPatientIds.some(id=>packagedTests.has(id+':'+item.itemId))){
        throw new AppError('Remove the standalone test already included in the package for this patient.',409,'TEST_ALREADY_INCLUDED');
      }
      if (item.assignedPatients.length !== item.memberCount) {
        throw new AppError(
          `Assign exactly ${item.memberCount} patient(s) for ${item.name}.`,
          400,
          'PATIENT_ASSIGNMENT_MISMATCH',
        );
      }
    }

    if (
      body.expectedTotalPaise !== undefined &&
      body.expectedTotalPaise !== evaluated.summary.totalPayablePaise
    ) {
      throw new AppError(
        'Package prices changed during checkout. Please review the updated summary.',
        409,
        'PRICE_CHANGED',
      );
    }

    const labId = evaluated.items[0]?.laboratoryId;
    if (!labId || evaluated.items.some(item => item.laboratoryId !== labId)) {
      throw new AppError('Choose a single available laboratory per checkout.', 409, 'LAB_UNAVAILABLE');
    }
    if (body.couponCode && !evaluated.summary.couponCode) {
      throw new AppError('Coupon is unavailable.', 409, 'INVALID_COUPON');
    }

    // Authoritative server-side Cashfree payment verification before confirming an ONLINE order
    let verifiedCashfreeOrder: {
      orderId: string;
      cfOrderId?: string;
      mode: 'sandbox' | 'production';
    } | null = null;
    if (body.paymentMethod === 'ONLINE' && cfConfig.available) {
      if (!body.cashfreeOrderId) {
        throw new AppError(
          'Cashfree payment order reference is required to confirm an online payment.',
          400,
          'CASHFREE_ORDER_REQUIRED',
        );
      }
      const cfStatus = await fetchCashfreeOrderStatus(body.cashfreeOrderId);
      if (cfStatus.order_status !== 'PAID') {
        throw new AppError(
          `Cashfree payment is not completed yet (status: ${cfStatus.order_status}).`,
          409,
          'PAYMENT_NOT_VERIFIED',
        );
      }
      const payerId = cfStatus.customer_details?.customer_id;
      if (payerId && payerId !== String(customer._id)) {
        throw new AppError('This payment belongs to another account.', 403, 'PAYMENT_NOT_OWNED');
      }
      if (cfStatus.order_currency !== 'INR') {
        throw new AppError('Invalid payment currency.', 400, 'INVALID_PAYMENT_CURRENCY');
      }
      const paidPaise = Math.round(cfStatus.order_amount * 100);
      if (Math.abs(paidPaise - evaluated.summary.totalPayablePaise) > 1) {
        throw new AppError(
          'Verified payment amount does not match the current order total.',
          409,
          'PAYMENT_AMOUNT_MISMATCH',
        );
      }
      verifiedCashfreeOrder = {
        orderId: cfStatus.order_id,
        cfOrderId: cfStatus.cf_order_id,
        mode: cfConfig.mode,
      };
    }

    const checkout = await mongoose.connection.transaction(async session => {
    // A transaction retried after a slot write conflict must replay the original order.
    if(await CustomerOrderModel.exists({customerId:customer._id,idempotencyKey:body.idempotencyKey}).session(session))
      throw new AppError('Order already created.',409,'ORDER_REPLAY');
    const slot = await CollectionSlotModel.findOneAndUpdate(
      {
        _id: body.slotId, laboratoryId: labId, pincode: address.pincode,
        $or: [{ date: { $gt: todayIst() } }, { date: todayIst(), startTime: { $gt: nowTimeIst() } }],
        isActive: true,
        $expr: { $lt: [{ $add: ['$reservedCount', '$bookedCount'] }, '$capacity'] },
      },
      { $inc: { bookedCount: 1 } },
      { new: true, session },
    );
    if (!slot) {
      throw new AppError('Selected collection slot is full or unavailable. Please choose another slot.', 409, 'SLOT_UNAVAILABLE');
    }
    const recentDupBooking = await BookingModel.findOne({
      customerId: customer._id,
      appointmentDate: slot.date,
      appointmentSlot: `${slot.startTime} – ${slot.endTime}`,
      status: { $nin: ['CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED'] },
      createdAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
    })
      .session(session)
      .lean();
    if (recentDupBooking) {
      throw new AppError(
        `A booking (${recentDupBooking.bookingNumber}) was just placed for this exact date and slot. Please check My Bookings before booking again.`,
        409,
        'DUPLICATE_BOOKING_PREVENTED',
      );
    }

    const addressSummary = [
      address.houseNumber,
      address.buildingName,
      address.street,
      address.area,
      address.landmark,
    ]
      .filter(Boolean)
      .join(', ');

    const ownedPatients = await CustomerPatientModel.find({
      customerId: customer._id,
      isActive: true,
    }).lean();
    const patientDocMap = new Map(ownedPatients.map((p) => [String(p._id), p]));

    const orderNumber = `ORD-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const isOnlinePaid = Boolean(verifiedCashfreeOrder) || (body.paymentMethod === 'ONLINE' && env.DEMO_ONLINE_PAYMENT_ENABLED);
    const paymentRef = verifiedCashfreeOrder
      ? verifiedCashfreeOrder.cfOrderId || verifiedCashfreeOrder.orderId
      : isOnlinePaid
        ? `DEMO-PAY-${orderNumber}`
        : undefined;
    const isSandboxPayment = verifiedCashfreeOrder?.mode === 'sandbox';

    const orderDoc = new CustomerOrderModel({
      orderNumber,
      customerId: customer._id,
      idempotencyKey: body.idempotencyKey,
      addressId: address._id,
      addressSummary,
      city: address.city,
      state: resolvedState,
      pincode: address.pincode,
      appointmentDate: slot.date,
      appointmentSlot: `${slot.startTime} – ${slot.endTime}`,
      collectionSlotId: slot._id,
      items: evaluated.items.map((i) => ({
        itemType: i.itemType,
        itemId: new mongoose.Types.ObjectId(i.itemId),
        name: i.name,
        slug: i.slug,
        memberCount: i.memberCount,
        assignedPatients: i.assignedPatients.map((p) => ({
          patientId: new mongoose.Types.ObjectId(p.id),
          fullName: p.fullName,
        })),
        collectionMethod: i.collectionMethod,
        laboratoryId: i.laboratoryId ? new mongoose.Types.ObjectId(i.laboratoryId) : undefined,
        laboratoryName: i.laboratoryName,
        unitPricePaise: i.unitPricePaise,
        groupDiscountPaise: i.groupDiscountPaise,
        lineTotalPaise: i.lineTotalPaise,
        includedTestNames: i.includedTestNames,
      })),
      overlappingTests: evaluated.overlaps.map((o) => ({
        patientId: o.patientId,
        patientName: o.patientName,
        testName: o.testName,
        packageNames: o.packageNames,
      })),
      bookingIds: [],
      subtotalPaise: evaluated.summary.subtotalPaise,
      groupDiscountPaise: evaluated.summary.groupDiscountPaise,
      couponDiscountPaise: evaluated.summary.couponDiscountPaise,
      collectionChargesPaise: evaluated.summary.collectionChargesPaise,
      taxPaise: evaluated.summary.taxPaise,
      totalPaise: evaluated.summary.totalPayablePaise,
      couponCode: evaluated.summary.couponCode,
      paymentMethod: body.paymentMethod,
      paymentStatus: isOnlinePaid ? 'PAID' : 'PENDING',
      status: 'CONFIRMED',
    });

    if (evaluated.summary.couponCode) {
      const coupon = await CouponModel.updateOne({code: evaluated.summary.couponCode, isActive: true}, {$inc: { usageCount: 1 }}, {session});
      if (!coupon.matchedCount) throw new AppError('Coupon unavailable.',409,'INVALID_COUPON');
    }
    // One payment order can confirm one checkout only, with or without the unique index.
    if (verifiedCashfreeOrder && await CustomerPaymentModel.exists({ gatewayOrderId: verifiedCashfreeOrder.orderId }).session(session))
      throw new AppError('This payment has already been used for an order.', 409, 'PAYMENT_ALREADY_USED');
    const createdBookings = [];
    let allocated = 0;
    let cumulative = 0;
    for (const item of evaluated.items) {
      const bookingNumber = generateBookingCode();
      const resolvedLabId = item.laboratoryId ? new mongoose.Types.ObjectId(item.laboratoryId) : slot.laboratoryId;
      const labRecord = resolvedLabId
        ? await LaboratoryModel.findById(resolvedLabId).select('managingAdminId').lean()
        : null;
      let managingAdminId = labRecord?.managingAdminId;
      if (!managingAdminId) {
        const regionalAdmin = await UserModel.findOne({
          portalScope: 'admin',
          status: 'ACTIVE',
          $or: [
            { assignedPincodes: address.pincode },
            { assignedCities: address.city },
            { assignedStates: resolvedState },
          ],
        })
          .select('_id')
          .lean();
        managingAdminId = regionalAdmin?._id as mongoose.Types.ObjectId | undefined;
      }

      cumulative += item.lineTotalPaise;
      const target: number = createdBookings.length === evaluated.items.length - 1
        ? evaluated.summary.totalPayablePaise
        : Math.round(evaluated.summary.totalPayablePaise * cumulative / Math.max(1, evaluated.summary.subtotalPaise));
      const amount = target - allocated;
      allocated = target;
      const bk = await new BookingModel({
        collectionMethod: item.collectionMethod,
        bookingNumber,
        customerId: customer._id,
        orderId: orderDoc._id,
        customerName: customer.fullName || item.assignedPatients[0]?.fullName || 'Customer',
        customerPhoneMasked: maskPhone(customer.phone),
        patientName: item.assignedPatients.map((p) => p.fullName).join(', '),
        state: resolvedState,
        city: address.city,
        pincode: address.pincode,
        addressSummary,
        laboratoryId: resolvedLabId,
        laboratoryName: item.laboratoryName,
        managingAdminId,
        testsSummary: item.includedTestNames.length > 0 ? item.includedTestNames : [item.name],
        appointmentDate: slot.date,
        appointmentSlot: `${slot.startTime} – ${slot.endTime}`,
        status: 'CONFIRMED',
        paymentStatus: isOnlinePaid ? 'PAID' : 'PENDING',
        paymentCollectionMode: isOnlinePaid ? 'UPI' : undefined,
        paymentCollectionRef: paymentRef,
        paymentCollectedAt: isOnlinePaid ? new Date() : undefined,
        totalPaise: amount,
        packageId: item.itemType === 'PACKAGE' ? item.itemId : undefined,
        packageSnapshot:
          item.itemType === 'PACKAGE'
            ? {
                name: item.name,
                configurationVersion: 1,
                includedTests: item.includedTestNames,
                parameterCount: item.parameterCount ?? 0,
                unitPricePaise: item.unitPricePaise,
                collectionChargesPaise: 0,
              }
            : undefined,
        memberCount: item.memberCount,
        statusHistory: [
          {
            from: 'PENDING_PAYMENT',
            to: 'CONFIRMED',
            actorId: String(customer._id),
            actorRole: 'PATIENT',
            reason: verifiedCashfreeOrder
              ? `Cashfree ${isSandboxPayment ? 'Sandbox ' : ''}payment verified (${paymentRef})`
              : isOnlinePaid
                ? `Demo online payment approved (${paymentRef})`
                : undefined,
            timestamp: new Date(),
          },
        ],
      });
      await routeCollection(bk, session);
      await bk.save({ session });

      for (const pat of item.assignedPatients) {
        const doc = patientDocMap.get(pat.id);
        if (!doc) throw new AppError('Patient unavailable.', 409, 'PATIENT_UNAVAILABLE');
        await new BookingPatientModel({
          bookingId: bk._id,
          patientId: doc._id,
          fullName: doc.fullName,
          relationship: doc.relationship,
          dateOfBirth: doc.dateOfBirth,
          gender: doc.gender,
        }).save({ session });
      }

      // Gateway IDs are unique per record: the first booking keeps the real IDs, the rest are numbered.
      const paymentSuffix = createdBookings.length > 0 ? `-${createdBookings.length + 1}` : '';
      await new CustomerPaymentModel({
        bookingId: bk._id,
        customerId: customer._id,
        method: body.paymentMethod,
        amountPaise: amount,
        currency: 'INR',
        status: isOnlinePaid ? 'SUCCEEDED' : 'PENDING',
        gatewayOrderId: verifiedCashfreeOrder
          ? `${verifiedCashfreeOrder.orderId}${paymentSuffix}`
          : isOnlinePaid
            ? `DEMO-ORD-${bookingNumber}`
            : undefined,
        gatewayPaymentId: verifiedCashfreeOrder
          ? `${verifiedCashfreeOrder.cfOrderId || verifiedCashfreeOrder.orderId}${paymentSuffix}`
          : isOnlinePaid
            ? `DEMO-TXN-${bookingNumber}`
            : undefined,
        verifiedAt: isOnlinePaid ? new Date() : undefined,
      }).save({ session });

      createdBookings.push(bk);
    }

    orderDoc.bookingIds = createdBookings.map((b) => b._id as mongoose.Types.ObjectId);
    await orderDoc.save({ session });

    await CustomerCartModel.findOneAndUpdate(
      { customerId: customer._id },
      { $set: { items: [] }, $unset: { couponCode: 1 } }, { session },
    );
    return { orderDoc, createdBookings, slot, orderNumber };
    }).catch(async (error: unknown) => {
      if (!(error instanceof Error && 'code' in error && error.code === 11000) &&
          !(error instanceof AppError && ['SLOT_UNAVAILABLE','ORDER_REPLAY'].includes(error.code))) throw error;
      const order = await CustomerOrderModel.findOne({customerId:customer._id,idempotencyKey:body.idempotencyKey}).lean();
      if (!order) throw error;
      const bookings = await BookingModel.find({customerId:customer._id, _id:{$in:order.bookingIds}}).lean();
      sendSuccess(req,res,{order,bookings:bookings.map(b=>customerTracking(b,[])),idempotentReplay:true});
      return null;
    });
    if (!checkout) return;
    const {orderDoc,createdBookings,slot,orderNumber} = checkout;

    if (createdBookings.length > 0) {
      const firstBk = createdBookings.find(b => !b.dedicatedAgentUserId);
      for (const bk of createdBookings) {
        await notifyCollectionTeam(bk);
      }
      await afterResponse(async () => {
        for (const bk of createdBookings) {
          await NotificationEventHandler.onBookingConfirmed(bk._id).catch(() => undefined);
        }
      });
      await dispatchNotification({
        recipientUserId: customer.userId??customer._id,
        recipientPortalScope: 'customer',
        type: 'BOOKING_CONFIRMED',
        title: `Order ${orderDoc.orderNumber} Confirmed`,
        message: `${createdBookings.length} booking(s) confirmed for ${slot.date} (${slot.startTime}–${slot.endTime}).`,
        entityType: 'CustomerOrder',
        entityId: String(orderDoc._id),
        channels: ['IN_APP', 'EMAIL'],
      }).catch(() => undefined);
      if (firstBk) await dispatchNotification({
        recipientUserId: firstBk.managingAdminId,
        recipientPortalScope: 'admin',
        type: 'NEW_BOOKING_DISPATCH',
        title: `New Booking ${firstBk.bookingNumber} Awaiting Laboratory Acceptance`,
        message: `${firstBk.city} (${firstBk.pincode}) • ${firstBk.laboratoryName}`,
        entityType: 'Booking',
        entityId: String(firstBk._id),
      }).catch(() => undefined);

    }

    emitSyncEvent('booking:updated', { type: 'multi_order', orderNumber });
    sendSuccess(
      req,
      res,
      { order: orderDoc, bookings: createdBookings.map(b=>customerTracking(b.toObject(),[])) },
      201,
    );
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.get('/orders', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const orders = await CustomerOrderModel.find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, orders);
  } catch (err) {
    next(err);
  }
});

cartOrderRouter.get('/orders/:id', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const order = await CustomerOrderModel.findOne({
      _id: req.params.id,
      customerId: customer._id,
    }).lean();
    if (!order) throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    const bookings = await BookingModel.find({ customerId: customer._id, _id: { $in: order.bookingIds } }).lean();
    const samples=await SampleModel.find({bookingId:{$in:bookings.map(b=>b._id)}}).lean();
    res.setHeader('Cache-Control','private, no-store');
    sendSuccess(req, res, { order, bookings:bookings.map(b=>customerTracking(b,
      samples.filter(s=>String(s.bookingId)===String(b._id)))) });
  } catch (err) {
    next(err);
  }
});
