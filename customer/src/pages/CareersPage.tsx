import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MapPin, CheckCircle2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE =
  import.meta.env.DEV
    ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
    : !configuredApiBaseUrl || /pathlinebackend\.vercel\.app/i.test(configuredApiBaseUrl)
      ? '/api/v1'
      : configuredApiBaseUrl;

interface JobOpening {
  _id: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  employmentType: string;
  experienceRange: string;
  description: string;
}

const DEPARTMENTS = [
  'Laboratory & Diagnostics',
  'Collection & Field Operations',
  'Technology & Product',
  'Customer Experience',
  'Business Development & Partnerships',
  'Corporate & Administration',
];

export const CareersPage: React.FC = () => {
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applyTarget, setApplyTarget] = useState<{ slug?: string; title: string } | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [currentCity, setCurrentCity] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Careers at Pathline Diagnostics | Explore Opportunities';
    fetch(`${API_BASE}/website/careers`)
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data)) setJobs(res.data);
      })
      .catch(() => null);
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setSubmitting(true);
    try {
      const resp = await fetch(`${API_BASE}/website/careers/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobSlug: applyTarget.slug,
          jobTitle: applyTarget.title,
          fullName,
          email,
          mobile,
          currentCity,
          qualification,
          experience,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.message || 'Application failed');
      toast.success(`Application received (${json.data.referenceNumber})`);
      setApplyTarget(null);
      setFullName('');
      setEmail('');
      setMobile('');
      setCurrentCity('');
      setQualification('');
      setExperience('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      {/* Hero */}
      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#A16207]">CAREERS AT PATHLINE</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-[#101828] sm:text-4xl">
            Build Your Career. Make Healthcare Better.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#667085] sm:text-base">
            Join a team working to make diagnostic healthcare more accessible, reliable and connected.
            At Pathline, your expertise can contribute to meaningful improvements in the way people experience healthcare.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#open-positions"
              className="inline-flex h-11 items-center rounded-xl bg-[#FFC700] px-5 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              Explore Open Positions
            </a>
            <Link
              to="/partner/collection"
              className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-sm font-semibold text-[#101828] hover:bg-[#F8FAFC]"
            >
              Looking to Partner?
            </Link>
          </div>
        </div>
      </section>

      {/* Departments */}
      <section className="bg-white py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">Find Where You Belong.</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Explore opportunities across the teams that help power Pathline&apos;s diagnostic ecosystem.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DEPARTMENTS.map((dept) => (
              <div key={dept} className="rounded-2xl border border-[#E4E7EC] bg-[#FFFDF7] p-5">
                <Briefcase className="h-5 w-5 text-[#A16207]" />
                <h3 className="mt-3 text-base font-bold text-[#101828]">{dept}</h3>
                <p className="mt-1 text-xs text-[#667085]">
                  {jobs.filter((j) => j.department === dept).length} active opening(s)
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Open Positions */}
      <section id="open-positions" className="bg-white py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">Find Your Next Opportunity.</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Explore current openings and discover where your skills can contribute to Pathline&apos;s mission.
          </p>

          {jobs.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#E4E7EC] bg-white p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#A16207]" />
              <h3 className="mt-3 text-lg font-bold text-[#101828]">
                Don&apos;t See the Right Opportunity Yet?
              </h3>
              <p className="mx-auto mt-1 max-w-lg text-xs text-[#667085]">
                We welcome interest from talented professionals who share our commitment to better healthcare.
                Share your profile for consideration when relevant opportunities become available.
              </p>
              <button
                type="button"
                onClick={() => setApplyTarget({ title: 'General Career Interest' })}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
              >
                Submit Your Career Profile <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {jobs.map((job) => (
                <div key={job._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
                  <span className="rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                    {job.department}
                  </span>
                  <h3 className="mt-2.5 text-lg font-bold text-[#101828]">{job.title}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{job.location} • {job.employmentType} • {job.experienceRange}</span>
                  </p>
                  <p className="mt-2 text-xs text-[#344054]">{job.description}</p>
                  <button
                    type="button"
                    onClick={() => setApplyTarget({ slug: job.slug, title: job.title })}
                    className="mt-4 h-10 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
                  >
                    Apply Now
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Application Modal */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleApply} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#101828]">Apply: {applyTarget.title}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Mobile Number *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="text"
                required
                value={currentCity}
                onChange={(e) => setCurrentCity(e.target.value)}
                placeholder="Current City *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="text"
                required
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="Highest Qualification *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
              <input
                type="text"
                required
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="Experience (e.g. 2 years) *"
                className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828]"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </div>
      )}
    </MainLayout>
  );
};
