import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Fingerprint,
  FlaskConical,
  Headset,
  LayoutDashboard,
  Lock,
  MapPinned,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
  Workflow,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  LaboratoryApplicationSection,
  PartnershipContactSection,
} from '../components/partner/LaboratoryPartnerForm';
import {
  bookingJourneyImages,
  healthConcernImages,
  heroImages,
  lifeStageImages,
  packageImages,
  partnerImages,
} from '../config/illustrationRegistry';

const VALUE_HIGHLIGHTS = [
  {
    title: 'Expand Your Reach',
    description:
      'Make your diagnostic services discoverable to customers within your supported service areas.',
    Icon: MapPinned,
  },
  {
    title: 'Receive Digital Bookings',
    description:
      'Manage incoming test and health package bookings through a centralized platform.',
    Icon: CalendarCheck,
  },
  {
    title: 'Simplify Coordination',
    description:
      'Coordinate sample collection, laboratory handovers and booking updates through connected workflows.',
    Icon: Workflow,
  },
  {
    title: 'Build Long-Term Growth',
    description:
      'Develop an additional customer acquisition channel without independently building an entire marketplace infrastructure.',
    Icon: TrendingUp,
  },
];

const WHY_PARTNER_ITEMS = [
  {
    num: '01',
    title: 'Reach More Customers',
    description:
      "Make your laboratory's available diagnostic services discoverable to customers searching for tests and health packages in your supported locations.",
    Icon: UsersRound,
  },
  {
    num: '02',
    title: 'Additional Booking Opportunities',
    description:
      'Access an additional digital channel for receiving bookings without depending entirely on walk-in customers.',
    Icon: TrendingUp,
  },
  {
    num: '03',
    title: 'Coordinated Home Sample Collection',
    description:
      'Receive samples collected by qualified professionals through an organized booking and collection workflow, subject to service availability.',
    Icon: Building2,
  },
  {
    num: '04',
    title: 'Digital Operations Management',
    description:
      'Manage assigned bookings, sample handovers, test processing updates and report submissions through authorized workflows.',
    Icon: LayoutDashboard,
  },
  {
    num: '05',
    title: 'Transparent Commercial Arrangements',
    description:
      'Access agreed pricing, applicable platform charges and settlement information according to your partnership agreement.',
    Icon: Wallet,
  },
  {
    num: '06',
    title: 'Dedicated Operational Coordination',
    description:
      'Work with the relevant Pathline regional operations team for onboarding, booking-related issues and partnership support.',
    Icon: Headset,
  },
];

const PARTNERSHIP_STEPS = [
  {
    step: '01',
    title: 'Customer Books a Test',
    description:
      'Customers browse available tests and health packages, select an eligible laboratory and schedule sample collection.',
    imageSrc: bookingJourneyImages.stepBookTest,
  },
  {
    step: '02',
    title: 'Collection Professional Assigned',
    description:
      'Pathline coordinates the assignment of an eligible sample collection professional based on location, appointment slot and operational availability.',
    imageSrc: bookingJourneyImages.stepTrackCollection,
  },
  {
    step: '03',
    title: 'Doorstep Sample Collection',
    description:
      "A qualified professional collects the required samples from the customer's selected location following approved collection procedures.",
    imageSrc: bookingJourneyImages.stepSampleCollection,
  },
  {
    step: '04',
    title: 'Sample Handover',
    description:
      'Collected samples are transported and handed over to the designated laboratory according to applicable specimen handling requirements.',
    imageSrc: bookingJourneyImages.stepLabDelivery,
  },
  {
    step: '05',
    title: 'Laboratory Testing',
    description:
      'The laboratory receives the samples, performs the required tests and verifies the results through authorized clinical personnel.',
    imageSrc: bookingJourneyImages.stepLabTesting,
  },
  {
    step: '06',
    title: 'Secure Digital Report Delivery',
    description:
      'The verified report is released through the authorized report submission workflow and made available securely to the appropriate customer.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
  },
];

const PATHLINE_RESPONSIBILITIES = [
  'Digital customer discovery and booking.',
  'Marketplace test and package listings.',
  'Serviceability and appointment coordination.',
  'Sample collection professional assignment.',
  'Sample handover coordination.',
  'Customer booking notifications.',
  'Payment processing where applicable.',
  'Settlement tracking according to agreed terms.',
  'Digital report delivery infrastructure.',
  'Regional operational support.',
];

const LAB_RESPONSIBILITIES = [
  'Maintaining applicable laboratory registrations and licenses.',
  'Providing accurate test catalogues and pricing information.',
  'Maintaining appropriate laboratory infrastructure.',
  'Sample acceptance and quality assessment.',
  'Diagnostic testing and analysis.',
  'Internal quality control.',
  'Clinical verification of reports.',
  'Accurate and timely report submission.',
  'Communicating sample rejection or processing delays.',
  'Maintaining applicable healthcare and laboratory standards.',
];

const DASHBOARD_CAPABILITIES = [
  'Incoming laboratory bookings',
  'Expected sample deliveries',
  'Sample received confirmation',
  'Sample acceptance or rejection',
  'Test processing status',
  'Authorized report submission',
  'Test and package catalogue',
  'Pricing information',
  'Booking history',
  'Settlement records',
  'Operational support requests',
];

const PARTNER_TYPES = [
  {
    title: 'Independent Pathology Laboratories',
    description:
      'For established laboratories providing pathology and blood testing services within their local areas.',
    imageSrc: partnerImages.laboratoryPartner,
  },
  {
    title: 'Diagnostic Centres',
    description:
      'For diagnostic businesses offering supported laboratory testing and health packages.',
    imageSrc: healthConcernImages.thyroid!,
  },
  {
    title: 'Multi-Branch Laboratory Networks',
    description:
      'For laboratory businesses operating multiple branches across cities or regions.',
    imageSrc: heroImages.labComparison,
  },
  {
    title: 'Hospital-Based Laboratories',
    description:
      'For hospital-operated diagnostic laboratories interested in participating in an external booking network, subject to eligibility.',
    imageSrc: packageImages['package-shield']!,
  },
];

const BASIC_REQUIREMENTS = [
  'Valid applicable laboratory registrations and licenses.',
  'Qualified laboratory personnel.',
  'Appropriate diagnostic infrastructure.',
  'Established sample handling and quality control procedures.',
  'Ability to provide authorized diagnostic reports.',
  'Defined test catalogue and processing turnaround times.',
  'Willingness to follow agreed operational procedures.',
  "Successful completion of Pathline's verification process.",
];

const COMMERCIAL_CARDS = [
  {
    title: 'Agreed Test Pricing',
    description:
      'Laboratory test prices, health package prices and applicable marketplace pricing arrangements are established during commercial onboarding.',
  },
  {
    title: 'Clear Platform Charges',
    description:
      'Any applicable commissions, service charges or other deductions are communicated through the partnership agreement before activation.',
  },
  {
    title: 'Organized Payment Settlements',
    description:
      'Eligible booking payments are reconciled and settled according to the agreed settlement schedule and applicable deductions.',
  },
  {
    title: 'Accessible Transaction Records',
    description:
      'Authorized partners can access available booking, transaction and settlement information through the applicable management workflow.',
  },
];

const ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Submit Your Application',
    description: 'Provide basic laboratory details, contact information and operating locations.',
  },
  {
    step: '02',
    title: 'Initial Discussion',
    description:
      'The relevant Pathline partnership team reviews your enquiry and discusses your laboratory capabilities and service requirements.',
  },
  {
    step: '03',
    title: 'Document Verification',
    description:
      'Submit the applicable business, laboratory, accreditation and operational documents through an authorized verification process.',
  },
  {
    step: '04',
    title: 'Commercial and Operational Onboarding',
    description:
      'Finalize test catalogues, pricing arrangements, service areas, sample handover procedures, settlement terms and partnership agreements.',
  },
  {
    step: '05',
    title: 'Activation and Go Live',
    description:
      'After successful verification, agreement completion and operational readiness checks, activate the laboratory account and enable eligible marketplace listings.',
  },
];

const TRUST_CARDS = [
  {
    title: 'Laboratory Verification',
    description:
      'Partner applications undergo appropriate business and credential verification before activation.',
    Icon: ShieldCheck,
  },
  {
    title: 'Sample Traceability',
    description:
      'Support documented sample collection, transportation and handover records through the available operational workflow.',
    Icon: Fingerprint,
  },
  {
    title: 'Clinical Accountability',
    description:
      'Diagnostic reports remain subject to verification and authorization by qualified laboratory personnel.',
    Icon: FileCheck2,
  },
  {
    title: 'Patient Data Privacy',
    description:
      'Access to patient information and reports must be restricted to authorized individuals according to operational requirements and applicable privacy obligations.',
    Icon: Lock,
  },
];

const LAB_FAQS = [
  {
    q: "What is Pathline's laboratory partnership programme?",
    a: 'Pathline connects diagnostic laboratories with customers through a digital marketplace and coordinated sample collection workflows. Eligible laboratories can offer their supported tests and health packages through the platform after successful onboarding.',
  },
  {
    q: 'Who can apply to become a laboratory partner?',
    a: 'Independent pathology laboratories, diagnostic centres, laboratory networks and eligible hospital-based laboratories can submit a partnership enquiry.',
  },
  {
    q: 'Will Pathline perform the diagnostic tests?',
    a: 'No. Under the marketplace partnership model, the designated laboratory performs the diagnostic tests and remains responsible for clinical verification and report accuracy.',
  },
  {
    q: 'Who collects samples from customers?',
    a: 'Eligible, trained sample collection professionals are assigned through the operational workflow. Collection and transportation arrangements depend on the service area, test requirements and agreed procedures.',
  },
  {
    q: 'Can I register multiple laboratory branches?',
    a: "Yes, multi-branch laboratories can express their interest during the application process. Each branch's location, capabilities and eligibility must be evaluated during onboarding.",
  },
  {
    q: 'Is NABL accreditation mandatory?',
    a: "Eligibility depends on applicable requirements, the proposed diagnostic services and Pathline's approved partner onboarding policy. Accreditation information is collected and verified during onboarding where relevant.",
  },
  {
    q: 'Can my laboratory decide its test prices?',
    a: 'Test prices and applicable marketplace commercial arrangements are discussed and finalized during the partnership onboarding process.',
  },
  {
    q: 'Does Pathline charge a commission?',
    a: 'Any applicable commission, platform fee or service charge is communicated through the agreed commercial terms before activation.',
  },
  {
    q: 'How will my laboratory receive payments?',
    a: 'Payment reconciliation and settlements are handled according to the agreed partnership arrangement and settlement schedule.',
  },
  {
    q: 'How are diagnostic reports delivered?',
    a: 'Reports authorized by qualified laboratory personnel are submitted through the approved workflow and made available securely to the appropriate customer.',
  },
  {
    q: 'What happens if a sample is unsuitable for testing?',
    a: 'The laboratory records the rejection or processing issue and communicates it through the approved operational workflow. Recollection or other resolution is coordinated according to the applicable procedures.',
  },
  {
    q: 'Can I continue operating my existing laboratory business?',
    a: 'The partnership is intended to provide an additional digital booking channel. Any exclusivity or other commercial restrictions must be explicitly defined in the partnership agreement.',
  },
  {
    q: 'How long does onboarding take?',
    a: 'Onboarding duration depends on document verification, laboratory capabilities, commercial discussions and operational readiness.',
  },
  {
    q: 'Does submitting an application guarantee approval?',
    a: 'No. All applications are subject to eligibility assessment, verification and final partnership approval.',
  },
  {
    q: 'How can I contact the Pathline partnership team?',
    a: 'Use the dedicated partnership contact options provided on this page to discuss eligibility, commercial arrangements or application-related questions.',
  },
];

export function LaboratoryPartnerPage() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);
  const [hideStickyCta, setHideStickyCta] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Become a Laboratory Partner | Pathline Diagnostics';
    let meta = document.querySelector('meta[name="description"]');
    const createdMeta = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    const prevDesc = meta.getAttribute('content') ?? '';
    meta.setAttribute(
      'content',
      'Partner with Pathline Diagnostics to make your laboratory services discoverable through digital bookings, coordinated sample collection and secure diagnostic report delivery. Explore partnership benefits and apply online.',
    );
    return () => {
      document.title = prevTitle;
      if (createdMeta) {
        meta?.remove();
      } else {
        meta?.setAttribute('content', prevDesc);
      }
    };
  }, []);

  useEffect(() => {
    const formEl = document.getElementById('laboratory-application');
    if (!formEl || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setHideStickyCta(entry.isIntersecting);
      },
      { threshold: 0.08 },
    );
    observer.observe(formEl);
    return () => observer.disconnect();
  }, []);

  return (
    <MainLayout>
      <div className="bg-white">
        {/* Laboratory Collaboration Application Form (immediately visible like Collection Partner page) */}
        <LaboratoryApplicationSection />

        {/* 2. Partnership Hero Banner */}
        <section className="border-b border-[#F3DC9A]/60 bg-white py-7 lg:py-7">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#A16207]">
                  PATHLINE LABORATORY PARTNER NETWORK
                </p>
                <h1 className="mt-3 font-heading text-[32px] font-extrabold leading-[1.15] tracking-tight text-[#101828] sm:text-[42px] lg:text-[48px]">
                  Your Laboratory.{' '}
                  <span className="rounded-lg bg-[#FDEC00] px-2.5 py-0.5 text-[#101828]">
                    Greater Reach.
                  </span>{' '}
                  More Opportunities.
                </h1>
                <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#344054] sm:text-base">
                  Connect your diagnostic laboratory with customers seeking convenient, reliable
                  healthcare. Partner with Pathline to receive digital bookings, coordinate doorstep
                  sample collection and deliver verified reports through a connected healthcare
                  marketplace.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#laboratory-application"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#FDEC00] px-6 text-sm font-bold text-[#101828] shadow-xs transition-colors hover:bg-[#FDEC00]"
                  >
                    <span>Become a Laboratory Partner</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#how-partnership-works"
                    className="inline-flex h-12 items-center justify-center rounded-[12px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] transition-colors hover:border-[#FDEC00]"
                  >
                    Explore How It Works
                  </a>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#344054]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarCheck className="h-4 w-4 text-[#16803C]" />
                    Digital Booking Management
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Workflow className="h-4 w-4 text-[#16803C]" />
                    Coordinated Sample Collection
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#16803C]" />
                    Transparent Partnership Process
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-[20px] border border-[#FEF3C7] bg-white shadow-[0_12px_32px_rgba(16,24,40,0.08)]">
                  <img
                    src={partnerImages.laboratoryPartner}
                    alt="Diagnostic laboratory professional with testing equipment"
                    className="h-[260px] w-full object-cover sm:h-[320px] lg:h-[360px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Partnership Value Highlights */}
        <section className="border-b border-[#F3DC9A]/60 bg-white py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {VALUE_HIGHLIGHTS.map(({ title, description, Icon }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-heading text-sm font-bold text-[#101828]">{title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#667085]">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. What is the Pathline Laboratory Partnership? */}
        <section className="bg-[#FFFCF2] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-[20px] border border-[#E5E7EB] bg-[#FFF9E7] p-4">
                  <img
                    src={lifeStageImages.adults!}
                    alt="Connected diagnostic healthcare ecosystem"
                    loading="lazy"
                    className="h-[260px] w-full rounded-[14px] object-contain sm:h-[300px]"
                  />
                </div>
              </div>
              <div className="lg:col-span-7">
                <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                  Connecting Your Laboratory to a Wider Healthcare Network
                </h2>
                <p className="mt-2 text-base font-medium text-[#A16207]">
                  Your expertise is diagnostics. Our focus is connecting that expertise with
                  customers through technology and coordinated healthcare operations.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[#344054] sm:text-[15px]">
                  Pathline brings customers, sample collection professionals and diagnostic
                  laboratories together on a single digital platform. Instead of managing every
                  aspect of online customer acquisition and doorstep collection independently,
                  partner laboratories can focus on delivering quality diagnostic services while
                  Pathline coordinates the marketplace experience.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-[#344054]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>
                      Make your tests and health packages available to eligible online customers.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>
                      Receive samples through coordinated collection and transportation workflows.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>
                      Deliver authorized diagnostic reports securely through a digital platform.
                    </span>
                  </li>
                </ul>
                <p className="mt-5 font-heading text-sm font-bold text-[#101828]">
                  Together, we make diagnostic healthcare more accessible, convenient and connected.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Why Partner with Pathline? */}
        <section className="border-y border-[#F3DC9A]/60 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Focus on Diagnostics. Let Technology Expand Your Reach.
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                Discover how a connected marketplace can support your laboratory&apos;s operational
                efficiency and business development.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {WHY_PARTNER_ITEMS.map(({ num, title, description, Icon }) => (
                <article
                  key={num}
                  className="rounded-[16px] border border-[#E5E7EB] bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-heading text-xs font-extrabold text-[#A16207]">
                      {num}
                    </span>
                  </div>
                  <h3 className="mt-4 font-heading text-lg font-bold text-[#101828]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#667085]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6. How the Partnership Works */}
        <section id="how-partnership-works" className="scroll-mt-24 bg-[#FFFCF2] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                From Online Booking to Verified Reports
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                A connected workflow designed to simplify coordination between customers, collection
                professionals and diagnostic laboratories.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {PARTNERSHIP_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="flex flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-xs"
                >
                  <div className="relative h-32 w-full overflow-hidden bg-[#FFF9E7]">
                    <img
                      src={item.imageSrc}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-md bg-[#FDEC00] px-2 py-0.5 text-[11px] font-bold text-[#101828]">
                      STEP {item.step}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-heading text-[15px] font-bold text-[#101828]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Responsibilities of Pathline and the Laboratory */}
        <section className="border-y border-[#F3DC9A]/60 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                A Partnership Built on Clear Responsibilities
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                Pathline and its laboratory partners work together while maintaining clearly defined
                operational and clinical responsibilities.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                    <Workflow className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[#101828]">
                    What Pathline Handles
                  </h3>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-[#344054]">
                  {PATHLINE_RESPONSIBILITIES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#16803C]">
                    <FlaskConical className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-xl font-bold text-[#101828]">
                    What Your Laboratory Handles
                  </h3>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-[#344054]">
                  {LAB_RESPONSIBILITIES.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16803C]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Laboratory Partner Dashboard Showcase */}
        <section className="bg-[#FFFCF2] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <span className="inline-block rounded-full bg-[#FFF2BD] px-3 py-1 text-xs font-bold text-[#A16207]">
                  LABORATORY PORTAL PREVIEW
                </span>
                <h2 className="mt-3 font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                  Your Laboratory Operations, Connected Digitally
                </h2>
                <p className="mt-2 text-[15px] text-[#667085]">
                  Access a centralized workflow for managing your Pathline bookings and diagnostic
                  service operations.
                </p>

                <ul className="mt-6 grid grid-cols-1 gap-2.5 text-sm text-[#344054] sm:grid-cols-2">
                  {DASHBOARD_CAPABILITIES.map((cap) => (
                    <li key={cap} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7">
                  <a
                    href="#partnership-contact"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#101828] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FDEC00] hover:text-[#101828]"
                  >
                    <span>Discuss Your Laboratory Requirements</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-[20px] border border-[#E5E7EB] bg-[#F8FAFC] p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                    <div>
                      <p className="text-xs font-bold text-[#101828]">
                        Pathline Laboratory Portal — Workflow Preview
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        Illustrative representation of authenticated partner portal modules
                      </p>
                    </div>
                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#16803C]">
                      Role-Protected
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[
                      { label: 'Incoming Bookings', desc: 'Slot & patient queue' },
                      { label: 'Sample Handover', desc: 'Confirm receipt or reject' },
                      { label: 'Test Processing', desc: 'Update assay progress' },
                      { label: 'Report Release', desc: 'Authorized clinical upload' },
                      { label: 'Catalogue & Prices', desc: 'Approved test tariffs' },
                      { label: 'Settlements', desc: 'Reconciliation ledger' },
                    ].map((mod) => (
                      <div
                        key={mod.label}
                        className="rounded-xl border border-[#E5E7EB] bg-white p-3.5"
                      >
                        <p className="font-heading text-xs font-bold text-[#101828]">{mod.label}</p>
                        <p className="mt-1 text-[11px] text-[#667085]">{mod.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Who Can Become a Partner? + Eligibility */}
        <section className="border-y border-[#F3DC9A]/60 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Built for Diagnostic Businesses of Every Scale
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                Whether you operate an independent pathology laboratory or a multi-location
                diagnostic network, explore a partnership that aligns with your capabilities.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PARTNER_TYPES.map((item) => (
                <article
                  key={item.title}
                  className="flex flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-xs"
                >
                  <div className="h-36 w-full overflow-hidden bg-[#FFF2BD]/50">
                    <img
                      src={item.imageSrc}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex-1 p-5">
                    <h3 className="font-heading text-base font-bold text-[#101828]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-8 rounded-[18px] border border-[#E5E7EB] bg-white p-6 sm:p-8">
              <h3 className="font-heading text-lg font-bold text-[#101828]">
                Basic Partnership Requirements
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-3 text-sm text-[#344054] sm:grid-cols-2">
                {BASIC_REQUIREMENTS.map((req) => (
                  <div key={req} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>{req}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 10. Commercial Model & Payment Transparency */}
        <section className="bg-[#FFFCF2] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Transparent Terms. Sustainable Partnerships.
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                We believe successful partnerships begin with clear expectations, mutually agreed
                commercial arrangements and transparent operational processes.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {COMMERCIAL_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-6"
                >
                  <h3 className="font-heading text-base font-bold text-[#101828]">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#667085]">{card.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 rounded-[16px] border border-[#FEF3C7] bg-[#FFF9E7] p-5 sm:flex-row sm:items-center">
              <p className="text-xs leading-relaxed text-[#344054] sm:text-sm">
                Commercial arrangements may vary depending on laboratory capabilities, location,
                service requirements and the agreed partnership model. Final terms are discussed
                during onboarding.
              </p>
              <a
                href="#partnership-contact"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FDEC00] px-5 text-xs font-bold text-[#101828] hover:bg-[#FDEC00]"
              >
                Discuss Partnership Terms
              </a>
            </div>
          </div>
        </section>

        {/* 11. Laboratory Onboarding Process */}
        <section className="border-y border-[#F3DC9A]/60 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Getting Started Is Simple
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                Join the Pathline laboratory network through a structured application, verification
                and onboarding process.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {ONBOARDING_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-[16px] border border-[#E5E7EB] bg-white p-5"
                >
                  <span className="inline-block rounded-md bg-[#FFF2BD] px-2.5 py-0.5 font-heading text-xs font-extrabold text-[#A16207]">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 font-heading text-base font-bold text-[#101828]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8">
              <a
                href="#laboratory-application"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FDEC00] px-6 text-sm font-bold text-[#101828] hover:bg-[#FDEC00]"
              >
                <span>Start Your Partnership Application</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        {/* 12. Quality, Security and Trust */}
        <section className="bg-[#FFFCF2] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Healthcare Partnerships Built on Responsibility
              </h2>
              <p className="mt-2 text-[15px] text-[#667085]">
                Reliable diagnostic services require clear quality standards, secure information
                handling and accountable operations.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TRUST_CARDS.map(({ title, description, Icon }) => (
                <div
                  key={title}
                  className="rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-heading text-base font-bold text-[#101828]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 14. Frequently Asked Questions */}
        <section className="border-t border-[#F3DC9A]/60 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-10">
            <h2 className="text-center font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Everything You Need to Know About Partnering with Pathline
            </h2>

            <div className="mt-8 divide-y divide-[#E5E7EB] rounded-[18px] border border-[#E5E7EB] bg-white">
              {LAB_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FFF9E7]"
                    >
                      <span className="font-heading text-sm font-bold text-[#101828] sm:text-[15px]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[#667085] transition-transform ${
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

        {/* 15. Dedicated Partnership Contact */}
        <PartnershipContactSection />

        {/* 16. Final Conversion Banner */}
        <section className="bg-[#FDEC00] py-7">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="font-heading text-[26px] font-extrabold tracking-tight text-[#101828] sm:text-[34px]">
                  Great Diagnostics Deserve Greater Reach.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#101828]/85 sm:text-base">
                  Join a connected diagnostic healthcare network and make your laboratory services
                  more accessible to customers through Pathline.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href="#laboratory-application"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#101828] px-6 text-sm font-bold text-white hover:bg-[#1D2939]"
                  >
                    Become a Pathline Partner
                  </a>
                  <a
                    href="#partnership-contact"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#101828]/30 bg-white px-5 text-sm font-bold text-[#101828] hover:bg-[#FFF9E7]"
                  >
                    Talk to Our Team
                  </a>
                </div>
                <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-[#101828]/80">
                  <Link to="/terms" className="underline">
                    Platform Terms &amp; Conditions
                  </Link>
                  <Link to="/privacy-policy" className="underline">
                    Privacy Policy
                  </Link>
                  <Link to="/contact" className="underline">
                    Contact &amp; Grievance Information
                  </Link>
                </div>
              </div>
              <div className="hidden h-36 w-52 shrink-0 overflow-hidden rounded-[18px] bg-white/90 p-2 lg:block">
                <img
                  src={partnerImages.laboratoryPartner}
                  alt="Pathline laboratory partnership"
                  loading="lazy"
                  className="h-full w-full rounded-[12px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Sticky CTA (hidden when application form is visible) */}
        {!hideStickyCta ? (
          <div className="fixed bottom-16 left-0 right-0 z-30 border-t border-[#E5E7EB] bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-xs lg:hidden">
            <a
              href="#laboratory-application"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#FDEC00] text-sm font-bold text-[#101828]"
            >
              <span>Become a Partner</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        ) : null}
      </div>
    </MainLayout>
  );
}
