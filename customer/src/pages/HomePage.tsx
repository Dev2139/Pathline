import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  FileCheck2,
  Lock,
  Scale,
  UserCheck,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { useCategories, useLabs, usePackages, useTests } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { CardCarousel } from '../components/common/CardCarousel';
import { HeroSearchBanner } from '../components/homepage/HeroSearchBanner';
import { PackageDiscoveryTabs } from '../components/homepage/PackageDiscoveryTabs';
import { CustomerReviewsSection } from '../components/homepage/CustomerReviewsSection';
import { BookingAssistanceSection } from '../components/homepage/BookingAssistanceSection';
import {
  CompactPackageCategoryCard,
  HealthConcernCard,
  LabTestCard,
  LifeStageBannerCard,
  OrganCategoryCard,
  PartnerOpportunityCard,
  QuickServiceCard,
} from '../components/homepage/HomepageCards';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { LoadingSkeleton } from '../components/ui/Primitives';
import heroHomeImg from '../assets/images/hero-home-collection.jpg';
import wellnessImg from '../assets/images/health-package-wellness.jpg';
import partnerLabImg from '../assets/images/partner-lab-modern.jpg';
import packageShieldImg from '../assets/illustrations/packages/package-shield.jpg';
import lifestageImg from '../assets/illustrations/life-stages/lifestage-wellness.jpg';

const JOURNEY_STEPS = [
  {
    step: '01',
    label: 'Book',
    title: 'Choose Your Test & Laboratory',
    description:
      'Search for a diagnostic test, compare available laboratories and choose your preferred option.',
    imageSrc: wellnessImg,
    imageAlt: 'Customer browsing diagnostic packages on Pathline',
  },
  {
    step: '02',
    label: 'Schedule & Track',
    title: 'Schedule Home Collection',
    description:
      'Choose your collection address and an available appointment slot. Follow your booking status online.',
    imageSrc: packageShieldImg,
    imageAlt: 'Appointment scheduling and booking status tracking',
  },
  {
    step: '03',
    label: 'Collect',
    title: 'Professional Sample Collection',
    description:
      'An assigned qualified collection professional visits your address to collect the required samples.',
    imageSrc: heroHomeImg,
    imageAlt: 'Qualified phlebotomist collecting sample at home',
  },
  {
    step: '04',
    label: 'Test',
    title: 'Laboratory Testing',
    description:
      'Your samples are delivered to the selected laboratory for diagnostic testing.',
    imageSrc: partnerLabImg,
    imageAlt: 'Partner laboratory processing diagnostic samples',
  },
  {
    step: '05',
    label: 'Report',
    title: 'Receive Your Digital Report',
    description:
      'Access the released diagnostic report securely through your Pathline account.',
    imageSrc: lifestageImg,
    imageAlt: 'Patient reviewing released digital diagnostic report',
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Choose Your Laboratory',
    description: 'Compare available diagnostic laboratories before booking.',
    Icon: Building2,
  },
  {
    title: 'Professional Home Collection',
    description: 'Schedule sample collection with qualified professionals.',
    Icon: UserCheck,
  },
  {
    title: 'Transparent Pricing',
    description: 'Know your selected laboratory and applicable charges before confirming.',
    Icon: Scale,
  },
  {
    title: 'Private Digital Reports',
    description: 'Access your released diagnostic reports securely through your account.',
    Icon: Lock,
  },
];

const HOMEPAGE_FAQS = [
  {
    q: 'How do I book a test?',
    a: 'Search for a diagnostic test or health package, compare eligible partner laboratories in your area, add your selection to the cart, choose a patient profile and home collection slot, and confirm your booking.',
  },
  {
    q: 'Can I choose my laboratory?',
    a: 'Yes. Pathline is a multi-laboratory marketplace. You can compare participating laboratories by price, included parameters, report turnaround and verified accreditation before selecting one.',
  },
  {
    q: 'How does home collection work?',
    a: 'Once your booking is confirmed, a qualified collection professional is assigned to visit your address during your chosen time slot, verify your booking details, collect the sample and deliver it to your selected laboratory.',
  },
  {
    q: 'How do I prepare for my test?',
    a: 'Fasting and preparation instructions are displayed on every test and package page as well as in your booking summary so you know whether fasting is required prior to sample collection.',
  },
  {
    q: 'When will my report be available and who can access it?',
    a: 'Turnaround times vary by test and laboratory. Once the laboratory validates and releases your report, it becomes available exclusively in the My Reports section of your authenticated Pathline account.',
  },
  {
    q: 'Can I book for a family member or cancel a booking?',
    a: 'Yes, you can add family member profiles in your account and book on their behalf. Eligible bookings can be rescheduled or cancelled prior to sample collection in accordance with the Cancellation Policy.',
  },
];

function CarouselSkeletonRow() {
  return <LoadingSkeleton count={4} />;
}

export function HomePage() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const { data: packages, isLoading: packagesLoading } = usePackages();
  const { data: tests, isLoading: testsLoading } = useTests();
  const { data: labs, isLoading: labsLoading } = useLabs(
    selectedLocation ? { city: selectedLocation.cityName } : undefined,
  );
  const { data: lifeStageCategories, isLoading: lifeStageLoading } = useCategories('LIFE_STAGE');
  const { data: concernCategories, isLoading: concernsLoading } = useCategories('HEALTH_CONCERN');
  const { data: organCategories, isLoading: organsLoading } = useCategories('ORGAN');

  const safePackages = packages ?? [];
  const safeTests = tests ?? [];
  const safeLabs = labs ?? [];
  const safeLifeStages = lifeStageCategories ?? [];
  const safeConcerns = concernCategories ?? [];
  const safeOrgans = organCategories ?? [];

  const stripCategories = [...safeConcerns, ...safeOrgans].slice(0, 7);

  return (
    <MainLayout>
      <div className="bg-[#F8FAFC]">
        {/* 2. Search-Focused Hero */}
        <HeroSearchBanner popularTests={safeTests} popularPackages={safePackages} />

        {/* 3. Quick Services */}
        <section className="bg-white py-6">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <QuickServiceCard
                title="Upload Prescription"
                href="/prescription/upload"
                icon="prescription"
              />
              <QuickServiceCard
                title="Compare Laboratories"
                href="/compare"
                icon="compare"
              />
              <QuickServiceCard
                title="Track My Booking"
                href="/account/bookings"
                icon="track"
              />
              <QuickServiceCard
                title="View My Reports"
                href="/account/reports"
                icon="reports"
              />
            </div>
          </div>
        </section>

        {/* 4. Explore Health Checkup Categories (Compact horizontal strip) */}
        {stripCategories.length > 0 ? (
          <section className="border-t border-[#E5E7EB] bg-[#FFFBEB] py-9">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
              <div className="mb-5 flex items-center justify-between gap-4">
                <h2 className="font-heading text-[22px] font-bold tracking-tight text-[#111827] sm:text-[26px]">
                  Explore Health Checkup Packages
                </h2>
                <Link
                  to="/packages"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#A16207] hover:text-[#111827]"
                >
                  <span>View All</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="flex gap-3.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {stripCategories.map((cat) => (
                  <CompactPackageCategoryCard key={cat.id} category={cat} />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* 5. Popular Health Checkup Packages (Tab-based product discovery) */}
        <section className="bg-[#F8FAFC] py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            {packagesLoading ? (
              <CarouselSkeletonRow />
            ) : (
              <PackageDiscoveryTabs
                packages={safePackages}
                categories={[...safeLifeStages, ...safeConcerns, ...safeOrgans]}
              />
            )}
          </div>
        </section>

        {/* 6. Find the Right Health Package (Compact Life-Stage Banners) */}
        {lifeStageLoading || safeLifeStages.length > 0 ? (
          <section className="bg-white py-12">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
              <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[30px]">
                    Find the Right Health Package
                  </h2>
                  <p className="mt-1.5 text-sm text-[#64748B] sm:text-[15px]">
                    Explore packages based on age, lifestyle and healthcare needs.
                  </p>
                </div>
                <Link
                  to="/packages"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#A16207] hover:text-[#111827]"
                >
                  <span>All Packages</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {lifeStageLoading ? (
                <CarouselSkeletonRow />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {safeLifeStages.map((cat, idx) => {
                    const matching = safePackages.filter((p) => p.categorySlug === cat.slug);
                    const minPrice =
                      matching.length > 0
                        ? Math.min(...matching.map((m) => m.pricePaise))
                        : undefined;
                    return (
                      <LifeStageBannerCard
                        key={cat.id}
                        category={cat}
                        index={idx}
                        startingPricePaise={minPrice}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        ) : null}

        {/* 7. Tests for Your Health Concerns */}
        {concernsLoading || safeConcerns.length > 0 ? (
          <section className="bg-[#FFFBEB] py-12">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
              {concernsLoading ? (
                <CarouselSkeletonRow />
              ) : (
                <CardCarousel
                  title="Tests for Your Health Concerns"
                  description="Explore diagnostic tests commonly used to investigate or monitor specific health concerns."
                  viewAllLabel="Explore All Tests"
                  viewAllHref="/tests"
                >
                  {safeConcerns.map((cat) => (
                    <HealthConcernCard key={cat.id} category={cat} />
                  ))}
                </CardCarousel>
              )}
            </div>
          </section>
        ) : null}

        {/* 8. Tests by Organ & Body System */}
        {organsLoading || safeOrgans.length > 0 ? (
          <section className="bg-white py-12">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
              {organsLoading ? (
                <CarouselSkeletonRow />
              ) : (
                <CardCarousel
                  title="Tests by Organ & Body System"
                  description="Targeted organ-specific diagnostic panels reviewed by partner laboratories."
                  viewAllLabel="Browse Categories"
                  viewAllHref="/tests"
                >
                  {safeOrgans.map((cat) => {
                    const related = safeTests.filter((t) => t.categorySlug === cat.slug);
                    return (
                      <OrganCategoryCard key={cat.id} category={cat} relatedTests={related} />
                    );
                  })}
                </CardCarousel>
              )}
            </div>
          </section>
        ) : null}

        {/* 9. Popular Individual Lab Tests */}
        <section className="bg-[#F8FAFC] py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            {testsLoading ? (
              <CarouselSkeletonRow />
            ) : (
              <CardCarousel
                title="Popular Lab Tests"
                description="Compare parameters, sample requirements and transparent pricing across partner laboratories."
                viewAllLabel="View All Tests"
                viewAllHref="/tests"
              >
                {safeTests.map((test) => (
                  <LabTestCard key={test.id} test={test} />
                ))}
              </CardCarousel>
            )}
          </div>
        </section>

        {/* 10. Find Trusted Laboratories Near You */}
        <section className="bg-white py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            {labsLoading ? (
              <CarouselSkeletonRow />
            ) : (
              <CardCarousel
                title={
                  selectedLocation
                    ? `Find Trusted Laboratories in ${selectedLocation.cityName}`
                    : 'Find Trusted Laboratories Near You'
                }
                description="Compare diagnostic laboratories based on available tests, pricing and report turnaround."
                viewAllLabel="View All Labs"
                viewAllHref="/labs"
              >
                {safeLabs.map((lab) => (
                  <LaboratoryCard key={lab.id} lab={lab} />
                ))}
              </CardCarousel>
            )}
          </div>
        </section>

        {/* 12. 5 Simple Steps to Get Tested with Pathline */}
        <section className="border-y border-[#E5E7EB] bg-[#FFFBEB] py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[30px]">
                5 Simple Steps to Get Tested with Pathline
              </h2>
              <p className="mt-1.5 text-sm text-[#344054] sm:text-[15px]">
                From booking your test to receiving your report, everything in one place.
              </p>
            </div>

            <div className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
              {JOURNEY_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="flex w-[76%] shrink-0 snap-start flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white sm:w-[46%] lg:w-auto"
                >
                  <div className="relative h-32 overflow-hidden bg-[#FEF3C7]">
                    <img
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-md bg-[#FACC15] px-2 py-0.5 text-[11px] font-bold text-[#111827]">
                      {item.label}
                    </span>
                    <span className="absolute bottom-2 right-3 font-heading text-2xl font-extrabold text-white drop-shadow">
                      {item.step}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-heading text-[15px] font-bold leading-snug text-[#111827]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 13. Why Choose Pathline? (Compact service benefits) */}
        <section className="bg-white py-11">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <h2 className="font-heading text-[24px] font-bold tracking-tight text-[#111827] sm:text-[28px]">
              Why Choose Pathline?
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WHY_CHOOSE_ITEMS.map(({ title, description, Icon }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#111827]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-heading text-[15px] font-bold text-[#111827]">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 13b. Customer Reviews (Two-row bidirectional marquee) */}
        <CustomerReviewsSection />

        {/* 14. Booking Assistance & Prescription Upload */}
        <section className="bg-[#F8FAFC] py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <BookingAssistanceSection />
          </div>
        </section>

        {/* 15. Partner With Pathline */}
        <section className="bg-white py-12">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="mb-6 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[#A16207]" />
              <h2 className="font-heading text-[24px] font-bold tracking-tight text-[#111827] sm:text-[28px]">
                Partner With Pathline
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <PartnerOpportunityCard
                type="lab"
                title="Grow Your Laboratory with Pathline"
                description="Connect your diagnostic laboratory with customers seeking convenient testing and home sample collection."
                ctaLabel="Become a Lab Partner"
                href="/partner/laboratory"
              />
              <PartnerOpportunityCard
                type="agent"
                title="Join Our Collection Network"
                description="Join Pathline as a qualified sample collection professional and manage eligible collection assignments in your service area."
                ctaLabel="Become a Collection Partner"
                href="/partner/collection"
              />
            </div>
          </div>
        </section>

        {/* 16. Frequently Asked Questions */}
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-12">
          <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-10">
            <h2 className="text-center font-heading text-[24px] font-bold tracking-tight text-[#111827] sm:text-[28px]">
              Frequently Asked Questions
            </h2>

            <div className="mt-7 divide-y divide-[#E5E7EB] rounded-[16px] border border-[#E5E7EB] bg-white">
              {HOMEPAGE_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FFFBEB]"
                    >
                      <span className="font-heading text-[15px] font-bold text-[#111827]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[#64748B] transition-transform ${
                          isOpen ? 'rotate-180 text-[#A16207]' : ''
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <div className="px-5 pb-4 text-sm leading-relaxed text-[#344054]">
                        {item.a}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
