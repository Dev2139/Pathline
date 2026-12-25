import { BookingModel } from '../models/Operations.js';
import { HealthPackageModel, TestModel } from '../models/Catalogue.js';

export type RecommendationClassification = 'RECOMMENDED' | 'MOST_BOOKED' | 'BEST_CHOICE';

export interface IntelligenceConfig {
  windowDays: 7 | 30 | 90;
  minBookingThreshold: number;
  priorityOrder: RecommendationClassification[];
}

export const DEFAULT_INTELLIGENCE_CONFIG: IntelligenceConfig = {
  windowDays: 30,
  minBookingThreshold: 5,
  priorityOrder: ['RECOMMENDED', 'MOST_BOOKED', 'BEST_CHOICE'],
};

const EXCLUDED_BOOKING_STATUSES = [
  'CANCELLED',
  'COLLECTION_FAILED',
  'RECOLLECTION_REQUIRED',
];

export interface ItemIntelligence {
  id: string;
  itemType: 'PACKAGE' | 'TEST';
  name: string;
  categorySlug: string;
  isAdminRecommended: boolean;
  recommendationExpiry?: string | null;
  bookingCount: number;
  uniqueCustomerCount: number;
  pricePaise: number;
  mrpPaise: number;
  savingsPct: number;
  distinctTestCount: number;
  valuePerTestPaise: number;
  classifications: RecommendationClassification[];
  primaryRibbon: RecommendationClassification | null;
}

function pickPrimary(
  classifications: RecommendationClassification[],
  priority: RecommendationClassification[],
): RecommendationClassification | null {
  for (const tier of priority) {
    if (classifications.includes(tier)) return tier;
  }
  return classifications[0] ?? null;
}

export async function computeCatalogueIntelligence(
  config: Partial<IntelligenceConfig> = {},
): Promise<{
  calculatedAt: string;
  config: IntelligenceConfig;
  packages: ItemIntelligence[];
  tests: ItemIntelligence[];
}> {
  const cfg: IntelligenceConfig = {
    ...DEFAULT_INTELLIGENCE_CONFIG,
    ...config,
  };
  const now = new Date();
  const since = new Date(now.getTime() - cfg.windowDays * 86_400_000);

  const [packages, tests, bookingAgg] = await Promise.all([
    HealthPackageModel.find({ isActive: true }).lean(),
    TestModel.find({ isActive: true }).lean(),
    BookingModel.aggregate<{
      _id: string;
      bookingCount: number;
      customers: string[];
    }>([
      {
        $match: {
          createdAt: { $gte: since },
          status: { $nin: EXCLUDED_BOOKING_STATUSES },
          paymentStatus: { $nin: ['FAILED', 'REFUNDED'] },
        },
      },
      { $unwind: '$testsSummary' },
      {
        $group: {
          _id: { $toLower: '$testsSummary' },
          bookingCount: { $sum: 1 },
          customers: { $addToSet: '$customerId' },
        },
      },
      {
        $project: {
          bookingCount: 1,
          customers: 1,
        },
      },
    ]),
  ]);

  const bookingsByName = new Map<string, { bookingCount: number; uniqueCustomers: number }>();
  for (const row of bookingAgg) {
    bookingsByName.set(row._id, {
      bookingCount: row.bookingCount,
      uniqueCustomers: row.customers.filter(Boolean).length,
    });
  }

  const mappedPackages: ItemIntelligence[] = packages.map((pkg) => {
    const key = pkg.name.trim().toLowerCase();
    const stats = bookingsByName.get(key) ?? { bookingCount: 0, uniqueCustomers: 0 };
    const distinctTests = new Set(
      (pkg.includedTestNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean),
    ).size;
    const pricePaise = pkg.pricePaise ?? 0;
    const mrpPaise = pkg.mrpPaise ?? pricePaise;
    const savingsPct =
      mrpPaise > pricePaise ? Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100) : 0;
    const valuePerTestPaise = distinctTests > 0 ? Math.round(pricePaise / distinctTests) : pricePaise;

    const expiry = (pkg as unknown as { recommendationExpiryAt?: Date }).recommendationExpiryAt;
    const isAdminRecommended = Boolean(pkg.isRecommended && (!expiry || expiry > now));

    const classifications: RecommendationClassification[] = [];
    if (isAdminRecommended) classifications.push('RECOMMENDED');
    if (stats.bookingCount >= cfg.minBookingThreshold) classifications.push('MOST_BOOKED');
    if (distinctTests >= 4 && savingsPct >= 25) classifications.push('BEST_CHOICE');

    return {
      id: String(pkg._id),
      itemType: 'PACKAGE',
      name: pkg.name,
      categorySlug: pkg.categorySlug ?? '',
      isAdminRecommended,
      recommendationExpiry: expiry ? expiry.toISOString() : null,
      bookingCount: stats.bookingCount,
      uniqueCustomerCount: stats.uniqueCustomers,
      pricePaise,
      mrpPaise,
      savingsPct,
      distinctTestCount: distinctTests,
      valuePerTestPaise,
      classifications,
      primaryRibbon: pickPrimary(classifications, cfg.priorityOrder),
    };
  });

  const mappedTests: ItemIntelligence[] = tests.map((t) => {
    const key = t.name.trim().toLowerCase();
    const stats = bookingsByName.get(key) ?? { bookingCount: 0, uniqueCustomers: 0 };
    const pricePaise = t.pricePaise ?? 0;
    const mrpPaise = t.mrpPaise ?? pricePaise;
    const savingsPct =
      mrpPaise > pricePaise ? Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100) : 0;

    const expiry = (t as unknown as { recommendationExpiryAt?: Date }).recommendationExpiryAt;
    const isAdminRecommended = Boolean(t.isRecommended && (!expiry || expiry > now));

    const classifications: RecommendationClassification[] = [];
    if (isAdminRecommended) classifications.push('RECOMMENDED');
    if (stats.bookingCount >= cfg.minBookingThreshold) classifications.push('MOST_BOOKED');
    if (savingsPct >= 20) classifications.push('BEST_CHOICE');

    return {
      id: String(t._id),
      itemType: 'TEST',
      name: t.name,
      categorySlug: t.categorySlug ?? '',
      isAdminRecommended,
      recommendationExpiry: expiry ? expiry.toISOString() : null,
      bookingCount: stats.bookingCount,
      uniqueCustomerCount: stats.uniqueCustomers,
      pricePaise,
      mrpPaise,
      savingsPct,
      distinctTestCount: 1,
      valuePerTestPaise: pricePaise,
      classifications,
      primaryRibbon: pickPrimary(classifications, cfg.priorityOrder),
    };
  });

  return {
    calculatedAt: now.toISOString(),
    config: cfg,
    packages: mappedPackages,
    tests: mappedTests,
  };
}
