import {
  HealthPackageModel,
  TestModel,
  type IHealthPackage,
} from '../models/Catalogue.js';
import { PlatformSettingModel } from '../models/Governance.js';
import { BookingModel } from '../models/Operations.js';
import { CustomerAccountModel, CustomerOrderModel } from '../models/CustomerBooking.js';

export type PackageSortOption =
  | 'recommended'
  | 'most_booked'
  | 'best_value'
  | 'price_asc'
  | 'price_desc'
  | 'most_parameters'
  | 'highest_savings'
  | 'newly_added';

export interface PackageRankingConfig {
  weights: {
    audienceMatch: number;
    bookingPopularity: number;
    verifiedValue: number;
    packageCoverage: number;
    adminPriority: number;
  };
  mostBooked: {
    rollingDays: number;
    minBookingThreshold: number;
    scope: 'LOCATION_WITH_NETWORK_FALLBACK' | 'LOCATION_ONLY' | 'NETWORK_WIDE';
    maxBadges: number;
    badgesVisible: boolean;
  };
  bestValue: {
    minUniqueTests: number;
    minSavingsPercent: number;
    maxBadges: number;
    badgesVisible: boolean;
  };
}

export const DEFAULT_PACKAGE_RANKING_CONFIG: PackageRankingConfig = {
  weights: {
    audienceMatch: 30,
    bookingPopularity: 25,
    verifiedValue: 20,
    packageCoverage: 15,
    adminPriority: 10,
  },
  mostBooked: {
    rollingDays: 30,
    minBookingThreshold: 2,
    scope: 'LOCATION_WITH_NETWORK_FALLBACK',
    maxBadges: 2,
    badgesVisible: true,
  },
  bestValue: {
    minUniqueTests: 2,
    minSavingsPercent: 10,
    maxBadges: 2,
    badgesVisible: true,
  },
};

export interface PackageBookingStats {
  bookingOrders: number;
  packageUnitsPurchased: number;
  patientsBooked: number;
  completedBookings: number;
  cancelledBookings: number;
  cancellationRate: number;
  locationUnits: number;
  locationOrders: number;
}

export interface MemberPricingTier {
  memberCount: 1 | 2 | 3 | 4;
  totalPricePaise: number;
  perPersonPaise: number;
  originalPricePaise: number;
  savingsPaise: number;
  discountPercent: number;
}

export interface EnrichedRankedPackage extends Record<string, unknown> {
  _id: unknown;
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
  testCount: number;
  parameterCount: number;
  includedTests: string[];
  recommendedAudiences: string[];
  displayCategories: string[];
  sexApplicability: 'ALL' | 'MALE' | 'FEMALE';
  maxMembers: number;
  memberPricingTiers: MemberPricingTier[];
  individualTestTotalPaise: number | null;
  actualSavingsPaise: number | null;
  verifiedSavingsPercent: number;
  verifiedValueData: boolean;
  bookingStats: PackageBookingStats;
  isMostBooked: boolean;
  isBestValue: boolean;
  recommendationScore: number;
  valueScore: number;
}

export function validateRankingWeights(weights: PackageRankingConfig['weights']): boolean {
  const sum =
    Number(weights.audienceMatch) +
    Number(weights.bookingPopularity) +
    Number(weights.verifiedValue) +
    Number(weights.packageCoverage) +
    Number(weights.adminPriority);
  return Math.round(sum) === 100;
}

export async function getPackageRankingConfig(): Promise<PackageRankingConfig> {
  const setting = await PlatformSettingModel.findOne({ key: 'package_ranking_config' }).lean();
  if (!setting?.value) return DEFAULT_PACKAGE_RANKING_CONFIG;
  try {
    const parsed = JSON.parse(setting.value) as Partial<PackageRankingConfig>;
    const weights = {
      ...DEFAULT_PACKAGE_RANKING_CONFIG.weights,
      ...(parsed.weights ?? {}),
    };
    return {
      weights: validateRankingWeights(weights) ? weights : DEFAULT_PACKAGE_RANKING_CONFIG.weights,
      mostBooked: {
        ...DEFAULT_PACKAGE_RANKING_CONFIG.mostBooked,
        ...(parsed.mostBooked ?? {}),
      },
      bestValue: {
        ...DEFAULT_PACKAGE_RANKING_CONFIG.bestValue,
        ...(parsed.bestValue ?? {}),
      },
    };
  } catch {
    return DEFAULT_PACKAGE_RANKING_CONFIG;
  }
}

export type RankablePackageInput = Pick<
  IHealthPackage,
  | 'name'
  | 'slug'
  | 'categorySlug'
  | 'parameterCount'
  | 'testCount'
  | 'includedTestNames'
  | 'includedTestIds'
  | 'laboratoryName'
  | 'mrpPaise'
  | 'pricePaise'
  | 'twoMemberPricePaise'
  | 'fastingRequired'
  | 'fastingHours'
  | 'preparation'
  | 'recommendedPatientGroup'
  | 'recommendedAudiences'
  | 'displayCategories'
  | 'sexApplicability'
  | 'maxMembers'
  | 'memberPricingTiers'
  | 'recommendationPriority'
  | 'reportTurnaroundHours'
  | 'featured'
  | 'displayOrder'
> & { _id: unknown; createdAt?: Date } & Record<string, unknown>;

export function computeMemberPricingTiers(
  pkg: Pick<
    IHealthPackage,
    'pricePaise' | 'mrpPaise' | 'twoMemberPricePaise' | 'maxMembers' | 'memberPricingTiers'
  >,
  effectiveUnitPricePaise?: number,
  effectiveMrpPaise?: number,
): MemberPricingTier[] {
  const unitPrice = effectiveUnitPricePaise ?? pkg.pricePaise;
  const unitMrp = Math.max(unitPrice, effectiveMrpPaise ?? pkg.mrpPaise ?? unitPrice);
  const maxMembers = Math.max(1, Math.min(4, pkg.maxMembers ?? 4));
  const explicitMap = new Map((pkg.memberPricingTiers ?? []).map((t) => [t.memberCount, t]));

  const tiers: MemberPricingTier[] = [];
  for (let count = 1; count <= maxMembers; count += 1) {
    const memberCount = count as 1 | 2 | 3 | 4;
    const explicit = count === 1 ? undefined : explicitMap.get(memberCount);
    const totalPricePaise =
      explicit?.totalPricePaise ??
      (memberCount === 2 && pkg.twoMemberPricePaise ? pkg.twoMemberPricePaise : unitPrice * memberCount);
    const originalPricePaise = unitMrp * memberCount;
    const perPersonPaise = Math.round(totalPricePaise / memberCount);
    const savingsPaise = Math.max(0, originalPricePaise - totalPricePaise);
    const discountPercent =
      explicit?.discountPercent ??
      (originalPricePaise > totalPricePaise
        ? Math.round((savingsPaise / originalPricePaise) * 100)
        : 0);

    tiers.push({
      memberCount,
      totalPricePaise,
      perPersonPaise,
      originalPricePaise,
      savingsPaise,
      discountPercent,
    });
  }
  return tiers;
}

export async function aggregatePackageBookingStats(
  rollingDays: number,
  city?: string,
): Promise<Map<string, PackageBookingStats>> {
  const since = new Date(Date.now() - Math.max(1, rollingDays) * 24 * 60 * 60 * 1000);
  const demoCustomers = await CustomerAccountModel.find({ isDemoAccount: true })
    .select('_id')
    .lean();
  const demoIds = demoCustomers.map((d) => d._id);

  const bookings = await BookingModel.find({
    createdAt: { $gte: since },
    packageId: { $exists: true, $ne: '' },
    isInternalTest: { $ne: true },
    ...(demoIds.length > 0 ? { customerId: { $nin: demoIds } } : {}),
  })
    .select('packageId memberCount status paymentStatus city createdByAdminId')
    .lean();

  const statsMap = new Map<string, PackageBookingStats>();
  const ensure = (pkgId: string): PackageBookingStats => {
    const existing = statsMap.get(pkgId);
    if (existing) return existing;
    const initial: PackageBookingStats = {
      bookingOrders: 0,
      packageUnitsPurchased: 0,
      patientsBooked: 0,
      completedBookings: 0,
      cancelledBookings: 0,
      cancellationRate: 0,
      locationUnits: 0,
      locationOrders: 0,
    };
    statsMap.set(pkgId, initial);
    return initial;
  };

  const normalizedCity = city?.trim().toLowerCase();

  for (const b of bookings) {
    const pkgId = String(b.packageId ?? '').trim();
    if (!pkgId) continue;
    const entry = ensure(pkgId);

    if (b.status === 'CANCELLED' || b.paymentStatus === 'REFUNDED' || b.paymentStatus === 'FAILED') {
      entry.cancelledBookings += 1;
      continue;
    }

    const units = Math.max(1, Number(b.memberCount) || 1);
    entry.bookingOrders += 1;
    entry.packageUnitsPurchased += units;
    entry.patientsBooked += units;
    if (b.status === 'COMPLETED' || b.status === 'REPORT_PUBLISHED') {
      entry.completedBookings += 1;
    }
    if (normalizedCity && b.city?.trim().toLowerCase() === normalizedCity) {
      entry.locationOrders += 1;
      entry.locationUnits += units;
    }
  }

  for (const entry of statsMap.values()) {
    const totalAttempts = entry.bookingOrders + entry.cancelledBookings;
    entry.cancellationRate =
      totalAttempts > 0 ? Math.round((entry.cancelledBookings / totalAttempts) * 100) : 0;
  }

  return statsMap;
}

const STATS_TTL_MS = 5 * 60_000;
const STATS_MAX_KEYS = 50;
const statsCache = new Map<string, { expiresAt: number; value: Promise<Map<string, PackageBookingStats>> }>();

/** Popularity changes slowly, so public rankings reuse the booking counts for a few minutes. */
export function cachedPackageBookingStats(
  rollingDays: number,
  city?: string,
): Promise<Map<string, PackageBookingStats>> {
  if (process.env.NODE_ENV === 'test') return aggregatePackageBookingStats(rollingDays, city);
  const key = `${rollingDays}|${city?.trim().toLowerCase() ?? ''}`;
  const hit = statsCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  const value = aggregatePackageBookingStats(rollingDays, city);
  statsCache.delete(key);
  statsCache.set(key, { expiresAt: Date.now() + STATS_TTL_MS, value });
  if (statsCache.size > STATS_MAX_KEYS) statsCache.delete(statsCache.keys().next().value!);
  value.catch(() => statsCache.delete(key));
  return value;
}

export async function enrichAndRankPackages(
  rawPackages: RankablePackageInput[],
  options: {
    city?: string;
    audience?: string;
    sort?: PackageSortOption;
  } = {},
): Promise<{ packages: EnrichedRankedPackage[]; config: PackageRankingConfig }> {
  const config = await getPackageRankingConfig();
  const [bookingStatsMap, allActiveTests] = await Promise.all([
    cachedPackageBookingStats(config.mostBooked.rollingDays, options.city),
    TestModel.find({ isActive: true }).select('_id name pricePaise parameterCount').lean(),
  ]);

  const testById = new Map(allActiveTests.map((t) => [String(t._id), t]));
  const testByName = new Map(allActiveTests.map((t) => [t.name.trim().toLowerCase(), t]));

  const audiencePref = options.audience?.trim().toLowerCase();
  const effectiveWeights = { ...config.weights };
  if (!audiencePref || audiencePref === 'all') {
    const nonAudienceSum =
      effectiveWeights.bookingPopularity +
      effectiveWeights.verifiedValue +
      effectiveWeights.packageCoverage +
      effectiveWeights.adminPriority;
    const scale = nonAudienceSum > 0 ? 100 / nonAudienceSum : 1;
    effectiveWeights.audienceMatch = 0;
    effectiveWeights.bookingPopularity *= scale;
    effectiveWeights.verifiedValue *= scale;
    effectiveWeights.packageCoverage *= scale;
    effectiveWeights.adminPriority *= scale;
  }

  const intermediate = rawPackages.map((pkg) => {
    const pkgId = String(pkg._id);
    const uniqueTestIds = Array.from(
      new Set((pkg.includedTestIds ?? []).map((id) => String(id))),
    );
    const matchedTests = uniqueTestIds
      .map((id) => testById.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));

    // Also inspect named tests if includedTestIds empty
    const resolvedNamedTests =
      matchedTests.length === 0
        ? (pkg.includedTestNames ?? [])
            .map((n) => testByName.get(n.trim().toLowerCase()))
            .filter((t): t is NonNullable<typeof t> => Boolean(t))
        : matchedTests;

    const uniqueTests = Array.from(
      new Map(resolvedNamedTests.map((t) => [String(t._id), t])).values(),
    );

    const expectedTestCount =
      uniqueTestIds.length > 0
        ? uniqueTestIds.length
        : (pkg.includedTestNames?.length ?? 0);

    const allTestPricesVerified =
      uniqueTests.length >= Math.max(1, expectedTestCount) &&
      uniqueTests.every((t) => Number.isSafeInteger(t.pricePaise) && t.pricePaise >= 100);

    const individualTestTotalPaise = allTestPricesVerified
      ? uniqueTests.reduce((sum, t) => sum + t.pricePaise, 0)
      : null;

    const actualSavingsPaise =
      individualTestTotalPaise !== null
        ? Math.max(0, individualTestTotalPaise - pkg.pricePaise)
        : null;

    const verifiedSavingsPercent =
      individualTestTotalPaise !== null && individualTestTotalPaise > 0 && actualSavingsPaise !== null
        ? Math.round((actualSavingsPaise / individualTestTotalPaise) * 100)
        : 0;

    const stats = bookingStatsMap.get(pkgId) ?? {
      bookingOrders: 0,
      packageUnitsPurchased: 0,
      patientsBooked: 0,
      completedBookings: 0,
      cancelledBookings: 0,
      cancellationRate: 0,
      locationUnits: 0,
      locationOrders: 0,
    };

    const audiences =
      pkg.recommendedAudiences?.length > 0
        ? pkg.recommendedAudiences
        : pkg.recommendedPatientGroup
          ? [pkg.recommendedPatientGroup]
          : ['Everyone'];

    const displayCats =
      pkg.displayCategories?.length > 0
        ? pkg.displayCategories
        : [pkg.categorySlug];

    const audienceScoreRaw =
      audiencePref && audiencePref !== 'all'
        ? audiences.some((a) => a.toLowerCase().includes(audiencePref)) ||
          displayCats.some((c) => c.toLowerCase() === audiencePref) ||
          pkg.categorySlug.toLowerCase() === audiencePref
          ? 1
          : 0
        : 0;

    const testCount = pkg.testCount || expectedTestCount || uniqueTests.length;
    const paramCount = Math.max(1, pkg.parameterCount || 1);

    const mrpSavings =
      pkg.mrpPaise && pkg.mrpPaise > pkg.pricePaise ? pkg.mrpPaise - pkg.pricePaise : 0;

    const tiers = computeMemberPricingTiers(pkg);

    return {
      ...pkg,
      id: pkgId,
      testCount,
      parameterCount: paramCount,
      includedTests: pkg.includedTestNames ?? [],
      recommendedAudiences: audiences,
      displayCategories: displayCats,
      sexApplicability: pkg.sexApplicability ?? 'ALL',
      maxMembers: Math.max(1, Math.min(4, pkg.maxMembers ?? 4)),
      memberPricingTiers: tiers,
      individualTestTotalPaise,
      actualSavingsPaise,
      verifiedSavingsPercent,
      verifiedValueData: allTestPricesVerified,
      mrpSavingsPaise: mrpSavings,
      bookingStats: stats,
      audienceScoreRaw,
      adminPriorityRaw: Math.max(0, Math.min(100, pkg.recommendationPriority ?? 50)) / 100,
    };
  });

  // Compute normalization ceilings
  const maxUnits = Math.max(
    1,
    ...intermediate.map((p) =>
      config.mostBooked.scope === 'LOCATION_ONLY'
        ? p.bookingStats.locationUnits
        : config.mostBooked.scope === 'NETWORK_WIDE'
          ? p.bookingStats.packageUnitsPurchased
          : p.bookingStats.locationUnits > 0
            ? p.bookingStats.locationUnits
            : p.bookingStats.packageUnitsPurchased,
    ),
  );
  const maxSavingsPct = Math.max(1, ...intermediate.map((p) => p.verifiedSavingsPercent));
  const maxCoverage = Math.max(
    1,
    ...intermediate.map((p) => p.testCount * 3 + Math.min(p.parameterCount, 100)),
  );

  // Assign Most Booked badges strictly from real bookings meeting configured thresholds
  const useLocation =
    config.mostBooked.scope === 'LOCATION_ONLY' ||
    (config.mostBooked.scope === 'LOCATION_WITH_NETWORK_FALLBACK' &&
      intermediate.some(
        (p) => p.bookingStats.locationUnits >= config.mostBooked.minBookingThreshold,
      ));

  const mostBookedEligible = config.mostBooked.badgesVisible
    ? intermediate
        .map((p) => ({
          id: p.id,
          metric: useLocation ? p.bookingStats.locationUnits : p.bookingStats.packageUnitsPurchased,
        }))
        .filter((x) => x.metric >= config.mostBooked.minBookingThreshold)
        .sort((a, b) => b.metric - a.metric)
        .slice(0, Math.max(0, config.mostBooked.maxBadges))
    : [];
  const mostBookedIds = new Set(mostBookedEligible.map((x) => x.id));

  // Assign Best Value badges strictly from verified composition & test-price comparisons
  const bestValueEligible = config.bestValue.badgesVisible
    ? intermediate
        .filter(
          (p) =>
            p.verifiedValueData &&
            p.testCount >= config.bestValue.minUniqueTests &&
            p.verifiedSavingsPercent >= config.bestValue.minSavingsPercent,
        )
        .map((p) => ({
          id: p.id,
          score:
            p.verifiedSavingsPercent * 0.7 +
            Math.min(30, p.testCount * 2.5) -
            (p.pricePaise / 10000),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.max(0, config.bestValue.maxBadges))
    : [];
  const bestValueIds = new Set(bestValueEligible.map((x) => x.id));

  const scored: EnrichedRankedPackage[] = intermediate.map((p) => {
    const popMetric = useLocation
      ? p.bookingStats.locationUnits
      : p.bookingStats.packageUnitsPurchased;
    const popNorm = popMetric / maxUnits;
    const valueNorm = p.verifiedValueData ? p.verifiedSavingsPercent / maxSavingsPct : 0;
    const covNorm = (p.testCount * 3 + Math.min(p.parameterCount, 100)) / maxCoverage;

    const recommendationScore = Number(
      (
        p.audienceScoreRaw * effectiveWeights.audienceMatch +
        popNorm * effectiveWeights.bookingPopularity +
        valueNorm * effectiveWeights.verifiedValue +
        covNorm * effectiveWeights.packageCoverage +
        p.adminPriorityRaw * effectiveWeights.adminPriority
      ).toFixed(2),
    );

    const valueScore = Number(
      (
        (p.verifiedValueData ? p.verifiedSavingsPercent : 0) * 0.7 +
        Math.min(30, p.testCount * 2)
      ).toFixed(2),
    );

    return {
      ...p,
      isMostBooked: mostBookedIds.has(p.id),
      isBestValue: bestValueIds.has(p.id),
      recommendationScore,
      valueScore,
    };
  });

  const sortBy = options.sort ?? 'recommended';
  scored.sort((a, b) => {
    switch (sortBy) {
      case 'most_booked':
        return (
          b.bookingStats.packageUnitsPurchased - a.bookingStats.packageUnitsPurchased ||
          b.recommendationScore - a.recommendationScore
        );
      case 'best_value':
        return (
          (b.verifiedValueData ? 1 : 0) - (a.verifiedValueData ? 1 : 0) ||
          b.valueScore - a.valueScore ||
          (b.actualSavingsPaise ?? 0) - (a.actualSavingsPaise ?? 0)
        );
      case 'price_asc':
        return (a.pricePaise as number) - (b.pricePaise as number);
      case 'price_desc':
        return (b.pricePaise as number) - (a.pricePaise as number);
      case 'most_parameters':
        return b.parameterCount - a.parameterCount || b.testCount - a.testCount;
      case 'highest_savings': {
        const aSave = a.actualSavingsPaise ?? (a.mrpSavingsPaise as number) ?? 0;
        const bSave = b.actualSavingsPaise ?? (b.mrpSavingsPaise as number) ?? 0;
        return bSave - aSave || b.verifiedSavingsPercent - a.verifiedSavingsPercent;
      }
      case 'newly_added': {
        const aTime = a.createdAt ? new Date(a.createdAt as Date).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt as Date).getTime() : 0;
        return bTime - aTime;
      }
      case 'recommended':
      default:
        return (
          b.recommendationScore - a.recommendationScore ||
          ((b.featured as boolean) ? 1 : 0) - ((a.featured as boolean) ? 1 : 0) ||
          ((a.displayOrder as number) ?? 999) - ((b.displayOrder as number) ?? 999)
        );
    }
  });

  return { packages: scored, config };
}

export async function recomputeSinglePackageMetrics(packageId: string) {
  const pkg = await HealthPackageModel.findById(packageId).lean();
  if (!pkg) return null;
  const { packages } = await enrichAndRankPackages([pkg as unknown as RankablePackageInput]);
  return packages[0] ?? null;
}

export async function computeRealPackageAnalytics(filters: {
  from?: string;
  to?: string;
  city?: string;
} = {}) {
  const demoAccounts = await CustomerAccountModel.find({ isDemoAccount: true })
    .select('_id')
    .lean();
  const demoIds = demoAccounts.map((d) => d._id);

  const query: Record<string, unknown> = {
    packageId: { $exists: true, $ne: '' },
    isInternalTest: { $ne: true },
    ...(demoIds.length > 0 ? { customerId: { $nin: demoIds } } : {}),
  };
  if (filters.from || filters.to) {
    const createdAt: Record<string, Date> = {};
    if (filters.from) createdAt.$gte = new Date(filters.from);
    if (filters.to) {
      const end = new Date(filters.to);
      end.setHours(23, 59, 59, 999);
      createdAt.$lte = end;
    }
    query.createdAt = createdAt;
  }
  if (filters.city && filters.city.toLowerCase() !== 'all') {
    query.city = new RegExp(`^${filters.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }

  const [bookings, packages, orders] = await Promise.all([
    BookingModel.find(query).lean(),
    HealthPackageModel.find().select('_id name categorySlug').lean(),
    CustomerOrderModel.find({
      ...(demoIds.length > 0 ? { customerId: { $nin: demoIds } } : {}),
      ...(filters.city && filters.city.toLowerCase() !== 'all'
        ? { city: new RegExp(`^${filters.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
        : {}),
    })
      .select('items totalPaise status')
      .lean(),
  ]);

  const pkgById = new Map(packages.map((p) => [String(p._id), p]));
  const pkgMetrics = new Map<
    string,
    {
      packageId: string;
      name: string;
      categorySlug: string;
      orders: number;
      unitsSold: number;
      revenuePaise: number;
      cancelled: number;
    }
  >();
  const catMetrics = new Map<
    string,
    { categorySlug: string; orders: number; unitsSold: number; revenuePaise: number }
  >();
  const cityMetrics = new Map<
    string,
    { city: string; orders: number; unitsSold: number; revenuePaise: number }
  >();

  let validBookings = 0;
  let unitsSold = 0;
  let patientsServed = 0;
  let completedBookings = 0;
  let cancelledBookings = 0;
  let groupBookings = 0;
  let totalRevenuePaise = 0;

  for (const b of bookings) {
    const pkgId = String(b.packageId ?? '');
    const pkgMeta = pkgById.get(pkgId);
    const pkgName = pkgMeta?.name ?? b.packageSnapshot?.name ?? 'Health Package';
    const catSlug = pkgMeta?.categorySlug ?? 'full-body-checkup';

    const pEntry = pkgMetrics.get(pkgId) ?? {
      packageId: pkgId,
      name: pkgName,
      categorySlug: catSlug,
      orders: 0,
      unitsSold: 0,
      revenuePaise: 0,
      cancelled: 0,
    };

    const isCancelled =
      b.status === 'CANCELLED' || b.paymentStatus === 'FAILED' || b.paymentStatus === 'REFUNDED';
    if (isCancelled) {
      cancelledBookings += 1;
      pEntry.cancelled += 1;
      pkgMetrics.set(pkgId, pEntry);
      continue;
    }

    const count = Math.max(1, Number(b.memberCount) || 1);
    const rev = Number(b.totalPaise) || 0;
    validBookings += 1;
    unitsSold += count;
    patientsServed += count;
    totalRevenuePaise += rev;
    if (count > 1) groupBookings += 1;
    if (b.status === 'COMPLETED' || b.status === 'REPORT_PUBLISHED') completedBookings += 1;

    pEntry.orders += 1;
    pEntry.unitsSold += count;
    pEntry.revenuePaise += rev;
    pkgMetrics.set(pkgId, pEntry);

    const cEntry = catMetrics.get(catSlug) ?? {
      categorySlug: catSlug,
      orders: 0,
      unitsSold: 0,
      revenuePaise: 0,
    };
    cEntry.orders += 1;
    cEntry.unitsSold += count;
    cEntry.revenuePaise += rev;
    catMetrics.set(catSlug, cEntry);

    const cityName = b.city || 'Other';
    const locEntry = cityMetrics.get(cityName) ?? {
      city: cityName,
      orders: 0,
      unitsSold: 0,
      revenuePaise: 0,
    };
    locEntry.orders += 1;
    locEntry.unitsSold += count;
    locEntry.revenuePaise += rev;
    cityMetrics.set(cityName, locEntry);
  }

  const singlePackageOrders = orders.filter((o) => (o.items?.length ?? 0) === 1).length;
  const multiPackageOrders = orders.filter((o) => (o.items?.length ?? 0) > 1).length;
  const totalAttempted = validBookings + cancelledBookings;

  return {
    summary: {
      totalPackageBookings: validBookings,
      totalPackageUnitsSold: unitsSold,
      totalPatientsServed: patientsServed,
      completedBookings,
      cancelledBookings,
      cancellationRate:
        totalAttempted > 0 ? Math.round((cancelledBookings / totalAttempted) * 100) : 0,
      packageRevenuePaise: totalRevenuePaise,
      averageOrderValuePaise: validBookings > 0 ? Math.round(totalRevenuePaise / validBookings) : 0,
      singlePackageOrders,
      multiPackageOrders,
      groupBookingPercentage:
        validBookings > 0 ? Math.round((groupBookings / validBookings) * 100) : 0,
    },
    mostBookedPackages: Array.from(pkgMetrics.values()).sort((a, b) => b.unitsSold - a.unitsSold),
    categoryPerformance: Array.from(catMetrics.values()).sort((a, b) => b.unitsSold - a.unitsSold),
    locationPerformance: Array.from(cityMetrics.values()).sort((a, b) => b.unitsSold - a.unitsSold),
  };
}
