import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { JobApplicationModel, JobOpeningModel } from '../../models/Website.js';
import { HealthCalculatorConfigModel } from '../../models/HealthCalculator.js';
import { isCloudinaryConfigured } from '../../services/cloudinaryService.js';
import { isAqiConfigured } from '../../services/aqiService.js';
import { env } from '../../config/env.js';
import { sendSuccess } from '../../utils/response.js';

export const superAdminCmsAndHealthRouter: RouterType = Router();

const DEFAULT_CALCULATORS = [
  { slug: 'heart-age', title: 'Heart Age Calculator', shortTitle: 'Heart Age', description: 'Estimate cardiovascular risk factors and compare your heart profile with your age.', displayOrder: 1, formulaVersion: '1.0-framingham-edu' },
  { slug: 'lab-test-range', title: 'Lab Test Range Checker', shortTitle: 'Lab Test Range', description: 'Compare your measured test value against standard adult reference intervals.', displayOrder: 2, formulaVersion: '1.0-ref-interval' },
  { slug: 'pollution-impact', title: 'Pollution Impact Guide', shortTitle: 'Pollution Impact', description: 'Understand air quality exposure using official Indian AQI categories.', displayOrder: 3, formulaVersion: '1.0-cpcb-naqi' },
  { slug: 'bmi', title: 'BMI Calculator', shortTitle: 'BMI', description: 'Check your Body Mass Index with WHO & Indian (South Asian) guidelines.', displayOrder: 4, formulaVersion: '1.0-who-icmr' },
  { slug: 'prediabetes-risk', title: 'Prediabetes Risk Calculator', shortTitle: 'Prediabetes Risk', description: 'Screen your diabetes risk factors using the validated Indian Diabetes Risk Score.', displayOrder: 5, formulaVersion: '1.0-idrs-mohan' },
  { slug: 'vitamin-d', title: 'Vitamin D Risk Assessment', shortTitle: 'Vitamin D Risk', description: 'Identify common lifestyle risk factors associated with low Vitamin D levels.', displayOrder: 6, formulaVersion: '1.0-edu-checklist' },
  { slug: 'fever-symptoms', title: 'Fever Symptom Assessment', shortTitle: 'Fever Symptoms', description: 'Check temperature readings and recognize urgent warning signs safely.', displayOrder: 7, formulaVersion: '1.0-triage-edu' },
];

// -------- Integration Health Monitoring --------
superAdminCmsAndHealthRouter.get('/integration-health', async (req, res, next) => {
  try {
    const mongoReady = mongoose.connection.readyState === 1;
    const bhashConfigured = Boolean(env.BHASH_USERNAME && env.BHASH_PASSWORD && env.BHASH_SENDER_ID);
    const cloudinaryReady = isCloudinaryConfigured();
    const aqiReady = isAqiConfigured();

    sendSuccess(req, res, {
      checkedAt: new Date().toISOString(),
      services: [
        {
          id: 'mongodb',
          name: 'MongoDB Atlas',
          status: mongoReady ? 'OPERATIONAL' : 'NOT_OPERATIONAL',
          configured: Boolean(env.MONGO_URI),
          detail: mongoReady ? 'Active connection pool healthy.' : `Connection state: ${mongoose.connection.readyState}`,
        },
        {
          id: 'cloudinary',
          name: 'Cloudinary Media Storage',
          status: cloudinaryReady ? 'CONFIGURED_NEEDS_PERMISSION' : 'NOT_CONFIGURED',
          configured: cloudinaryReady,
          detail: cloudinaryReady
            ? 'Credentials loaded. Ensure Upload/Delete permissions are granted to the API key in Cloudinary Console.'
            : 'CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET missing.',
        },
        {
          id: 'bhash-sms',
          name: 'BHASH SMS & DLT Gateway',
          status: bhashConfigured ? (env.SMS_ENABLED ? 'CONFIGURED' : 'DISABLED') : 'NOT_CONFIGURED',
          configured: bhashConfigured,
          detail: bhashConfigured
            ? `Sender ID ${env.BHASH_SENDER_ID || 'PATHLI'} • SMS_ENABLED=${String(env.SMS_ENABLED)}. No live SMS sent by diagnostic.`
            : 'Missing BHASH credentials in environment.',
        },
        {
          id: 'aqi-provider',
          name: 'Air Quality (AQI) Provider',
          status: aqiReady ? 'CONFIGURED' : 'NOT_CONFIGURED',
          configured: aqiReady,
          detail: aqiReady
            ? `Provider: ${process.env.AQI_PROVIDER || 'waqi'}. Live readings cached.`
            : 'Set AQI_API_KEY in backend env to enable live city AQI lookups.',
        },
      ],
    });
  } catch (err) {
    next(err);
  }
});

// -------- Careers CMS --------
superAdminCmsAndHealthRouter.get('/careers/overview', async (req, res, next) => {
  try {
    const [totalJobs, publishedJobs, draftJobs, closedJobs, totalApps, shortlistedApps, talentPool] =
      await Promise.all([
        JobOpeningModel.countDocuments(),
        JobOpeningModel.countDocuments({ isActive: true, $or: [{ status: 'PUBLISHED' }, { status: { $exists: false } }] }),
        JobOpeningModel.countDocuments({ status: 'DRAFT' }),
        JobOpeningModel.countDocuments({ status: 'CLOSED' }),
        JobApplicationModel.countDocuments(),
        JobApplicationModel.countDocuments({ status: 'SHORTLISTED' }),
        JobApplicationModel.countDocuments({ isGeneralProfile: true }),
      ]);
    sendSuccess(req, res, {
      totalJobs,
      publishedJobs,
      draftJobs,
      closedJobs,
      totalApps,
      shortlistedApps,
      talentPool,
    });
  } catch (err) {
    next(err);
  }
});

superAdminCmsAndHealthRouter.get('/careers/jobs', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
    const [items, total] = await Promise.all([
      JobOpeningModel.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      JobOpeningModel.countDocuments(),
    ]);
    sendSuccess(req, res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

const jobSchema = z.object({
  title: z.string().min(2).max(160),
  slug: z.string().min(2).max(160).optional(),
  department: z.string().min(2),
  location: z.string().min(2),
  city: z.string().optional(),
  state: z.string().optional(),
  employmentType: z.string().default('Full-Time'),
  workMode: z.enum(['On-Site', 'Hybrid', 'Remote']).default('On-Site'),
  experienceRange: z.string().default('1–3 Years'),
  description: z.string().min(10),
  overview: z.string().optional(),
  responsibilities: z.array(z.string()).optional(),
  requiredQualifications: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  salaryRange: z.string().optional(),
  showSalary: z.boolean().optional(),
  applicationDeadline: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']).default('DRAFT'),
  isActive: z.boolean().optional(),
});

superAdminCmsAndHealthRouter.post('/careers/jobs', async (req, res, next) => {
  try {
    const body = jobSchema.parse(req.body);
    const slug = (body.slug || body.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + '-' + Date.now().toString(36).slice(-4);
    const created = await JobOpeningModel.create({
      ...body,
      slug,
      applicationDeadline: body.applicationDeadline ? new Date(body.applicationDeadline) : undefined,
      isActive: body.isActive ?? body.status === 'PUBLISHED',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

superAdminCmsAndHealthRouter.patch('/careers/jobs/:id', async (req, res, next) => {
  try {
    const body = jobSchema.partial().parse(req.body);
    const update: Record<string, unknown> = { ...body };
    if (body.applicationDeadline === null) update.applicationDeadline = undefined;
    else if (body.applicationDeadline) update.applicationDeadline = new Date(body.applicationDeadline);
    if (body.status && body.isActive === undefined) {
      update.isActive = body.status === 'PUBLISHED';
    }
    const updated = await JobOpeningModel.findByIdAndUpdate(req.params.id, { $set: update }, { new: true }).lean();
    if (!updated) {
      res.status(404).json({ success: false, message: 'Job opening not found.' });
      return;
    }
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

superAdminCmsAndHealthRouter.get('/careers/applications', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const filter: Record<string, unknown> = status ? { status } : {};
    const [items, total] = await Promise.all([
      JobApplicationModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      JobApplicationModel.countDocuments(filter),
    ]);
    sendSuccess(req, res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (err) {
    next(err);
  }
});

superAdminCmsAndHealthRouter.patch('/careers/applications/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z
          .enum([
            'RECEIVED',
            'UNDER_REVIEW',
            'SHORTLISTED',
            'INTERVIEW_SCHEDULED',
            'SELECTED',
            'REJECTED',
            'WITHDRAWN',
            'CLOSED',
          ])
          .optional(),
        internalNotes: z.string().max(2000).optional(),
      })
      .parse(req.body);
    const updated = await JobApplicationModel.findByIdAndUpdate(req.params.id, { $set: body }, { new: true }).lean();
    if (!updated) {
      res.status(404).json({ success: false, message: 'Application not found.' });
      return;
    }
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

// -------- Health Calculators CMS --------
superAdminCmsAndHealthRouter.get('/health-calculators', async (req, res, next) => {
  try {
    const existing = await HealthCalculatorConfigModel.find().sort({ displayOrder: 1 }).lean();
    if (existing.length === 0) {
      await HealthCalculatorConfigModel.insertMany(DEFAULT_CALCULATORS);
      const seeded = await HealthCalculatorConfigModel.find().sort({ displayOrder: 1 }).lean();
      sendSuccess(req, res, seeded);
      return;
    }
    sendSuccess(req, res, existing);
  } catch (err) {
    next(err);
  }
});

superAdminCmsAndHealthRouter.patch('/health-calculators/:slug', async (req, res, next) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).optional(),
        shortTitle: z.string().min(2).optional(),
        description: z.string().min(5).optional(),
        displayOrder: z.number().int().min(1).max(100).optional(),
        isEnabled: z.boolean().optional(),
        showOnHomepage: z.boolean().optional(),
        status: z.enum(['DRAFT', 'UNDER_REVIEW', 'PUBLISHED', 'DISABLED']).optional(),
        reviewStatus: z.enum(['PENDING_REVIEW', 'CLINICALLY_REVIEWED']).optional(),
      })
      .parse(req.body);

    const updated = await HealthCalculatorConfigModel.findOneAndUpdate(
      { slug: String(req.params.slug).toLowerCase() },
      { $set: body },
      { new: true, upsert: true },
    ).lean();
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});
