import {loadComponents,supportsListing} from '../../utils/listingCoverage.js';
import { env } from '../../config/env.js';
import {mappedHomeFee} from '../../utils/franchiseCatalogue.js';
import { publicCatalogueFilter, standaloneTestFilter } from '../../models/Catalogue.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
  type IHealthPackage,
  type ITest,
} from '../../models/Catalogue.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { CouponModel } from '../../models/Finance.js';
import { PlatformSettingModel } from '../../models/Governance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import {
  buildActiveStateRegexList,
  findEligibleFranchiseLabs,
} from '../../utils/franchiseCatalogue.js';
import {
  computePackageComposition,
  resolveFaqTemplateVariables,
  resolvePackageOffering,
  sanitizeCatalogHtml,
} from '../../utils/catalogHelpers.js';
import {
  computeMemberPricingTiers,
  enrichAndRankPackages,
  type PackageSortOption,
  type RankablePackageInput,
} from '../../utils/packageRankingEngine.js';

export const catalogRouter: RouterType = Router();

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildParameterPayload(test: Pick<ITest, 'name' | 'sampleType' | 'parameterCount' | 'parameters' | 'parameterGroups'>) {
  const configuredGroups = (test.parameterGroups ?? [])
    .filter((group) => group.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((group) => {
      const activeParams = (group.parameters ?? [])
        .filter((param) => param.isActive)
        .sort((a, b) => a.displayOrder - b.displayOrder);
      return {
        groupId: group.groupId,
        title: group.title,
        sampleType: group.sampleType || test.sampleType,
        displayOrder: group.displayOrder,
        parameterCount: activeParams.length,
        parameters: activeParams,
      };
    })
    .filter((group) => group.parameters.length > 0);

  if (configuredGroups.length > 0) {
    const calculatedParameterCount = configuredGroups.reduce((sum, g) => sum + g.parameterCount, 0);
    return {
      calculatedParameterCount,
      parameterGroups: configuredGroups,
      activeParameters: configuredGroups.flatMap((g) => g.parameters),
    };
  }

  const flatParams = (test.parameters ?? [])
    .filter((param) => param.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  if (flatParams.length > 0) {
    return {
      calculatedParameterCount: flatParams.length,
      parameterGroups: [
        {
          groupId: 'primary',
          title: test.name,
          sampleType: test.sampleType,
          displayOrder: 1,
          parameterCount: flatParams.length,
          parameters: flatParams,
        },
      ],
      activeParameters: flatParams,
    };
  }

  return {
    calculatedParameterCount: test.parameterCount ?? 0,
    parameterGroups: [],
    activeParameters: [],
  };
}

async function resolveTestOfferings(
  test: Pick<ITest, 'catalogueState'|'performingLaboratoryIds'|'coveredPincodes'|'_id' | 'laboratoryId' | 'laboratoryName' | 'businessModel' | 'mrpPaise' | 'pricePaise' | 'sampleType' | 'fastingRequired' | 'fastingHours' | 'preparation' | 'reportTurnaroundHours' | 'homeCollectionAvailable' | 'labVisitAvailable' | 'collectionChargesPaise'>,
  location?: { city?: string; pincode?: string },
) {
  const pinBlocked =
    !env.TEST_UNIVERSAL_AREA_AVAILABILITY &&
    location?.pincode &&
    test.coveredPincodes?.length &&
    !test.coveredPincodes.includes(location.pincode);
  const matchingLabs = pinBlocked
    ? []
    : (await findEligibleFranchiseLabs({
        labIds: env.TEST_UNIVERSAL_AREA_AVAILABILITY ? undefined : test.performingLaboratoryIds,
        city: location?.city,
        pincode: location?.pincode,
        limit: 0,
      })).filter(l=>env.TEST_UNIVERSAL_AREA_AVAILABILITY||supportsListing(test,l,location?.pincode,new Map()));

  const available =
    matchingLabs.length > 0 && Number.isSafeInteger(test.pricePaise) && test.pricePaise >= 100;
  const offerings = matchingLabs.map((lab) => ({
    offeringId: `${String(test._id)}:${String(lab._id)}`,
    laboratoryId: String(lab._id),
    laboratoryName: lab.name,
    laboratorySlug: lab.slug,
    city: lab.city,
    state: lab.state,
    branchArea: lab.branchArea,
    sellingPricePaise: test.pricePaise,
    originalPricePaise: test.mrpPaise,
    sampleType: test.sampleType,
    fastingRequired: test.fastingRequired,
    fastingHours: test.fastingHours,
    preparation: test.preparation,
    reportTurnaroundHours: test.reportTurnaroundHours || lab.reportTurnaroundHours,
    homeCollectionAvailable: test.homeCollectionAvailable ?? true,
    labVisitAvailable: test.labVisitAvailable ?? true,
    collectionChargesPaise: test.collectionChargesPaise ?? 0,
    available: true,
  }));

  return {
    availableInLocation: available,
    offerings,
  };
}

async function findTestByIdOrSlug(idOrSlug: string) {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await TestModel.findOne({ ...standaloneTestFilter, _id: idOrSlug, isActive: true }).lean();
    if (byId) return byId;
  }
  return TestModel.findOne({ ...standaloneTestFilter, slug: idOrSlug.toLowerCase(), isActive: true }).lean();
}

catalogRouter.get('/categories', async (req, res, next) => {
  try {
    const type = req.query.type ? String(req.query.type) : undefined;
    const filter: Record<string, unknown> = { isActive: true };
    if (type) filter.categoryType = type;
    const categories = await HealthCategoryModel.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    if (type === 'LIFE_STAGE') {
      const activePkgSlugs = await HealthPackageModel.distinct('categorySlug', {
        ...publicCatalogueFilter,
        isActive: true,
        publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
      });
      const activeSet = new Set(activePkgSlugs.map((s) => String(s).toLowerCase()));
      sendSuccess(
        req,
        res,
        categories.filter((c) => activeSet.has(c.slug.toLowerCase())),
      );
      return;
    }

    sendSuccess(req, res, categories);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/health-categories', async (req, res, next) => {
  try {
    const [categories, activeTests] = await Promise.all([
      HealthCategoryModel.find({
        categoryType: 'DISEASE',
        isActive: true,
      })
        .sort({ displayOrder: 1, name: 1 })
        .lean(),
      TestModel.find({ ...standaloneTestFilter, isActive: true })
        .select('_id categorySlug categorySlugs')
        .lean(),
    ]);

    const activeTestIdSet = new Set(activeTests.map((t) => String(t._id)));
    const maps = await DiseaseCategoryTestMapModel.find({ isActive: true })
      .select('categorySlug testId')
      .lean();

    const catTestSets = new Map<string, Set<string>>();
    for (const m of maps) {
      const tid = String(m.testId);
      if (!activeTestIdSet.has(tid)) continue;
      const slug = m.categorySlug.toLowerCase();
      if (!catTestSets.has(slug)) catTestSets.set(slug, new Set());
      catTestSets.get(slug)!.add(tid);
    }
    for (const t of activeTests) {
      const tid = String(t._id);
      for (const s of [t.categorySlug, ...(t.categorySlugs ?? [])].filter(Boolean)) {
        const slug = s.toLowerCase();
        if (!catTestSets.has(slug)) catTestSets.set(slug, new Set());
        catTestSets.get(slug)!.add(tid);
      }
    }

    const enriched = categories
      .map((cat) => ({
        ...cat,
        testCount: catTestSets.get(cat.slug.toLowerCase())?.size ?? 0,
      }))
      .filter((cat) => cat.testCount > 0);
    sendSuccess(req, res, enriched);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/health-categories/:slug', async (req, res, next) => {
  try {
    const category = await HealthCategoryModel.findOne({
      slug: req.params.slug.toLowerCase(),
      isActive: true,
    }).lean();
    if (!category) throw new AppError('Disease category not found', 404, 'NOT_FOUND');

    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;

    const mappings = await DiseaseCategoryTestMapModel.find({
      categoryId: category._id,
      isActive: true,
    })
      .sort({ displayOrder: 1 })
      .lean();

    let tests = mappings.length > 0
      ? await TestModel.find({ ...standaloneTestFilter,
          _id: { $in: mappings.map((m) => m.testId) },
          isActive: true,
        }).lean()
      : await TestModel.find({ ...standaloneTestFilter,
          isActive: true,
          $or: [{ categorySlug: category.slug }, { categorySlugs: category.slug }],
        }).lean();

    if (mappings.length > 0) {
      const orderMap = new Map(mappings.map((m) => [String(m.testId), m.displayOrder]));
      tests = [...tests].sort(
        (a, b) => (orderMap.get(String(a._id)) ?? 999) - (orderMap.get(String(b._id)) ?? 999),
      );
    }

    const enrichedTests = await Promise.all(
      tests.map(async (test) => {
        const paramPayload = buildParameterPayload(test);
        const locOffer = await resolveTestOfferings(test, { city, pincode });
        return {
          ...test,
          parameterCount: paramPayload.calculatedParameterCount || test.parameterCount,
          calculatedParameterCount: paramPayload.calculatedParameterCount,
          activeParameters: paramPayload.activeParameters.map((p) => p.name),
          availableInLocation: city || pincode ? locOffer.availableInLocation : true,
        };
      }),
    );

    sendSuccess(req, res, {
      category: {
        ...category,
        testCount: enrichedTests.length,
      },
      tests: enrichedTests,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/health-categories/:slug/tests', async (req, res, next) => {
  try {
    const category = await HealthCategoryModel.findOne({
      slug: req.params.slug.toLowerCase(),
      isActive: true,
    }).lean();
    if (!category) throw new AppError('Disease category not found', 404, 'NOT_FOUND');

    const mappings = await DiseaseCategoryTestMapModel.find({
      categoryId: category._id,
      isActive: true,
    })
      .sort({ displayOrder: 1 })
      .lean();

    const tests = mappings.length > 0
      ? await TestModel.find({ ...standaloneTestFilter, _id: { $in: mappings.map((m) => m.testId) }, isActive: true }).lean()
      : await TestModel.find({ ...standaloneTestFilter,
          isActive: true,
          $or: [{ categorySlug: category.slug }, { categorySlugs: category.slug }],
        }).lean();

    const orderMap = new Map(mappings.map((m) => [String(m.testId), m.displayOrder]));
    tests.sort((a, b) => (orderMap.get(String(a._id)) ?? 999) - (orderMap.get(String(b._id)) ?? 999));

    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    sendSuccess(
      req,
      res,
      tests.map((test) => {
        const paramPayload = buildParameterPayload(test);
        return {
          ...test,
          parameterCount: paramPayload.calculatedParameterCount || test.parameterCount,
          calculatedParameterCount: paramPayload.calculatedParameterCount,
        };
      }),
    );
  } catch (err) {
    next(err);
  }
});

async function resolveTerritoryLabIds(city?: string, pincode?: string): Promise<Set<string> | null> {
  const cleanCity = city?.trim();
  const cleanPin = pincode?.trim();
  if (!cleanCity && !cleanPin) return null;

  let resolvedState = '';
  let resolvedCity = cleanCity || '';

  if (cleanPin && /^\d{6}$/.test(cleanPin)) {
    const area = await ServiceAreaModel.findOne({ pincode: cleanPin }).lean();
    if (area) {
      resolvedCity = resolvedCity || area.cityName || '';
      resolvedState = area.state || '';
    }
  }
  if (!resolvedState && resolvedCity) {
    const cityDoc = await CityModel.findOne({
      name: new RegExp(`^${escapeRegex(resolvedCity)}$`, 'i'),
    }).lean();
    if (cityDoc?.state) resolvedState = cityDoc.state;
  }

  const orClauses: Record<string, unknown>[] = [];
  if (cleanPin) {
    orClauses.push({ serviceablePincodes: cleanPin });
  }
  if (resolvedCity) {
    orClauses.push({ city: new RegExp(`^${escapeRegex(resolvedCity)}$`, 'i') });
  }
  if (resolvedState) {
    orClauses.push({ state: new RegExp(`^${escapeRegex(resolvedState)}$`, 'i') });
  }
  if (orClauses.length === 0) return null;

  const labs = await LaboratoryModel.find({
    isActive: true,
    verificationStatus: 'APPROVED',
    $or: orClauses,
  })
    .select('_id')
    .lean();

  if (labs.length === 0) return null;
  return new Set(labs.map((l) => String(l._id)));
}

catalogRouter.get('/tests', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category).trim().toLowerCase() : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const filter: Record<string, unknown> = { isActive: true };
    if (category) {
      filter.$or = [{ categorySlug: category }, { categorySlugs: category }];
    }
    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      const searchCond = [
        { name: regex },
        { shortName: regex },
        { code: regex },
        { aliases: regex },
        { categorySlug: regex },
        { categorySlugs: regex },
        { shortDescription: regex },
        { whatItMeasures: regex },
        { laboratoryName: regex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or as unknown[] }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }
    let tests = await TestModel.find({ ...filter, ...standaloneTestFilter }).sort({ createdAt: -1 }).lean();

    // When a location is selected, filter to territory labs + global unassigned tests
    if (city || pincode) {
      const territoryLabIds = await resolveTerritoryLabIds(city, pincode);
      if (territoryLabIds) {
        const scoped = tests.filter(
          (t) => !t.laboratoryId || territoryLabIds.has(String(t.laboratoryId)),
        );
        if (scoped.length > 0) tests = scoped;
      }
    }
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    sendSuccess(
      req,
      res,
      tests.map((test) => {
        const paramPayload = buildParameterPayload(test);
        const { b2bCostPaise: _omitB2b, ...publicTest } = test;
        void _omitB2b;
        return {
          ...publicTest,
          parameterCount: paramPayload.calculatedParameterCount || test.parameterCount,
          calculatedParameterCount: paramPayload.calculatedParameterCount,
          activeParameters: paramPayload.activeParameters.map((p) => p.name),
        };
      }),
    );
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:slug', async (req, res, next) => {
  try {
    const test = await findTestByIdOrSlug(req.params.slug);
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');

    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;

    const categorySlugs = Array.from(
      new Set([test.categorySlug, ...(test.categorySlugs ?? [])].filter(Boolean)),
    );
    const [categories, offeringsData, relatedTests] = await Promise.all([
      HealthCategoryModel.find({ slug: { $in: categorySlugs }, isActive: true })
        .select('name slug description categoryType illustrationKey')
        .sort({ displayOrder: 1 })
        .lean(),
      resolveTestOfferings(test, { city, pincode }),
      TestModel.find({ ...standaloneTestFilter,
        _id: { $ne: test._id },
        isActive: true,
        $or: [
          { categorySlug: { $in: categorySlugs } },
          { categorySlugs: { $in: categorySlugs } },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const paramPayload = buildParameterPayload(test);
    const activeFaqs = (test.faqs ?? [])
      .filter((faq) => faq.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const { b2bCostPaise: _omitB2bDetail, ...publicTestDetail } = test;
    void _omitB2bDetail;
    sendSuccess(req, res, {
      ...publicTestDetail,
      categorySlugs,
      categories,
      parameterCount: paramPayload.calculatedParameterCount || test.parameterCount,
      calculatedParameterCount: paramPayload.calculatedParameterCount,
      parameterGroups: paramPayload.parameterGroups,
      activeParameters: paramPayload.activeParameters,
      faqs: activeFaqs,
      offerings: offeringsData.offerings,
      availableInLocation: city || pincode ? offeringsData.availableInLocation : offeringsData.offerings.length > 0,
      medicalReviewer:
        test.showDoctorSection && test.medicalReviewer?.isActive ? test.medicalReviewer : undefined,
      relatedTests: relatedTests.map((rel) => {
        const relParams = buildParameterPayload(rel);
        return {
          _id: rel._id,
          code: rel.code,
          name: rel.name,
          slug: rel.slug,
          shortName: rel.shortName,
          categorySlug: rel.categorySlug,
          categorySlugs: rel.categorySlugs,
          shortDescription: rel.shortDescription,
          sampleType: rel.sampleType,
          parameterCount: relParams.calculatedParameterCount || rel.parameterCount,
          fastingRequired: rel.fastingRequired,
          fastingHours: rel.fastingHours,
          preparation: rel.preparation,
          reportTurnaroundHours: rel.reportTurnaroundHours,
          homeCollectionAvailable: rel.homeCollectionAvailable ?? true,
          mrpPaise: rel.mrpPaise,
          pricePaise: rel.pricePaise,
          laboratoryName: rel.laboratoryName,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:id/parameters', async (req, res, next) => {
  try {
    const test = await findTestByIdOrSlug(req.params.id);
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, buildParameterPayload(test));
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:id/offerings', async (req, res, next) => {
  try {
    const test = await findTestByIdOrSlug(req.params.id);
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const result = await resolveTestOfferings(test, { city, pincode });
    sendSuccess(req, res, result);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:id/faqs', async (req, res, next) => {
  try {
    const test = await findTestByIdOrSlug(req.params.id);
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
    const faqs = (test.faqs ?? [])
      .filter((faq) => faq.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    sendSuccess(req, res, faqs);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:id/related-tests', async (req, res, next) => {
  try {
    const test = await findTestByIdOrSlug(req.params.id);
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
    const categorySlugs = Array.from(
      new Set([test.categorySlug, ...(test.categorySlugs ?? [])].filter(Boolean)),
    );
    const related = await TestModel.find({ ...standaloneTestFilter,
      _id: { $ne: test._id },
      isActive: true,
      $or: [{ categorySlug: { $in: categorySlugs } }, { categorySlugs: { $in: categorySlugs } }],
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();
    sendSuccess(req, res, related);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q ? String(req.query.q).trim() : '';
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    if (!q) {
      sendSuccess(req, res, { categories: [], tests: [], packages: [], labs: [] });
      return;
    }
    const regex = new RegExp(escapeRegex(q), 'i');
    const activeStateRegexes = await buildActiveStateRegexList();
    const labFilter: Record<string, unknown> = {
      verificationStatus: 'APPROVED',
      isActive: true,
      businessModel: 'FRANCHISE',
      state: { $in: activeStateRegexes },
      $or: [{ name: regex }, { branchArea: regex }, { city: regex }, { pincodes: regex }],
    };
    if (city && city.toLowerCase() !== 'all') {
      labFilter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
    }

    const [categories, tests, packages, labs] = await Promise.all([
      HealthCategoryModel.find({
        isActive: true,
        categoryType: 'DISEASE',
        $or: [{ name: regex }, { description: regex }, { shortDescription: regex }],
      })
        .sort({ displayOrder: 1 })
        .limit(8)
        .lean(),
      TestModel.find({ ...standaloneTestFilter,
        isActive: true,
        $or: [
          { name: regex },
          { shortName: regex },
          { code: regex },
          { aliases: regex },
          { categorySlug: regex },
          { categorySlugs: regex },
          { shortDescription: regex },
        ],
      })
        .limit(12)
        .lean(),
      HealthPackageModel.find({ ...publicCatalogueFilter,
        isActive: true,
        publicationStatus: { $in: ['APPROVED', 'PUBLISHED'] },
        $or: [
          { name: regex },
          { shortName: regex },
          { aliases: regex },
          { shortDescription: regex },
          { includedTestNames: regex },
          { categorySlug: regex },
        ],
      })
        .limit(8)
        .lean(),
      LaboratoryModel.find(labFilter).limit(8).lean(),
    ]);

    sendSuccess(req, res, { categories, tests, packages, labs });
  } catch (err) {
    next(err);
  }
});

const PUBLISHED_STATUSES = ['APPROVED', 'PUBLISHED'] as const;

async function getPlatformSupportSettings() {
  const settings = await PlatformSettingModel.find({
    key: {
      $in: [
        'support_phone',
        'support_whatsapp',
        'support_email',
        'show_doctor_reviewer_section',
      ],
    },
  }).lean();
  const map = new Map(settings.map((s) => [s.key, s.value]));
  return {
    supportPhone: map.get('support_phone') || '+91 1800-000-2400',
    supportWhatsapp: map.get('support_whatsapp') || '9118000002400',
    supportEmail: map.get('support_email') || 'care@pathlinehealth.in',
    showDoctorReviewerSection: map.get('show_doctor_reviewer_section') === 'true',
  };
}

async function findMatchingLabsForPackage(
  _pkg: Pick<IHealthPackage, 'performingLaboratoryIds'|'coveredPincodes'|'businessModel' | 'laboratoryName'>,
  location?: { city?: string; pincode?: string },
) {
  if (
    !env.TEST_UNIVERSAL_AREA_AVAILABILITY &&
    location?.pincode &&
    _pkg.coveredPincodes?.length &&
    !_pkg.coveredPincodes.includes(location.pincode)
  ) {
    return [];
  }
  const labs=await findEligibleFranchiseLabs({
    labIds: env.TEST_UNIVERSAL_AREA_AVAILABILITY ? undefined : _pkg.performingLaboratoryIds,
    city: location?.city,
    pincode: location?.pincode,
    limit: 0,
  });
  if(env.TEST_UNIVERSAL_AREA_AVAILABILITY)return labs;
  const tests=await loadComponents([_pkg]);
  return labs.filter(l=>supportsListing(_pkg,l,location?.pincode,tests));
}

async function findPackageByIdOrSlug(idOrSlug: string) {
  const baseFilter: Record<string, unknown> = {
    isActive: true,
    publicationStatus: { $in: PUBLISHED_STATUSES },
  };
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await HealthPackageModel.findOne({ ...publicCatalogueFilter, _id: idOrSlug, ...baseFilter }).lean();
    if (byId) return byId;
  }
  return HealthPackageModel.findOne({ ...publicCatalogueFilter, slug: idOrSlug.toLowerCase(), ...baseFilter }).lean();
}

async function loadPackageIncludedTests(
  pkg: Pick<IHealthPackage, 'includedTestsConfig' | 'includedTestIds' | 'includedTestNames'>,
) {
  const configIds = (pkg.includedTestsConfig ?? [])
    .filter((c) => c.isActive)
    .map((c) => c.testId);
  const queryIds = configIds.length > 0 ? configIds : (pkg.includedTestIds ?? []);
  if (queryIds.length > 0) {
    return TestModel.find({ ...publicCatalogueFilter, _id: { $in: queryIds }, isActive: true }).lean();
  }
  if (pkg.includedTestNames.length > 0) {
    return TestModel.find({ ...publicCatalogueFilter,
      isActive: true,
      $or: pkg.includedTestNames.map((name) => ({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') })),
    }).lean();
  }
  return [];
}

async function buildCityPricesForPackage(
  pkg: Pick<IHealthPackage, 'businessModel' | 'laboratoryName' | 'pricePaise' | 'mrpPaise' | 'locationOfferings'>,
) {
  const labs = await findMatchingLabsForPackage(pkg);
  const cities = new Map<
    string,
    {
      city: string;
      state: string;
      pricePaise: number;
      mrpPaise: number;
      laboratoryName: string;
      available: boolean;
    }
  >();

  for (const lab of labs) {
    const key = `${lab.city.toLowerCase()}:${lab.state.toLowerCase()}`;
    if (!cities.has(key)) {
      cities.set(key, {
        city: lab.city,
        state: lab.state,
        pricePaise: pkg.pricePaise,
        mrpPaise: pkg.mrpPaise,
        laboratoryName: lab.name,
        available: true,
      });
    }
  }

  return [...cities.values()]
    .filter((row) => row.available)
    .sort((a, b) => a.city.localeCompare(b.city));
}

catalogRouter.get('/support-config', async (req, res, next) => {
  try {
    const cfg = await getPlatformSupportSettings();
    sendSuccess(req, res, cfg);
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/bookings/quote', async (req, res, next) => {
  try {
    const body = z
      .object({
        testId: z.string().refine(mongoose.isValidObjectId).optional(),
        packageId: z.string().refine(mongoose.isValidObjectId).optional(),
        memberCount: z.coerce.number().int().min(1).max(4).default(1),
        city: z.string().optional(),
        pincode: z.string().optional(),
      })
      .refine((v) => Boolean(v.testId || v.packageId), {
        message: 'Provide testId or packageId',
      })
      .parse(req.body);

    if (body.testId) {
      const test = await TestModel.findOne({ ...standaloneTestFilter, _id: body.testId, isActive: true }).lean();
      if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
      const offer = await resolveTestOfferings(test, {
        city: body.city,
        pincode: body.pincode,
      });
      const available =
        (body.city || body.pincode ? offer.availableInLocation : true) &&
        test.pricePaise >= 100;
      const subtotalPaise = test.pricePaise * body.memberCount;
      const collectionChargePaise = (await mappedHomeFee(body.pincode))??test.collectionChargesPaise ?? 0;
      const totalPaise = subtotalPaise + collectionChargePaise;
      sendSuccess(req, res, {
        kind: 'TEST',
        itemId: String(test._id),
        memberCount: body.memberCount,
        unitPricePaise: test.pricePaise,
        mrpPaise: test.mrpPaise,
        perPersonPaise: test.pricePaise,
        collectionChargePaise,
        totalPaise,
        laboratoryName: offer.offerings[0]?.laboratoryName ?? test.laboratoryName,
        available,
      });
      return;
    }

    const pkg = await HealthPackageModel.findOne({ ...publicCatalogueFilter,
      _id: body.packageId,
      isActive: true,
      publicationStatus: { $in: PUBLISHED_STATUSES },
    }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');

    const matchingLabs = await findMatchingLabsForPackage(pkg, {
      city: body.city,
      pincode: body.pincode,
    });
    const offer = resolvePackageOffering(pkg, {
      city: body.city,
      matchingLabs,
    });
    const unitPricePaise = offer.pricePaise;
    const tiers = computeMemberPricingTiers(pkg, unitPricePaise, offer.mrpPaise);
    const clampedMemberCount = Math.max(1, Math.min(pkg.maxMembers ?? 4, body.memberCount));
    const chosenTier = tiers.find((t) => t.memberCount === clampedMemberCount) ?? tiers[0]!;
    const totalPackagePaise = chosenTier.totalPricePaise;
    const collectionChargePaise = (await mappedHomeFee(body.pincode))??offer.collectionChargesPaise ?? 0;
    const totalPaise = totalPackagePaise + collectionChargePaise;

    sendSuccess(req, res, {
      kind: 'PACKAGE',
      itemId: String(pkg._id),
      configurationVersion: pkg.configurationVersion ?? 1,
      memberCount: clampedMemberCount,
      unitPricePaise,
      mrpPaise: offer.mrpPaise,
      perPersonPaise: chosenTier.perPersonPaise,
      originalTotalPaise: chosenTier.originalPricePaise,
      groupSavingsPaise: chosenTier.savingsPaise,
      discountPercent: chosenTier.discountPercent,
      collectionChargePaise,
      totalPaise,
      laboratoryName: offer.laboratoryName,
      available:
        (body.city || body.pincode ? offer.available : true) && unitPricePaise >= 100,
    });
  } catch (err) {
    next(err);
  }
});

async function queryFilteredLocationPackages(opts: {
  category?: string;
  audience?: string;
  q?: string;
  city?: string;
  pincode?: string;
  sort?: PackageSortOption;
}) {
  const filter: Record<string, unknown> = {
    isActive: true,
    publicationStatus: { $in: PUBLISHED_STATUSES },
  };
  if (opts.category && opts.category !== 'all' && opts.category !== 'ALL') {
    const catSlug = opts.category.trim().toLowerCase();
    filter.$or = [
      { categorySlug: catSlug },
      { displayCategories: catSlug },
    ];
  }
  if (opts.q) {
    const regex = new RegExp(escapeRegex(opts.q), 'i');
    const searchOr = [
      { name: regex },
      { shortName: regex },
      { aliases: regex },
      { shortDescription: regex },
      { includedTestNames: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or as Record<string, unknown>[] }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }
  // Return ALL active published packages (removed hardcoded businessModel: 'FRANCHISE' filter)
  let packages = await HealthPackageModel.find({
    ...filter,
    ...publicCatalogueFilter,
  })
    .sort({ featured: -1, displayOrder: 1, createdAt: -1 })
    .lean();

  // When no location is selected, show all packages created by all admins.
  // When a location IS selected, show packages from that territory's approved labs + global packages.
  if (opts.city || opts.pincode) {
    const territoryLabIds = await resolveTerritoryLabIds(opts.city, opts.pincode);
    if (territoryLabIds) {
      const scoped = packages.filter((p) => {
        const labId = (p as { laboratoryId?: unknown }).laboratoryId;
        return !labId || territoryLabIds.has(String(labId));
      });
      if (scoped.length > 0) packages = scoped;
    }
  }

  if (opts.audience && opts.audience !== 'all' && opts.audience !== 'ALL') {
    const aud = opts.audience.trim().toLowerCase();
    packages = packages.filter(
      (pkg) =>
        (pkg.recommendedAudiences ?? []).some((a) => a.toLowerCase().includes(aud)) ||
        (pkg.recommendedPatientGroup ?? '').toLowerCase().includes(aud) ||
        pkg.categorySlug.toLowerCase() === aud ||
        (pkg.displayCategories ?? []).some((d) => d.toLowerCase() === aud),
    );
  }

  return enrichAndRankPackages(
    packages as unknown as RankablePackageInput[],
    {
      city: opts.city,
      audience: opts.audience,
      sort: opts.sort,
    },
  );
}

const SORT_ALLOWLIST: Set<string> = new Set([
  'recommended',
  'most_booked',
  'best_value',
  'price_asc',
  'price_desc',
  'most_parameters',
  'highest_savings',
  'newly_added',
]);

catalogRouter.get('/packages/discovery', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const audience = req.query.audience ? String(req.query.audience) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const sortParam = req.query.sort ? String(req.query.sort) : 'recommended';
    const sort = (SORT_ALLOWLIST.has(sortParam) ? sortParam : 'recommended') as PackageSortOption;

    // Fetch all location-available packages first so filterTabs always reflect real counts
    const [allLocationResult, filteredResult, dbCategories] = await Promise.all([
      queryFilteredLocationPackages({ city, pincode, sort }),
      category && category !== 'all' && category !== 'ALL' || audience || q
        ? queryFilteredLocationPackages({ category, audience, q, city, pincode, sort })
        : Promise.resolve(null),
      HealthCategoryModel.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
    ]);

    const activeSet = filteredResult ?? allLocationResult;
    const catMeta = new Map(dbCategories.map((c) => [c.slug, c]));

    const tabCounts = new Map<string, number>();
    for (const pkg of allLocationResult.packages) {
      const slugs = Array.from(new Set([pkg.categorySlug, ...(pkg.displayCategories ?? [])].filter(Boolean)));
      for (const s of slugs) {
        tabCounts.set(s, (tabCounts.get(s) ?? 0) + 1);
      }
    }

    const filterTabs = [
      { slug: 'ALL', label: 'All Packages', count: allLocationResult.packages.length },
      ...Array.from(tabCounts.entries())
        .map(([slug, count]) => ({
          slug,
          label:
            catMeta.get(slug)?.name ??
            slug
              .split('-')
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' '),
          count,
          displayOrder: catMeta.get(slug)?.displayOrder ?? 99,
        }))
        .sort((a, b) => a.displayOrder - b.displayOrder || a.label.localeCompare(b.label))
        .map(({ slug, label, count }) => ({ slug, label, count })),
    ];

    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    sendSuccess(req, res, {
      packages: activeSet.packages,
      totalCount: activeSet.packages.length,
      allLocationTotal: allLocationResult.packages.length,
      filterTabs,
      appliedSort: sort,
      location: { city: city || null, pincode: pincode || null },
      rankingConfig: {
        mostBookedVisible: activeSet.config.mostBooked.badgesVisible,
        bestValueVisible: activeSet.config.bestValue.badgesVisible,
      },
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const audience = req.query.audience ? String(req.query.audience) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const sortParam = req.query.sort ? String(req.query.sort) : 'recommended';
    const sort = (SORT_ALLOWLIST.has(sortParam) ? sortParam : 'recommended') as PackageSortOption;

    const { packages } = await queryFilteredLocationPackages({
      category,
      audience,
      q,
      city,
      pincode,
      sort,
    });
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    sendSuccess(req, res, packages);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:slug', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.slug);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');

    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;

    const [rawTests, matchingLabs, cityPrices, supportConfig, relatedCandidates, popularTests] =
      await Promise.all([
        loadPackageIncludedTests(pkg),
        findMatchingLabsForPackage(pkg, { city, pincode }),
        buildCityPricesForPackage(pkg),
        getPlatformSupportSettings(),
        HealthPackageModel.find({ ...publicCatalogueFilter,
          _id: { $ne: pkg._id },
          isActive: true,
          publicationStatus: { $in: PUBLISHED_STATUSES },
        })
          .sort({ featured: -1, displayOrder: 1 })
          .limit(6)
          .lean(),
        TestModel.find({ ...standaloneTestFilter, isActive: true, clinicalReviewed: true })
          .sort({ parameterCount: -1 })
          .limit(8)
          .lean(),
      ]);

    const composition = computePackageComposition(pkg, rawTests);
    const calculatedTestCount = composition.testCount || pkg.testCount || pkg.includedTestNames.length;
    const calculatedParameterCount = composition.uniqueParameterCount || pkg.parameterCount;
    const offering = resolvePackageOffering(pkg, { city, matchingLabs });
    const sampleTypes =
      composition.sampleTypes.length > 0
        ? composition.sampleTypes
        : pkg.sampleTypes?.length
          ? pkg.sampleTypes
          : ['Blood (EDTA / Serum)'];

    const publishedBlocks = (pkg.medicalContentBlocks ?? [])
      .filter((b) => b.visibility && (PUBLISHED_STATUSES as readonly string[]).includes(b.reviewStatus))
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((b) => ({
        ...b,
        content: sanitizeCatalogHtml(b.content),
      }));

    const resolvedFaqs = (pkg.faqs ?? [])
      .filter((f) => f.isActive && (PUBLISHED_STATUSES as readonly string[]).includes(f.reviewStatus))
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((f) => ({
        faqId: f.faqId,
        question: resolveFaqTemplateVariables(f.question, {
          packageName: pkg.name,
          cityName: offering.city || city || '',
          currentPricePaise: offering.pricePaise,
          parameterCount: calculatedParameterCount,
          fastingRequired: offering.fastingRequired,
          fastingHours: offering.fastingHours,
          reportTurnaroundHours: offering.reportTurnaroundHours,
        }),
        answer: resolveFaqTemplateVariables(f.answer, {
          packageName: pkg.name,
          cityName: offering.city || city || '',
          currentPricePaise: offering.pricePaise,
          parameterCount: calculatedParameterCount,
          fastingRequired: offering.fastingRequired,
          fastingHours: offering.fastingHours,
          reportTurnaroundHours: offering.reportTurnaroundHours,
        }),
      }));

    const verifiedReferenceRanges = (pkg.referenceRanges ?? []).filter(
      (r) => r.approvalStatus === 'APPROVED',
    );

    const reviewerVisible =
      supportConfig.showDoctorReviewerSection &&
      pkg.showDoctorSection &&
      pkg.medicalReviewer?.isActive;

    const relatedPackages = relatedCandidates
      .sort((a, b) => {
        const aExplicit = (pkg.relatedPackageSlugs ?? []).includes(a.slug) ? 1 : 0;
        const bExplicit = (pkg.relatedPackageSlugs ?? []).includes(b.slug) ? 1 : 0;
        if (aExplicit !== bExplicit) return bExplicit - aExplicit;
        const aCat = a.categorySlug === pkg.categorySlug ? 1 : 0;
        const bCat = b.categorySlug === pkg.categorySlug ? 1 : 0;
        return bCat - aCat;
      })
      .slice(0, 4);

    const { packages: rankedSingle } = await enrichAndRankPackages(
      [pkg as unknown as RankablePackageInput],
      { city },
    );
    const enrichedMeta = rankedSingle[0];

    const { b2bCostPaise: _omitPkgB2b, ...publicPkg } = pkg;
    void _omitPkgB2b;
    sendSuccess(req, res, {
      ...publicPkg,
      includedTests: composition.includedTests,
      includedTestNames:
        composition.includedTests.length > 0
          ? composition.includedTests.map((t) => t.name)
          : pkg.includedTestNames,
      testCount: calculatedTestCount,
      parameterCount: calculatedParameterCount,
      totalRawParameterCount: composition.totalRawParameterCount,
      sampleTypes,
      selectedOffering: offering,
      availableInLocation: city || pincode ? offering.available : offering.available,
      pricePaise: offering.pricePaise,
      mrpPaise: offering.mrpPaise,
      collectionChargesPaise: offering.collectionChargesPaise,
      reportTurnaroundHours: offering.reportTurnaroundHours,
      fastingRequired: offering.fastingRequired,
      fastingHours: offering.fastingHours,
      preparation: offering.preparation,
      laboratoryName: offering.laboratoryName,
      homeCollection: offering.homeCollectionAvailable,
      labVisitAvailable: offering.labVisitAvailable,
      recommendedAudiences: enrichedMeta?.recommendedAudiences ?? ['Everyone'],
      sexApplicability: pkg.sexApplicability ?? 'ALL',
      clinicalEligibilityNotes: pkg.clinicalEligibilityNotes,
      contraindications: pkg.contraindications,
      maxMembers: pkg.maxMembers ?? 4,
      memberPricingTiers: computeMemberPricingTiers(pkg, offering.pricePaise, offering.mrpPaise),
      individualTestTotalPaise: enrichedMeta?.individualTestTotalPaise ?? null,
      actualSavingsPaise: enrichedMeta?.actualSavingsPaise ?? null,
      verifiedSavingsPercent: enrichedMeta?.verifiedSavingsPercent ?? 0,
      verifiedValueData: enrichedMeta?.verifiedValueData ?? false,
      isMostBooked: enrichedMeta?.isMostBooked ?? false,
      isBestValue: enrichedMeta?.isBestValue ?? false,
      bookingStats: enrichedMeta?.bookingStats,
      medicalContentBlocks: publishedBlocks,
      resolvedFaqs,
      referenceRanges: verifiedReferenceRanges,
      cityPrices,
      supportConfig,
      medicalReviewer: reviewerVisible ? pkg.medicalReviewer : undefined,
      relatedPackages,
      popularTests: popularTests.map((t) => ({
        _id: t._id,
        name: t.name,
        slug: t.slug,
        shortName: t.shortName,
        pricePaise: t.pricePaise,
        parameterCount: t.parameterCount,
      })),
      incompleteCatalogue: composition.includedTests.length === 0,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:id/tests', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.id);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const tests = await loadPackageIncludedTests(pkg);
    const composition = computePackageComposition(pkg, tests);
    sendSuccess(req, res, composition.includedTests);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:id/parameters', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.id);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const tests = await loadPackageIncludedTests(pkg);
    const composition = computePackageComposition(pkg, tests);
    sendSuccess(req, res, {
      testCount: composition.testCount,
      uniqueParameterCount: composition.uniqueParameterCount,
      totalRawParameterCount: composition.totalRawParameterCount,
      sampleTypes: composition.sampleTypes,
      groups: composition.includedTests,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:id/offerings', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.id);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const matchingLabs = await findMatchingLabsForPackage(pkg, { city, pincode });
    const selected = resolvePackageOffering(pkg, { city, matchingLabs });
    const cityPrices = await buildCityPricesForPackage(pkg);
    sendSuccess(req, res, { selected, cityPrices });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:id/faqs', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.id);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const city = req.query.city ? String(req.query.city).trim() : '';
    const resolved = (pkg.faqs ?? [])
      .filter((f) => f.isActive && (PUBLISHED_STATUSES as readonly string[]).includes(f.reviewStatus))
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((f) => ({
        faqId: f.faqId,
        question: resolveFaqTemplateVariables(f.question, {
          packageName: pkg.name,
          cityName: city,
          currentPricePaise: pkg.pricePaise,
          parameterCount: pkg.parameterCount,
          fastingRequired: pkg.fastingRequired,
          fastingHours: pkg.fastingHours,
          reportTurnaroundHours: pkg.reportTurnaroundHours,
        }),
        answer: resolveFaqTemplateVariables(f.answer, {
          packageName: pkg.name,
          cityName: city,
          currentPricePaise: pkg.pricePaise,
          parameterCount: pkg.parameterCount,
          fastingRequired: pkg.fastingRequired,
          fastingHours: pkg.fastingHours,
          reportTurnaroundHours: pkg.reportTurnaroundHours,
        }),
      }));
    sendSuccess(req, res, resolved);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:id/related', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.id);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const related = await HealthPackageModel.find({ ...publicCatalogueFilter,
      _id: { $ne: pkg._id },
      isActive: true,
      publicationStatus: { $in: PUBLISHED_STATUSES },
    })
      .select('-b2bCostPaise')
      .sort({ featured: -1, displayOrder: 1 })
      .limit(4)
      .lean();
    sendSuccess(req, res, related);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:slug/city-prices', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.slug);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const prices = await buildCityPricesForPackage(pkg);
    sendSuccess(req, res, prices);
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/packages/:slug/quote', async (req, res, next) => {
  try {
    const pkg = await findPackageByIdOrSlug(req.params.slug);
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const memberCount = req.body?.memberCount === 2 ? 2 : 1;
    const city = req.body?.city ? String(req.body.city) : undefined;
    const pincode = req.body?.pincode ? String(req.body.pincode) : undefined;
    const matchingLabs = await findMatchingLabsForPackage(pkg, { city, pincode });
    const offer = resolvePackageOffering(pkg, { city, matchingLabs });
    const baseTotal =
      memberCount === 2
        ? (!city && pkg.twoMemberPricePaise ? pkg.twoMemberPricePaise : offer.pricePaise * 2)
        : offer.pricePaise;
    const totalPaise = baseTotal + (offer.collectionChargesPaise ?? 0);
    sendSuccess(req, res, {
      packageId: String(pkg._id),
      memberCount,
      totalPaise,
      perPersonPaise: memberCount === 2 ? Math.round(baseTotal / 2) : offer.pricePaise,
      collectionChargePaise: offer.collectionChargesPaise ?? 0,
      mrpPaise: offer.mrpPaise,
      available: city || pincode ? offer.available : true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/labs', async (req, res, next) => {
  try {
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const activeStateRegexes = await buildActiveStateRegexList();
    const filter: Record<string, unknown> = {
      verificationStatus: 'APPROVED',
      isActive: true,
      showOnNearbyLabs: { $ne: false },
      state: { $in: activeStateRegexes },
    };
    if (city && city.toLowerCase() !== 'all') {
      const cityRegex = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      // Include all partner & franchise labs in that city's admin territory (state)
      const matchedLab = await LaboratoryModel.findOne({
        verificationStatus: 'APPROVED',
        isActive: true,
        city: cityRegex,
      })
        .select('state')
        .lean();
      if (matchedLab?.state) {
        filter.state = new RegExp(`^${matchedLab.state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      } else {
        filter.city = cityRegex;
      }
    }
    if (pincode) filter.pincodes = pincode;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { branchArea: regex }, { city: regex }, { state: regex }, { pincodes: regex }];
    }
    const labs = await LaboratoryModel.find(filter).sort({ rating: -1, createdAt: -1 }).lean();
    sendSuccess(req, res, labs);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/labs/:slug', async (req, res, next) => {
  try {
    const activeStateRegexes = await buildActiveStateRegexList();
    const lab = await LaboratoryModel.findOne({
      slug: req.params.slug,
      verificationStatus: 'APPROVED',
      isActive: true,
      state: { $in: activeStateRegexes },
    }).lean();
    if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, lab);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/offers', async (req, res, next) => {
  try {
    const coupons = await CouponModel.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, coupons);
  } catch (err) {
    next(err);
  }
});
