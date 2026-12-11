import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Handshake,
  Headset,
  HeartHandshake,
  LockKeyhole,
  MapPin,
  MapPinned,
  PackageCheck,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  ShieldPlus,
  Smartphone,
  TestTubes,
  Truck,
  Wallet,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  CollectionPartnerContactSection,
  CollectionPartnerForm,
  type CollectionRole,
} from '../components/partner/CollectionPartnerForm';
import {
  bookingJourneyImages,
  heroImages,
  lifeStageImages,
  packageImages,
  partnerImages,
} from '../config/illustrationRegistry';

const OPPORTUNITY_HIGHLIGHTS = [
  {
    title: 'Work in Supported Locations',
    description: 'Receive eligible assignments within your approved operating areas.',
    Icon: MapPinned,
  },
  {
    title: 'Earn Through Completed Assignments',
    description:
      'Receive compensation according to the applicable assignment rates and agreed payment terms.',
    Icon: Wallet,
  },
  {
    title: 'Manage Work Digitally',
    description:
      'Access assigned jobs, appointment details and operational updates through the partner platform.',
    Icon: Smartphone,
  },
  {
    title: 'Contribute to Better Healthcare',
    description:
      'Support convenient diagnostic services through professional collection and transportation.',
    Icon: HeartHandshake,
  },
];

const WHY_JOIN_ITEMS = [
  {
    num: '01',
    title: 'Additional Earning Opportunities',
    description:
      'Access eligible collection or transportation assignments according to customer demand, your approved role and service area.',
    Icon: Wallet,
  },
  {
    num: '02',
    title: 'Location-Based Assignments',
    description:
      'Receive work within configured service areas based on operational requirements and availability.',
    Icon: MapPin,
  },
  {
    num: '03',
    title: 'Availability Management',
    description:
      'Manage your working availability and eligible assignment preferences where supported by the partnership model.',
    Icon: CalendarClock,
  },
  {
    num: '04',
    title: 'Digital Assignment Management',
    description:
      'View assigned jobs, appointment details, task updates and handover requirements through a centralized platform.',
    Icon: Smartphone,
  },
  {
    num: '05',
    title: 'Transparent Payment Records',
    description:
      'Access applicable assignment compensation, completed work records and settlement information.',
    Icon: ReceiptText,
  },
  {
    num: '06',
    title: 'Operational Guidance and Support',
    description:
      'Receive onboarding guidance and access the relevant operational support channels for assignment-related concerns.',
    Icon: Headset,
  },
];

const COLLECTION_WORKFLOW = [
  {
    step: '01',
    title: 'Set Your Availability',
    description:
      'Set your approved working availability and service area where the platform supports these controls.',
    imageSrc: bookingJourneyImages.stepBookTest,
  },
  {
    step: '02',
    title: 'Receive an Assignment',
    description:
      'Receive eligible collection assignments with appointment details, location, test requirements and applicable compensation information.',
    imageSrc: bookingJourneyImages.stepTrackCollection,
  },
  {
    step: '03',
    title: 'Visit the Customer',
    description:
      "Travel to the customer's selected collection location and complete the required arrival and identity verification procedures.",
    imageSrc: bookingJourneyImages.stepSampleCollection,
  },
  {
    step: '04',
    title: 'Collect the Specimen',
    description:
      'Perform authorized specimen collection following approved professional procedures and safety requirements.',
    imageSrc: bookingJourneyImages.stepLabTesting,
  },
  {
    step: '05',
    title: 'Complete Specimen Handover',
    description:
      'Prepare and hand over properly labelled specimens to the designated laboratory or authorized transportation professional.',
    imageSrc: bookingJourneyImages.stepLabDelivery,
  },
  {
    step: '06',
    title: 'Complete Assignment',
    description:
      'Update the assignment status and become eligible for payment reconciliation according to the agreed compensation terms.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
  },
];

const TRANSPORT_WORKFLOW = [
  {
    step: '01',
    title: 'Receive Transportation Assignment',
    description: 'View eligible pickup and laboratory delivery requirements.',
    imageSrc: bookingJourneyImages.stepTrackCollection,
  },
  {
    step: '02',
    title: 'Reach Authorized Pickup Location',
    description: 'Visit the assigned collection point or authorized sample collection professional.',
    imageSrc: heroImages.homeCollection,
  },
  {
    step: '03',
    title: 'Confirm Specimen Pickup',
    description:
      'Verify the package identifier, documented transport requirements and pickup confirmation without opening sealed specimens.',
    imageSrc: bookingJourneyImages.stepLabDelivery,
  },
  {
    step: '04',
    title: 'Transport Specimens',
    description:
      'Transport the specimens using approved equipment and required handling conditions.',
    imageSrc: partnerImages.collectionPartner,
  },
  {
    step: '05',
    title: 'Deliver to Designated Laboratory',
    description: 'Complete the authorized laboratory handover and obtain the required acknowledgement.',
    imageSrc: partnerImages.laboratoryPartner,
  },
  {
    step: '06',
    title: 'Complete Assignment',
    description:
      'Submit the completion record for operational verification and applicable payment reconciliation.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
  },
];

const SAFETY_CARDS = [
  {
    title: 'Professional Conduct',
    description:
      'Treat customers respectfully, maintain appropriate professional boundaries and follow approved appointment procedures.',
    Icon: Handshake,
  },
  {
    title: 'Hygiene and Infection Prevention',
    description:
      'Qualified collection professionals must follow approved infection prevention and specimen collection protocols.',
    Icon: ShieldPlus,
  },
  {
    title: 'Specimen Integrity',
    description:
      'Maintain correct identification, packaging and documented handling throughout authorized operations.',
    Icon: TestTubes,
  },
  {
    title: 'Safe Transportation',
    description:
      'Follow specimen-specific transportation requirements, applicable time limits and approved handling conditions.',
    Icon: PackageCheck,
  },
  {
    title: 'Patient Information Privacy',
    description:
      'Use patient information only for authorized operational purposes and never share it through unauthorized channels.',
    Icon: LockKeyhole,
  },
  {
    title: 'Incident Reporting and Support',
    description:
      'Report collection failures, accidental exposure, damaged specimens, unsafe situations, delays and other operational incidents through approved channels.',
    Icon: ShieldAlert,
  },
];

const ONBOARDING_STEPS = [
  {
    step: '01',
    title: 'Submit Your Application',
    description: 'Choose your preferred partner role and provide basic personal and location information.',
  },
  {
    step: '02',
    title: 'Initial Screening',
    description:
      'The relevant regional team reviews your application and discusses role eligibility and service availability.',
  },
  {
    step: '03',
    title: 'Document Verification',
    description:
      'Submit the applicable identity, qualification or transportation documents through a secure verification process.',
  },
  {
    step: '04',
    title: 'Commercial and Operational Discussion',
    description:
      'Understand assignment rates, applicable expenses, working arrangements, equipment responsibilities and payment terms.',
  },
  {
    step: '05',
    title: 'Training and Readiness Verification',
    description:
      'Complete the applicable operational orientation, safety onboarding and competency checks.',
  },
  {
    step: '06',
    title: 'Account Activation',
    description:
      'After successful verification, agreement completion and readiness approval, activate the authorized partner role and enable eligible assignments.',
  },
];

const COLLECTION_FAQS = [
  {
    q: 'Who can become a Pathline collection partner?',
    a: 'Eligible qualified healthcare professionals can apply for sample collection roles. Eligible logistics professionals can apply for specimen transportation roles.',
  },
  {
    q: 'Can I join without a medical qualification?',
    a: 'You may apply for an eligible transportation-only role without a clinical qualification, subject to verification and required operational training. Clinical sample collection requires appropriate qualifications and authorization.',
  },
  {
    q: 'Can a transportation partner collect blood samples?',
    a: 'No. Transportation-only partners are not authorized to perform clinical sample collection or invasive procedures.',
  },
  {
    q: 'Can I apply for both partner roles?',
    a: 'Applicants interested in both roles must meet and complete the separate eligibility and verification requirements for each role.',
  },
  {
    q: 'How will I receive assignments?',
    a: 'Eligible assignments are allocated according to the approved role, service area, availability, operational requirements and configured assignment workflow.',
  },
  {
    q: 'Can I choose my working hours?',
    a: 'Availability preferences and working arrangements depend on the applicable partner agreement and supported operational functionality.',
  },
  {
    q: 'How much can I earn?',
    a: 'Earnings depend on completed eligible assignments, approved rates, applicable expenses, service area and demand. Compensation terms are discussed during onboarding.',
  },
  {
    q: 'When will I receive payments?',
    a: 'Payments are reconciled and settled according to the agreed settlement schedule after applicable assignment verification and adjustments.',
  },
  {
    q: 'Is there a joining fee?',
    a: 'Any applicable onboarding charges, equipment costs or other financial requirements are disclosed transparently through the approved commercial arrangements during onboarding.',
  },
  {
    q: 'Do I need my own vehicle?',
    a: 'Transportation requirements depend on the selected role, operating area and approved operational model.',
  },
  {
    q: 'Who provides collection kits and transportation equipment?',
    a: 'Equipment, consumables and transportation responsibilities are communicated during onboarding according to the applicable partnership arrangements.',
  },
  {
    q: 'Will Pathline provide training?',
    a: 'Applicable operational orientation, safety onboarding and competency requirements are communicated during verification.',
  },
  {
    q: 'What happens if a customer cancels an appointment?',
    a: 'Cancellation, rescheduling and any applicable compensation are handled according to the approved assignment and cancellation policies.',
  },
  {
    q: 'What happens if I cannot complete an assignment?',
    a: 'Report the issue through the authorized operational workflow. The relevant team will coordinate the appropriate resolution.',
  },
  {
    q: 'What happens if a specimen is damaged or rejected?',
    a: 'The incident must be recorded and escalated through the approved workflow. Recollection, investigation or other resolution will be coordinated according to the applicable procedures.',
  },
  {
    q: 'Is this a permanent job?',
    a: 'The nature of the engagement, applicable benefits and contractual relationship are communicated during onboarding. Submitting an application does not constitute an employment offer.',
  },
  {
    q: 'Can I work in multiple cities?',
    a: 'Service areas depend on approved locations, role eligibility and operational configuration. Additional locations may require separate authorization.',
  },
  {
    q: 'How long does verification take?',
    a: 'Verification duration depends on documentation, eligibility, operational readiness and service availability.',
  },
  {
    q: 'Does submitting an application guarantee approval?',
    a: 'No. All applications are subject to eligibility assessment, verification and final authorization.',
  },
  {
    q: 'How can I contact the partner support team?',
    a: 'Use the official contact options provided on this page for application, onboarding or operational enquiries.',
  },
];

export function CollectionPartnerPage() {
  const [selectedRole, setSelectedRole] = useState<CollectionRole>('PHLEBOTOMIST');
  const [workflowTab, setWorkflowTab] = useState<'collection' | 'transport'>('collection');
  const [docTab, setDocTab] = useState<'common' | 'phlebotomist' | 'transport'>('common');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);
  const [hideStickyCta, setHideStickyCta] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Become a Collection Partner | Pathline Diagnostics';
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
      "Join Pathline's network of qualified phlebotomists and specimen transportation partners. Explore eligible assignments, partner requirements, payment arrangements and apply online.",
    );
    return () => {
      document.title = prevTitle;
      if (createdMeta) meta?.remove();
      else meta?.setAttribute('content', prevDesc);
    };
  }, []);

  useEffect(() => {
    const el = document.getElementById('collection-partner-application');
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setHideStickyCta(entry.isIntersecting);
      },
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const chooseRoleAndScroll = (role: CollectionRole) => {
    setSelectedRole(role);
    const formEl = document.getElementById('collection-partner-application');
    formEl?.scrollIntoView({ behavior: 'smooth' });
  };

  const workflowSteps = workflowTab === 'collection' ? COLLECTION_WORKFLOW : TRANSPORT_WORKFLOW;

  return (
    <MainLayout>
      <div className="bg-white">
        {/* 2. Collection Partner Recruitment Hero */}
        <section className="border-b border-[#E5E7EB] bg-[#FFF9E7] py-7 sm:py-9">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#A16207]">
                  PATHLINE COLLECTION PARTNER NETWORK
                </p>
                <h1 className="mt-2.5 font-heading text-[32px] font-extrabold leading-[1.15] tracking-tight text-[#101828] sm:text-[42px] lg:text-[46px]">
                  Build Your Career. Make Healthcare{' '}
                  <span className="rounded-lg bg-[#FFC700] px-2.5 py-0.5 text-[#101828]">
                    More Accessible.
                  </span>
                </h1>
                <p className="mt-3.5 max-w-2xl text-[15px] leading-relaxed text-[#344054] sm:text-base">
                  Join Pathline&apos;s network of qualified sample collection professionals and
                  specimen transportation partners. Access eligible assignments, manage your work
                  digitally and contribute to making diagnostic healthcare more accessible.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href="#collection-partner-application"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#FFC700] px-6 text-sm font-bold text-[#101828] shadow-xs transition-colors hover:bg-[#EAB308]"
                  >
                    <span>Become a Collection Partner</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#partner-roles"
                    className="inline-flex h-12 items-center justify-center rounded-[12px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] transition-colors hover:border-[#FFC700]"
                  >
                    Explore Partner Roles
                  </a>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#344054]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinned className="h-4 w-4 text-[#16803C]" />
                    Location-Based Opportunities
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-4 w-4 text-[#16803C]" />
                    Transparent Assignment Payments
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Headset className="h-4 w-4 text-[#16803C]" />
                    Structured Partner Support
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-[20px] border border-[#FEF3C7] bg-white shadow-[0_12px_32px_rgba(16,24,40,0.08)]">
                  <img
                    src={heroImages.homeCollection}
                    alt="Qualified Indian phlebotomist and collection kit"
                    className="h-[250px] w-full object-cover sm:h-[300px] lg:h-[340px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Compact Opportunity Highlights */}
        <section className="border-b border-[#E5E7EB] bg-white py-6">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {OPPORTUNITY_HIGHLIGHTS.map(({ title, description, Icon }) => (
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

        {/* 4. Choose Your Partner Role */}
        <section id="partner-roles" className="scroll-mt-24 bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Find the Right Opportunity for Your Skills
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Choose a partner role based on your qualifications, professional experience and
                operational capabilities.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Role A: Qualified Phlebotomist */}
              <article className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-[#FFF9E7] p-6 sm:p-7">
                <div>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <span className="inline-block rounded-full bg-[#FFC700] px-3 py-0.5 text-[11px] font-bold text-[#101828]">
                        CLINICAL COLLECTION ROLE
                      </span>
                      <h3 className="mt-2 font-heading text-xl font-bold text-[#101828]">
                        Become a Sample Collection Professional
                      </h3>
                    </div>
                    <img
                      src={lifeStageImages.men!}
                      alt="Sample collection professional illustration"
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#FEF3C7] bg-white object-cover"
                    />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#344054]">
                    Use your professional healthcare qualifications to provide authorized doorstep
                    sample collection services and support customers throughout their diagnostic
                    journey.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 rounded-[14px] border border-[#E5E7EB] bg-white p-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="font-bold text-[#101828]">Responsibilities</p>
                      <ul className="mt-2 space-y-1.5 text-[#344054]">
                        <li>• Visit customers for scheduled appointments</li>
                        <li>• Perform authorized specimen collection</li>
                        <li>• Follow approved hygiene protocols</li>
                        <li>• Maintain accurate specimen records</li>
                        <li>• Coordinate laboratory handover</li>
                      </ul>
                    </div>
                    <div>
                      <p className="font-bold text-[#101828]">Eligibility Summary</p>
                      <ul className="mt-2 space-y-1.5 text-[#344054]">
                        <li>• Recognized healthcare qualifications</li>
                        <li>• Verified professional credentials</li>
                        <li>• Required practical competency</li>
                        <li>• Completion of applicable onboarding</li>
                      </ul>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => chooseRoleAndScroll('PHLEBOTOMIST')}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#101828] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FFC700] hover:text-[#101828]"
                >
                  <span>Apply as a Phlebotomist</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </article>

              {/* Role B: Specimen Transportation Partner */}
              <article className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-[#F8FAFC] p-6 sm:p-7">
                <div>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <span className="inline-block rounded-full bg-[#FFF2BD] px-3 py-0.5 text-[11px] font-bold text-[#A16207]">
                        MEDICAL LOGISTICS ROLE
                      </span>
                      <h3 className="mt-2 font-heading text-xl font-bold text-[#101828]">
                        Become a Specimen Transportation Partner
                      </h3>
                    </div>
                    <img
                      src={packageImages['package-shield']!}
                      alt="Specimen transportation professional illustration"
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#E5E7EB] bg-white object-contain p-1"
                    />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#344054]">
                    Support diagnostic operations by safely transporting properly packaged medical
                    specimens between authorized collection points and partner laboratories.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-4 rounded-[14px] border border-[#E5E7EB] bg-white p-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="font-bold text-[#101828]">Responsibilities</p>
                      <ul className="mt-2 space-y-1.5 text-[#344054]">
                        <li>• Receive specimen transportation jobs</li>
                        <li>• Pick up sealed specimen packages</li>
                        <li>• Maintain required transport conditions</li>
                        <li>• Deliver specimens to designated labs</li>
                        <li>• Confirm secure handover</li>
                      </ul>
                    </div>
                    <div>
                      <p className="font-bold text-[#101828]">Eligibility Summary</p>
                      <ul className="mt-2 space-y-1.5 text-[#344054]">
                        <li>• Valid identity &amp; required documentation</li>
                        <li>• Suitable transportation arrangements</li>
                        <li>• Applicable driving licence &amp; vehicle docs</li>
                        <li>• Specimen handling training completion</li>
                      </ul>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => chooseRoleAndScroll('SPECIMEN_TRANSPORTATION')}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#FFC700] px-5 text-sm font-bold text-[#101828] transition-colors hover:bg-[#EAB308]"
                >
                  <span>Apply as a Transportation Partner</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </article>
            </div>
          </div>
        </section>

        {/* 5. Why Join Pathline */}
        <section className="border-y border-[#E5E7EB] bg-[#FFF9E7] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                More Than an Assignment. A Meaningful Professional Opportunity.
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Pathline brings technology, healthcare operations and professional opportunities
                together through a connected partner network.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {WHY_JOIN_ITEMS.map(({ num, title, description, Icon }) => (
                <article
                  key={num}
                  className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-heading text-xs font-extrabold text-[#A16207]">
                      {num}
                    </span>
                  </div>
                  <h3 className="mt-3.5 font-heading text-base font-bold text-[#101828]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6. How Assignments Work (2-Tab Workflow) */}
        <section className="bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                  From Assignment to Completion — A Connected Workflow
                </h2>
                <p className="mt-1.5 text-[15px] text-[#667085]">
                  Understand how Pathline coordinates your work, from receiving an assignment to
                  completing an authorized handover.
                </p>
              </div>

              <div role="tablist" aria-label="Workflow role tabs" className="flex gap-2">
                <button
                  type="button"
                  role="tab"
                  aria-selected={workflowTab === 'collection'}
                  onClick={() => setWorkflowTab('collection')}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    workflowTab === 'collection'
                      ? 'bg-[#101828] text-[#FFC700]'
                      : 'border border-[#E5E7EB] bg-white text-[#344054] hover:border-[#FFC700]'
                  }`}
                >
                  Sample Collection
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={workflowTab === 'transport'}
                  onClick={() => setWorkflowTab('transport')}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    workflowTab === 'transport'
                      ? 'bg-[#101828] text-[#FFC700]'
                      : 'border border-[#E5E7EB] bg-white text-[#344054] hover:border-[#FFC700]'
                  }`}
                >
                  Specimen Transportation
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {workflowSteps.map((item) => (
                <article
                  key={`${workflowTab}-${item.step}`}
                  className="flex flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-xs"
                >
                  <div className="relative h-28 w-full overflow-hidden bg-[#FFF9E7]">
                    <img
                      src={item.imageSrc}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-[#FFC700] px-2 py-0.5 text-[10px] font-bold text-[#101828]">
                      STEP {item.step}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-heading text-sm font-bold text-[#101828]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Earnings and Payment Transparency */}
        <section className="border-y border-[#E5E7EB] bg-[#F8FAFC] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                  Your Work. Clear Compensation. Transparent Payments.
                </h2>
                <p className="mt-1.5 text-[15px] text-[#667085]">
                  Understand how eligible assignments are compensated and how completed work is
                  reconciled through the Pathline partner network.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {[
                    {
                      title: 'Assignment-Based Compensation',
                      desc: 'Determined according to assignment type, service location and agreed partner rate structure.',
                    },
                    {
                      title: 'Collection Assignment Payments',
                      desc: 'Qualified collection professionals receive applicable compensation for eligible completed collections.',
                    },
                    {
                      title: 'Transportation Assignment Payments',
                      desc: 'Transportation partners receive applicable compensation for eligible specimen pickup and delivery.',
                    },
                    {
                      title: 'Payment Settlements & History',
                      desc: 'Verified assignments are reconciled per the agreed settlement schedule with accessible records.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="rounded-[14px] border border-[#E5E7EB] bg-white p-4"
                    >
                      <h3 className="font-heading text-sm font-bold text-[#101828]">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#667085]">{item.desc}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-[14px] border border-[#FEF3C7] bg-[#FFF9E7] p-4 text-xs leading-relaxed text-[#344054]">
                  Compensation, applicable expenses, deductions and settlement arrangements are
                  communicated during onboarding. Assignment availability and actual earnings may
                  vary depending on demand, operating location, role and operational verification.
                </div>

                <div className="mt-5">
                  <a
                    href="#collection-partner-contact"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#101828] px-5 text-sm font-bold text-white hover:bg-[#FFC700] hover:text-[#101828]"
                  >
                    <span>Discuss Partner Earnings</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-[20px] border border-[#E5E7EB] bg-white p-4">
                  <img
                    src={bookingJourneyImages.stepDigitalReport}
                    alt="Partner reviewing assignment settlements digitally"
                    loading="lazy"
                    className="h-64 w-full rounded-[14px] object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Collection Partner Dashboard Showcase */}
        <section className="bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-[#FFF2BD] px-3 py-1 text-xs font-bold text-[#A16207]">
                PARTNER PORTAL PREVIEW
              </span>
              <h2 className="mt-2.5 font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Everything You Need to Manage Your Work
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Stay informed, manage eligible assignments and track your work through a connected
                digital web portal with strict role-based permissions.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-[18px] border border-[#E5E7EB] bg-[#F8FAFC] p-6">
                <h3 className="font-heading text-lg font-bold text-[#101828]">
                  Phlebotomist Portal Scope
                </h3>
                <ul className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#344054] sm:grid-cols-2">
                  {[
                    'Assigned collection jobs',
                    'Appointment & slot details',
                    'Arrival & identity verification',
                    'Sample collection status',
                    'Laboratory handover confirmation',
                    'Assignment history & payouts',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[18px] border border-[#E5E7EB] bg-[#F8FAFC] p-6">
                <h3 className="font-heading text-lg font-bold text-[#101828]">
                  Specimen Transportation Portal Scope
                </h3>
                <ul className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#344054] sm:grid-cols-2">
                  {[
                    'Assigned pickup & delivery jobs',
                    'Sealed specimen pickup confirmation',
                    'Transit & handover updates',
                    'Incident reporting',
                    'Earnings & settlement records',
                    'No access to clinical reports',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Eligibility & Required Documents */}
        <section className="border-y border-[#E5E7EB] bg-[#FFF9E7] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                What You Need to Get Started
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Pathline welcomes eligible professionals who meet the requirements of their selected
                partner role.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6">
                <h3 className="font-heading text-lg font-bold text-[#101828]">
                  For Qualified Phlebotomists
                </h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#344054]">
                  <li>• Meet applicable age and legal eligibility requirements.</li>
                  <li>• Hold recognized healthcare qualifications (DMLT, BMLT, Phlebotomy, Nursing).</li>
                  <li>• Demonstrate specimen collection competency &amp; valid credentials.</li>
                  <li>• Operate within supported service areas &amp; complete safety onboarding.</li>
                </ul>
              </div>

              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6">
                <h3 className="font-heading text-lg font-bold text-[#101828]">
                  For Specimen Transportation Partners
                </h3>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#344054]">
                  <li>• Meet applicable age and legal eligibility requirements.</li>
                  <li>• Valid identity, driving licence, vehicle registration &amp; insurance.</li>
                  <li>• Access to a suitable smartphone &amp; compliant transport arrangements.</li>
                  <li>• Complete approved specimen transportation and handling onboarding.</li>
                </ul>
              </div>
            </div>

            {/* Keep Your Documents Ready (Role-Specific Tabs) */}
            <div className="mt-6 rounded-[18px] border border-[#E5E7EB] bg-white p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-heading text-lg font-bold text-[#101828]">
                    Keep Your Documents Ready
                  </h3>
                  <p className="text-xs text-[#667085]">
                    Documents are requested through an authorized verification process after initial
                    application review.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'common' as const, label: 'Common Documents' },
                    { id: 'phlebotomist' as const, label: 'Phlebotomists' },
                    { id: 'transport' as const, label: 'Transportation' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDocTab(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                        docTab === tab.id
                          ? 'bg-[#101828] text-[#FFC700]'
                          : 'border border-[#E5E7EB] bg-[#F8FAFC] text-[#344054]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <ul className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#344054] sm:grid-cols-2 lg:grid-cols-3">
                {(docTab === 'common'
                  ? [
                      'Applicable identity proof',
                      'Address proof where required',
                      'Recent profile photograph',
                      'Contact information',
                      'Applicable contractual documentation',
                      'Payment account details during financial onboarding',
                    ]
                  : docTab === 'phlebotomist'
                    ? [
                        'Qualification certificates (DMLT/BMLT/Nursing)',
                        'Professional registration documents where applicable',
                        'Relevant experience certificates where required',
                        'Competency or training records',
                      ]
                    : [
                        'Valid driving licence where applicable',
                        'Vehicle registration certificate (RC)',
                        'Valid vehicle insurance',
                        'Required specimen transportation documentation',
                      ]
                ).map((doc) => (
                  <li key={doc} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11px] text-[#667085]">
                Sensitive identity documents and banking information are collected only through the
                authorized verification and onboarding process.
              </p>
            </div>
          </div>
        </section>

        {/* 10. Professional Responsibilities, Safety & Division of Responsibilities */}
        <section className="bg-white py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Your Safety. Patient Safety. Professional Responsibility.
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Every collection and transportation assignment must be completed responsibly, with
                appropriate attention to patient dignity, specimen integrity and professional safety.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SAFETY_CARDS.map(({ title, description, Icon }) => (
                <div
                  key={title}
                  className="rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 font-heading text-base font-bold text-[#101828]">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">{description}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-[14px] border border-[#FFC700] bg-[#FFF9E7] p-4 text-xs font-semibold text-[#101828]">
              Clinical sample collection is restricted to appropriately qualified and verified
              professionals. Transportation-only partners are not authorized to perform invasive or
              clinical procedures.
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-6">
                <h3 className="font-heading text-base font-bold text-[#101828]">
                  Pathline Coordinates
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-[#344054]">
                  <li>• Digital assignment infrastructure &amp; eligible assignment allocation</li>
                  <li>• Appointment, location &amp; operational coordination</li>
                  <li>• Partner verification workflows &amp; payment reconciliation</li>
                  <li>• Assignment notifications, operational support &amp; issue escalation</li>
                </ul>
              </div>
              <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-6">
                <h3 className="font-heading text-base font-bold text-[#101828]">
                  Collection Partners Handle
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-[#344054]">
                  <li>• Maintaining valid credentials &amp; accurate availability</li>
                  <li>• Completing accepted or assigned work responsibly per approved procedures</li>
                  <li>• Maintaining professional conduct &amp; protecting patient information</li>
                  <li>• Recording accurate assignment updates, incidents &amp; handovers</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 11. Partner Onboarding Process */}
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-7 sm:py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
                Start Your Pathline Journey in Simple Steps
              </h2>
              <p className="mt-1.5 text-[15px] text-[#667085]">
                Complete a structured onboarding process designed to verify your eligibility and
                prepare you for authorized assignments.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {ONBOARDING_STEPS.map((item) => (
                <div key={item.step} className="rounded-[16px] border border-[#E5E7EB] bg-white p-4">
                  <span className="inline-block rounded-md bg-[#FFF2BD] px-2.5 py-0.5 font-heading text-xs font-extrabold text-[#A16207]">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2.5 font-heading text-sm font-bold text-[#101828]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">{item.description}</p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <a
                href="#collection-partner-application"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
              >
                <span>Start Your Application</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        {/* 12. Collection Partner Application Form */}
        <CollectionPartnerForm selectedRole={selectedRole} onRoleChange={setSelectedRole} />

        {/* 13. Frequently Asked Questions */}
        <section className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-7 sm:py-8">
          <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-10">
            <h2 className="text-center font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
              Everything You Need to Know Before Joining Pathline
            </h2>
            <p className="mt-1.5 text-center text-sm text-[#667085]">
              Find answers to common questions about eligibility, assignments, earnings and
              onboarding.
            </p>

            <div className="mt-6 divide-y divide-[#E5E7EB] rounded-[18px] border border-[#E5E7EB] bg-white">
              {COLLECTION_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#FFF9E7]"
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

        {/* 14. Dedicated Partner Support & Contact */}
        <CollectionPartnerContactSection />

        {/* 15. Final Recruitment Banner */}
        <section className="bg-[#FFC700] py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="font-heading text-[26px] font-extrabold tracking-tight text-[#101828] sm:text-[34px]">
                  Make Every Assignment Count. Make Healthcare More Accessible.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#101828]/85 sm:text-base">
                  Join Pathline&apos;s connected network of healthcare collection and specimen
                  transportation professionals.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href="#collection-partner-application"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#101828] px-6 text-sm font-bold text-white hover:bg-[#1D2939]"
                  >
                    Become a Pathline Partner
                  </a>
                  <a
                    href="#collection-partner-contact"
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
                  <Link to="/cancellation-policy" className="underline">
                    Cancellation Policy
                  </Link>
                  <Link to="/contact" className="underline">
                    Contact &amp; Grievance Information
                  </Link>
                </div>
              </div>
              <div className="hidden h-36 w-52 shrink-0 overflow-hidden rounded-[18px] bg-white/90 p-2 lg:block">
                <img
                  src={lifeStageImages.adults!}
                  alt="Pathline collection and transportation partners"
                  loading="lazy"
                  className="h-full w-full rounded-[12px] object-contain"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Sticky Bottom CTA */}
        {!hideStickyCta ? (
          <div className="fixed bottom-16 left-0 right-0 z-30 border-t border-[#E5E7EB] bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-xs lg:hidden">
            <a
              href="#collection-partner-application"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#FFC700] text-sm font-bold text-[#101828]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Apply Now</span>
              <Truck className="h-4 w-4" />
            </a>
          </div>
        ) : null}
      </div>
    </MainLayout>
  );
}
