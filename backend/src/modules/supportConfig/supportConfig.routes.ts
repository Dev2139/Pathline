import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import { SupportConfigModel } from '../../models/SupportConfig.js';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { authenticatePortal, recordAuditLog } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';

export const supportConfigRouter: RouterType = Router();

const phoneSchema = z.object({
  label: z.string().trim().min(1).max(80),
  countryCode: z.string().trim().default('+91'),
  number: z.string().trim().min(8).max(16),
  department: z.string().trim().default('Customer Support'),
  hours: z.string().trim().default('9:00 AM – 8:00 PM'),
  priority: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
  isPrimary: z.boolean().default(false),
});

const whatsappSchema = z.object({
  label: z.string().trim().min(1).max(80),
  countryCode: z.string().trim().default('+91'),
  number: z.string().trim().min(8).max(16),
  welcomeMessage: z.string().trim().max(400).default('Hello Pathline Support, I need assistance.'),
  customerMessage: z.string().trim().max(400).default('Hello, I have a question about booking a diagnostic test.'),
  agentMessage: z.string().trim().max(400).default('Hello, I am a collection partner requesting support.'),
  hours: z.string().trim().default('9:00 AM – 8:00 PM'),
  priority: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
  isPrimary: z.boolean().default(false),
});

const emailSchema = z.object({
  label: z.string().trim().min(1).max(80),
  email: z.string().trim().email(),
  department: z.string().trim().default('Customer Support'),
  priority: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
  isPrimary: z.boolean().default(false),
});

const configSchema = z.object({
  name: z.string().trim().min(2).max(120),
  scopeType: z.enum(['GLOBAL', 'STATE', 'DISTRICT', 'CITY', 'PINCODE']),
  scopeValues: z.array(z.string().trim()).default([]),
  priority: z.number().int().min(0).max(1000).default(10),
  status: z.enum(['DRAFT', 'PUBLISHED', 'INACTIVE']).default('PUBLISHED'),
  phones: z.array(phoneSchema).default([]),
  whatsapps: z.array(whatsappSchema).default([]),
  emails: z.array(emailSchema).default([]),
  schedule: z
    .object({
      workingDays: z.string().default('Monday – Sunday'),
      openTime: z.string().default('08:00'),
      closeTime: z.string().default('21:00'),
      timezone: z.string().default('Asia/Kolkata'),
      availableMessage: z.string().default('Our support desk is available to help.'),
      afterHoursMessage: z.string().default('Leave a callback request and we will reach out during support hours.'),
    })
    .optional(),
  features: z
    .object({
      enableFloatingWidget: z.boolean().default(true),
      enableWhatsapp: z.boolean().default(true),
      enablePhone: z.boolean().default(true),
      enableEmail: z.boolean().default(true),
      enableCallback: z.boolean().default(true),
    })
    .optional(),
});

// Public Territory Resolver: PINCODE -> CITY -> DISTRICT -> STATE -> GLOBAL
supportConfigRouter.get('/resolve', async (req, res, next) => {
  try {
    const pincode = typeof req.query.pincode === 'string' ? req.query.pincode.trim() : '';
    let city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    let district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
    let state = typeof req.query.state === 'string' ? req.query.state.trim() : '';

    if (pincode && /^\d{6}$/.test(pincode)) {
      const area = await ServiceAreaModel.findOne({ pincode }).lean();
      if (area) {
        if (!city) city = area.cityName || '';
        if (!district) district = area.district || '';
        if (!state) state = area.state || '';
        if ((!city || !state) && area.cityId) {
          const cityDoc = await CityModel.findById(area.cityId).lean();
          if (cityDoc) {
            city = city || cityDoc.name;
            district = district || cityDoc.district || '';
            state = state || cityDoc.state;
          }
        }
      }
    }

    const published = await SupportConfigModel.find({ status: 'PUBLISHED' })
      .sort({ priority: -1, updatedAt: -1 })
      .lean();

    const matchValue = (vals: string[], target: string) =>
      Boolean(target && vals.some((v) => v.toLowerCase() === target.toLowerCase()));

    let matched =
      (pincode && published.find((c) => c.scopeType === 'PINCODE' && matchValue(c.scopeValues, pincode))) ||
      (city && published.find((c) => c.scopeType === 'CITY' && matchValue(c.scopeValues, city))) ||
      (district && published.find((c) => c.scopeType === 'DISTRICT' && matchValue(c.scopeValues, district))) ||
      (state && published.find((c) => c.scopeType === 'STATE' && matchValue(c.scopeValues, state))) ||
      published.find((c) => c.scopeType === 'GLOBAL') ||
      null;

    const isFallback = Boolean(
      matched &&
        ((pincode && matched.scopeType !== 'PINCODE') || (!pincode && matched.scopeType === 'GLOBAL')),
    );

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    sendSuccess(req, res, {
      location: { pincode, city, district, state },
      matchedScope: matched?.scopeType || 'DEFAULT',
      isFallback,
      config: matched
        ? {
            id: String(matched._id),
            name: matched.name,
            scopeType: matched.scopeType,
            phones: (matched.phones ?? []).filter((p) => p.isActive).sort((a, b) => b.priority - a.priority),
            whatsapps: (matched.whatsapps ?? []).filter((w) => w.isActive).sort((a, b) => b.priority - a.priority),
            emails: (matched.emails ?? []).filter((e) => e.isActive).sort((a, b) => b.priority - a.priority),
            schedule: matched.schedule,
            features: matched.features,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

// Admin & Super Admin CRUD
supportConfigRouter.use('/admin', authenticatePortal(['admin', 'super-admin']));

supportConfigRouter.get('/admin', async (req, res, next) => {
  try {
    const authUser = req.principal!;
    const isSuper = authUser.portalScope === 'super-admin';
    const filter: Record<string, unknown> = {};
    if (!isSuper) {
      const states = authUser.assignedStates ?? [];
      filter.$or = [
        { scopeType: 'GLOBAL' },
        { scopeType: 'STATE', scopeValues: { $in: states.map((s) => new RegExp(`^${s}$`, 'i')) } },
        { createdBy: String(authUser.userId) },
      ];
    }
    const items = await SupportConfigModel.find(filter)
      .sort({ priority: -1, updatedAt: -1 })
      .lean();
    sendSuccess(req, res, items);
  } catch (err) {
    next(err);
  }
});

supportConfigRouter.post('/admin', async (req, res, next) => {
  try {
    const authUser = req.principal!;
    const body = configSchema.parse(req.body);
    const isSuper = authUser.portalScope === 'super-admin';
    if (body.scopeType === 'GLOBAL' && !isSuper) {
      throw new AppError('Only Super Admins can create GLOBAL support configurations.', 403, 'FORBIDDEN_SCOPE');
    }
    const created = await SupportConfigModel.create({
      ...body,
      createdBy: String(authUser.userId),
      updatedBy: String(authUser.userId),
      publishedAt: body.status === 'PUBLISHED' ? new Date() : undefined,
    });
    await recordAuditLog(req, {
      action: 'SUPPORT_CONFIG_CREATED',
      resourceType: 'SupportConfig',
      resourceId: String(created._id),
      summary: `Created support config "${created.name}" (${created.scopeType})`,
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

supportConfigRouter.patch('/admin/:id', async (req, res, next) => {
  try {
    const authUser = req.principal!;
    const body = configSchema.partial().parse(req.body);
    const existing = await SupportConfigModel.findById(req.params.id);
    if (!existing) throw new AppError('Support configuration not found.', 404, 'NOT_FOUND');
    const isSuper = authUser.portalScope === 'super-admin';
    if ((existing.scopeType === 'GLOBAL' || body.scopeType === 'GLOBAL') && !isSuper) {
      throw new AppError('Only Super Admins can modify GLOBAL support configurations.', 403, 'FORBIDDEN_SCOPE');
    }
    Object.assign(existing, {
      ...body,
      updatedBy: String(authUser.userId),
      ...(body.status === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
    });
    await existing.save();
    await recordAuditLog(req, {
      action: 'SUPPORT_CONFIG_UPDATED',
      resourceType: 'SupportConfig',
      resourceId: String(existing._id),
      summary: `Updated support config "${existing.name}" (${existing.scopeType})`,
    });
    sendSuccess(req, res, existing);
  } catch (err) {
    next(err);
  }
});

supportConfigRouter.delete('/admin/:id', async (req, res, next) => {
  try {
    const authUser = req.principal!;
    const existing = await SupportConfigModel.findById(req.params.id);
    if (!existing) throw new AppError('Support configuration not found.', 404, 'NOT_FOUND');
    if (existing.scopeType === 'GLOBAL' && authUser.portalScope !== 'super-admin') {
      throw new AppError('Only Super Admins can delete GLOBAL support configurations.', 403, 'FORBIDDEN_SCOPE');
    }
    await existing.deleteOne();
    await recordAuditLog(req, {
      action: 'SUPPORT_CONFIG_DELETED',
      resourceType: 'SupportConfig',
      resourceId: String(existing._id),
      summary: `Deleted support config "${existing.name}"`,
    });
    sendSuccess(req, res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
