import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  DiseaseCategoryTestMapModel,
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
  type ITest,
} from '../../models/Catalogue.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { CouponModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';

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
  test: Pick<ITest, '_id' | 'laboratoryId' | 'laboratoryName' | 'businessModel' | 'mrpPaise' | 'pricePaise' | 'sampleType' | 'fastingRequired' | 'fastingHours' | 'preparation' | 'reportTurnaroundHours' | 'homeCollectionAvailable' | 'labVisitAvailable' | 'collectionChargesPaise'>,
  location?: { city?: string; pincode?: string },
) {
  const city = location?.city?.trim();
  const pincode = location?.pincode?.trim();
  const labFilter: Record<string, unknown> = {
    isActive: true,
    verificationStatus: 'APPROVED',
  };
  if (test.businessModel === 'FRANCHISE') {
    labFilter.businessModel = 'FRANCHISE';
  } else if (test.laboratoryId) {
    labFilter._id = test.laboratoryId;
  } else {
    const cleanName = test.laboratoryName.replace(/\s*\(Demo\)\s*$/i, '').trim();
    labFilter.name = new RegExp(escapeRegex(cleanName), 'i');
  }

  if (city && city.toLowerCase() !== 'all') {
    labFilter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
  }
  if (pincode) {
    labFilter.pincodes = pincode;
  }

  const matchingLabs = await LaboratoryModel.find(labFilter)
    .sort({ rating: -1, createdAt: -1 })
    .limit(20)
    .lean();

  const available = matchingLabs.length > 0 && Number.isSafeInteger(test.pricePaise) && test.pricePaise >= 100;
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
    const byId = await TestModel.findOne({ _id: idOrSlug, isActive: true }).lean();
    if (byId) return byId;
  }
  return TestModel.findOne({ slug: idOrSlug.toLowerCase(), isActive: true }).lean();
}

catalogRouter.get('/categories', async (req, res, next) => {
  try {
    const type = req.query.type ? String(req.query.type) : undefined;
    const filter: Record<string, unknown> = { isActive: true };
    if (type) filter.categoryType = type;
    const categories = await HealthCategoryModel.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    sendSuccess(req, res, categories);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/health-categories', async (req, res, next) => {
  try {
    const categories = await HealthCategoryModel.find({
      categoryType: 'DISEASE',
      isActive: true,
    })
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    const maps = await DiseaseCategoryTestMapModel.aggregate<{ _id: string; count: number }>([
      { $match: { isActive: true } },
      { $group: { _id: '$categorySlug', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(maps.map((m) => [m._id, m.count]));

    const enriched = categories.map((cat) => ({
      ...cat,
      testCount: countMap.get(cat.slug) ?? 0,
    }));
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
      ? await TestModel.find({
          _id: { $in: mappings.map((m) => m.testId) },
          isActive: true,
        }).lean()
      : await TestModel.find({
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
      ? await TestModel.find({ _id: { $in: mappings.map((m) => m.testId) }, isActive: true }).lean()
      : await TestModel.find({
          isActive: true,
          $or: [{ categorySlug: category.slug }, { categorySlugs: category.slug }],
        }).lean();

    const orderMap = new Map(mappings.map((m) => [String(m.testId), m.displayOrder]));
    tests.sort((a, b) => (orderMap.get(String(a._id)) ?? 999) - (orderMap.get(String(b._id)) ?? 999));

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

catalogRouter.get('/tests', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category).trim().toLowerCase() : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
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
    const tests = await TestModel.find(filter).sort({ createdAt: -1 }).lean();
    sendSuccess(
      req,
      res,
      tests.map((test) => {
        const paramPayload = buildParameterPayload(test);
        return {
          ...test,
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
      TestModel.find({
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

    sendSuccess(req, res, {
      ...test,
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
    const related = await TestModel.find({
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
    const labFilter: Record<string, unknown> = {
      verificationStatus: 'APPROVED',
      isActive: true,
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
      TestModel.find({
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
      HealthPackageModel.find({ isActive: true, name: regex }).limit(8).lean(),
      LaboratoryModel.find(labFilter).limit(8).lean(),
    ]);

    sendSuccess(req, res, { categories, tests, packages, labs });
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
        memberCount: z.union([z.literal(1), z.literal(2)]).default(1),
        city: z.string().optional(),
        pincode: z.string().optional(),
      })
      .refine((v) => Boolean(v.testId || v.packageId), {
        message: 'Provide testId or packageId',
      })
      .parse(req.body);

    if (body.testId) {
      const test = await TestModel.findOne({ _id: body.testId, isActive: true }).lean();
      if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
      const offer = await resolveTestOfferings(test, {
        city: body.city,
        pincode: body.pincode,
      });
      const available =
        (body.city || body.pincode ? offer.availableInLocation : true) &&
        test.pricePaise >= 100;
      const subtotalPaise = test.pricePaise * body.memberCount;
      const collectionChargePaise = test.collectionChargesPaise ?? 0;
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

    const pkg = await HealthPackageModel.findOne({ _id: body.packageId, isActive: true }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const totalPaise =
      body.memberCount === 2 ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2) : pkg.pricePaise;
    sendSuccess(req, res, {
      kind: 'PACKAGE',
      itemId: String(pkg._id),
      memberCount: body.memberCount,
      unitPricePaise: pkg.pricePaise,
      mrpPaise: pkg.mrpPaise,
      perPersonPaise: body.memberCount === 2 ? Math.round(totalPaise / 2) : pkg.pricePaise,
      collectionChargePaise: 0,
      totalPaise,
      laboratoryName: pkg.laboratoryName,
      available: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const city = req.query.city ? String(req.query.city).trim() : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode).trim() : undefined;
    const filter: Record<string, unknown> = { isActive: true };
    if (category && category !== 'all') filter.categorySlug = category;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.name = regex;
    }
    let packages = await HealthPackageModel.find(filter).sort({ createdAt: -1 }).lean();
    if (city || pincode) {
      const labFilter: Record<string, unknown> = {
        isActive: true,
        verificationStatus: 'APPROVED',
      };
      if (city) labFilter.city = new RegExp(`^${escapeRegex(city)}$`, 'i');
      if (pincode) labFilter.pincodes = pincode;
      const labs = await LaboratoryModel.find(labFilter).select('name').lean();
      const labNames = new Set(labs.map((lab) => lab.name.replace(/\s*\(Demo\)\s*$/i, '').trim().toLowerCase()));
      packages = packages.filter((pkg) => {
        const baseName = pkg.laboratoryName.replace(/\s*\(Demo\)\s*$/i, '').trim().toLowerCase();
        return labNames.has(baseName);
      });
    }
    sendSuccess(req, res, packages);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:slug', async (req, res, next) => {
  try {
    const pkg = await HealthPackageModel.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');

    const relatedTests = pkg.includedTestIds?.length
      ? await TestModel.find({ _id: { $in: pkg.includedTestIds }, isActive: true }).lean()
      : await TestModel.find({ isActive: true, $or: pkg.includedTestNames.map((name) => ({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') })) }).lean();

    const includedTests = relatedTests
      .sort((a, b) => pkg.includedTestNames.findIndex((name) => name.toLowerCase() === a.name.toLowerCase()) - pkg.includedTestNames.findIndex((name) => name.toLowerCase() === b.name.toLowerCase()))
      .map((test) => ({
        id: String(test._id),
        name: test.name,
        code: test.code,
        description: test.preparation,
        sampleType: test.sampleType,
        fastingRequired: test.fastingRequired,
        preparation: test.preparation,
        reportTurnaroundHours: test.reportTurnaroundHours,
        parameterCount: test.parameterCount,
        parameters: (test.parameters ?? []).filter((parameter) => parameter.isActive).sort((a, b) => a.displayOrder - b.displayOrder).map((parameter) => parameter.name),
      }));

    sendSuccess(req, res, {
      ...pkg,
      includedTests,
      includedTestNames: includedTests.map((test) => test.name),
      parameterCount: pkg.parameterCount,
      incompleteCatalogue: includedTests.length === 0,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:slug/tests', async (req, res, next) => {
  try {
    const pkg = await HealthPackageModel.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const tests = pkg.includedTestIds?.length
      ? await TestModel.find({ _id: { $in: pkg.includedTestIds }, isActive: true }).lean()
      : await TestModel.find({ isActive: true, $or: pkg.includedTestNames.map((name) => ({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') })) }).lean();
    sendSuccess(req, res, tests.map((test) => ({
      id: String(test._id), name: test.name, code: test.code, sampleType: test.sampleType,
      fastingRequired: test.fastingRequired, preparation: test.preparation,
      reportTurnaroundHours: test.reportTurnaroundHours, parameterCount: test.parameterCount,
      parameters: (test.parameters ?? []).filter((parameter) => parameter.isActive).sort((a, b) => a.displayOrder - b.displayOrder).map((parameter) => parameter.name),
    })));
  } catch (err) { next(err); }
});

catalogRouter.get('/packages/:slug/city-prices', async (req, res, next) => {
  try {
    const pkg = await HealthPackageModel.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const labs = await LaboratoryModel.find({
      isActive: true,
      verificationStatus: 'APPROVED',
      name: new RegExp(escapeRegex(pkg.laboratoryName.replace(/\s*\(Demo\)\s*$/i, '').trim()), 'i'),
    }).lean();
    if (labs.length === 0) {
      sendSuccess(req, res, []);
      return;
    }
    const cities = new Map<string, { city: string; state: string; pricePaise: number; available: boolean }>();
    for (const lab of labs) {
      const key = `${lab.city}:${lab.state}`;
      const current = cities.get(key);
      if (!current || pkg.pricePaise < current.pricePaise) {
        cities.set(key, { city: lab.city, state: lab.state, pricePaise: pkg.pricePaise, available: true });
      }
    }
    sendSuccess(req, res, [...cities.values()].sort((a, b) => a.city.localeCompare(b.city)));
  } catch (err) { next(err); }
});

catalogRouter.post('/packages/:slug/quote', async (req, res, next) => {
  try {
    const pkg = await HealthPackageModel.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!pkg) throw new AppError('Package not found', 404, 'NOT_FOUND');
    const memberCount = req.body?.memberCount === 2 ? 2 : 1;
    const totalPaise = memberCount === 2 ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2) : pkg.pricePaise;
    sendSuccess(req, res, { packageId: String(pkg._id), memberCount, totalPaise, perPersonPaise: memberCount === 2 ? Math.round(totalPaise / 2) : pkg.pricePaise, mrpPaise: pkg.mrpPaise, available: true });
  } catch (err) { next(err); }
});

catalogRouter.get('/labs', async (req, res, next) => {
  try {
    const city = req.query.city ? String(req.query.city) : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const filter: Record<string, unknown> = { verificationStatus: 'APPROVED', isActive: true };
    if (city && city.toLowerCase() !== 'all') {
      filter.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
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
    const lab = await LaboratoryModel.findOne({
      slug: req.params.slug,
      verificationStatus: 'APPROVED',
      isActive: true,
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
