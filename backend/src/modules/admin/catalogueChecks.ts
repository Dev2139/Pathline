import { LaboratoryModel } from '../../models/Partner.js';
import { ServiceAreaModel } from '../../models/Location.js';
import { HealthCategoryModel } from '../../models/Catalogue.js';
import { isStateOperational } from '../../utils/franchiseCatalogue.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { Request } from 'express';
import { StateModel } from '../../models/Location.js';
import { UserModel } from '../../models/User.js';
import {
  TestModel,
  HealthPackageModel,
  publicCatalogueFilter,
  ClinicalParameterModel,
} from '../../models/Catalogue.js';
import {
  componentIds,
  loadComponents,
  supportsListing,
  type ListingScope,
} from '../../utils/listingCoverage.js';

const PIN_REGEX = /^[1-9]\d{5}$/;

export async function validateBranch(state: string, city: string, primary: string, pins: string[]) {
  if (!(await isStateOperational(state)))
    throw new AppError('Select an active state', 400, 'INVALID_STATE');
  const trimmedCity = city.trim();
  const normalizedState = normalized(state);
  const allPins = Array.from(new Set([primary, ...pins].map((p) => p.trim()).filter(Boolean)));
  if (!trimmedCity || !PIN_REGEX.test(primary.trim()) || allPins.some((p) => !PIN_REGEX.test(p))) {
    throw new AppError(
      'Enter a valid city and 6-digit primary and assigned PIN codes.',
      400,
      'INVALID_COVERAGE',
    );
  }
  const areas = await ServiceAreaModel.find({
    pincode: { $in: allPins },
    isActive: { $ne: false },
    isServiceable: { $ne: false },
  })
    .select('pincode state cityName')
    .lean();
  for (const pin of allPins) {
    const matchesWithState = areas.filter(
      (a) => a.pincode === pin && normalized(a.state ?? '').length > 0,
    );
    if (
      matchesWithState.length > 0 &&
      !matchesWithState.some((a) => normalized(a.state ?? '') === normalizedState)
    ) {
      throw new AppError(
        `PIN code ${pin} belongs to a different state (${matchesWithState[0]?.state}).`,
        400,
        'INVALID_COVERAGE',
      );
    }
  }
}

const normalized = (s: string) => s.trim().toLowerCase();
const denied = () =>
  new AppError(
    'Catalogue is outside your assigned state. Contact the platform administrator.',
    403,
    'STATE_SCOPE',
  );
export async function authorizedStates(req: Request) {
  const user = await UserModel.findById(req.principal?.userId)
    .select('assignedStates scopeType role portalScope status')
    .lean();
  if (!user || user.status !== 'ACTIVE') throw denied();
  const global =
    user.portalScope === 'super-admin' ||
    (user.scopeType === 'GLOBAL' && user.role !== 'STATE_ADMIN' && !user.assignedStates?.length);
  const assigned = new Set((user.assignedStates ?? []).map(normalized));
  const states = (await StateModel.find({ operationalStatus: 'ACTIVE' }).select('name code').lean())
    .filter(
      (s) =>
        global || [s.name, s.code, String(s._id)].some((v) => v && assigned.has(normalized(v))),
    )
    .map((s) => s.name);
  if (!global && !states.length) throw denied();
  return { states, global };
}
async function loadNetwork(req: Request) {
  const { states, global } = await authorizedStates(req);
  const state = {
    $in: states.map((s) => new RegExp('^' + s.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '$', 'i')),
  };
  const [branches, zones] = await Promise.all([
    LaboratoryModel.find({
      state,
      isActive: true,
      businessModel: 'FRANCHISE',
      verificationStatus: 'APPROVED',
    })
      .select('name city district state pincodes isActive verificationStatus')
      .sort({ name: 1 })
      .lean(),
    ServiceAreaModel.find({
      state,
      isActive: true,
      isServiceable: { $ne: false },
      pincode: /^\d{6}$/,
    })
      .select('pincode state cityName district locality areaName isActive')
      .lean(),
  ]);
  const canonical = new Map(states.map((s) => [normalized(s), s]));
  const zoneKeys = new Set(zones.map((z) => normalized(z.state!) + '|' + z.pincode));
  const labs = branches.map((l) => ({
    _id: String(l._id),
    name: l.name,
    city: l.city,
    district: l.district,
    state: canonical.get(normalized(l.state))!,
    isActive: l.isActive,
    verificationStatus: l.verificationStatus,
    pincodes: [
      ...new Set(
        (l.pincodes ?? [])
          .map(String)
          .filter((pin) => zoneKeys.has(normalized(l.state) + '|' + pin)),
      ),
    ],
  }));
  const labKeys = new Set(
    labs.flatMap((l) => l.pincodes.map((pin) => normalized(l.state) + '|' + pin)),
  );
  const areas = zones
    .filter((z) => labKeys.has(normalized(z.state!) + '|' + z.pincode))
    .map((z) => ({
      state: canonical.get(normalized(z.state!))!,
      pincode: z.pincode,
      isActive: z.isActive,
      district: z.district,
      cityName: z.cityName ?? '',
      locality: z.locality || z.areaName || '',
    }));
  const labIds = new Set(labs.map((l) => String(l._id))),
    pins = new Set(areas.map((z) => z.pincode));
  function visible(item: ListingScope) {
    if (global) return true;
    if (item.catalogueState) return states.includes(item.catalogueState);
    // Legacy central listings are readable for composition but cannot be reassigned by a regional editor.
    return (
      (item.performingLaboratoryIds ?? []).every((id) => labIds.has(String(id))) &&
      (item.coveredPincodes ?? []).every((pin) => pins.has(pin))
    );
  }
  function writable(item: ListingScope) {
    return (
      visible(item) &&
      (global ||
        !!item.catalogueState ||
        !!item.performingLaboratoryIds?.length ||
        !!item.coveredPincodes?.length)
    );
  }
  function owner(item?: ListingScope) {
    if (item?.catalogueState) return item.catalogueState;
    if (global) return undefined;
    const candidates = states.filter(
      (s) =>
        (item?.performingLaboratoryIds ?? []).every((id) =>
          labs.some((l) => l.state === s && String(l._id) === String(id)),
        ) &&
        (item?.coveredPincodes ?? []).every((pin) =>
          areas.some((z) => z.state === s && z.pincode === pin),
        ),
    );
    if (candidates.length !== 1)
      throw new AppError(
        'Select branches or PINs within one assigned state.',
        400,
        'STATE_REQUIRED',
      );
    return candidates[0];
  }
  async function counters(items: ListingScope[]) {
    const tests = await loadComponents(items);
    for (const [key, test] of tests) if (!visible(test)) tests.delete(key);
    return (item: ListingScope) => {
      const covered = new Set<string>();
      let eligibleFranchiseCount = 0;
      for (const l of labs) {
        let eligible = false;
        for (const pin of l.pincodes)
          if (supportsListing(item, l, pin, tests)) {
            covered.add(pin);
            eligible = true;
          }
        if (eligible) eligibleFranchiseCount++;
      }
      return { eligibleFranchiseCount, inheritedPinCount: covered.size };
    };
  }
  return { states, labs, areas, visible, writable, owner, counters, global };
}
const cache = new WeakMap<Request, ReturnType<typeof loadNetwork>>();
export function network(req: Request): ReturnType<typeof loadNetwork> {
  if (!cache.has(req)) cache.set(req, loadNetwork(req));
  return cache.get(req)!;
}
export async function guardListing(req: Request) {
  const id = String(req.params.id),
    kind = String(req.params.kind).toLowerCase();
  if (!id || id === 'suggest-code') return;
  if (!/^[a-f\d]{24}$/i.test(id)) throw new AppError('Invalid listing ID', 400, 'INVALID_ID');
  const fields =
    'catalogueState performingLaboratoryIds coveredPincodes includedTestIds includedTestNames includedTestsConfig';
  const row =
    kind === 'tests'
      ? await TestModel.findById(id).select(fields).lean()
      : await HealthPackageModel.findById(id).select(fields).lean();
  if (!row) return;
  const scope = await network(req);
  if (!(req.method === 'GET' ? scope.visible(row) : scope.writable(row))) throw denied();
  if (
    (/^\/publish\/?$/i.test(req.path) && req.body?.publicationStatus === 'PUBLISHED') ||
    /^\/duplicate\/?$/i.test(req.path)
  ) {
    if (!(await scope.counters([row]))(row).inheritedPinCount)
      throw new AppError(
        'No common performing branch and PIN for this package',
        400,
        'INVALID_COVERAGE',
      );
  }
}
export async function validateListing(
  req: Request,
  item: ListingScope & { categorySlug: string; categoryId?: unknown; isActive?: boolean },
) {
  const scope = await network(req);
  const catalogueState = scope.owner(item);
  const category = await HealthCategoryModel.findOne({ slug: item.categorySlug, isActive: true })
    .select('_id')
    .lean();
  if (!category || (item.categoryId && String(category._id) !== String(item.categoryId)))
    throw new AppError('Select an active medical category', 400, 'INVALID_CATEGORY');
  const ids = componentIds(item);
  if (ids.length) {
    const tests = await TestModel.find({
      ...publicCatalogueFilter,
      _id: { $in: ids },
      isActive: true,
    })
      .select('catalogueState performingLaboratoryIds coveredPincodes')
      .lean();
    if (tests.length !== ids.length || !tests.every(scope.visible))
      throw new AppError('Select distinct, authorized active tests.', 400, 'INVALID_COMPONENTS');
  }
  const listing = { ...item, catalogueState };
  const coverage = (await scope.counters([listing]))(listing);
  if (
    (item.isActive !== false && !coverage.inheritedPinCount) ||
    (item.performingLaboratoryIds?.length &&
      item.performingLaboratoryIds.length !== coverage.eligibleFranchiseCount) ||
    (item.coveredPincodes?.length && item.coveredPincodes.length !== coverage.inheritedPinCount)
  )
    throw new AppError(
      'Choose eligible branches and PINs supporting every included test.',
      400,
      'INVALID_COVERAGE',
    );
  return { catalogueState, categoryId: category._id };
}
export function packagePrice(selling: number, promo: number) {
  const final = Math.round((selling * (10000 - Math.round(promo * 100))) / 10000);
  if (final < 100)
    throw new AppError('Final customer price must be at least \u20b91.', 400, 'INVALID_PRICE');
  return final;
}

export async function checkParameterIds(rows?: { clinicalParameterId?: string; name: string }[]) {
  const ids = rows?.flatMap((r) => (r.clinicalParameterId ? [r.clinicalParameterId] : [])) ?? [];
  if (!ids.length) return;
  const library = await ClinicalParameterModel.find({ _id: { $in: ids }, isActive: true })
    .select('normalizedName')
    .lean();
  const names = new Map(library.map((p) => [String(p._id), p.normalizedName]));
  if (
    names.size !== ids.length ||
    rows?.some(
      (p) =>
        p.clinicalParameterId &&
        names.get(p.clinicalParameterId) !== normalized(p.name).replace(/\s+/g, ' '),
    )
  )
    throw new AppError(
      'Select distinct active clinical parameters from the library.',
      400,
      'INVALID_PARAMETER',
    );
}
