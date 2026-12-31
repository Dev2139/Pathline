import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import {
  OfficeLocationModel,
  ContactEnquiryModel,
  JobOpeningModel,
  JobApplicationModel,
} from '../../models/Website.js';
import { HealthCalculatorConfigModel } from '../../models/HealthCalculator.js';
import { lookupLiveAqi } from '../../services/aqiService.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { UserModel } from '../../models/User.js';
import { PlatformSettingModel } from '../../models/Governance.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { sendSuccess } from '../../utils/response.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';

export const websiteRouter: RouterType = Router();

async function ensureDefaultOffices() {
  const count = await OfficeLocationModel.countDocuments();
  if (count > 0) return;

  await OfficeLocationModel.insertMany([
    {
      name: 'Pathline Diagnostics – Registered Office',
      slug: 'pathline-registered-office-haldwani',
      locationType: 'REGISTERED_OFFICE',
      addressLine1:
        'RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.',
      city: 'Haldwani',
      state: 'Uttarakhand',
      postalCode: '263139',
      country: 'India',
      directionsUrl:
        'https://www.google.com/maps/search/?api=1&query=RU-1459%2F2+Doon+Tent+House+Near+Dr+Sushila+Tiwari+Hospital+Rampur+Road+Haldwani+Nainital+Uttarakhand',
      isPublic: true,
      showInFooter: true,
      displayOrder: 1,
    },
    {
      name: 'Pathline Diagnostics – Corporate Office',
      slug: 'pathline-corporate-office-new-delhi',
      locationType: 'CORPORATE_OFFICE',
      addressLine1: 'RZ-B3/255, Shiv Main Market, Vijay Enclave',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110045',
      country: 'India',
      directionsUrl:
        'https://www.google.com/maps/search/?api=1&query=RZ-B3+255+Shiv+Main+Market+Vijay+Enclave+New+Delhi+110045',
      isPublic: true,
      showInFooter: true,
      displayOrder: 2,
    },
  ]);
}

websiteRouter.get('/locations', async (req, res, next) => {
  try {
    await ensureDefaultOffices();
    const activeStates = await buildActiveStateRegexList();
    const [offices, labs] = await Promise.all([
      OfficeLocationModel.find({ isPublic: true }).sort({ displayOrder: 1 }).lean(),
      LaboratoryModel.find({
        verificationStatus: 'APPROVED',
        isActive: true,
        businessModel: 'FRANCHISE',
        state: { $in: activeStates },
      })
        .select('name slug state city branchArea pincodes businessModel')
        .lean(),
    ]);

    const labLocations = labs.map((lab) => ({
      _id: String(lab._id),
      name: lab.name,
      slug: lab.slug,
      locationType: lab.businessModel === 'FRANCHISE' ? 'FRANCHISE_LAB' : 'PARTNER_LAB',
      addressLine1: lab.branchArea,
      city: lab.city,
      state: lab.state,
      postalCode: lab.pincodes?.[0] ?? '',
      country: 'India',
      directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${lab.name} ${lab.branchArea} ${lab.city} ${lab.state}`,
      )}`,
      bookable: true,
    }));

    const officeLocations = offices.map((o) =>
      o.locationType === 'REGISTERED_OFFICE'
        ? {
            ...o,
            _id: String(o._id),
            addressLine1:
              'RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.',
            directionsUrl:
              'https://www.google.com/maps/search/?api=1&query=RU-1459%2F2+Doon+Tent+House+Near+Dr+Sushila+Tiwari+Hospital+Rampur+Road+Haldwani+Nainital+Uttarakhand',
            bookable: false,
          }
        : {
            ...o,
            _id: String(o._id),
            bookable: false,
          },
    );

    sendSuccess(req, res, [...officeLocations, ...labLocations]);
  } catch (err) {
    next(err);
  }
});

function escapeRx(v: string): string {
  return v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function resolveRegionalAdminForLocation(city?: string, state?: string) {
  const cleanState = (state ?? '').trim();
  const cleanCity = (city ?? '').trim();

  let inferredState = cleanState;
  if (!inferredState && cleanCity) {
    const lab = await LaboratoryModel.findOne({
      city: new RegExp(`^${escapeRx(cleanCity)}$`, 'i'),
      isActive: true,
    })
      .select('state')
      .lean();
    if (lab?.state) inferredState = lab.state;
  }

  let admin = null;
  if (cleanCity) {
    admin = await UserModel.findOne({
      portalScope: 'admin',
      status: 'ACTIVE',
      assignedCities: new RegExp(`^${escapeRx(cleanCity)}$`, 'i'),
    })
      .select('_id fullName email phone assignedStates assignedCities')
      .lean();
  }
  if (!admin && inferredState) {
    admin = await UserModel.findOne({
      portalScope: 'admin',
      status: 'ACTIVE',
      assignedStates: new RegExp(`^${escapeRx(inferredState)}$`, 'i'),
    })
      .select('_id fullName email phone assignedStates assignedCities')
      .lean();
  }

  return { admin, state: inferredState };
}

async function getFallbackSupportSettings() {
  const settings = await PlatformSettingModel.find({
    key: {
      $in: ['support_phone', 'support_whatsapp', 'support_email', 'grievance_email'],
    },
  }).lean();
  const map = new Map(settings.map((s) => [s.key, String(s.value ?? '')]));
  return {
    supportPhone: map.get('support_phone') || '+91-8755245919',
    whatsappNumber: map.get('support_whatsapp') || '918755245919',
    supportEmail: map.get('support_email') || 'support@pathline.in',
    grievanceEmail: map.get('grievance_email') || 'GREVIENCE@PATHLINE.IN',
  };
}

websiteRouter.get('/support-contact', async (req, res, next) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const fallback = await getFallbackSupportSettings();

    if (!city && !state) {
      return sendSuccess(req, res, {
        scope: 'GLOBAL',
        phone: fallback.supportPhone || '+91-8755245919',
        whatsapp: fallback.whatsappNumber || '918755245919',
        supportEmail: fallback.supportEmail || 'support@pathline.in',
        csEmail: fallback.supportEmail || 'CS@PATHLINE.IN',
        grievanceEmail: fallback.grievanceEmail || 'GREVIENCE@PATHLINE.IN',
        regionName: 'All India (Head Office)',
      });
    }

    const { admin, state: resolvedState } = await resolveRegionalAdminForLocation(city, state);
    if (admin) {
      const phone = admin.phone
        ? admin.phone.startsWith('+')
          ? admin.phone
          : `+91-${admin.phone.replace(/\D/g, '').slice(-10)}`
        : fallback.supportPhone || '+91-8755245919';
      const digits = phone.replace(/\D/g, '');
      const whatsapp = digits.startsWith('91') ? digits : `91${digits.slice(-10)}`;
      const email = admin.email || fallback.supportEmail || 'support@pathline.in';
      return sendSuccess(req, res, {
        scope: 'REGIONAL',
        adminId: String(admin._id),
        adminName: admin.fullName,
        phone,
        whatsapp,
        supportEmail: email,
        csEmail: email,
        grievanceEmail: email,
        regionName: resolvedState || city,
      });
    }

    sendSuccess(req, res, {
      scope: 'GLOBAL',
      phone: fallback.supportPhone || '+91-8755245919',
      whatsapp: fallback.whatsappNumber || '918755245919',
      supportEmail: fallback.supportEmail || 'support@pathline.in',
      csEmail: fallback.supportEmail || 'CS@PATHLINE.IN',
      grievanceEmail: fallback.grievanceEmail || 'GREVIENCE@PATHLINE.IN',
      regionName: resolvedState || city || 'All India (Head Office)',
    });
  } catch (err) {
    next(err);
  }
});

websiteRouter.post('/contact', async (req, res, next) => {
  try {
    const body = z
      .object({
        fullName: z.string().min(2),
        email: z.string().email(),
        mobile: z.string().min(8),
        city: z.string().optional().default(''),
        state: z.string().optional().default(''),
        enquiryType: z.string().min(2),
        subject: z.string().min(2),
        message: z.string().min(5),
      })
      .parse(req.body);

    const { admin, state: resolvedState } = await resolveRegionalAdminForLocation(
      body.city,
      body.state,
    );

    const referenceNumber = `ENQ-${Date.now().toString().slice(-6)}`;
    const created = await ContactEnquiryModel.create({
      ...body,
      state: resolvedState || body.state || '',
      assignedAdminId: admin?._id ?? null,
      referenceNumber,
      status: 'NEW',
    });

    // Notify ONLY the matched regional admin (or super-admin if none matches)
    if (admin) {
      await dispatchNotification({
        recipientUserId: admin._id,
        recipientPortalScope: 'admin',
        type: 'NEW_CONTACT_ENQUIRY',
        title: `New Contact Enquiry (${referenceNumber})`,
        message: `${body.fullName} (${body.city || resolvedState || 'Region'}) — ${body.subject}`,
        entityType: 'ContactEnquiry',
        entityId: String(created._id),
      }).catch(() => undefined);
    } else {
      const superAdmins = await UserModel.find({
        portalScope: 'super-admin',
        status: 'ACTIVE',
      })
        .select('_id')
        .lean();
      await Promise.allSettled(
        superAdmins.map((sa) =>
          dispatchNotification({
            recipientUserId: sa._id,
            recipientPortalScope: 'super-admin',
            type: 'NEW_CONTACT_ENQUIRY',
            title: `New Contact Enquiry (${referenceNumber})`,
            message: `${body.fullName} (${body.city || 'No region'}) — ${body.subject}`,
            entityType: 'ContactEnquiry',
            entityId: String(created._id),
          }),
        ),
      );
    }

    sendSuccess(
      req,
      res,
      {
        referenceNumber: created.referenceNumber,
        status: created.status,
        routedTo: admin ? 'REGIONAL_ADMIN' : 'SUPER_ADMIN',
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

websiteRouter.get('/aqi', async (req, res, next) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
    const lon = req.query.lon !== undefined ? Number(req.query.lon) : undefined;
    const data = await lookupLiveAqi({
      city,
      lat: Number.isFinite(lat) ? lat : undefined,
      lon: Number.isFinite(lon) ? lon : undefined,
    });
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    sendSuccess(req, res, data);
  } catch (err) {
    next(err);
  }
});

websiteRouter.get('/health-calculators', async (req, res, next) => {
  try {
    const configs = await HealthCalculatorConfigModel.find({ isEnabled: true, status: 'PUBLISHED' })
      .sort({ displayOrder: 1 })
      .select('-__v')
      .lean();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    sendSuccess(req, res, configs);
  } catch (err) {
    next(err);
  }
});

websiteRouter.get('/careers', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '10'), 10) || 10));
    const search = String(req.query.search || '').trim();
    const department = String(req.query.department || '').trim();
    const state = String(req.query.state || '').trim();
    const city = String(req.query.city || '').trim();
    const employmentType = String(req.query.employmentType || '').trim();
    const workMode = String(req.query.workMode || '').trim();
    const experience = String(req.query.experience || '').trim();

    const now = new Date();
    const baseFilter: Record<string, unknown> = {
      isActive: true,
      $and: [
        { $or: [{ status: 'PUBLISHED' }, { status: { $exists: false } }] },
        {
          $or: [
            { applicationDeadline: { $exists: false } },
            { applicationDeadline: null },
            { applicationDeadline: { $gte: now } },
          ],
        },
      ],
    };

    const filter: Record<string, unknown> = { ...baseFilter };
    if (department) filter.department = department;
    if (state) filter.state = new RegExp(`^${state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (city) filter.city = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (employmentType) filter.employmentType = employmentType;
    if (workMode) filter.workMode = workMode;
    if (experience) filter.experienceRange = new RegExp(experience.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (search) {
      const safe = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      (filter.$and as Record<string, unknown>[]).push({
        $or: [{ title: safe }, { department: safe }, { location: safe }, { description: safe }],
      });
    }

    const [items, total, deptAgg] = await Promise.all([
      JobOpeningModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      JobOpeningModel.countDocuments(filter),
      JobOpeningModel.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
    ]);

    const departmentCounts: Record<string, number> = {};
    for (const row of deptAgg as { _id: string; count: number }[]) {
      if (row._id) departmentCounts[row._id] = row.count;
    }

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    sendSuccess(req, res, {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      departmentCounts,
    });
  } catch (err) {
    next(err);
  }
});

websiteRouter.get('/careers/jobs/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const now = new Date();
    const job = await JobOpeningModel.findOne({
      slug,
      isActive: true,
      $and: [
        { $or: [{ status: 'PUBLISHED' }, { status: { $exists: false } }] },
        {
          $or: [
            { applicationDeadline: { $exists: false } },
            { applicationDeadline: null },
            { applicationDeadline: { $gte: now } },
          ],
        },
      ],
    })
      .select('-__v')
      .lean();

    if (!job) {
      res.status(404).json({ success: false, message: 'Job opening not found or no longer active.' });
      return;
    }

    const related = await JobOpeningModel.find({
      _id: { $ne: job._id },
      department: job.department,
      isActive: true,
    })
      .sort({ createdAt: -1 })
      .limit(3)
      .select('title slug department location employmentType workMode experienceRange')
      .lean();

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    sendSuccess(req, res, { job, related });
  } catch (err) {
    next(err);
  }
});

websiteRouter.post('/careers/apply', async (req, res, next) => {
  try {
    const body = z
      .object({
        jobSlug: z.string().optional(),
        jobTitle: z.string().min(2),
        isGeneralProfile: z.boolean().optional(),
        preferredDepartment: z.string().optional(),
        preferredLocation: z.string().optional(),
        fullName: z.string().min(2).max(120),
        email: z.string().email(),
        mobile: z.string().min(8).max(20),
        currentCity: z.string().min(2).max(80),
        state: z.string().optional(),
        qualification: z.string().min(2).max(120),
        experience: z.string().min(1).max(80),
        currentOrganization: z.string().max(120).optional(),
        expectedSalary: z.string().max(60).optional(),
        noticePeriod: z.string().max(60).optional(),
        linkedinUrl: z.string().max(240).optional(),
        resumeFileName: z.string().max(180).optional(),
        coverLetter: z.string().max(2000).optional(),
        consentToPrivacy: z.boolean().refine((v) => v === true, {
          message: 'Please accept the recruitment privacy notice to submit.',
        }).optional(),
      })
      .parse(req.body);

    const referenceNumber = `APP-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const created = await JobApplicationModel.create({
      ...body,
      consentToPrivacy: body.consentToPrivacy ?? true,
      referenceNumber,
      status: 'RECEIVED',
    });

    sendSuccess(
      req,
      res,
      { referenceNumber: created.referenceNumber, status: created.status },
      201,
    );
  } catch (err) {
    next(err);
  }
});
