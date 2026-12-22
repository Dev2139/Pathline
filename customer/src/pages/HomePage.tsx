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
import { LifeStageBannerCard } from '../components/homepage/HomepageCards';
import { LoadingSkeleton } from '../components/ui/Primitives';
import { HowPathlineWorks } from '../components/homepage/howItWorks/HowPathlineWorks';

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

  return (
    <MainLayout>
      <div className="bg-white">
        {/* 2. Hero with Quick Actions panel */}
        <HeroSearchBanner />

        <ExplorePackagesSection />

        {/* 4. Popular Health Checkup Packages */}
        <section className="bg-white py-4">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <PackageDiscoveryTabs
              packages={safePackages}
              categories={safeLifeStages}
              isLoading={packagesLoading}
            />
          </div>
        </section>

        {/* 5. Popular Diagnostic Tests */}
        <PopularTestsSection />

        {/* 6. Packages for Every Life Stage */}
        {lifeStageLoading || safeLifeStages.length > 0 ? (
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
                  {safeLifeStages.map((cat) => {
                    const matching = safePackages.filter((p) => p.categorySlug === cat.slug);
                    const minPrice =
                      matching.length > 0
                        ? Math.min(...matching.map((m) => m.pricePaise))
                        : undefined;
                    return (
                      <LifeStageBannerCard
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
        ) : null}

        {/* 12. 4-Step Health Journey — How Pathline Works */}
        <HowPathlineWorks />

        <WhyBookWithPathline />

        {/* 17. Customer Feedback (Just above footer) */}
        <CustomerReviewsSection />
      </div>
      <HomeCallbackBar />
    </MainLayout>
  );
}
