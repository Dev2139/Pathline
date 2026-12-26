import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  MapPin,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { CAREERS_API_BASE, CareerApplicationModal, type JobOpening } from './CareersPage';
import { SkeletonPageShell } from '../components/ui/SkeletonSystem';

export const JobDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [job, setJob] = useState<JobOpening | null>(null);
  const [related, setRelated] = useState<JobOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyOpen, setApplyOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${CAREERS_API_BASE}/website/careers/jobs/${encodeURIComponent(slug || '')}`)
      .then(async (r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((json) => {
        if (!active) return;
        const found: JobOpening | null = json?.data?.job ?? null;
        setJob(found);
        setRelated(Array.isArray(json?.data?.related) ? json.data.related : []);
        if (found) {
          document.title = `${found.title} | Careers at Pathline Diagnostics`;
        }
      })
      .catch(() => {
        if (active) setJob(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: job?.title || 'Pathline Career', url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Job link copied to clipboard.');
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <SkeletonPageShell label="Loading job details" />
      </MainLayout>
    );
  }

  if (!job) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-[#98A2B3]" />
          <h1 className="mt-3 text-2xl font-extrabold text-[#101828]">Opening Not Found</h1>
          <p className="mt-1 text-sm text-[#667085]">
            This position may have been closed or removed.
          </p>
          <Link
            to="/careers"
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-[#FDEC00] px-5 text-sm font-bold text-[#101828]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Careers
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 lg:px-10">
        <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#667085]">
          <Link to="/" className="hover:text-[#101828]">Home</Link>
          <span className="mx-2">/</span>
          <Link to="/careers" className="hover:text-[#101828]">Careers</Link>
          <span className="mx-2">/</span>
          <span className="text-[#101828]">{job.title}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <article className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-6">
              <span className="rounded-full bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold text-[#A16207]">
                {job.department}
              </span>
              <h1 className="mt-3 font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
                {job.title}
              </h1>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-[#475467]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#A16207]" /> {job.location}
                </span>
                <span>• {job.employmentType}</span>
                <span>• {job.workMode || 'On-Site'}</span>
                <span>• {job.experienceRange}</span>
                {job.applicationDeadline ? (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#A16207]" />
                    Apply by {new Date(job.applicationDeadline).toLocaleDateString('en-IN')}
                  </span>
                ) : null}
              </div>
              {job.showSalary && job.salaryRange ? (
                <p className="mt-3 text-sm font-bold text-[#15803D]">Compensation: {job.salaryRange}</p>
              ) : null}
            </div>

            <section>
              <h2 className="text-lg font-extrabold text-[#101828]">Job Overview</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#344054]">
                {job.overview || job.description}
              </p>
            </section>

            {job.responsibilities?.length ? (
              <section>
                <h2 className="text-lg font-extrabold text-[#101828]">Responsibilities</h2>
                <ul className="mt-2 space-y-2">
                  {job.responsibilities.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-[#344054]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {job.requiredQualifications?.length ? (
              <section>
                <h2 className="text-lg font-extrabold text-[#101828]">Required Qualifications</h2>
                <ul className="mt-2 space-y-2">
                  {job.requiredQualifications.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-[#344054]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {job.skills?.length ? (
              <section>
                <h2 className="text-lg font-extrabold text-[#101828]">Key Skills</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {job.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#344054]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
          </article>

          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <button
                type="button"
                onClick={() => setApplyOpen(true)}
                className="h-11 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] hover:bg-[#FDEC00]"
              >
                Apply Now
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] text-xs font-semibold text-[#344054] hover:bg-[#F8FAFC]"
              >
                <Share2 className="h-3.5 w-3.5" /> Share Job
              </button>
            </div>

            {related.length > 0 ? (
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
                <h3 className="text-sm font-extrabold text-[#101828]">Related Openings</h3>
                <div className="mt-3 space-y-3">
                  {related.map((item) => (
                    <Link
                      key={item._id}
                      to={`/careers/jobs/${item.slug}`}
                      className="block rounded-xl border border-[#F2F4F7] p-3 hover:border-[#FDEC00]"
                    >
                      <p className="text-sm font-bold text-[#101828]">{item.title}</p>
                      <p className="text-xs text-[#667085]">{item.location}</p>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </div>

      {applyOpen ? (
        <CareerApplicationModal
          target={{ slug: job.slug, title: job.title }}
          onClose={() => setApplyOpen(false)}
        />
      ) : null}
    </MainLayout>
  );
};
