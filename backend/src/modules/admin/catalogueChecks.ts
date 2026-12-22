import { LaboratoryModel } from '../../models/Partner.js';
import { ServiceAreaModel } from '../../models/Location.js';
import { HealthCategoryModel } from '../../models/Catalogue.js';
import { buildActiveStateRegexList, isStateOperational } from '../../utils/franchiseCatalogue.js';
import { AppError } from '../../middleware/errorHandler.js';

export async function validateBranch(state: string, city: string, primary: string, pins: string[]) {
  if (!(await isStateOperational(state)))
    throw new AppError('Select an active state', 400, 'INVALID_STATE');
  const areas = await ServiceAreaModel.find({
    state,
    pincode: { $in: pins },
    isActive: true,
    isServiceable: { $ne: false },
  })
    .select('pincode cityName')
    .lean();
  if (
    !areas.some((a) => a.pincode === primary && a.cityName === city) ||
    pins.some((pin) => !areas.some((a) => a.pincode === pin))
  )
    throw new AppError(
      'Verify primary PIN, city and all assigned PINs against active locations',
      400,
      'INVALID_COVERAGE',
    );
}
type Scope = { performingLaboratoryIds?: readonly unknown[]; coveredPincodes?: string[] };
export async function network() {
  const state = { $in: await buildActiveStateRegexList() };
  const [labs, areas] = await Promise.all([
    LaboratoryModel.find({
      state,
      businessModel: 'FRANCHISE',
      isActive: true,
      verificationStatus: 'APPROVED',
    })
      .select('_id pincodes')
      .lean(),
    ServiceAreaModel.find({ state, isActive: true, isServiceable: { $ne: false } }).distinct(
      'pincode',
    ),
  ]);
  const active = new Set(areas);
  return (item: Scope) => {
    const ids = item.performingLaboratoryIds?.map(String);
    const selected = labs.filter((l) => !ids?.length || ids.includes(String(l._id)));
    const covered = new Set(
      selected
        .flatMap((l) => l.pincodes ?? [])
        .filter(
          (pin) =>
            active.has(pin) &&
            (!item.coveredPincodes?.length || item.coveredPincodes.includes(pin)),
        ),
    );
    return { eligibleFranchiseCount: selected.length, inheritedPinCount: covered.size };
  };
}
export async function validateListing(item: Scope & { categorySlug: string; isActive?: boolean }) {
  if (!(await HealthCategoryModel.exists({ slug: item.categorySlug, isActive: true })))
    throw new AppError('Select an active medical category', 400, 'INVALID_CATEGORY');
  const coverage = (await network())(item);
  if (
    (item.isActive !== false && !coverage.inheritedPinCount) ||
    (item.performingLaboratoryIds?.length &&
      item.performingLaboratoryIds.length !== coverage.eligibleFranchiseCount) ||
    (item.coveredPincodes?.length && item.coveredPincodes.length !== coverage.inheritedPinCount)
  )
    throw new AppError(
      'Select active franchises and eligible PINs or restore inherited coverage',
      400,
      'INVALID_COVERAGE',
    );
}
