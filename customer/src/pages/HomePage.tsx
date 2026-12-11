import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  FileText,
  FlaskConical,
  Home,
  Lock,
  Package,
  Scale,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  AccordionItem,
  LoadingSkeleton,
  SectionHeading,
  StatusBadge,
  YellowButton,
} from '../components/ui/Primitives';
import { HealthCategoryCard } from '../components/categories/HealthCategoryCard';
import { PackageCard } from '../components/packages/PackageCard';
import { TestCard } from '../components/tests/TestCard';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { useCategories, useLabs, usePackages, useTests } from '../hooks/useMarketplace';
import heroImg from '../assets/images/hero-home-collection.jpg';
import labImg from '../assets/images/partner-lab-modern.jpg';
import wellnessImg from '../assets/images/health-package-wellness.jpg';

const TRUST_ITEMS = [
  { icon: ShieldCheck, title: 'Verified Partner Labs', desc: 'Reviewed laboratory credentials' },
  { icon: UserCheck, title: 'Qualified Professionals', desc: 'Trained phlebotomists at your door' },
  { icon: Home, title: 'Doorstep Collection', desc: 'Morning & flexible home slots' },
  { icon: BadgeCheck, title: 'Transparent Pricing', desc: 'Compare tests upfront across labs' },
  { icon: Lock, title: 'Secure Digital Reports', desc: 'Private, encrypted report locker' },
];

const QUICK_ACTIONS = [
  {
    to: '/tests',
    title: 'Book Lab Tests',
    desc: 'Search individual blood & diagnostic tests with transparent lab pricing.',
    icon: FlaskConical,
    bg: 'bg-[#FFF9E5]',
  },
  {
    to: '/packages',
    title: 'Explore Health Packages',
    desc: 'Curated full-body, diabetes, thyroid & preventive wellness panels.',
    icon: Package,
    bg: 'bg-[#F0FDF4]',
  },
  {
    to: '/prescription/upload',
    title: 'Upload Prescription',
    desc: 'Share your doctor’s prescription for guided test selection.',
    icon: Upload,
    bg: 'bg-[#EFF6FF]',
  },
  {
    to: '/account/reports',
    title: 'Access My Reports',
    desc: 'View and download verified diagnostic reports privately online.',
    icon: FileText,
    bg: 'bg-[#FFF4C2]/60',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Book your test',
    desc: 'Compare partner laboratories, check preparation rules, and pick a convenient slot.',
  },
  {
    step: '02',
    title: 'Sample collected at home',
    desc: 'A qualified phlebotomist arrives on time, verifies your booking OTP, and seals barcoded vials.',
  },
  {
    step: '03',
    title: 'Processed at selected lab',
    desc: 'Your sample is transported under temperature-monitored custody to your chosen lab.',
  },
  {
    step: '04',
    title: 'Receive report securely',
    desc: 'Authorized clinical signatories publish your verified PDF directly to your private locker.',
  },
];

const FAQS = [
  {
    question: 'How do I book a diagnostic test with home sample collection?',
    answer:
      'Enter your PIN code in the location bar, select your preferred lab test or health package, choose a patient profile and morning/afternoon slot, and complete checkout securely.',
  },
  {
    question: 'Do I need to fast before my blood test?',
    answer:
      'Fasting depends on the test. Panels like Lipid Profile or Fasting Blood Glucose typically require 8–12 hours of overnight fasting (plain water is permitted). Preparation requirements are shown clearly on every test card and at checkout.',
  },
  {
    question: 'Can I choose which laboratory processes my sample?',
    answer:
      'Yes. You can browse partner laboratories directly or use our Compare Labs tool to evaluate price, turnaround time, and credentials side-by-side before booking.',
  },
  {
    question: 'How are my medical reports kept confidential?',
    answer:
      'Reports are stored in private encrypted storage and are only accessible inside your authenticated portal by the patient or explicitly authorized family representatives. We never send test results in SMS or email bodies.',
  },
  {
    question: 'What is your cancellation and refund policy?',
    answer:
      'Bookings cancelled prior to sample collection are eligible for cancellation and refund back to the original payment method as per the policy shown at checkout.',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { data: categories = [], isLoading: catLoading } = useCategories();
  const { data: packages = [], isLoading: pkgLoading } = usePackages();
  const { data: tests = [], isLoading: testLoading } = useTests();
  const { data: labs = [], isLoading: labLoading } = useLabs();

  return (
    <MainLayout>
      {/* Section 4: Hero Section */}
      <section className="relative overflow-hidden bg-[#FFF9E5] border-b border-[#FDE68A]/70">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-16 lg:py-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#A16207]">
              <Sparkles className="h-3.5 w-3.5 text-[#FFCC00]" />
              Diagnostic Healthcare, Reimagined
            </span>

            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-[#101828] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Better health{' '}
              <span className="relative inline-block">
                <span className="relative z-10 text-[#A16207]">begins at home.</span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-0 right-0 h-3 rounded bg-[#FFCC00]/55"
                />
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#344054] sm:text-lg">
              Choose trusted laboratories, book diagnostic tests and enjoy convenient doorstep
              sample collection with secure digital reports.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <YellowButton size="lg" onClick={() => navigate('/tests')}>
                Explore Lab Tests
                <ArrowRight className="h-4 w-4" />
              </YellowButton>
              <YellowButton variant="outline" size="lg" onClick={() => navigate('/labs')}>
                Find Laboratories
              </YellowButton>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#344054]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                Qualified collection professionals
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                Home sample collection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                Secure digital reports
              </span>
            </div>
          </motion.div>

          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="absolute -right-6 -top-6 h-56 w-56 rounded-full bg-[#FFCC00]/35 blur-2xl"
            />
            <div className="relative overflow-hidden rounded-[20px] border-4 border-white bg-white shadow-xl">
              <img
                src={heroImg}
                alt="Qualified phlebotomist preparing a sterile home blood sample collection kit"
                className="h-[280px] w-full object-cover sm:h-[360px] lg:h-[400px]"
              />

              {/* Floating Appointment Card */}
              <div className="absolute bottom-4 left-4 hidden rounded-2xl border border-[#E4E7EC] bg-white/95 p-3.5 shadow-lg backdrop-blur-sm sm:flex sm:items-center sm:gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                  <CalendarCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#101828]">Doorstep Slot Confirmed</p>
                  <p className="text-[11px] text-[#667085]">Barcoded sample • Live tracking</p>
                </div>
              </div>

              {/* Floating Secure Report Chip */}
              <div className="absolute right-4 top-4 hidden rounded-xl border border-[#E4E7EC] bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm sm:flex sm:items-center sm:gap-2">
                <Lock className="h-4 w-4 text-[#15803D]" />
                <span className="text-xs font-semibold text-[#101828]">Private Report Locker</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Trust & Service Strip */}
      <section className="border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-4 px-4 py-6 sm:px-8 md:grid-cols-3 lg:grid-cols-5 lg:px-16">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF9E5] text-[#A16207]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#101828]">{item.title}</h3>
                  <p className="text-xs text-[#667085]">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 6: Quick Action Cards */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`group flex flex-col justify-between rounded-2xl border border-[#E4E7EC] ${card.bg} p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-md`}
              >
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#101828] shadow-sm">
                    <Icon className="h-5 w-5 text-[#A16207]" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-[#101828]">{card.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#344054]">{card.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#101828] group-hover:text-[#A16207]">
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section 7: Explore by Health Category */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
        <SectionHeading
          eyebrow="Health Categories"
          title="Explore tests by health concern"
          subtitle="Browse clinically organized diagnostic categories from partner laboratories."
          action={
            <Link to="/tests" className="text-sm font-bold text-[#A16207] hover:underline">
              View All Tests →
            </Link>
          }
        />
        <div className="mt-6">
          {catLoading ? (
            <LoadingSkeleton count={6} className="lg:grid-cols-6" />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {categories.map((cat) => (
                <HealthCategoryCard key={cat.id} category={cat} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 8: Popular Health Packages */}
      <section className="bg-white py-12 border-y border-[#E4E7EC]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <SectionHeading
            eyebrow="Preventive Care"
            title="Health packages designed around you"
            subtitle="Explore comprehensive health checkups from partner laboratories."
            action={
              <YellowButton variant="outline" size="sm" onClick={() => navigate('/packages')}>
                View All Packages
              </YellowButton>
            }
          />
          <div className="mt-6">
            {pkgLoading ? (
              <LoadingSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {packages.map((pkg) => (
                  <PackageCard key={pkg.id} pkg={pkg} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 9: Popular Lab Tests */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
        <SectionHeading
          eyebrow="Commonly Booked"
          title="Popular diagnostic lab tests"
          subtitle="Individual blood and pathology tests with transparent sample and fasting requirements."
          action={
            <YellowButton variant="outline" size="sm" onClick={() => navigate('/tests')}>
              Browse All Tests
            </YellowButton>
          }
        />
        <div className="mt-6">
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

      {/* Section 10: Partner Laboratory Marketplace */}
      <section className="bg-[#FFF9E5]/55 py-12 border-y border-[#FDE68A]/70">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <SectionHeading
            eyebrow="Multi-Vendor Marketplace"
            title="Discover trusted laboratories near you"
            subtitle="Compare verified partner laboratories, turnaround times, and home collection slots."
            action={
              <YellowButton size="sm" onClick={() => navigate('/labs')}>
                Explore All Labs
              </YellowButton>
            }
          />
          <div className="mt-6">
            {labLoading ? (
              <LoadingSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {labs.map((lab) => (
                  <LaboratoryCard key={lab.id} lab={lab} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 11: Compare Laboratories */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
        <div className="grid grid-cols-1 items-center gap-8 rounded-[20px] border border-[#E4E7EC] bg-white p-6 shadow-sm lg:grid-cols-12 lg:p-10">
          <div className="lg:col-span-5">
            <StatusBadge tone="yellow">
              <Scale className="h-3.5 w-3.5" />
              Side-by-Side Transparency
            </StatusBadge>
            <h2 className="mt-3 text-2xl font-bold text-[#101828] sm:text-3xl">
              One test. Multiple laboratories. Your choice.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#344054]">
              Compare clinically equivalent tests across partner laboratories by total price,
              included parameters, methodology, turnaround time, and available doorstep slots.
            </p>
            <YellowButton className="mt-6" onClick={() => navigate('/compare')}>
              Compare Labs Now
            </YellowButton>
          </div>
          <div className="overflow-x-auto lg:col-span-7">
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] text-xs uppercase text-[#667085]">
                  <th className="py-2.5 pr-4">Laboratory (Demo)</th>
                  <th className="py-2.5 pr-4">Parameters</th>
                  <th className="py-2.5 pr-4">Report Time</th>
                  <th className="py-2.5 text-right">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#101828]">Arogya Central Diagnostics</td>
                  <td className="py-3 pr-4">24 (5-Part)</td>
                  <td className="py-3 pr-4">8 hrs</td>
                  <td className="py-3 text-right font-bold text-[#101828]">₹299</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#101828]">Kaveri Pathology Lab</td>
                  <td className="py-3 pr-4">24 (5-Part)</td>
                  <td className="py-3 pr-4">12 hrs</td>
                  <td className="py-3 text-right font-bold text-[#101828]">₹349</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#101828]">Sahyadri Clinical Labs</td>
                  <td className="py-3 pr-4">18 (3-Part)</td>
                  <td className="py-3 pr-4">18 hrs</td>
                  <td className="py-3 text-right font-bold text-[#101828]">₹279</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 12: Prescription Upload Banner */}
      <section className="mx-auto max-w-[1440px] px-4 py-4 sm:px-8 lg:px-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[20px] bg-[#101828] p-8 text-white sm:flex-row sm:items-center lg:p-10">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFCC00] px-3 py-1 text-xs font-bold text-[#101828]">
              <Lock className="h-3.5 w-3.5" />
              Private & Encrypted Upload
            </span>
            <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              Have a doctor&apos;s prescription?
            </h2>
            <p className="mt-2 text-sm text-[#D0D5DD]">
              Upload your prescription (PDF, JPG, or PNG) and get assistance selecting the exact
              required diagnostic tests before confirming your cart.
            </p>
          </div>
          <YellowButton size="lg" onClick={() => navigate('/prescription/upload')}>
            <Upload className="h-4 w-4" />
            Upload Prescription
          </YellowButton>
        </div>
      </section>

      {/* Section 13: How It Works */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
        <SectionHeading
          eyebrow="Simple 4-Step Flow"
          title="How doorstep diagnostic care works"
          subtitle="From booking to verified digital report delivery with full sample chain of custody."
        />
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCC00] font-heading text-sm font-extrabold text-[#101828]">
                {item.step}
              </span>
              <h3 className="mt-4 text-base font-bold text-[#101828]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 14 & 15: Why Choose Us + Preventive Banner */}
      <section className="bg-white py-12 border-y border-[#E4E7EC]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:px-16">
          <div className="overflow-hidden rounded-[20px] border border-[#E4E7EC] lg:col-span-6">
            <img
              src={labImg}
              alt="Diagnostic laboratory technician inspecting barcoded specimen tubes"
              className="h-[320px] w-full object-cover sm:h-[380px]"
              loading="lazy"
            />
          </div>
          <div className="lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#A16207]">
              Why Choose Us
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#101828] sm:text-3xl">
              Built for clinical integrity and everyday convenience
            </h2>
            <ul className="mt-6 space-y-3 text-sm text-[#344054]">
              {[
                'Convenient doorstep collection by trained phlebotomists',
                'Multiple verified partner laboratories with transparent pricing',
                'Real-time booking & specimen chain-of-custody updates',
                'Private encrypted digital reports signed by authorized signatories',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-4 rounded-2xl border border-[#FDE68A] bg-[#FFF9E5] p-4">
              <img
                src={wellnessImg}
                alt="Preventive wellness checkups"
                className="h-16 w-20 rounded-xl object-cover"
                loading="lazy"
              />
              <div className="flex-1">
                <p className="text-sm font-bold text-[#101828]">Annual Preventive Checkups</p>
                <p className="text-xs text-[#344054]">
                  Compare full-body, senior citizen, and women&apos;s wellness panels.
                </p>
              </div>
              <YellowButton size="sm" onClick={() => navigate('/packages')}>
                Explore
              </YellowButton>
            </div>
          </div>
        </div>
      </section>

      {/* Section 17: FAQs */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
        <SectionHeading
          eyebrow="Common Questions"
          title="Frequently asked questions"
          subtitle="Clear answers about home sample collection, preparation, and report privacy."
        />
        <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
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

      {/* Section 18: Final CTA */}
      <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-8 lg:px-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[20px] border border-[#FDE68A] bg-[#FFF4C2] p-8 sm:flex-row sm:items-center lg:p-12">
          <div>
            <h2 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
              Take the next step towards better health.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#344054]">
              Book individual lab tests or preventive health checkups with trusted doorstep sample
              collection.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <YellowButton size="lg" onClick={() => navigate('/tests')}>
              Explore Tests
            </YellowButton>
            <YellowButton variant="secondary" size="lg" onClick={() => navigate('/labs')}>
              Find a Laboratory
            </YellowButton>
          </div>
        </div>
      </section>
    </MainLayout>
  );
};
