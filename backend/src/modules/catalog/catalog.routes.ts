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
      if (city) labFilter.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}$`, 'i');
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
    sendSuccess(req, res, pkg);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/labs', async (req, res, next) => {
  try {
    const city = req.query.city ? String(req.query.city) : undefined;
    const pincode = req.query.pincode ? String(req.query.pincode) : undefined;
    const q = req.query.q ? String(req.query.q).trim() : undefined;
    const filter: Record<string, unknown> = { verificationStatus: 'APPROVED', isActive: true };
    if (city) filter.city = city;
    if (pincode) filter.pincodes = pincode;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { branchArea: regex }, { city: regex }];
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
