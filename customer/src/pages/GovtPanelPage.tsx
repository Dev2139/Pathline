import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  FlaskConical,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { BRAND, getSupportContactForLocation } from '../config/brand';
import { marketplaceService } from '../services/marketplaceService';

type PanelKey = 'CGHS' | 'ESIS';

const PANELS: Record<
  PanelKey,
  {
    key: PanelKey;
    badge: string;
    shortTitle: string;
    title: string;
    description: string;
    highlights: string[];
    eligibility: string[];
    documents: string[];
  }
> = {
  CGHS: {
    key: 'CGHS',
    badge: 'Central Government',
    shortTitle: 'CGHS Panel',
    title: 'CGHS (Central Government Health Scheme)',
    description:
      'Pathline Diagnostic Lab is empanelled under CGHS to deliver accurate pathology and diagnostic testing for eligible Central Government employees, pensioners, and their dependents.',
    highlights: [
      'NABL-aligned testing with verified digital pathology reports',
      'Standardized CGHS-approved diagnostic tariff & billing guidance',
      'Convenient home sample collection or branch drop-off options',
      'Dedicated helpdesk coordination for CGHS beneficiaries',
    ],
    eligibility: [
      'Serving Central Government employees with valid CGHS card',
      'Central Government pensioners and family pensioners',
      'Eligible dependents listed on the CGHS beneficiary card',
    ],
    documents: [
      'Valid CGHS Beneficiary ID Card',
      'Doctor prescription / referral slip (where applicable)',
      'Government-issued photo ID proof',
    ],
  },
  ESIS: {
    key: 'ESIS',
    badge: 'Uttarakhand State Panel',
    shortTitle: 'ESI Uttarakhand',
    title: 'ESIS / ESI Uttarakhand (Employees’ State Insurance)',
    description:
      'Pathline Diagnostic Lab serves insured persons and eligible dependents under the ESIS / ESI Uttarakhand Government Panel with reliable, timely diagnostic investigations.',
    highlights: [
      'Approved diagnostic investigations for ESI Uttarakhand beneficiaries',
      'Accurate reporting with rapid digital turnaround times',
      'Guided panel documentation support for referrals & claims',
      'End-to-end coordination from sample pickup to verified report',
    ],
    eligibility: [
      'Insured Persons (IP) covered under ESIS / ESI Uttarakhand',
      'Eligible family members & dependents of insured persons',
      'Referred patients from authorized ESI dispensaries or hospitals',
    ],
    documents: [
      'Valid ESI e-Pehchan Card / Insurance Number',
      'Authorized ESI dispensary or hospital referral slip',
      'Government-issued photo ID proof',
    ],
  },
};

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Submit Enquiry or Call',
    desc: 'Share your contact details, CGHS/ESI panel type, and prescribed tests.',
    Icon: Phone,
  },
  {
    step: '02',
    title: 'Verify Panel Documents',
    desc: 'Our desk confirms your beneficiary ID card and referral requirements.',
    Icon: UserCheck,
  },
  {
    step: '03',
    title: 'Sample Collection',
    desc: 'Schedule a convenient home collection or visit our Haldwani centre.',
    Icon: CalendarCheck,
  },
  {
    step: '04',
    title: 'Verified Digital Report',
    desc: 'Receive accurate, NABL-standard reports securely on your mobile.',
    Icon: FileCheck2,
  },
];

const PANEL_FAQS = [
  {
    q: 'Who can avail diagnostic services under CGHS and ESI Uttarakhand?',
    a: 'Eligible Central Government employees, pensioners, and dependents holding a valid CGHS card, as well as insured persons and dependents under ESIS / ESI Uttarakhand with an authorized referral where required.',
  },
  {
    q: 'What documents should I keep ready before sample collection?',
    a: 'Please keep your valid CGHS Beneficiary Card or ESI e-Pehchan Card, doctor prescription/referral slip (if applicable), and a government photo ID handy for verification.',
  },
  {
    q: 'Is home sample collection available for government panel beneficiaries?',
    a: 'Yes, home sample collection is available in supported PIN codes. Call our panel helpdesk or submit the callback form above to confirm availability for your area.',
  },
  {
    q: 'How will I receive my diagnostic test reports?',
    a: 'Verified digital reports are delivered securely through your Pathline account and SMS notification once released by our laboratory team.',
  },
];

export const GovtPanelPage: React.FC = () => {
  const support = getSupportContactForLocation('Haldwani');
  const [selectedPanel, setSelectedPanel] = useState<PanelKey>('CGHS');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Callback enquiry form state (wired to real backend callback endpoint)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [panelType, setPanelType] = useState<PanelKey>('CGHS');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `Govt Panel — CGHS & ESI Uttarakhand | ${BRAND.name}`;
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
    if (fullName.trim().length < 2) {
      toast.error('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      await marketplaceService.createCallback({
        fullName: fullName.trim(),
        phone: cleanPhone,
        state: 'Uttarakhand',
        city: city.trim() || 'Haldwani',
        testOrPackage: `[${panelType} Panel]${pincode.trim() ? ` PIN: ${pincode.trim()}` : ''}`,
        consentToContact: true,
      });
      setSubmitted(true);
      toast.success('Panel enquiry submitted! Our team will call you shortly.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const active = PANELS[selectedPanel];

  return (
    <MainLayout>
      <div className="min-h-screen bg-white pb-14">
        {/* Hero Banner + Callback Enquiry Form (Healthians-style layout with Pathline theme) */}
        <section className="border-b border-[#F3DC9A] bg-gradient-to-br from-[#047857] via-[#059669] to-[#0F766E] py-9 text-white sm:py-12">
          <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDEC00] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#101828]">
                <ShieldCheck className="h-3.5 w-3.5" /> Govt Panel Empanelment
              </span>
              <h1 className="mt-3 font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[42px]">
                CGHS &amp; ESI Uttarakhand{' '}
                <span className="text-[#FDEC00]">Diagnostic Services</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
                Trusted, accurate pathology testing for Central Government (CGHS) and Uttarakhand
                State (ESIS / ESI) beneficiaries with standardized care and fast digital reporting.
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-[#FDEC00]" /> NABL-Aligned Quality
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#FDEC00]" /> CGHS &amp; ESIS Empanelled
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
                  <CalendarCheck className="h-3.5 w-3.5 text-[#FDEC00]" /> Home Collection Support
                </span>
              </div>

              {support.telHref ? (
                <a
                  href={support.telHref}
                  className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[#FDEC00] px-5 text-sm font-extrabold text-[#101828] shadow-md transition hover:bg-[#F5E000]"
                >
                  <Phone className="h-4 w-4" /> Call Panel Desk: {support.phone}
                </a>
              ) : null}
            </div>

            {/* Right Callback Form Card */}
            <div className="rounded-2xl border border-white/20 bg-white p-5 text-[#101828] shadow-2xl sm:p-6 lg:col-span-5">
              <h2 className="font-heading text-lg font-extrabold text-[#101828]">
                Book Under Govt Panel
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Request a callback for CGHS or ESI Uttarakhand diagnostic tests.
              </p>

              {submitted ? (
                <div className="mt-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 text-center text-xs text-[#15803D]">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A]" />
                  <p className="mt-2 font-extrabold text-[#101828]">Enquiry Received!</p>
                  <p className="mt-1 text-[#344054]">
                    Our {panelType} panel helpdesk will call you on +91 {phone} shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFullName('');
                      setPhone('');
                      setCity('');
                      setPincode('');
                    }}
                    className="mt-3 font-bold text-[#047857] underline"
                  >
                    Submit another enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    {(['CGHS', 'ESIS'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPanelType(key)}
                        className={`h-9 rounded-xl border text-xs font-extrabold transition ${
                          panelType === key
                            ? 'border-[#047857] bg-[#ECFDF3] text-[#047857]'
                            : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]'
                        }`}
                      >
                        {key === 'CGHS' ? 'CGHS' : 'ESI Uttarakhand'}
                      </button>
                    ))}
                  </div>

                  <input
                    required
                    type="text"
                    placeholder="Full Name *"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm focus:border-[#047857] focus:bg-white focus:outline-none"
                  />
                  <div className="flex">
                    <span className="inline-flex h-10 items-center rounded-l-xl border border-r-0 border-[#E4E7EC] bg-[#F2F4F7] px-3 font-bold text-[#344054]">
                      +91
                    </span>
                    <input
                      required
                      type="tel"
                      maxLength={10}
                      placeholder="10-digit Mobile Number *"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="h-10 w-full rounded-r-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm focus:border-[#047857] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs focus:border-[#047857] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Pincode"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs focus:border-[#047857] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-sm font-extrabold text-white shadow-md transition hover:bg-[#EA580C] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Submitting...
                      </>
                    ) : (
                      'Request Free Callback'
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Interactive Panel Tabs (CGHS / ESI Uttarakhand) */}
        <section className="mx-auto max-w-[1240px] px-4 pt-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {(['CGHS', 'ESIS'] as const).map((key) => {
              const p = PANELS[key];
              const isSelected = selectedPanel === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedPanel(key)}
                  className={`inline-flex items-center gap-2 rounded-2xl border px-6 py-3 text-sm font-extrabold transition ${
                    isSelected
                      ? 'border-[#047857] bg-[#047857] text-white shadow-md'
                      : 'border-[#E4E7EC] bg-[#FFFCF2] text-[#101828] hover:border-[#FDEC00]'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  {p.shortTitle}
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-[#ECFDF3] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                  {active.badge}
                </span>
                <h2 className="mt-2 font-heading text-2xl font-extrabold text-[#101828]">
                  {active.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#475467]">
                  {active.description}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Key Benefits
                </p>
                <ul className="mt-3 space-y-2 text-xs text-[#344054]">
                  {active.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#16A34A]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                  <UserCheck className="h-4 w-4 text-[#047857]" /> Who Is Eligible
                </p>
                <ul className="mt-3 space-y-2 text-xs text-[#344054]">
                  {active.eligibility.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#047857]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                  <FileText className="h-4 w-4 text-[#A16207]" /> Documents Required
                </p>
                <ul className="mt-3 space-y-2 text-xs text-[#344054]">
                  {active.documents.map((doc) => (
                    <li key={doc} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-[1240px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-heading text-2xl font-extrabold text-[#101828]">
              How Govt Panel Testing Works
            </h2>
            <p className="mt-1 text-sm text-[#667085]">
              Simple 4-step process for CGHS &amp; ESI Uttarakhand beneficiaries.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map(({ step, title, desc, Icon }) => (
              <div
                key={step}
                className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-extrabold text-[#98A2B3]">{step}</span>
                </div>
                <h3 className="mt-4 font-heading text-sm font-extrabold text-[#101828]">
                  {title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#667085]">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQs */}
        <section className="mx-auto max-w-[920px] px-4 pt-12 sm:px-6">
          <h2 className="text-center font-heading text-2xl font-extrabold text-[#101828]">
            Frequently Asked Questions
          </h2>
          <div className="mt-6 divide-y divide-[#E4E7EC] rounded-2xl border border-[#E4E7EC] bg-white">
            {PANEL_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#101828]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#667085] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <p className="px-5 pb-4 text-xs leading-relaxed text-[#475467]">{item.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Registered Office Banner */}
        <section className="mx-auto max-w-[1240px] px-4 pt-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F3DC9A] bg-[#FFFBEB] p-6">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A6B12]">
                <MapPin className="h-3.5 w-3.5" /> Registered Office
              </p>
              <p className="text-sm font-bold text-[#101828]">
                RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {support.telHref ? (
                <a
                  href={support.telHref}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46]"
                >
                  <Phone className="h-4 w-4" /> Call {support.phone}
                </a>
              ) : null}
              <Link
                to="/contact"
                className="inline-flex h-10 items-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </section>
      </div>
    </MainLayout>
  );
};
