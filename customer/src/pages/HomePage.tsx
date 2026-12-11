import { useState } from 'react';
import { MainLayout } from '../layouts/MainLayout';
import {
  CalendarCheck,
  ChevronDown,
  FileText,
  FlaskConical,
  Lock,
  Navigation,
  Scale,
  ShieldCheck,
  TestTube2,
  UserCheck,
} from 'lucide-react';
import { useCategories, useLabs, usePackages, useTests } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { CardCarousel } from '../components/common/CardCarousel';
import { HeroWithCallback } from '../components/homepage/HeroWithCallback';
import {
  HealthConcernCard,
  LabTestCard,
  LifeStageCard,
  OrganCategoryCard,
  PartnerOpportunityCard,
  QuickServiceCard,
  RecommendedPackageCard,
} from '../components/homepage/HomepageCards';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { LoadingSkeleton } from '../components/ui/Primitives';

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Choose Tests & Lab',
    description: 'Search tests or health packages and compare verified partner laboratories.',
    Icon: FlaskConical,
  },
  {
    step: '02',
    title: 'Pick Time & Location',
    description: 'Select your doorstep address and a convenient morning or daytime slot.',
    Icon: CalendarCheck,
  },
  {
    step: '03',
    title: 'Home Sample Collection',
    description: 'A trained phlebotomist visits your home and collects samples safely.',
    Icon: TestTube2,
  },
  {
    step: '04',
    title: 'Lab Processing',
    description: 'Samples are transported under controlled conditions to your selected lab.',
    Icon: Navigation,
  },
  {
    step: '05',
    title: 'Verified Digital Report',
    description: 'Download clinically authorized reports securely from your Pathline account.',
    Icon: FileText,
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Verified Partner Laboratories',
    description:
      'Every laboratory on Pathline goes through onboarding verification with transparent accreditation disclosures.',
    Icon: ShieldCheck,
  },
  {
    title: 'Transparent Marketplace Pricing',
    description:
      'Compare test prices, included parameters and turnaround times upfront before you confirm your booking.',
    Icon: Scale,
  },
  {
    title: 'Qualified Phlebotomists',
    description:
      'Doorstep sample collection is performed by vetted professionals following standard clinical hygiene.',
    Icon: UserCheck,
  },
  {
    title: 'Private Report Access',
    description:
      'Medical reports are stored securely and remain accessible only to authorized account holders.',
    Icon: Lock,
  },
];

const HOMEPAGE_FAQS = [
  {
    q: 'How does Pathline Diagnostics work with partner laboratories?',
    a: 'Pathline is a diagnostic healthcare marketplace. You choose the test or health package, compare eligible partner laboratories in your PIN code, and book doorstep sample collection. Your selected laboratory processes the sample and publishes your verified report.',
  },
  {
    q: 'Can I book a test for a family member from my account?',
    a: 'Yes. During checkout or from your Account -> Family Members section, you can add patient profiles for parents, children or family members and manage their appointments in one place.',
  },
  {
    q: 'Do I need to fast before my blood sample collection?',
    a: 'Fasting depends on the test you book (for example, fasting blood sugar or lipid profile typically require 8–12 hours of fasting). Preparation instructions are clearly shown on each test card and booking summary.',
  },
  {
    q: 'How will I receive my diagnostic reports?',
    a: 'Once the partner laboratory authorizes your report, it becomes available for secure download in the View Reports section of your Pathline account.',
  },
  {
    q: 'What if I am unsure which test to book?',
    a: 'You can upload your doctor prescription for guided assistance or submit the Request Callback form on this page so our support team can help you find the right available test.',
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

  return (
    <MainLayout>
      <div className="bg-[#F8FAFC]">
      {/* 1. Hero Promotional Banner + Callback Form */}
      <HeroWithCallback />

      {/* 2. Quick Service Actions */}
      <section className="bg-white pb-8 pt-2">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <QuickServiceCard
              title="Book Home Collection"
              subtitle="Browse tests & schedule slots"
              href="/tests"
              icon="collection"
              tone="cream"
            />
            <QuickServiceCard
              title="Upload Prescription"
              subtitle="Get help booking prescribed tests"
              href="/prescription/upload"
              icon="prescription"
              tone="white"
            />
            <QuickServiceCard
              title="Compare Laboratories"
              subtitle="Check prices & turnaround"
              href="/compare"
              icon="compare"
              tone="cream"
            />
            <QuickServiceCard
              title="View My Reports"
              subtitle="Access verified digital reports"
              href="/account/reports"
              icon="reports"
              tone="white"
            />
          </div>
        </div>
      </section>

      {/* 3. Short Service Introduction */}
      <section className="border-y border-[#E4E7EC] bg-[#FFFDF7] py-8">
        <div className="mx-auto max-w-[1400px] px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-heading text-2xl font-bold tracking-tight text-[#101828] sm:text-[28px]">
            Book Blood Tests &amp; Health Checkups at Home
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-[#667085] sm:text-[15px]">
            Discover diagnostic tests from trusted partner laboratories, schedule convenient home
            sample collection and access verified reports securely.
          </p>
        </div>
      </section>

      {/* 4. Recommended Health Tests & Packages */}
      <section className="bg-[#F8FAFC] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {packagesLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title="Recommended Health Tests & Packages"
              description="Explore curated diagnostic tests and preventive health packages from our partner laboratories."
              viewAllLabel="View All"
              viewAllHref="/packages"
            >
              {safePackages.map((pkg) => (
                <RecommendedPackageCard key={pkg.id} pkg={pkg} />
              ))}
            </CardCarousel>
          )}
        </div>
      </section>

      {/* 5. Packages for Every Life Stage */}
      <section className="bg-[#FFF9E5] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {lifeStageLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title="Packages for Every Life Stage"
              description="Explore health checkups organized around different ages, lifestyles and healthcare needs."
              viewAllLabel="View All Packages"
              viewAllHref="/packages"
            >
              {safeLifeStages.map((cat) => {
                const matching = safePackages.filter((p) => p.categorySlug === cat.slug);
                const minPrice =
                  matching.length > 0
                    ? Math.min(...matching.map((m) => m.pricePaise))
                    : undefined;
                return (
                  <LifeStageCard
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

      {/* 6. Tests for Your Health Concerns */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {concernsLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title="Tests for Your Health Concerns"
              description="Browse diagnostic tests focused on everyday health conditions, nutrition and preventive care."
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

      {/* 7. Tests by Organ & Body System */}
      <section className="bg-[#FFFDF7] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {organsLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title="Tests by Organ & Body System"
              description="Targeted organ-specific diagnostic panels reviewed by partner laboratories."
              viewAllLabel="Browse All Categories"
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

      {/* 8. Popular Individual Lab Tests */}
      <section className="bg-[#F8FAFC] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {testsLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title="Popular Individual Lab Tests"
              description="Compare parameters, fasting instructions and transparent prices across partner laboratories."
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

      {/* 9. Trusted Partner Laboratories Near You */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          {labsLoading ? (
            <CarouselSkeletonRow />
          ) : (
            <CardCarousel
              title={
                selectedLocation
                  ? `Trusted Partner Laboratories in ${selectedLocation.cityName}`
                  : 'Trusted Partner Laboratories Near You'
              }
              description="Discover verified diagnostic laboratories offering doorstep sample collection."
              viewAllLabel="Explore All Labs"
              viewAllHref="/labs"
            >
              {safeLabs.map((lab) => (
                <LaboratoryCard key={lab.id} lab={lab} />
              ))}
            </CardCarousel>
          )}
        </div>
      </section>

      {/* 10. How Pathline Works */}
      <section className="border-y border-[#E4E7EC] bg-[#FFF9E5] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Your Health Journey, Made Simple
            </h2>
            <p className="mt-2 text-[15px] text-[#344054]">
              From selecting a partner laboratory to receiving verified reports, every step is
              coordinated for clarity and safety.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {JOURNEY_STEPS.map(({ step, title, description, Icon }) => (
              <div
                key={step}
                className="flex flex-col rounded-[16px] border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-heading text-xs font-extrabold text-[#A16207]">
                    STEP {step}
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-base font-bold text-[#101828]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Why Choose Pathline */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Why Choose Pathline Diagnostics
            </h2>
            <p className="mt-2 text-[15px] text-[#667085]">
              Built for transparent diagnostic discovery, reliable home collection and clinical
              privacy.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_ITEMS.map(({ title, description, Icon }) => (
              <div
                key={title}
                className="rounded-[16px] border border-[#E4E7EC] bg-[#F8FAFC] p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFCC00] text-[#101828]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-heading text-[17px] font-bold text-[#101828]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#667085]">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 12. Partner With Pathline */}
      <section className="bg-[#FFFDF7] py-12 sm:py-14">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Grow With Pathline
            </h2>
            <p className="mt-2 text-[15px] text-[#667085]">
              Collaborate with our diagnostic marketplace as an accredited laboratory or certified
              collection professional.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <PartnerOpportunityCard
              type="lab"
              title="Partner as a Diagnostic Laboratory"
              description="Reach patients across your serviceable PIN codes with digital booking workflows, sample tracking and report publishing."
              highlights={[
                'Standardized test & package catalogue visibility',
                'Verified sample chain-of-custody handoff',
                'Dedicated Laboratory Partner Portal',
              ]}
              ctaLabel="Register Your Laboratory"
              href="/partner/laboratory"
            />
            <PartnerOpportunityCard
              type="agent"
              title="Join as a Phlebotomist / Collection Partner"
              description="Manage assigned doorstep sample collections efficiently with PIN-code routing and transparent payout tracking."
              highlights={[
                'Location-matched collection assignments',
                'Step-by-step sample verification workflow',
                'Dedicated Collection Agent Portal',
              ]}
              ctaLabel="Apply as Collection Partner"
              href="/partner/collection"
            />
          </div>
        </div>
      </section>

      {/* 13. Frequently Asked Questions */}
      <section className="border-t border-[#E4E7EC] bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-[15px] text-[#667085]">
              Answers to common questions about home sample collection, partner laboratories and
              reports.
            </p>
          </div>

          <div className="mt-8 divide-y divide-[#E4E7EC] rounded-[16px] border border-[#E4E7EC] bg-white">
            {HOMEPAGE_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FFFDF7] sm:px-6"
                  >
                    <span className="font-heading text-[15px] font-bold text-[#101828] sm:text-base">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#667085] transition-transform ${
                        isOpen ? 'rotate-180 text-[#A16207]' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-5 pb-5 text-sm leading-relaxed text-[#344054] sm:px-6">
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
