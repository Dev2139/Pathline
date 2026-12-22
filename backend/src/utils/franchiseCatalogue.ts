import {PricingRuleModel} from '../models/ControlTower.js';
import { ServiceAreaModel,StateModel } from '../models/Location.js';
import { LaboratoryModel } from '../models/Partner.js';
import { AppError } from '../middleware/errorHandler.js';

export const CENTRAL_FRANCHISE_LAB_NAME = 'Pathline Diagnostics';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getActiveOperationalStates(): Promise<string[]> {
  const states = await StateModel.find({ operationalStatus: 'ACTIVE' })
    .select('name')
    .lean();
  return states.map((s) => s.name.trim()).filter(Boolean);
}

export async function buildActiveStateRegexList(): Promise<RegExp[]> {
  const names = await getActiveOperationalStates();
  return names.map((n) => new RegExp(`^${escapeRegex(n)}$`, 'i'));
}

export async function isStateOperational(stateName?: string | null): Promise<boolean> {
  const trimmed = stateName?.trim();
  if (!trimmed) return false;
  const exists = await StateModel.exists({
    name: new RegExp(`^${escapeRegex(trimmed)}$`, 'i'),
    operationalStatus: 'ACTIVE',
  });
  return Boolean(exists);
}

export async function findEligibleFranchiseLabs(location?: {
  city?: string;
  pincode?: string;
  limit?: number;
  labIds?:readonly unknown[];
}) {
  const activeStateRegexes = await buildActiveStateRegexList();
  if (activeStateRegexes.length === 0) return [];

  const filter: Record<string, unknown> = {
    isActive: true,
    verificationStatus: 'APPROVED',
    businessModel: 'FRANCHISE',
    state: { $in: activeStateRegexes },
  };
  if(location?.labIds?.length)filter._id={$in:location.labIds};
  if (location?.city && location.city.trim().toLowerCase() !== 'all') {
    filter.city = new RegExp(`^${escapeRegex(location.city.trim())}$`, 'i');
  }
  if (location?.pincode?.trim()) {
    if(!await ServiceAreaModel.exists({pincode:location.pincode.trim(),state:{$in:activeStateRegexes},isActive:true,isServiceable:{$ne:false}}))return [];
    filter.pincodes = location.pincode.trim();
  }

  return LaboratoryModel.find(filter)
    .sort({ rating: -1, createdAt: -1 })
    .limit(location?.limit ?? 25)
    .lean();
}

export function assertCentralCatalogueWriteBlocked(): never {
  throw new AppError(
    'Diagnostic tests, packages, and prices are centrally controlled by PATHLINE. Individual franchises cannot modify or override the central catalogue.',
    403,
    'CENTRAL_CATALOGUE_LOCKED',
  );
}

/** A mapped slab replaces the legacy listing fee once per home visit. */
export async function mappedHomeFee(pin?:string) {
 if(!pin)return undefined
 const rule=await PricingRuleModel.findOne({ruleType:'HOME_COLLECTION',isActive:true,servicePincodes:pin}).select('collectionChargePaise').lean()
 return rule?.collectionChargePaise
}
