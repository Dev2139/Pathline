import { Router, type Router as RouterType } from 'express';
import {
  HealthCategoryModel,
  HealthPackageModel,
  TestModel,
} from '../../models/Catalogue.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { CouponModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';

export const catalogRouter: RouterType = Router();

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

catalogRouter.get('/tests', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const filter: Record<string, unknown> = { isActive: true };
    if (category) filter.categorySlug = category;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { code: regex }, { laboratoryName: regex }];
    }
    const tests = await TestModel.find(filter).sort({ createdAt: -1 }).lean();
    sendSuccess(req, res, tests);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/tests/:slug', async (req, res, next) => {
  try {
    const test = await TestModel.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!test) throw new AppError('Test not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, test);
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
