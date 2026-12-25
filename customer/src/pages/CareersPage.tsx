import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  HeartHandshake,
  Headphones,
  Layers,
  MapPin,
  Microscope,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { SkeletonJobCards } from '../components/ui/SkeletonSystem';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const CAREERS_API_BASE = import.meta.env.DEV
  ? configuredApiBaseUrl || 'http://localhost:5000/api/v1'
  : !configuredApiBaseUrl || /pathlinebackend\.vercel\.app/i.test(configuredApiBaseUrl)
    ? '/api/v1'
    : configuredApiBaseUrl;

export interface JobOpening {
  _id: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  city?: string;
  state?: string;
  employmentType: string;
  workMode?: 'On-Site' | 'Hybrid' | 'Remote';
  experienceRange: string;
  description: string;
  overview?: string;
  responsibilities?: string[];
  requiredQualifications?: string[];
  preferredQualifications?: string[];
  skills?: string[];
  salaryRange?: string;
  showSalary?: boolean;
  applicationDeadline?: string;
  createdAt?: string;
}

const DEPARTMENTS = [
  {
    name: 'Laboratory & Diagnostics',
    icon: Microscope,
    tone: 'bg-[#FFF4C2] text-[#A16207]',
    desc: 'Pathology, biochemistry, microbiology, and quality assurance teams.',
  },
  {
    name: 'Collection & Field Operations',
    icon: Truck,
    tone: 'bg-[#DCFCE7] text-[#15803D]',
    desc: 'Certified phlebotomists, logistics coordinators, and territory supervisors.',
  },
  {
    name: 'Technology & Product',
    icon: Cpu,
    tone: 'bg-[#DBEAFE] text-[#1D4ED8]',
    desc: 'Full-stack engineering, mobile experiences, data systems, and platform design.',
  },
  {
    name: 'Customer Experience',
    icon: Headphones,
    tone: 'bg-[#F3E8FF] text-[#7E22CE]',
    desc: 'Patient care specialists, booking support, and report assistance.',
  },
  {
    name: 'Business Development & Partnerships',
    icon: HeartHandshake,
    tone: 'bg-[#FFE4E6] text-[#BE123C]',
    desc: 'Partner lab onboarding, corporate wellness, and regional expansion.',
  },
  {
    name: 'Corporate & Administration',
    icon: Building2,
    tone: 'bg-[#E0F2FE] text-[#0369A1]',
    desc: 'Finance, HR, compliance, procurement, and operations management.',
  },
];

const WHY_WORK = [
  {
    title: 'Meaningful Healthcare Impact',
    icon: ShieldCheck,
    desc: 'Help deliver reliable, accessible diagnostic testing to families across communities.',
  },
  {
    title: 'Professional Development',
    icon: Award,
    desc: 'Structured SOPs, quality-first workflows, and hands-on diagnostic learning.',
  },
  {
    title: 'Technology-Driven Operations',
    icon: Cpu,
    desc: 'Modern digital dispatch, barcoded custody tracking, and cloud-enabled reporting.',
  },
  {
    title: 'Collaborative Culture',
    icon: Users,
    desc: 'Work alongside lab professionals, field teams, engineers, and care coordinators.',
  },
  {
    title: 'Growth Opportunities',
    icon: TrendingUp,
    desc: 'Expand your responsibilities as our regional laboratory and field network grows.',
  },
  {
    title: 'Patient-First Quality',
    icon: Sparkles,
    desc: 'Every role contributes directly to timely, accurate, and transparent patient care.',
  },
];

const HERO_WORKPLACE_IMAGE =
  'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto,w_900/v1797189440/WhatsApp_Image_2026-12-10_at_11.06.06_AM.jpg';

export const CareerApplicationModal: React.FC<{
  target: { slug?: string; title: string; isGeneralProfile?: boolean };
  onClose: () => void;
}> = ({ target, onClose }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [currentCity, setCurrentCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [preferredDepartment, setPreferredDepartment] = useState(DEPARTMENTS[0]!.name);
  const [currentOrganization, setCurrentOrganization] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [consentToPrivacy, setConsentToPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentToPrivacy) {
      toast.error('Please accept the recruitment privacy notice to submit.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch(`${CAREERS_API_BASE}/website/careers/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobSlug: target.slug,
          jobTitle: target.title,
          isGeneralProfile: Boolean(target.isGeneralProfile),
          preferredDepartment: target.isGeneralProfile ? preferredDepartment : undefined,
          preferredLocation: target.isGeneralProfile ? currentCity : undefined,
          fullName,
          email,
          mobile,
          currentCity,
          state: stateName || undefined,
          qualification,
          experience,
          currentOrganization: currentOrganization || undefined,
          expectedSalary: expectedSalary || undefined,
          noticePeriod: noticePeriod || undefined,
          linkedinUrl: linkedinUrl || undefined,
          resumeFileName: resumeFileName || undefined,
          coverLetter: coverLetter || undefined,
          consentToPrivacy,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.message || 'Application submission failed');
      const refNum = String(json?.data?.referenceNumber || 'APP-RECEIVED');
      setConfirmedRef(refNum);
      toast.success(`Application submitted (${refNum})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Apply for ${target.title}`}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#A16207]">
              {target.isGeneralProfile ? 'General Talent Pool' : 'Job Application'}
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold text-[#101828]">{target.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application form"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EC] text-[#667085] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedRef ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#15803D]" />
            <h4 className="mt-3 text-xl font-extrabold text-[#101828]">Application Received</h4>
            <p className="mt-1 text-sm text-[#667085]">
              Your reference number is{' '}
              <span className="font-mono font-bold text-[#101828]">{confirmedRef}</span>.
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs text-[#667085]">
              Thank you for your interest in Pathline Diagnostics. Submitting a profile does not
              guarantee employment; our hiring team will reach out if your profile matches an opening.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 h-10 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Mobile Number *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="text"
                required
                value={currentCity}
                onChange={(e) => setCurrentCity(e.target.value)}
                placeholder="Current City *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State (optional)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="text"
                required
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="Highest Qualification *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="text"
                required
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="Relevant Experience (e.g. 2 years) *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              {target.isGeneralProfile ? (
                <select
                  value={preferredDepartment}
                  onChange={(e) => setPreferredDepartment(e.target.value)}
                  className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={currentOrganization}
                  onChange={(e) => setCurrentOrganization(e.target.value)}
                  placeholder="Current Organization (optional)"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
                />
              )}
              <input
                type="text"
                value={expectedSalary}
                onChange={(e) => setExpectedSalary(e.target.value)}
                placeholder="Expected Salary (optional)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
              <input
                type="text"
                value={noticePeriod}
                onChange={(e) => setNoticePeriod(e.target.value)}
                placeholder="Notice Period (optional)"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
              />
            </div>

            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="LinkedIn Profile URL (optional)"
              className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
            />

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[#D0D5DD] bg-[#F8FAFC] px-4 py-3 text-xs text-[#344054] hover:border-[#FFC700]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#A16207]" />
                {resumeFileName || 'Attach Resume (PDF, DOC, DOCX — max 5 MB)'}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#101828] shadow-sm">
                Browse
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) {
                    toast.error('Resume file must be under 5 MB.');
                    return;
                  }
                  setResumeFileName(file.name);
                }}
              />
            </label>

            <textarea
              rows={3}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Cover letter or additional note (optional)"
              className="w-full rounded-xl border border-[#E4E7EC] p-3.5 text-sm focus:border-[#FFC700] focus:outline-none"
            />

            <label className="flex items-start gap-2.5 text-xs text-[#475467]">
              <input
                type="checkbox"
                checked={consentToPrivacy}
                onChange={(e) => setConsentToPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD]"
              />
              <span>
                I consent to Pathline Diagnostics storing and reviewing my details for recruitment
                purposes in accordance with the{' '}
                <Link to="/privacy-policy" className="font-semibold text-[#A16207] underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] hover:bg-[#EAB308] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const CareersPage: React.FC = () => {
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [deptCounts, setDeptCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const [applyTarget, setApplyTarget] = useState<{
    slug?: string;
    title: string;
    isGeneralProfile?: boolean;
  } | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search.trim()) qs.set('search', search.trim());
      if (department) qs.set('department', department);
      if (workMode) qs.set('workMode', workMode);
      if (employmentType) qs.set('employmentType', employmentType);

      const resp = await fetch(`${CAREERS_API_BASE}/website/careers?${qs.toString()}`);
      const json = await resp.json();
      const data = json?.data;
      if (Array.isArray(data)) {
        setJobs(data);
        setTotalJobs(data.length);
        setTotalPages(1);
      } else if (data && Array.isArray(data.items)) {
        setJobs(data.items);
        setTotalJobs(Number(data.total || 0));
        setTotalPages(Number(data.totalPages || 1));
        if (data.departmentCounts) setDeptCounts(data.departmentCounts);
      } else {
        setJobs([]);
        setTotalJobs(0);
      }
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, department, workMode, employmentType]);

  useEffect(() => {
    document.title = 'Careers at Pathline Diagnostics | Build Your Career in Healthcare';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchJobs();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchJobs]);

  const handleSelectDept = (deptName: string) => {
    setDepartment((prev) => (prev === deptName ? '' : deptName));
    setPage(1);
    document.getElementById('open-positions')?.scrollIntoView({ behavior: 'smooth' });
  };

  const clearFilters = () => {
    setSearch('');
    setDepartment('');
    setWorkMode('');
    setEmploymentType('');
    setPage(1);
  };

  return (
    <MainLayout>
      {/* Hero */}
      <section className="border-b border-[#F3DC9A] bg-gradient-to-br from-[#FFFCF2] via-white to-[#FFF7DB] py-10 sm:py-14">
        <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#A16207]">
              <Briefcase className="h-3.5 w-3.5" /> CAREERS AT PATHLINE
            </span>
            <h1 className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#101828] sm:text-5xl">
              Build Your Career. Make Healthcare Better.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#475467] sm:text-base">
              Join a team working to make diagnostic healthcare more accessible, reliable, and
              connected across laboratories, field collection, and digital technology.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#open-positions"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FFC700] px-5 text-sm font-bold text-[#101828] shadow-sm transition hover:bg-[#EAB308]"
              >
                Explore Open Positions <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() =>
                  setApplyTarget({ title: 'General Career Profile', isGeneralProfile: true })
                }
                className="inline-flex h-11 items-center rounded-xl border border-[#101828] bg-[#101828] px-5 text-sm font-bold text-white transition hover:bg-[#1D2939]"
              >
                Submit Your Career Profile
              </button>
              <Link
                to="/partner/collection"
                className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-white px-4 text-sm font-semibold text-[#344054] transition hover:bg-[#F8FAFC]"
              >
                Looking to Partner?
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-[#F3DC9A] bg-white p-2 shadow-[0_20px_50px_rgba(16,24,40,0.08)]">
              <img
                src={HERO_WORKPLACE_IMAGE}
                alt="Pathline diagnostic laboratory environment"
                width={640}
                height={420}
                className="aspect-[16/10] w-full rounded-2xl object-cover"
              />
              <div className="mt-3 flex items-center justify-between px-2 pb-1 text-xs font-semibold text-[#344054]">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-[#A16207]" />
                  6 Core Departments
                </span>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                  {totalJobs} Active {totalJobs === 1 ? 'Opening' : 'Openings'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Work With Pathline */}
      <section className="bg-white py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Why Work With Pathline
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#475467]">
            Our mission blends clinical accuracy, reliable field logistics, and clean digital experiences.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_WORK.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E4E7EC] bg-[#FFFCF2] p-5 transition hover:border-[#FFC700] hover:shadow-sm"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#101828] text-[#FFC700]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#101828]">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#475467]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Departments */}
      <section className="border-y border-[#F2F4F7] bg-[#F8FAFC] py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Explore Career Departments
          </h2>
          <p className="mt-1.5 text-sm text-[#475467]">
            Select a department to filter active opportunities across Pathline&apos;s ecosystem.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DEPARTMENTS.map((dept) => {
              const Icon = dept.icon;
              const count = deptCounts[dept.name] ?? 0;
              const active = department === dept.name;
              return (
                <button
                  key={dept.name}
                  type="button"
                  onClick={() => handleSelectDept(dept.name)}
                  className={`flex flex-col items-start rounded-2xl border p-5 text-left transition ${
                    active
                      ? 'border-[#FFC700] bg-[#FFF9E5] shadow-sm'
                      : 'border-[#E4E7EC] bg-white hover:-translate-y-0.5 hover:border-[#FFC700] hover:shadow-md'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${dept.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-bold text-[#344054]">
                      {count} {count === 1 ? 'opening' : 'openings'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#101828]">{dept.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">{dept.desc}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#A16207]">
                    Explore Opportunities <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Open Positions */}
      <section id="open-positions" className="bg-white py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
                Current Job Openings
              </h2>
              <p className="mt-1 text-sm text-[#475467]">
                {totalJobs} published active {totalJobs === 1 ? 'position' : 'positions'} matching your filters.
              </p>
            </div>
            {(search || department || workMode || employmentType) ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#344054] hover:bg-[#F8FAFC]"
              >
                Clear Filters
              </button>
            ) : null}
          </div>

          {/* Search & Filters */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search job title or keyword..."
                className="h-10 w-full rounded-xl border border-[#E4E7EC] pl-9 pr-3 text-sm focus:border-[#FFC700] focus:outline-none"
              />
            </div>
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by department"
              className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
            >
              <option value="">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={employmentType}
              onChange={(e) => {
                setEmploymentType(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by employment type"
              className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
            >
              <option value="">All Employment Types</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
            <select
              value={workMode}
              onChange={(e) => {
                setWorkMode(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by work mode"
              className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
            >
              <option value="">All Work Modes</option>
              <option value="On-Site">On-Site</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
          </div>

          <div className="mt-6">
            {loading ? (
              <SkeletonJobCards count={4} />
            ) : jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-[#FFFCF2] p-8 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#A16207]" />
                <h3 className="mt-3 text-lg font-extrabold text-[#101828]">
                  Don&apos;t See the Right Opportunity Yet?
                </h3>
                <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#475467]">
                  We welcome interest from healthcare, field operations, and technology professionals.
                  Submit your career profile to be considered for future openings.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setApplyTarget({ title: 'General Career Profile', isGeneralProfile: true })
                  }
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                >
                  Submit Your Career Profile <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  {jobs.map((job) => (
                    <article
                      key={job._id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 transition hover:border-[#FFC700] hover:shadow-md"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                            {job.department}
                          </span>
                          <span className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#344054]">
                            {job.workMode || 'On-Site'}
                          </span>
                        </div>
                        <h3 className="mt-3 text-lg font-extrabold text-[#101828]">{job.title}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {job.location} • {job.employmentType} • {job.experienceRange}
                          </span>
                        </p>
                        <p className="mt-2.5 line-clamp-3 text-sm text-[#344054]">
                          {job.description}
                        </p>
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <Link
                          to={`/careers/jobs/${job.slug}`}
                          className="inline-flex h-10 items-center rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
                        >
                          View Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => setApplyTarget({ slug: job.slug, title: job.title })}
                          className="inline-flex h-10 items-center rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
                        >
                          Apply Now
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {totalPages > 1 ? (
                  <div className="mt-6 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#344054] disabled:opacity-50"
                    >
                      <ChevronLeft className="h-4 w-4" /> Previous
                    </button>
                    <span className="text-xs font-semibold text-[#475467]">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#344054] disabled:opacity-50"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      {applyTarget ? (
        <CareerApplicationModal target={applyTarget} onClose={() => setApplyTarget(null)} />
      ) : null}
    </MainLayout>
  );
};
