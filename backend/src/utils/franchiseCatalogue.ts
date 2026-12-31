import { env } from '../config/env.js';
import { isUniversalCatalogEnabled } from '../services/catalogAvailabilityService.js';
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
  if (await isUniversalCatalogEnabled()) return true;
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
  const useUniversalFallback = await isUniversalCatalogEnabled();
  if (activeStateRegexes.length === 0 && !useUniversalFallback) return [];

  const strictMatchesPin = async () => {
    if (activeStateRegexes.length === 0) return [];
    const filter: Record<string, unknown> = {
      isActive: true,
      verificationStatus: 'APPROVED',
      businessModel: 'FRANCHISE',
      state: { $in: activeStateRegexes },
    };
    if (location?.labIds?.length) filter._id = { $in: location.labIds };
    if (location?.city && location.city.trim().toLowerCase() !== 'all') {
      filter.city = new RegExp(`^${escapeRegex(location.city.trim())}$`, 'i');
    }
    if (location?.pincode?.trim()) {
      const zone=await ServiceAreaModel.findOne({pincode:location.pincode.trim(),state:{$in:activeStateRegexes},isActive:true,isServiceable:{$ne:false}}).select('state').lean();
      if(!zone?.state)return [];
      filter.state=new RegExp('^'+escapeRegex(zone.state)+'$','i');
      filter.pincodes = location.pincode.trim();
    }
    return LaboratoryModel.find(filter)
      .sort({ rating: -1, createdAt: -1 })
      .limit(location?.limit ?? 25)
      .lean();
  };

  const strictLabs = await strictMatchesPin();
  if (strictLabs.length > 0 || !useUniversalFallback) {
    return strictLabs;
  }

  // Testing fallback: make active approved franchise labs serve every area/city/pincode
  const fallbackFilter: Record<string, unknown> = {
    isActive: true,
    verificationStatus: 'APPROVED',
    businessModel: 'FRANCHISE',
  };
  if (location?.labIds?.length) {
    const scoped = await LaboratoryModel.find({
      ...fallbackFilter,
      _id: { $in: location.labIds as string[] },
    })
      .sort({ rating: -1, createdAt: -1 })
      .limit(location?.limit ?? 25)
      .lean();
    if (scoped.length > 0) return scoped;
  }
  const anyFranchise = await LaboratoryModel.find(fallbackFilter)
    .sort({ rating: -1, createdAt: -1 })
    .limit(location?.limit ?? 25)
    .lean();
  if (anyFranchise.length > 0) return anyFranchise;

  return LaboratoryModel.find({ isActive: true, verificationStatus: 'APPROVED' })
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
