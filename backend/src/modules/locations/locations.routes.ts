import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import { CityModel, ServiceAreaModel } from '../../models/Location.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { authenticatePortal, recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { buildActiveStateRegexList } from '../../utils/franchiseCatalogue.js';

export const locationsRouter: RouterType = Router();

locationsRouter.get('/cities', async (req, res, next) => {
  try {
    const popularOnly = req.query.popular === 'true';
    const activeStates = await buildActiveStateRegexList();
    if (activeStates.length === 0) {
      sendSuccess(req, res, []);
      return;
    }
    const filter: Record<string, unknown> = { isActive: true, state: { $in: activeStates } };
    if (popularOnly) filter.isPopular = true;
    const cities = await CityModel.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    sendSuccess(req, res, cities);
  } catch (err) {
    next(err);
  }
});

locationsRouter.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      sendSuccess(req, res, []);
      return;
    }
    const activeStates = await buildActiveStateRegexList();
    if (activeStates.length === 0) {
      sendSuccess(req, res, { cities: [], areas: [] });
      return;
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [cities, areas] = await Promise.all([
      CityModel.find({
        isActive: true,
        state: { $in: activeStates },
        $or: [{ name: regex }, { aliases: regex }, { district: regex }, { state: regex }],
      })
        .limit(8)
        .lean(),
      ServiceAreaModel.find({
        isActive: true,
        state: { $in: activeStates },
        $or: [{ locality: regex }, { areaName: regex }, { cityName: regex }, { district: regex }, { pincode: regex }],
      })
        .populate('cityId')
        .limit(10)
        .lean(),
    ]);
    sendSuccess(req, res, { cities, areas });
  } catch (err) {
    next(err);
  }
});

locationsRouter.get('/cities/:cityId/areas', async (req, res, next) => {
  try {
    const activeStates = await buildActiveStateRegexList();
    const areas = await ServiceAreaModel.find({
      cityId: req.params.cityId,
      isActive: true,
      state: { $in: activeStates },
    }).lean();
    sendSuccess(req, res, areas);
  } catch (err) {
    next(err);
  }
});

locationsRouter.get('/serviceability', async (req, res, next) => {
  try {
    const pincode = String(req.query.pincode ?? '').trim();
    const activeStates = await buildActiveStateRegexList();
    const area = await ServiceAreaModel.findOne({
      pincode,
      isActive: { $ne: false },
      state: { $in: activeStates },
    })
      .populate('cityId')
      .lean();
    if (area && (area.homeCollectionAvailable || area.isServiceable)) {
      const resolvedCity =
        area.cityId ||
        (area.citySlug
          ? await CityModel.findOne({ slug: area.citySlug, isActive: true, state: { $in: activeStates } }).lean()
          : null) ||
        (area.cityName ? { name: area.cityName, state: area.state ?? '' } : null);
      const hasFranchise = await LaboratoryModel.exists({
        businessModel: 'FRANCHISE',
        isActive: true,
        verificationStatus: 'APPROVED',
        state: { $in: activeStates },
        pincodes: pincode,
      });
      if (!hasFranchise) {
        sendSuccess(req, res, {
          serviceable: false,
          coveragePending: true,
          pincode,
          locality: area.locality || area.areaName || area.cityName || '',
          city: resolvedCity,
          message:
            'Franchise coverage for this PIN code is pending configuration. You may submit a home collection enquiry.',
        });
        return;
      }
      sendSuccess(req, res, {
        serviceable: true,
        pincode,
        locality: area.locality || area.areaName || area.cityName || '',
        city: resolvedCity,
        message: 'Great! Home sample collection is available in your area.',
      });
      return;
    }
    sendSuccess(req, res, {
      serviceable: false,
      pincode,
      message: "We haven't reached your area yet.",
    });
  } catch (err) {
    next(err);
  }
});

locationsRouter.get('/service-pins', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const stateFilter = String(req.query.state ?? '').trim();
    const activeStates = await buildActiveStateRegexList();

    const [activeCities, serviceAreas, activeLabs] = await Promise.all([
      CityModel.find({ isActive: true, state: { $in: activeStates } })
        .sort({ displayOrder: 1, name: 1 })
        .lean(),
      ServiceAreaModel.find({ isActive: { $ne: false }, state: { $in: activeStates } })
        .sort({ pincode: 1, locality: 1, areaName: 1 })
        .lean(),
      LaboratoryModel.find({
        isActive: true,
        verificationStatus: 'APPROVED',
        businessModel: 'FRANCHISE',
        state: { $in: activeStates },
      })
        .select('name city state branchArea pincodes')
        .lean(),
    ]);

    const coveredPinSet = new Set(
      activeLabs.flatMap((lab) => (Array.isArray(lab.pincodes) ? lab.pincodes.map((p) => String(p).trim()) : [])),
    );

    const cityById = new Map(activeCities.map((c) => [String(c._id), c]));
    const cityBySlug = new Map(activeCities.map((c) => [c.slug.toLowerCase(), c]));
    const statesSet = new Set<string>();
    const seenPincodes = new Set<string>();

    const areaItems = serviceAreas
      .map((area) => {
        if (seenPincodes.has(area.pincode)) return null;
        const cityDoc =
          (area.cityId ? cityById.get(String(area.cityId)) : undefined) ??
          (area.citySlug ? cityBySlug.get(area.citySlug.toLowerCase()) : undefined);

        const cityName = cityDoc?.name ?? area.cityName ?? '';
        const state = cityDoc?.state ?? area.state ?? '';
        const locality = area.locality || area.areaName || cityName || area.pincode;

        if (!cityName || !state) return null;
        if (cityDoc && !cityDoc.isActive) return null;

        seenPincodes.add(area.pincode);
        statesSet.add(state);
        const serviceable =
          (area.homeCollectionAvailable !== false || area.isServiceable === true) &&
          coveredPinSet.has(area.pincode);

        return {
          id: String(area._id),
          pincode: area.pincode,
          locality,
          cityId: cityDoc ? String(cityDoc._id) : '',
          cityName,
          state,
          isActive: area.isActive !== false && serviceable,
          homeCollectionAvailable: serviceable,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Include any additional active laboratory coverage PINs not already present in ServiceAreaModel
    const labItems: typeof areaItems = [];
    for (const lab of activeLabs) {
      if (!Array.isArray(lab.pincodes)) continue;
      for (const rawPin of lab.pincodes) {
        const pin = String(rawPin).trim();
        if (!/^[1-9]\d{5}$/.test(pin) || seenPincodes.has(pin)) continue;
        seenPincodes.add(pin);
        const state = lab.state?.trim() || 'India';
        const cityName = lab.city?.trim() || '';
        statesSet.add(state);
        labItems.push({
          id: `lab-${String(lab._id)}-${pin}`,
          pincode: pin,
          locality: lab.branchArea?.split('(')[0]?.trim() || lab.name,
          cityId: '',
          cityName,
          state,
          isActive: true,
          homeCollectionAvailable: true,
        });
      }
    }

    const allItems = [...areaItems, ...labItems].sort((a, b) =>
      a.state.localeCompare(b.state) || a.pincode.localeCompare(b.pincode),
    );

    const filtered = allItems.filter((item) => {
      if (stateFilter && stateFilter !== 'ALL' && item.state.toLowerCase() !== stateFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        item.pincode.toLowerCase().includes(q) ||
        item.locality.toLowerCase().includes(q) ||
        item.cityName.toLowerCase().includes(q) ||
        item.state.toLowerCase().includes(q)
      );
    });

    sendSuccess(req, res, {
      items: filtered,
      states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
      totalActive: allItems.filter((i) => i.isActive).length,
    });
  } catch (err) {
    next(err);
  }
});

const createCitySchema = z.object({
  name: z.string().min(2),
  state: z.string().min(2),
  aliases: z.array(z.string()).default([]),
  landmarkName: z.string().min(2),
  landmarkIconKey: z.string().min(2),
  isPopular: z.boolean().default(false),
  displayOrder: z.number().int().default(50),
});

locationsRouter.post(
  '/cities',
  authenticatePortal(['super-admin']),
  requirePermission('locations.manage'),
  async (req, res, next) => {
    try {
      const body = createCitySchema.parse(req.body);
      const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const created = await CityModel.create({ ...body, slug, isActive: true });
      await recordAuditLog(req, {
        action: 'CREATE_CITY',
        resourceType: 'City',
        resourceId: String(created._id),
        summary: `Added city ${created.name}, ${created.state}`,
      });
      emitSyncEvent('location:updated', { cityId: String(created._id) });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

const createAreaSchema = z.object({
  cityId: z.string().min(1),
  locality: z.string().min(2),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/),
  homeCollectionAvailable: z.boolean().default(true),
});

locationsRouter.post(
  '/areas',
  authenticatePortal(['super-admin']),
  requirePermission('locations.manage'),
  async (req, res, next) => {
    try {
      const body = createAreaSchema.parse(req.body);
      const created = await ServiceAreaModel.create({ ...body, isActive: true });
      await recordAuditLog(req, {
        action: 'CREATE_SERVICE_AREA',
        resourceType: 'ServiceArea',
        resourceId: String(created._id),
        summary: `Added PIN ${created.pincode} (${created.locality})`,
      });
      sendSuccess(req, res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);
