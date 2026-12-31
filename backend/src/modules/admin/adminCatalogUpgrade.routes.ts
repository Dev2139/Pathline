import {authorizedStates} from './catalogueChecks.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  buildRegionQuery,
  isResourceInRegion,
  recordAuditLog,
  requirePermission,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import {
  ClinicalParameterModel,
  HealthPackageModel,
  TestModel,
  standaloneTestFilter,
} from '../../models/Catalogue.js';
import { PricingRuleModel } from '../../models/ControlTower.js';
import { CompensationRuleModel } from '../../models/Earnings.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';

export const adminCatalogUpgradeRouter: RouterType = Router();

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeParamKey(value: string): string {
  return normalizeWhitespace(value).toLowerCase();
}

export async function ensureClinicalParameterLibrarySeeded(): Promise<void> {
  const count = await ClinicalParameterModel.countDocuments();
  if (count > 0) return;

  const tests = await TestModel.find({ isActive: true })
    .select('parameters parameterGroups sampleType')
    .lean();
  const seen = new Map<
    string,
    {
      name: string;
      normalizedName: string;
      abbreviation?: string;
      specimenType?: string;
      unit?: string;
      referenceRangeNote?: string;
      description?: string;
      isActive: boolean;
    }
  >();

  for (const t of tests) {
    const groupParams = (t.parameterGroups ?? []).flatMap((g) => g.parameters ?? []);
    const items = [...(t.parameters ?? []), ...groupParams];
    for (const p of items) {
      const cleanName = normalizeWhitespace(p.name || '');
      const key = cleanName.toLowerCase();
      if (!cleanName || seen.has(key)) continue;
      seen.set(key, {
        name: cleanName,
        normalizedName: key,
        abbreviation: p.abbreviation,
        specimenType: p.specimenType || t.sampleType,
        unit: p.unit,
        referenceRangeNote: p.referenceRangeNote,
        description: p.description,
        isActive: p.isActive !== false,
      });
    }
  }

  if (seen.size > 0) {
    await ClinicalParameterModel.bulkWrite(
      Array.from(seen.values()).map((item) => ({
        updateOne: {
          filter: { normalizedName: item.normalizedName },
          update: { $setOnInsert: item },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }
}

export async function upsertClinicalParametersBatch(
  entries: Array<{
    name: string;
    abbreviation?: string;
    specimenType?: string;
    unit?: string;
    referenceRangeNote?: string;
    description?: string;
  }>,
) {
  const created: unknown[] = [];
  const duplicates: string[] = [];

  for (const raw of entries) {
    const cleanName = normalizeWhitespace(raw.name);
    if (!cleanName || cleanName.length < 2) continue;
    const normalizedName = cleanName.toLowerCase();

    const existing = await ClinicalParameterModel.findOne({ normalizedName }).lean();
    if (existing) {
      duplicates.push(existing.name);
      continue;
    }

    const doc = await ClinicalParameterModel.create({
      name: cleanName,
      normalizedName,
      abbreviation: raw.abbreviation?.trim() || undefined,
      specimenType: raw.specimenType?.trim() || undefined,
      unit: raw.unit?.trim() || undefined,
      referenceRangeNote: raw.referenceRangeNote?.trim() || undefined,
      description: raw.description?.trim() || undefined,
      isActive: true,
    });
    created.push(doc);
  }

  return { created, duplicates };
}

/* -------------------------------------------------------------------------- */
/* 1. Reusable Clinical Parameters Library                                    */
/* -------------------------------------------------------------------------- */

adminCatalogUpgradeRouter.get(
  '/catalogue/parameters',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      await ensureClinicalParameterLibrarySeeded();
      const q = String(req.query.q ?? '').trim();
      const filter: Record<string, unknown> = { isActive: true };
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: regex }, { abbreviation: regex }, { specimenType: regex }];
      }
      const items = await ClinicalParameterModel.find(filter).sort({ name: 1 }).lean();
      sendSuccess(req, res, items);
    } catch (err) {
      next(err);
    }
  },
);

adminCatalogUpgradeRouter.post(
  '/catalogue/parameters',
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().optional(),
          names: z.string().optional(),
          specimenType: z.string().optional(),
          unit: z.string().optional(),
          referenceRangeNote: z.string().optional(),
          abbreviation: z.string().optional(),
          description: z.string().optional(),
        })
        .parse(req.body);

      const rawInput = body.names ?? body.name ?? '';
      const splitNames = rawInput
        .split(/[\n,]+/)
        .map((n) => normalizeWhitespace(n))
        .filter(Boolean);
      if (splitNames.some((n) => n.length < 2 || n.length > 200))
        throw new AppError('Use 2 to 200 characters per parameter', 400, 'INVALID_PARAMETER');

      if (splitNames.length === 0) {
        throw new AppError(
          'Enter at least one valid parameter name (minimum 2 characters).',
          400,
          'VALIDATION_ERROR',
        );
      }

      const uniqueInBatch = new Map<string, string>();
      for (const n of splitNames) {
        const key = normalizeParamKey(n);
        if (!uniqueInBatch.has(key)) uniqueInBatch.set(key, n);
      }

      const { created, duplicates } = await upsertClinicalParametersBatch(
        Array.from(uniqueInBatch.values()).map((name) => ({
          name,
          abbreviation: body.abbreviation,
          specimenType: body.specimenType,
          unit: body.unit,
          referenceRangeNote: body.referenceRangeNote,
          description: body.description,
        })),
      );

      if (created.length === 0 && duplicates.length > 0 && splitNames.length === 1) {
        throw new AppError(
          `Clinical parameter "${duplicates[0]}" already exists in the library.`,
          409,
          'DUPLICATE_PARAMETER',
        );
      }

      const all = await ClinicalParameterModel.find({ isActive: true }).sort({ name: 1 }).lean();
      await recordAuditLog(req, {
        action: 'CREATE_CLINICAL_PARAMETERS',
        resourceType: 'ClinicalParameter',
        resourceId: 'library',
        summary: `Added ${created.length} clinical parameter(s) (${duplicates.length} existing skipped)`,
      });
      sendSuccess(req, res, { created, duplicates, items: all }, created.length > 0 ? 201 : 200);
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 2. Unique Test / Package Code Suggestions & Single Test Retrieval          */
/* -------------------------------------------------------------------------- */

adminCatalogUpgradeRouter.get(
  '/catalogue/tests/suggest-code',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const name = String(req.query.name ?? '').trim();
      const existingCodes = new Set(
        (await TestModel.find().select('code').lean()).map((t) => String(t.code).toUpperCase()),
      );
      const cleanedPrefix = name
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '')
        .slice(0, 6);
      let candidate = '';
      if (cleanedPrefix.length >= 2) {
        let num = 1;
        while (num < 999) {
          const tryCode = `PL-${cleanedPrefix}-${String(num).padStart(2, '0')}`;
          if (!existingCodes.has(tryCode)) {
            candidate = tryCode;
            break;
          }
          num += 1;
        }
      }
      if (!candidate) {
        let idx = existingCodes.size + 1;
        while (idx < 9999) {
          const tryCode = `FR-T-${String(idx).padStart(3, '0')}`;
          if (!existingCodes.has(tryCode)) {
            candidate = tryCode;
            break;
          }
          idx += 1;
        }
      }
      sendSuccess(req, res, { suggestedCode: candidate });
    } catch (err) {
      next(err);
    }
  },
);

adminCatalogUpgradeRouter.get(
  '/catalogue/packages/suggest-code',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const name = String(req.query.name ?? '').trim();
      const existingCodes = new Set(
        (await HealthPackageModel.find().select('packageCode').lean())
          .map((p) => String(p.packageCode ?? '').toUpperCase())
          .filter(Boolean),
      );
      const prefix =
        name
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '')
          .slice(0, 4) || 'PKG';
      let num = existingCodes.size + 1;
      let candidate = `PL-PKG-${prefix}`;
      while (existingCodes.has(candidate)) {
        candidate = `PL-PKG-${prefix}-${String(num++).padStart(2, '0')}`;
      }
      sendSuccess(req, res, { suggestedCode: candidate });
    } catch (err) {
      next(err);
    }
  },
);

adminCatalogUpgradeRouter.get(
  '/catalogue/tests/:id',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const id = String(req.params.id ?? '');
      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new AppError('Invalid test id', 400, 'VALIDATION_ERROR');
      }
      const test = await TestModel.findById(id).lean();
      if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
      sendSuccess(req, res, test);
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 3. Validated Franchise Logo Upload                                         */
/* -------------------------------------------------------------------------- */

const LOGO_MIME_TO_MAGIC: Record<string, string[]> = {
  'image/png': ['iVBORw0KGgo'],
  'image/jpeg': ['/9j/'],
  'image/jpg': ['/9j/'],
  'image/webp': ['UklGR'],
};

adminCatalogUpgradeRouter.post(
  '/laboratories/upload-logo',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const { dataUrl, fileName } = z
        .object({
          dataUrl: z.string().min(20),
          fileName: z.string().trim().min(1).max(180).optional(),
        })
        .parse(req.body);

      const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        dataUrl.trim(),
      );
      if (!match) {
        throw new AppError(
          'Logo must be a valid PNG, JPG, or WebP image file.',
          400,
          'INVALID_FILE_FORMAT',
        );
      }

      const mime = match[1]!;
      const b64 = match[2]!;
      const sizeBytes = Math.floor((b64.length * 3) / 4);
      if (sizeBytes > 2 * 1024 * 1024) {
        throw new AppError('Logo image must be 2 MB or smaller.', 400, 'FILE_TOO_LARGE');
      }

      const validMagics = LOGO_MIME_TO_MAGIC[mime] ?? [];
      if (!validMagics.some((prefix) => b64.startsWith(prefix))) {
        throw new AppError(
          'Uploaded file signature does not match image format.',
          400,
          'INVALID_IMAGE_HEADER',
        );
      }

      await recordAuditLog(req, {
        action: 'UPLOAD_LAB_LOGO',
        resourceType: 'Laboratory',
        resourceId: fileName ?? 'logo',
        summary: `Validated uploaded logo (${mime}, ${Math.round(sizeBytes / 1024)} KB)`,
      });

      sendSuccess(req, res, {
        logoUrl: dataUrl.trim(),
        mimeType: mime,
        sizeBytes,
      });
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 4. Service PIN Zone Edit (preserves existing locations, prevents dupes)    */
/* -------------------------------------------------------------------------- */

adminCatalogUpgradeRouter.patch(
  '/territories/pincode/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const id = String(req.params.id ?? '');
      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new AppError('Invalid service PIN id', 400, 'VALIDATION_ERROR');
      }
      const body = z
        .object({
          pincode: z
            .string()
            .regex(/^[1-9]\d{5}$/, 'PIN code must be 6 digits')
            .optional(),
          locality: z.string().trim().min(2).optional(),
          cityId: z
            .string()
            .regex(/^[0-9a-fA-F]{24}$/)
            .optional(),
          district: z.string().trim().optional(),
          zoneRegion: z.string().trim().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      const area = await ServiceAreaModel.findById(id);
      if (!area) throw new AppError('Service PIN not found', 404, 'NOT_FOUND');

      if (
        !isResourceInRegion(req.principal, { state: area.state ?? '', city: area.cityName ?? '' })
      ) {
        throw new AppError(
          'Service PIN is outside your assigned state.',
          403,
          'CROSS_STATE_FORBIDDEN',
        );
      }

      const nextPin = body.pincode ?? area.pincode;
      const nextLocality = body.locality ?? area.locality ?? area.areaName ?? '';
      let targetCity = area.cityId ? await CityModel.findById(area.cityId).lean() : null;
      if (body.cityId && body.cityId !== String(area.cityId)) {
        targetCity = await CityModel.findById(body.cityId).lean();
        if (!targetCity) throw new AppError('Selected city not found', 404, 'CITY_NOT_FOUND');
        if (
          !isResourceInRegion(req.principal, { state: targetCity.state, city: targetCity.name })
        ) {
          throw new AppError(
            'Target city is outside your assigned state.',
            403,
            'CROSS_STATE_FORBIDDEN',
          );
        }
      }

      if (
        !targetCity?.isActive ||
        !(await buildActiveStateRegexList()).some((rx) => rx.test(targetCity.state))
      )
        throw new AppError('Select an active city and state', 400, 'INVALID_LOCATION');
      const dup = await ServiceAreaModel.findOne({
        _id: { $ne: area._id },
        pincode: nextPin,
        $or: [
          { locality: new RegExp(`^${nextLocality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          { areaName: new RegExp(`^${nextLocality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
        ],
      }).lean();

      if (dup) {
        throw new AppError(
          `PIN ${nextPin} with locality "${nextLocality}" already exists.`,
          409,
          'DUPLICATE_PIN_LOCALITY',
        );
      }

      area.pincode = nextPin;
      area.locality = nextLocality;
      area.areaName = nextLocality;
      if (targetCity) {
        area.cityId = targetCity._id;
        area.citySlug = targetCity.slug;
        area.cityName = targetCity.name;
        area.state = targetCity.state;
        area.district = targetCity.district ?? body.district ?? area.district;
      } else if (body.district !== undefined) {
        area.district = body.district;
      }
      if (body.zoneRegion !== undefined) area.zoneRegion = body.zoneRegion;
      if (body.isActive !== undefined) {
        area.isActive = body.isActive;
        area.isServiceable = body.isActive;
      }

      await area.save();
      await recordAuditLog(req, {
        action: 'UPDATE_SERVICE_PIN',
        resourceType: 'ServiceArea',
        resourceId: String(area._id),
        summary: `Updated PIN ${area.pincode} (${area.locality})`,
      });
      emitSyncEvent('location:updated', { pincode: area.pincode });
      sendSuccess(req, res, area);
    } catch (err) {
      next(err);
    }
  },
);

adminCatalogUpgradeRouter.get(
  '/territories/active-states',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      const { StateModel } = await import('../../models/Location.js');
      let stateFilter: Record<string, unknown> = { operationalStatus: 'ACTIVE' };
      try {
        const allowed = await authorizedStates(req);
        if (!allowed.global && allowed.states.length > 0) {
          stateFilter = { operationalStatus: 'ACTIVE', name: { $in: allowed.states } };
        }
      } catch (scopeErr) {
        if (!(scopeErr instanceof AppError && scopeErr.code === 'STATE_SCOPE')) {
          throw scopeErr;
        }
      }
      const states = await StateModel.find(stateFilter).sort({ name: 1 }).lean();
      sendSuccess(req, res, states);
    } catch (err) {
      next(err);
    }
  },
);

/* -------------------------------------------------------------------------- */
/* 5. Structured Pricing Slabs & Gateway Configuration + Boundary Validation  */
/* -------------------------------------------------------------------------- */

const DEFAULT_HOME_COLLECTION_SLABS = [
  {
    name: 'Category A',
    categoryCode: 'Category A',
    description: 'Tier 1 Prime doorstep service PIN',
    zoneCategory: 'Tier 1 Prime',
    collectionChargePaise: 20000,
    sortOrder: 1,
  },
  {
    name: 'Category B',
    categoryCode: 'Category B',
    description: 'Tier 2 Standard doorstep service PIN',
    zoneCategory: 'Tier 2 Standard',
    collectionChargePaise: 15000,
    sortOrder: 2,
  },
  {
    name: 'Category C',
    categoryCode: 'Category C',
    description: 'Tier 3 Suburban service PIN',
    zoneCategory: 'Tier 3 Suburban',
    collectionChargePaise: 13000,
    sortOrder: 3,
  },
  {
    name: 'Category D',
    categoryCode: 'Category D',
    description: 'Tier 4 Outer hub service PIN',
    zoneCategory: 'Tier 4 Outer Hub',
    collectionChargePaise: 10000,
    sortOrder: 4,
  },
];

const DEFAULT_PLATFORM_FEE_SLABS = [
  {
    name: 'Category A',
    categoryCode: 'Category A',
    description: 'Above ₹2,000',
    minOrderPaise: 200001,
    maxOrderPaise: undefined,
    markupPaise: 30000,
    sortOrder: 1,
  },
  {
    name: 'Category B',
    categoryCode: 'Category B',
    description: '₹1,500–₹2,000',
    minOrderPaise: 150000,
    maxOrderPaise: 200000,
    markupPaise: 25000,
    sortOrder: 2,
  },
  {
    name: 'Category C',
    categoryCode: 'Category C',
    description: '₹1,000–Below ₹1,500',
    minOrderPaise: 100000,
    maxOrderPaise: 149999,
    markupPaise: 20000,
    sortOrder: 3,
  },
  {
    name: 'Category D',
    categoryCode: 'Category D',
    description: '₹500–Below ₹1,000',
    minOrderPaise: 50000,
    maxOrderPaise: 99999,
    markupPaise: 15000,
    sortOrder: 4,
  },
  {
    name: 'Category E',
    categoryCode: 'Category E',
    description: 'Below ₹500',
    minOrderPaise: 0,
    maxOrderPaise: 49999,
    markupPaise: 10000,
    sortOrder: 5,
  },
];

const DEFAULT_PAYMENT_GATEWAY_FEES = [
  {
    name: 'Payment Gateway MDR',
    categoryCode: 'GATEWAY_MDR',
    description:
      'Standard online card / UPI / netbanking payment gateway MDR charge (proposed baseline)',
    paymentMethod: 'ONLINE_ALL',
    percentageBps: 290,
    sortOrder: 1,
  },
  {
    name: 'Payment Processing / Reconciliation',
    categoryCode: 'RECONCILIATION_FEE',
    description: 'Online settlement & payment reconciliation handling fee (proposed baseline)',
    paymentMethod: 'ONLINE_ALL',
    percentageBps: 99,
    sortOrder: 2,
  },
];

export async function ensureDefaultStructuredPricingConfig(): Promise<void> {
  const [hcCount, pfCount, gwCount] = await Promise.all([
    PricingRuleModel.countDocuments({ ruleType: 'HOME_COLLECTION' }),
    PricingRuleModel.countDocuments({ ruleType: 'PLATFORM_FEE' }),
    PricingRuleModel.countDocuments({ ruleType: 'PAYMENT_GATEWAY' }),
  ]);

  async function seed(
    ruleType: 'HOME_COLLECTION' | 'PLATFORM_FEE' | 'PAYMENT_GATEWAY',
    rows: { categoryCode: string; percentageBps?: number }[],
  ) {
    await Promise.all(
      rows.map((row) =>
        PricingRuleModel.updateOne(
          { ruleType, categoryCode: row.categoryCode },
          {
            $setOnInsert: {
              markupPaise: 0,
              collectionChargePaise: 0,
              commissionBps: row.percentageBps ?? 0,
              phleboPayoutPaise: 0,
              ...row,
              ruleType,
              scope: ruleType === 'HOME_COLLECTION' ? 'STATE' : 'GLOBAL',
              regionValue: ruleType === 'HOME_COLLECTION' ? 'Uttarakhand' : 'PATHLINE Network',
              isActive: ruleType !== 'PAYMENT_GATEWAY',
            },
          },
          { upsert: true, setDefaultsOnInsert: true },
        ),
      ),
    );
  }
  if (!hcCount) await seed('HOME_COLLECTION', DEFAULT_HOME_COLLECTION_SLABS);
  if (!pfCount) await seed('PLATFORM_FEE', DEFAULT_PLATFORM_FEE_SLABS);
  if (!gwCount) await seed('PAYMENT_GATEWAY', DEFAULT_PAYMENT_GATEWAY_FEES);
}

export function validatePlatformSlabBoundaries(
  candidate: {
    _id?: string;
    minOrderPaise: number;
    maxOrderPaise?: number | null;
    isActive: boolean;
  },
  siblings: Array<{
    _id: unknown;
    minOrderPaise?: number;
    maxOrderPaise?: number | null;
    isActive: boolean;
    name: string;
  }>,
): string | null {
  if (!candidate.isActive && !siblings.some((r) => r.isActive))
    return 'At least one complete active range is required.';
  if (candidate.minOrderPaise < 0) return 'Minimum order value cannot be negative.';
  if (
    candidate.maxOrderPaise !== undefined &&
    candidate.maxOrderPaise !== null &&
    candidate.maxOrderPaise <= candidate.minOrderPaise
  ) {
    return 'Maximum order value must be greater than minimum order value.';
  }

  const activeRanges = [
    ...siblings
      .filter((s) => s.isActive && String(s._id) !== String(candidate._id ?? ''))
      .map((s) => ({
        name: s.name,
        min: s.minOrderPaise ?? 0,
        max: s.maxOrderPaise ?? Infinity,
      })),
    {
      name: 'Edited Slab',
      min: candidate.minOrderPaise,
      max: candidate.maxOrderPaise ?? Infinity,
    },
  ]
    .filter((_, i, rows) => candidate.isActive || i < rows.length - 1)
    .sort((a, b) => a.min - b.min);
  if (activeRanges[0]?.min !== 0 || activeRanges.at(-1)?.max !== Infinity)
    return 'Slabs must cover all amounts from zero to unlimited.';

  for (let i = 0; i < activeRanges.length - 1; i++) {
    const cur = activeRanges[i]!;
    const next = activeRanges[i + 1]!;
    if (cur.max >= next.min) {
      return `Slab range overlaps between "${cur.name}" and "${next.name}".`;
    }
    if (next.min - cur.max > 1 && Number.isFinite(cur.max)) {
      return `Gap detected between "${cur.name}" (max ₹${(cur.max / 100).toFixed(2)}) and "${next.name}" (min ₹${(next.min / 100).toFixed(2)}). Adjacent slabs must be contiguous.`;
    }
  }
  return null;
}

adminCatalogUpgradeRouter.get(
  '/pricing-config',
  requirePermission('catalogue.read'),
  async (req, res, next) => {
    try {
      await ensureDefaultStructuredPricingConfig();
      const [rules, compRules, officialPackages] = await Promise.all([
        PricingRuleModel.find({
          ruleType: { $in: ['HOME_COLLECTION', 'PLATFORM_FEE', 'PAYMENT_GATEWAY'] },
        })
          .sort({ ruleType: 1, sortOrder: 1, createdAt: 1 })
          .lean(),
        CompensationRuleModel.find({ isActive: true }).sort({ effectiveFrom: -1 }).lean(),
        HealthPackageModel.find({
          isActive: true,
          businessModel: 'FRANCHISE',
          publicationStatus: { $in: ['PUBLISHED', 'APPROVED'] },
        })
          .select('name packageCode pricePaise mrpPaise b2bCostPaise collectionChargesPaise')
          .sort({ displayOrder: 1, name: 1 })
          .lean(),
      ]);

      const homeCollectionSlabs = rules.filter((r) => r.ruleType === 'HOME_COLLECTION');
      const platformFeeSlabs = rules.filter((r) => r.ruleType === 'PLATFORM_FEE');
      const paymentGatewayFees = rules.filter((r) => r.ruleType === 'PAYMENT_GATEWAY');

      const combinedGatewayPct =
        paymentGatewayFees
          .filter((f) => f.isActive && (!f.paymentMethod || f.paymentMethod === 'ONLINE_ALL'))
          .reduce((sum, f) => sum + (f.percentageBps ?? f.commissionBps ?? 0), 0) / 100;

      sendSuccess(req, res, {
        homeCollectionSlabs,
        platformFeeSlabs,
        paymentGatewayFees,
        combinedGatewayPct: Math.round(combinedGatewayPct * 100) / 100,
        agentPayoutRules: compRules,
        officialPackages,
        centralCatalogueStandaloneCount: await TestModel.countDocuments({
          ...standaloneTestFilter,
          isActive: true,
        }),
      });
    } catch (err) {
      next(err);
    }
  },
);

adminCatalogUpgradeRouter.patch(
  '/pricing-config/rules/:id',
  requirePermission('finance.view'),
  requirePermission('catalogue.manage'),
  async (req, res, next) => {
    try {
      const id = String(req.params.id ?? '');
      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new AppError('Invalid pricing rule id', 400, 'VALIDATION_ERROR');
      }
      const rule = await PricingRuleModel.findById(id);
      if (!rule) throw new AppError('Pricing rule not found', 404, 'NOT_FOUND');

      const body = z
        .object({
          name: z.string().trim().min(2).max(120).optional(),
          description: z.string().trim().max(400).optional(),
          servicePincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).optional(),
          zoneCategory: z.string().trim().max(120).optional(),
          collectionChargePaise: z.coerce.number().int().min(0).optional(),
          markupPaise: z.coerce.number().int().min(0).optional(),
          minOrderPaise: z.coerce.number().int().min(0).optional(),
          maxOrderPaise: z.coerce.number().int().min(0).nullable().optional(),
          percentageBps: z.coerce.number().int().min(0).max(10000).optional(),
          paymentMethod: z.string().trim().max(80).optional(),
          isActive: z.boolean().optional(),
        })
        .parse(req.body);

      if (rule.ruleType === 'HOME_COLLECTION' && rule.servicePincodes?.length) {
        const allowed = await ServiceAreaModel.distinct('pincode', {
          $and: [buildRegionQuery(req.principal), { pincode: { $in: rule.servicePincodes } }],
        });
        if (allowed.length !== rule.servicePincodes.length)
          throw new AppError(
            'Slab contains PINs outside your assigned territory',
            403,
            'FORBIDDEN_REGION',
          );
      }
      if (body.servicePincodes) {
        const pins = [...new Set(body.servicePincodes)];
        const valid = await ServiceAreaModel.distinct('pincode', {
          $and: [
            buildRegionQuery(req.principal),
            {
              isActive: true,
              state: { $in: await buildActiveStateRegexList() },
              pincode: { $in: pins },
            },
          ],
        });
        if (rule.ruleType !== 'HOME_COLLECTION' || valid.length !== pins.length)
          throw new AppError('Select active PINs in your region', 400, 'INVALID_ZONE');
        if (
          await PricingRuleModel.exists({
            _id: { $ne: rule._id },
            ruleType: 'HOME_COLLECTION',
            servicePincodes: { $in: pins },
          })
        )
          throw new AppError(
            'A selected PIN already belongs to another slab',
            409,
            'DUPLICATE_ZONE',
          );
        rule.servicePincodes = pins.length ? pins : undefined;
      }
      if (rule.ruleType === 'LEGACY_SLAB')
        throw new AppError('Legacy pricing is managed separately', 403, 'FORBIDDEN');
      if (rule.ruleType === 'PAYMENT_GATEWAY') {
        if (body.paymentMethod) body.paymentMethod = body.paymentMethod.trim().toUpperCase();
        if (
          (body.isActive ?? rule.isActive) &&
          (await PricingRuleModel.exists({
            _id: { $ne: rule._id },
            ruleType: rule.ruleType,
            isActive: true,
            categoryCode: rule.categoryCode,
            ...((body.paymentMethod ?? rule.paymentMethod) === 'ONLINE_ALL'
              ? {}
              : {
                  paymentMethod: {
                    $in: [String(body.paymentMethod ?? rule.paymentMethod ?? ''), 'ONLINE_ALL'],
                  },
                }),
          }))
        )
          throw new AppError('Fee already applied', 409, 'DUPLICATE_FEE');
      }
      if (rule.ruleType === 'PLATFORM_FEE') {
        const nextMin = body.minOrderPaise ?? rule.minOrderPaise ?? 0;
        const nextMax =
          body.maxOrderPaise === null ? undefined : (body.maxOrderPaise ?? rule.maxOrderPaise);
        const nextActive = body.isActive ?? rule.isActive;
        const siblings = await PricingRuleModel.find({
          ruleType: 'PLATFORM_FEE',
          _id: { $ne: rule._id },
        }).lean();

        const boundaryError = validatePlatformSlabBoundaries(
          {
            _id: String(rule._id),
            minOrderPaise: nextMin,
            maxOrderPaise: nextMax,
            isActive: nextActive,
          },
          siblings,
        );
        if (boundaryError) {
          throw new AppError(boundaryError, 400, 'INVALID_SLAB_BOUNDARY');
        }
        rule.minOrderPaise = nextMin;
        rule.maxOrderPaise = nextMax;
      }

      if (body.name !== undefined) {
        rule.name = body.name;
      }
      if (body.description !== undefined) rule.description = body.description;
      if (body.zoneCategory !== undefined) rule.zoneCategory = body.zoneCategory;
      if (body.collectionChargePaise !== undefined) {
        rule.collectionChargePaise = body.collectionChargePaise;
      }
      if (body.markupPaise !== undefined) rule.markupPaise = body.markupPaise;
      if (body.percentageBps !== undefined) {
        rule.percentageBps = body.percentageBps;
        rule.commissionBps = body.percentageBps;
      }
      if (body.paymentMethod !== undefined) rule.paymentMethod = body.paymentMethod;
      if (body.isActive !== undefined) rule.isActive = body.isActive;

      await rule.save();

      await recordAuditLog(req, {
        action: 'UPDATE_PRICING_CONFIGURATION',
        resourceType: 'PricingRule',
        resourceId: String(rule._id),
        summary: `Updated ${rule.ruleType} rule "${rule.name}"`,
      });
      sendSuccess(req, res, rule);
    } catch (err) {
      next(err);
    }
  },
);

export { LaboratoryModel };
