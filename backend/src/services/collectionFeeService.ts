import { PlatformSettingModel } from '../models/Governance.js';

export const FREE_COLLECTION_THRESHOLD_KEY = 'home_collection_free_threshold_paise';
export const HOME_COLLECTION_FEE_KEY = 'home_collection_fee_paise';

export const DEFAULT_FREE_THRESHOLD_PAISE = 99900; // ₹999
export const DEFAULT_COLLECTION_FEE_PAISE = 20000; // ₹200

export interface HomeCollectionFeePolicy {
  freeThresholdPaise: number;
  feePaise: number;
  updatedAt?: Date | null;
}

let cachedPolicy: { value: HomeCollectionFeePolicy; expiresAt: number } | null = null;
const CACHE_TTL_MS = 20_000;

export async function getHomeCollectionFeePolicy(): Promise<HomeCollectionFeePolicy> {
  const now = Date.now();
  if (cachedPolicy && cachedPolicy.expiresAt > now) {
    return cachedPolicy.value;
  }

  const docs = await PlatformSettingModel.find({
    key: { $in: [FREE_COLLECTION_THRESHOLD_KEY, HOME_COLLECTION_FEE_KEY] },
  }).lean();

  const thresholdDoc = docs.find((d) => d.key === FREE_COLLECTION_THRESHOLD_KEY);
  const feeDoc = docs.find((d) => d.key === HOME_COLLECTION_FEE_KEY);

  const rawThreshold = thresholdDoc ? Number(thresholdDoc.value) : DEFAULT_FREE_THRESHOLD_PAISE;
  const rawFee = feeDoc ? Number(feeDoc.value) : DEFAULT_COLLECTION_FEE_PAISE;

  const value: HomeCollectionFeePolicy = {
    freeThresholdPaise:
      Number.isFinite(rawThreshold) && rawThreshold >= 0
        ? Math.round(rawThreshold)
        : DEFAULT_FREE_THRESHOLD_PAISE,
    feePaise:
      Number.isFinite(rawFee) && rawFee >= 0 ? Math.round(rawFee) : DEFAULT_COLLECTION_FEE_PAISE,
    updatedAt:
      ((thresholdDoc as { updatedAt?: Date } | undefined)?.updatedAt ??
        (feeDoc as { updatedAt?: Date } | undefined)?.updatedAt) ??
      null,
  };

  cachedPolicy = { value, expiresAt: now + CACHE_TTL_MS };
  return value;
}

export async function setHomeCollectionFeePolicy(input: {
  freeThresholdPaise: number;
  feePaise: number;
}): Promise<HomeCollectionFeePolicy> {
  const freeThresholdPaise = Math.max(0, Math.round(input.freeThresholdPaise));
  const feePaise = Math.max(0, Math.round(input.feePaise));

  await Promise.all([
    PlatformSettingModel.findOneAndUpdate(
      { key: FREE_COLLECTION_THRESHOLD_KEY },
      {
        $set: {
          key: FREE_COLLECTION_THRESHOLD_KEY,
          category: 'FINANCE',
          value: String(freeThresholdPaise),
          description: 'Minimum order amount (in paise) for FREE home sample collection.',
        },
      },
      { upsert: true, new: true },
    ),
    PlatformSettingModel.findOneAndUpdate(
      { key: HOME_COLLECTION_FEE_KEY },
      {
        $set: {
          key: HOME_COLLECTION_FEE_KEY,
          category: 'FINANCE',
          value: String(feePaise),
          description: 'Home sample collection charge (in paise) applied when order total is below threshold.',
        },
      },
      { upsert: true, new: true },
    ),
  ]);

  const value: HomeCollectionFeePolicy = {
    freeThresholdPaise,
    feePaise,
    updatedAt: new Date(),
  };
  cachedPolicy = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  return value;
}

/**
 * Compute authoritative home collection charge in paise.
 * If all items are walk-in LAB_VISIT, or order amount >= freeThresholdPaise, fee is 0.
 * Otherwise returns feePaise.
 */
export function computeHomeCollectionFeePaise(
  orderSubtotalPaise: number,
  skipFee: boolean,
  policy: HomeCollectionFeePolicy,
): number {
  if (skipFee) return 0;
  if (orderSubtotalPaise >= policy.freeThresholdPaise) return 0;
  return policy.feePaise;
}
