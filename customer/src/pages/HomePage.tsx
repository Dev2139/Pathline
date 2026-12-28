import { Suspense, lazy } from 'react';
import {ManagedHome} from '../features/admin/Published';
import { SkeletonCalculatorCarousel } from '../components/ui/SkeletonSystem';
const HealthCalculatorsSection = lazy(() =>
  import('../components/homepage/HealthCalculatorsSection').then((m) => ({
    default: m.HealthCalculatorsSection,
  })),
);
import { MainLayout } from '../layouts/MainLayout';
import { useCategories, usePackages } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { CardCarousel } from '../components/common/CardCarousel';
import { HeroSearchBanner } from '../components/homepage/HeroSearchBanner';
import { ExplorePackagesSection } from '../components/homepage/ExplorePackagesSection';
import { WhyBookWithPathline } from '../components/homepage/WhyBookWithPathline';
import { PackageDiscoveryTabs } from '../components/homepage/PackageDiscoveryTabs';
import { PopularTestsSection } from '../components/homepage/PopularTestsSection';
import { CustomerReviewsSection } from '../components/homepage/CustomerReviewsSection';
import { HomeCallbackBar } from '../components/homepage/HomeCallbackBar';
import { MobileAdvisorPopup } from '../components/homepage/MobileAdvisorPopup';
import { LifeStageBannerCard } from '../components/homepage/HomepageCards';
import { LoadingSkeleton } from '../components/ui/Primitives';
import type { HealthCategory } from '../types/marketplace';
import { HowPathlineWorks } from '../components/homepage/howItWorks/HowPathlineWorks';

/** The API omits life stages without a published package; the home page always shows this one. */
const MENS_HEALTH: HealthCategory = {
  id: 'mens-health',
  slug: 'mens-health',
  name: "Men's Health",
  description: 'Cardiac, metabolic & routine health panels.',
  iconName: '',
  testCount: 0,
  displayOrder: 12,
  categoryType: 'LIFE_STAGE',
  illustrationKey: 'men',
  ageRangeLabel: 'All Ages',
};

function CarouselSkeletonRow() {
  return <LoadingSkeleton count={4} />;
}

export function HomePage() {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const { data: packages, isLoading: packagesLoading } = usePackages(
    selectedLocation ? { city: selectedLocation.cityName, pincode: selectedLocation.pincode } : undefined,
  );
  const { data: lifeStageCategories, isLoading: lifeStageLoading } = useCategories('LIFE_STAGE');

  const safePackages = packages ?? [];
  const safeLifeStages = lifeStageCategories ?? [];
  const lifeStageCards =
    safeLifeStages.length === 0 || safeLifeStages.some((c) => c.slug === MENS_HEALTH.slug)
      ? safeLifeStages
      : [...safeLifeStages, MENS_HEALTH].sort(
          (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99),
        );

  return (
    <MainLayout>
      <div className="bg-white">
        {/* 2. Hero with Quick Actions panel */}
        <ManagedHome><HeroSearchBanner />

        <ExplorePackagesSection />
        <MobileAdvisorPopup />

        {/* 4. Popular Health Checkup Packages */}
        <section className="bg-white py-4">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <PackageDiscoveryTabs
              packages={safePackages}
              categories={safeLifeStages}
              isLoading={packagesLoading && safePackages.length === 0}
            />
          </div>
        </section>

        {/* 5. Popular Diagnostic Tests */}
        <PopularTestsSection />

        {/* 6. Packages for Every Life Stage */}
        <>{lifeStageLoading || safeLifeStages.length > 0 ? (
          <section className="bg-white py-4">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
              {lifeStageLoading ? (
                <CarouselSkeletonRow />
              ) : (
                <CardCarousel
                  title="Packages for Every Life Stage"
                  description="Curated health checkups designed for every age and lifestyle. Choose the package that best matches your needs."
                  viewAllLabel="View all packages"
                  viewAllHref="/packages"
                >
                  {lifeStageCards.map((cat, index) => {
                    const matching = safePackages.filter((p) => p.categorySlug === cat.slug);
                    const minPrice =
                      matching.length > 0
                        ? Math.min(...matching.map((m) => m.pricePaise))
                        : undefined;
                    return (
                      <LifeStageBannerCard
                        index={index}
                        key={cat.id}
                        category={cat}
                        matchingPackagesCount={matching.length}
                        startingPricePaise={minPrice}
                      />
                    );
                  })}
                </CardCarousel>
              )}
            </div>
          </section>
        ) : null}</>

        {/* 11. Health Calculators (Immediately before How Pathline Works) */}
        <Suspense fallback={<div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10"><SkeletonCalculatorCarousel /></div>}>
          <HealthCalculatorsSection />
        </Suspense>

        {/* 12. 4-Step Health Journey — How Pathline Works */}
        <HowPathlineWorks />

        <WhyBookWithPathline />

        {/* 17. Customer Feedback (Just above footer) */}
        <CustomerReviewsSection /></ManagedHome>
      </div>
      <HomeCallbackBar />
    </MainLayout>
  );
}
