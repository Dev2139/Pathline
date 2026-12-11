import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  CheckCircle2,
  FileText,
  FlaskConical,
  Lock,
  Package,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  AccordionItem,
  LoadingSkeleton,
  SectionHeading,
  YellowButton,
} from '../components/ui/Primitives';
import { HealthCategoryCard } from '../components/categories/HealthCategoryCard';
import { PackageCard } from '../components/packages/PackageCard';
import { TestCard } from '../components/tests/TestCard';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { useCategories, useLabs, usePackages, useTests } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import heroImg from '../assets/images/hero-home-collection.jpg';
import wellnessImg from '../assets/images/health-package-wellness.jpg';

const QUICK_ACTIONS = [
  {
    to: '/tests',
    title: 'Book Lab Tests',
    desc: 'Compare individual tests & partner labs',
    icon: FlaskConical,
  },
  {
    to: '/packages',
    title: 'Health Packages',
    desc: 'Preventive checkups for every stage',
    icon: Package,
  },
  {
    to: '/prescription/upload',
    title: 'Upload Prescription',
    desc: 'Assisted test selection from Rx',
    icon: Upload,
  },
  {
    to: '/account/reports',
    title: 'View Reports',
    desc: 'Private encrypted digital locker',
    icon: FileText,
  },
];

const LIFE_STAGES = [
  {
    slug: 'womens-health',
    title: "Women's Health",
    desc: 'Hormonal, thyroid, iron & preventive screening.',
  },
  {
    slug: 'mens-health',
    title: "Men's Health",
    desc: 'Cardiac, metabolic & routine wellness panels.',
  },
  {
    slug: 'senior-citizens',
    title: 'Senior Citizen Care',
    desc: 'Comprehensive geriatric & organ function checks.',
  },
  {
    slug: 'full-body-checkup',
    title: 'Family Wellness',
    desc: 'Essential annual preventive health packages.',
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Choose Your Test', desc: 'Browse tests and health packages.' },
  { step: '02', title: 'Select Lab & Slot', desc: 'Pick an eligible partner lab and time.' },
  { step: '03', title: 'Home Sample Collection', desc: 'Qualified phlebotomist visits your home.' },
  { step: '04', title: 'Laboratory Testing', desc: 'Sample is processed by your chosen lab.' },
  { step: '05', title: 'Secure Digital Report', desc: 'Verified PDF delivered to your locker.' },
];

const WHY_PATHLINE = [
  {
    icon: ShieldCheck,
    title: 'Verified Laboratory Partners',
    desc: 'Every listed diagnostic laboratory undergoes credential verification before going live.',
  },
  {
    icon: UserCheck,
    title: 'Qualified Collection Professionals',
    desc: 'Trained phlebotomists follow approved sample collection and barcode custody protocols.',
  },
  {
    icon: BadgeCheck,
    title: 'Transparent Pricing',
    desc: 'Compare laboratory prices, included parameters, and turnaround times upfront.',
  },
  {
    icon: Lock,
    title: 'Secure Digital Reports',
    desc: 'Reports are stored privately and never shared in SMS, email bodies, or public URLs.',
  },
];

const FAQS = [
  {
    question: 'How do I book a blood test with home sample collection?',
    answer:
      'Select your city and PIN code, choose a test or health package, select an eligible partner laboratory, pick a collection slot, and confirm your booking.',
  },
  {
    question: 'Can I choose my preferred diagnostic laboratory?',
    answer:
      'Yes. Pathline is a multi-laboratory marketplace—you can compare partner laboratories and select the lab that best fits your needs.',
  },
  {
    question: 'Do I need to fast before my test?',
    answer:
      'Fasting depends on the test. Any fasting or preparation requirement is clearly displayed on each test card and during checkout.',
  },
  {
    question: 'How do I access my medical reports securely?',
    answer:
      'Once verified and published by the laboratory signatory, your report is available exclusively inside your authenticated My Reports locker.',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const { data: categories = [], isLoading: catLoading } = useCategories();
  const { data: tests = [], isLoading: testLoading } = useTests();
  const { data: packages = [], isLoading: pkgLoading } = usePackages();
  const { data: labs = [], isLoading: labLoading } = useLabs(
    selectedLocation?.cityName ? { city: selectedLocation.cityName } : undefined,
  );

  return (
    <MainLayout>
      {/* 01. Main Promotional Hero (60:40 layout) */}
      <section className="border-b border-[#FDE68A]/70 bg-[#FFF9E5]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-16 lg:py-10">
          <div className="lg:col-span-7">
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#101828] sm:text-5xl lg:text-[52px] lg:leading-[1.1]">
              Trusted lab tests.{' '}
              <span className="text-[#A16207]">Collected at home.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#344054]">
              Choose from trusted partner laboratories, book convenient home sample collection and
              access your reports securely online.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <YellowButton size="lg" onClick={() => navigate('/tests')}>
                Book a Lab Test
              </YellowButton>
              <YellowButton variant="outline" size="lg" onClick={() => navigate('/packages')}>
                Explore Health Packages
              </YellowButton>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#344054]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" /> Verified partner labs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" /> Qualified phlebotomists
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" /> Private digital reports
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[20px] border-4 border-white bg-white shadow-lg">
              <img
                src={heroImg}
                alt="Qualified healthcare professional preparing a home sample collection kit"
                className="h-[260px] w-full object-cover sm:h-[320px] lg:h-[350px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 02. Quick Service Actions */}
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center gap-3.5 rounded-2xl border border-[#E4E7EC] bg-white p-4 transition-colors hover:border-[#FFCC00] hover:bg-[#FFF9E5]/60"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] group-hover:bg-[#FFCC00] group-hover:text-[#101828]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#101828] truncate">{item.title}</h2>
                  <p className="text-xs text-[#667085] line-clamp-1">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 03. Shop by Health Concern */}
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <SectionHeading
          title="Explore Tests by Health Concern"
          subtitle="Find available tests and checkups by health category."
          action={
            <Link to="/tests" className="text-sm font-bold text-[#A16207] hover:underline">
              View All Categories →
            </Link>
          }
        />
        <div className="mt-5">
          {catLoading ? (
            <LoadingSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {categories.slice(0, 10).map((cat) => (
                <HealthCategoryCard key={cat.id} category={cat} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 04. Most-Booked / Popular Lab Tests */}
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <SectionHeading
          title="Popular Lab Tests"
          subtitle="Individual pathology tests with transparent turnaround and partner lab pricing."
          action={
            <Link to="/tests" className="text-sm font-bold text-[#A16207] hover:underline">
              View All Tests →
            </Link>
          }
        />
        <div className="mt-5">
          {testLoading ? (
            <LoadingSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {tests.slice(0, 8).map((test) => (
                <TestCard key={test.id} test={test} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 05. Popular Health Packages */}
      <section className="border-y border-[#E4E7EC] bg-white py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <SectionHeading
            title="Health Checkup Packages"
            subtitle="Explore preventive health packages from our partner laboratories."
            action={
              <YellowButton variant="outline" size="sm" onClick={() => navigate('/packages')}>
                View All Packages
              </YellowButton>
            }
          />
          <div className="mt-5">
            {pkgLoading ? (
              <LoadingSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {packages.slice(0, 4).map((pkg) => (
                  <PackageCard key={pkg.id} pkg={pkg} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 06. Packages for Every Life Stage */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
        <SectionHeading
          title="Packages for Every Life Stage"
          subtitle="Curated preventive checkups tailored for different age and wellness needs."
        />
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIFE_STAGES.map((stage) => (
            <Link
              key={stage.slug}
              to={`/categories/${stage.slug}`}
              className="group overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white transition-all hover:border-[#FFCC00] hover:shadow-md"
            >
              <div className="h-32 overflow-hidden bg-[#FFF9E5]">
                <img
                  src={wellnessImg}
                  alt={stage.title}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              <div className="p-4">
                <h3 className="flex items-center gap-1.5 text-base font-bold text-[#101828]">
                  <Users className="h-4 w-4 text-[#A16207]" />
                  {stage.title}
                </h3>
                <p className="mt-1 text-xs text-[#667085]">{stage.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 07. Partner Laboratory Showcase */}
      <section className="border-y border-[#FDE68A]/70 bg-[#FFF9E5]/55 py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <SectionHeading
            title={
              selectedLocation?.cityName
                ? `Trusted Laboratories in ${selectedLocation.cityName}`
                : 'Trusted Laboratories in Your City'
            }
            subtitle="Choose the diagnostic laboratory that best suits your requirements."
            action={
              <YellowButton size="sm" onClick={() => navigate('/labs')}>
                View All Labs
              </YellowButton>
            }
          />
          <div className="mt-5">
            {labLoading ? (
              <LoadingSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {labs.slice(0, 4).map((lab) => (
                  <LaboratoryCard key={lab.id} lab={lab} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 08. How Pathline Works (5 steps) */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
        <SectionHeading
          title="How Pathline Works"
          subtitle="Five clear steps from choosing your test to receiving your verified report."
        />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFCC00] font-heading text-xs font-extrabold text-[#101828]">
                {item.step}
              </span>
              <h3 className="mt-3 text-sm font-bold text-[#101828]">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#667085]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 09. Why Choose Pathline */}
      <section className="border-y border-[#E4E7EC] bg-white py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <SectionHeading title="Why Choose Pathline" />
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_PATHLINE.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5">
                  <Icon className="h-6 w-6 text-[#A16207]" />
                  <h3 className="mt-3 text-sm font-bold text-[#101828]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#344054]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Frequently Asked Questions */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
        <SectionHeading title="Frequently Asked Questions" />
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {FAQS.map((item, idx) => (
            <AccordionItem
              key={item.question}
              question={item.question}
              answer={item.answer}
              defaultOpen={idx === 0}
            />
          ))}
        </div>
      </section>
    </MainLayout>
  );
};
