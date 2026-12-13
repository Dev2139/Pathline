import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  FileCheck2,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { useCategories, useLabs, usePackages, useTests } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { CardCarousel } from '../components/common/CardCarousel';
import { HeroSearchBanner } from '../components/homepage/HeroSearchBanner';
import { FileText, PhoneCall, MessageCircle, MapPin } from 'lucide-react';
import { ExplorePackagesSection } from '../components/homepage/ExplorePackagesSection';
import { WhyBookWithPathline } from '../components/homepage/WhyBookWithPathline';
import { PackageDiscoveryTabs } from '../components/homepage/PackageDiscoveryTabs';
import { LifestyleHabitsSection } from '../components/homepage/LifestyleHabitsSection';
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
import {
  bookingJourneyImages,
  quickServiceImages,
  supportImages,
} from '../config/illustrationRegistry';

const JOURNEY_STEPS = [
  {
    step: '1',
    label: 'BOOK',
    title: 'Book a Test',
    description:
      'Choose your diagnostic tests or packages and compare available partner laboratories.',
    imageSrc: bookingJourneyImages.stepBookTest,
    imageAlt: 'Customer selecting diagnostic tests',
    pillClass: 'bg-[#FEF3C7] text-[#A16207]',
    stepBgClass: 'bg-[#111827]',
    stepNumClass: 'text-[#FACC15]/30',
    stepLabelClass: 'text-[#FACC15]',
    cardBgClass: 'bg-white',
  },
  {
    step: '2',
    label: 'TRACK',
    title: 'Track Your Collection',
    description:
      'Follow your booking confirmation and collection assignment status updates online.',
    imageSrc: bookingJourneyImages.stepTrackCollection,
    imageAlt: 'Booking status tracking illustration',
    pillClass: 'bg-[#FEF3C7] text-[#A16207]',
    stepBgClass: 'bg-[#FACC15]',
    stepNumClass: 'text-[#111827]/20',
    stepLabelClass: 'text-[#111827]',
    cardBgClass: 'bg-[#FFFDF7]',
  },
  {
    step: '3',
    label: 'COLLECT',
    title: 'Home Sample Collection',
    description:
      'A qualified collection professional visits your address during your chosen slot.',
    imageSrc: bookingJourneyImages.stepSampleCollection,
    imageAlt: 'Qualified collection professional illustration',
    pillClass: 'bg-[#DCFCE7] text-[#15803D]',
    stepBgClass: 'bg-[#15803D]',
    stepNumClass: 'text-white/25',
    stepLabelClass: 'text-white',
    cardBgClass: 'bg-white',
  },
  {
    step: '4',
    label: 'HANDOVER',
    title: 'Deliver Sample to Lab',
    description:
      'Your sealed sample container is transported safely to the selected laboratory.',
    imageSrc: bookingJourneyImages.stepLabDelivery,
    imageAlt: 'Sealed medical sample transport illustration',
    pillClass: 'bg-[#FEF3C7] text-[#A16207]',
    stepBgClass: 'bg-[#A16207]',
    stepNumClass: 'text-[#FEF3C7]/30',
    stepLabelClass: 'text-[#FEF3C7]',
    cardBgClass: 'bg-[#FFFDF7]',
  },
  {
    step: '5',
    label: 'TEST',
    title: 'Laboratory Testing',
    description:
      'Partner laboratory personnel process and test your samples.',
    imageSrc: bookingJourneyImages.stepLabTesting,
    imageAlt: 'Diagnostic laboratory testing illustration',
    pillClass: 'bg-[#FEF3C7] text-[#A16207]',
    stepBgClass: 'bg-[#1E293B]',
    stepNumClass: 'text-[#FACC15]/30',
    stepLabelClass: 'text-[#FACC15]',
    cardBgClass: 'bg-white',
  },
  {
    step: '6',
    label: 'REPORT',
    title: 'Receive Digital Reports',
    description:
      'Access clinically verified reports securely inside your Pathline account.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
    imageAlt: 'Verified digital diagnostic report ready',
    pillClass: 'bg-[#FEF3C7] text-[#A16207]',
    stepBgClass: 'bg-[#111827]',
    stepNumClass: 'text-[#FACC15]/30',
    stepLabelClass: 'text-[#FACC15]',
    cardBgClass: 'bg-[#FFFDF7]',
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Choose Your Laboratory',
    description: 'Compare available diagnostic laboratories before booking.',
    imageSrc: quickServiceImages.prescription,
  },
  {
    title: 'Professional Home Collection',
    description: 'Schedule sample collection with qualified professionals.',
    imageSrc: supportImages.customerSupport,
  },
  {
    title: 'Transparent Pricing',
    description: 'Know your selected laboratory and applicable charges before confirming.',
    imageSrc: quickServiceImages.compare,
  },
  {
    title: 'Private Digital Reports',
    description: 'Access your released diagnostic reports securely through your account.',
    imageSrc: quickServiceImages.reports,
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

  const { data: packages, isLoading: packagesLoading } = usePackages(
    selectedLocation ? { city: selectedLocation.cityName, pincode: selectedLocation.pincode } : undefined,
  );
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
        <HeroSearchBanner />

        {/* 3. Quick Services */}
        <section className="bg-gradient-to-b from-[#FFFFFF] to-[#FFFDF7] py-6">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Link
                to="/account/reports"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-[#101828]">View My Reports</span>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#667085] group-hover:text-[#101828]" />
              </Link>

              <a
                href="tel:+9118000002400"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <PhoneCall className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-[#101828]">Book by Call</span>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#667085] group-hover:text-[#101828]" />
              </a>

              <a
                href="https://wa.me/9118000002400?text=Hello%20Pathline%20Diagnostics%2C%20I%20would%20like%20assistance%20with%20booking%20a%20lab%20test%20or%20health%20checkup%20package."
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669]">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-[#101828]">WhatsApp Call</span>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#667085] group-hover:text-[#101828]" />
              </a>

              <Link
                to="/labs"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-[#101828]">Find Nearby Labs</span>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#667085] group-hover:text-[#101828]" />
              </Link>
            </div>
          </div>
        </section>

        <ExplorePackagesSection />
        <WhyBookWithPathline />

        {/* 4. Popular Health Checkup Packages */}
        <section className="bg-[#FCF9ED] py-7">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <PackageDiscoveryTabs
              packages={safePackages}
              categories={[...safeLifeStages, ...safeConcerns, ...safeOrgans]}
              isLoading={packagesLoading}
            />
          </div>
        </section>

        {/* 5. Explore Health Checkup Categories */}
        {stripCategories.length > 0 ? (
          <section className="border-t border-[#E5E7EB] bg-[#FFFBEB] py-6">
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

        {/* 6. Packages for Every Life Stage */}
        {lifeStageLoading || safeLifeStages.length > 0 ? (
          <section className="bg-white py-7">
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

        {/* 7. Tests for Your Health Concerns */}
        {concernsLoading || safeConcerns.length > 0 ? (
          <section className="bg-[#FFFBEB] py-7">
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
          <section className="bg-white py-7">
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

        {/* 8b. Lifestyle & Daily Habits */}
        {!packagesLoading ? <LifestyleHabitsSection packages={safePackages} /> : null}

        {/* 9. Popular Individual Lab Tests */}
        <section className="bg-[#F8FAFC] py-7">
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
        <section className="bg-white py-7">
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

        {/* 12. 6 Simple Steps to Get Tested with Pathline */}
        <section className="border-y border-[#E5E7EB] bg-[#FFFBEB] py-7">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[30px]">
                How Pathline Works
              </h2>
              <p className="mt-1.5 text-sm text-[#344054] sm:text-[15px]">
                From booking your test to receiving your digital report, every step is coordinated in one place.
              </p>
            </div>

            <div className="mt-8 flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible xl:grid-cols-6">
              {JOURNEY_STEPS.map((item) => (
                <article
                  key={item.step}
                  className={`flex w-[78%] shrink-0 snap-start flex-col items-center rounded-[20px] border border-[#E5E7EB] p-3.5 text-center shadow-[0_2px_10px_rgba(17,24,39,0.04)] sm:w-[46%] lg:w-auto ${item.cardBgClass}`}
                >
                  <span
                    className={`inline-block rounded-full px-3 py-0.5 text-[10px] font-bold tracking-wider ${item.pillClass}`}
                  >
                    {item.label}
                  </span>

                  {/* Split Step Number + Edge-to-Edge Visual Banner */}
                  <div className="mt-3 grid h-[112px] w-full grid-cols-12 overflow-hidden rounded-[14px] border border-[#E5E7EB]/80">
                    <div
                      className={`relative col-span-5 flex items-center justify-center overflow-hidden ${item.stepBgClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none select-none font-heading text-[68px] font-black leading-none ${item.stepNumClass}`}
                      >
                        {item.step}
                      </span>
                      <span
                        className={`absolute inset-0 z-10 flex items-center justify-center text-[10px] font-extrabold tracking-[0.18em] ${item.stepLabelClass}`}
                      >
                        STEP
                      </span>
                    </div>
                    <div className="col-span-7 h-full w-full overflow-hidden bg-[#FFFBEB]">
                      <img
                        src={item.imageSrc}
                        alt={item.imageAlt}
                        loading="lazy"
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                  </div>

                  <h3 className="mt-3.5 font-heading text-[15px] font-bold leading-snug text-[#111827]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 13. Why Choose Pathline? (Compact service benefits) */}
        <section className="bg-white py-6">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <h2 className="font-heading text-[24px] font-bold tracking-tight text-[#111827] sm:text-[28px]">
              Why Choose Pathline?
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {WHY_CHOOSE_ITEMS.map(({ title, description, imageSrc }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-4"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
                    <img src={imageSrc} alt={title} loading="lazy" className="h-full w-full object-cover" />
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
        <section className="bg-[#F8FAFC] py-7">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <BookingAssistanceSection />
          </div>
        </section>

        {/* 15. Partner With Pathline */}
        <section className="bg-white py-7">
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
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-7">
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
