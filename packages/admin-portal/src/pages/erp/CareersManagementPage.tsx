import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';

interface JobOpening {
  _id: string;
  slug: string;
  title: string;
  department: string;
  location: string;
  city?: string;
  state?: string;
  employmentType: string;
  workMode: 'On-Site' | 'Hybrid' | 'Remote';
  experienceRange: string;
  description: string;
  salaryRange?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
  isActive: boolean;
  createdAt?: string;
}

interface JobApplication {
  _id: string;
  referenceNumber: string;
  jobSlug?: string;
  jobTitle: string;
  isGeneralProfile?: boolean;
  preferredDepartment?: string;
  preferredLocation?: string;
  fullName: string;
  email: string;
  mobile: string;
  currentCity: string;
  state?: string;
  qualification: string;
  experience: string;
  currentOrganization?: string;
  expectedSalary?: string;
  noticePeriod?: string;
  linkedinUrl?: string;
  resumeUrl?: string;
  resumeFileName?: string;
  coverLetter?: string;
  internalNotes?: string;
  status:
    | 'RECEIVED'
    | 'UNDER_REVIEW'
    | 'SHORTLISTED'
    | 'INTERVIEW_SCHEDULED'
    | 'SELECTED'
    | 'REJECTED'
    | 'WITHDRAWN'
    | 'CLOSED';
  createdAt?: string;
}

const DEPARTMENTS = [
  'Lab Operations',
  'Support Desk',
  'Phlebotomy & Field',
  'Quality & Pathology',
  'Sales & Partnerships',
  'Technology & Product',
  'Finance & Admin',
];

const APP_STATUSES: Array<JobApplication['status']> = [
  'RECEIVED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'SELECTED',
  'REJECTED',
  'CLOSED',
];

const getApiBase = () => {
  const configured = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ??
    ''
  ).trim();
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:5000/api/v1';
  }
  return 'https://pathline-five.vercel.app/api/v1';
};

async function careersReq<T>(path: string, init?: RequestInit): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? window.localStorage.getItem('pathline_customer_access_token') ||
        window.sessionStorage.getItem('pathline_customer_access_token')
      : null;
  const resp = await fetch(`${getApiBase()}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(json?.error?.message || json?.message || `Request failed (${resp.status})`);
  return (json?.data ?? json) as T;
}

function formatIst(value?: string) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

export const CareersManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'POSTS' | 'APPLICATIONS'>('POSTS');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [jobDrawerOpen, setJobDrawerOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    department: 'Lab Operations',
    location: 'Haldwani, Uttarakhand',
    city: '',
    state: 'Uttarakhand',
    employmentType: 'Full-Time',
    workMode: 'On-Site' as JobOpening['workMode'],
    experienceRange: '1–3 Years',
    salaryRange: '',
    description: '',
    status: 'PUBLISHED' as JobOpening['status'],
  });

  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);
  const [appStatusDraft, setAppStatusDraft] = useState<JobApplication['status']>('RECEIVED');
  const [appNotesDraft, setAppNotesDraft] = useState('');

  const jobsQ = useQuery({
    queryKey: ['admin', 'careers-jobs'],
    queryFn: () => careersReq<JobOpening[]>('/admin/careers/jobs'),
    staleTime: 60_000,
  });

  const appsQ = useQuery({
    queryKey: ['admin', 'careers-applications'],
    queryFn: () => careersReq<JobApplication[]>('/admin/careers/applications'),
    staleTime: 60_000,
  });

  const jobs = jobsQ.data ?? [];
  const apps = appsQ.data ?? [];

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q),
    );
  }, [jobs, search]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q) ||
        a.currentCity.toLowerCase().includes(q)
      );
    });
  }, [apps, search, statusFilter]);

  const openCreateJob = () => {
    setEditingJobId(null);
    setJobForm({
      title: '',
      department: 'Lab Operations',
      location: '',
      city: '',
      state: '',
      employmentType: 'Full-Time',
      workMode: 'On-Site',
      experienceRange: '1–3 Years',
      salaryRange: '',
      description: '',
      status: 'PUBLISHED',
    });
    setJobDrawerOpen(true);
  };

  const openEditJob = (job: JobOpening) => {
    setEditingJobId(job._id);
    setJobForm({
      title: job.title,
      department: job.department,
      location: job.location,
      city: job.city ?? '',
      state: job.state ?? '',
      employmentType: job.employmentType || 'Full-Time',
      workMode: job.workMode || 'On-Site',
      experienceRange: job.experienceRange || '1–3 Years',
      salaryRange: job.salaryRange ?? '',
      description: job.description,
      status: job.status || (job.isActive ? 'PUBLISHED' : 'DRAFT'),
    });
    setJobDrawerOpen(true);
  };

  const saveJobMut = useMutation({
    mutationFn: () =>
      editingJobId
        ? careersReq<JobOpening>(`/admin/careers/jobs/${editingJobId}`, {
            method: 'PATCH',
            body: JSON.stringify(jobForm),
          })
        : careersReq<JobOpening>('/admin/careers/jobs', {
            method: 'POST',
            body: JSON.stringify(jobForm),
          }),
    onSuccess: () => {
      toast.success(editingJobId ? 'Job post updated.' : 'Job post published to Careers page.');
      setJobDrawerOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'careers-jobs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save job post.'),
  });

  const deleteJobMut = useMutation({
    mutationFn: (id: string) =>
      careersReq(`/admin/careers/jobs/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Job post deleted.');
      void qc.invalidateQueries({ queryKey: ['admin', 'careers-jobs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const updateAppMut = useMutation({
    mutationFn: () =>
      careersReq<JobApplication>(`/admin/careers/applications/${selectedApp!._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: appStatusDraft, internalNotes: appNotesDraft }),
      }),
    onSuccess: (updated) => {
      toast.success('Application updated.');
      setSelectedApp(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'careers-applications'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed.'),
  });

  const openApp = (app: JobApplication) => {
    setSelectedApp(app);
    setAppStatusDraft(app.status);
    setAppNotesDraft(app.internalNotes ?? '');
  };

  if (jobDrawerOpen) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setJobDrawerOpen(false)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#344054] transition hover:bg-[#F8FAFC]"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Careers
            </button>
            <div>
              <h1 className="font-heading text-xl font-extrabold text-[#101828] sm:text-2xl">
                {editingJobId ? 'Edit Job Post' : 'Create Job Post'}
              </h1>
              <p className="text-xs text-[#667085]">
                Publish role openings directly to the Pathline Careers page.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm sm:p-6">
          <div className="space-y-5 text-xs">
            <div>
              <label className="block font-bold text-[#344054]">Job Title *</label>
              <input
                value={jobForm.title}
                onChange={(e) => setJobForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Lab Technician (DMLT) / Customer Support Executive"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block font-bold text-[#344054]">Department *</label>
                <select
                  value={jobForm.department}
                  onChange={(e) => setJobForm((f) => ({ ...f, department: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Status</label>
                <select
                  value={jobForm.status}
                  onChange={(e) =>
                    setJobForm((f) => ({ ...f, status: e.target.value as JobOpening['status'] }))
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                >
                  <option value="PUBLISHED">Published (Live)</option>
                  <option value="DRAFT">Draft</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Work Mode</label>
                <select
                  value={jobForm.workMode}
                  onChange={(e) =>
                    setJobForm((f) => ({ ...f, workMode: e.target.value as JobOpening['workMode'] }))
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                >
                  <option value="On-Site">On-Site</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Remote">Remote</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="block font-bold text-[#344054]">Location *</label>
                <input
                  value={jobForm.location}
                  onChange={(e) => setJobForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="e.g. Haldwani, Uttarakhand"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Employment Type</label>
                <select
                  value={jobForm.employmentType}
                  onChange={(e) => setJobForm((f) => ({ ...f, employmentType: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] bg-white px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                >
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time">Part-Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Experience</label>
                <input
                  value={jobForm.experienceRange}
                  onChange={(e) => setJobForm((f) => ({ ...f, experienceRange: e.target.value }))}
                  placeholder="1–3 Years"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block font-bold text-[#344054]">City (Optional)</label>
                <input
                  value={jobForm.city}
                  onChange={(e) => setJobForm((f) => ({ ...f, city: e.target.value }))}
                  placeholder="e.g. Haldwani"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#344054]">State (Optional)</label>
                <input
                  value={jobForm.state}
                  onChange={(e) => setJobForm((f) => ({ ...f, state: e.target.value }))}
                  placeholder="e.g. Uttarakhand"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Salary Range (Optional)</label>
                <input
                  value={jobForm.salaryRange}
                  onChange={(e) => setJobForm((f) => ({ ...f, salaryRange: e.target.value }))}
                  placeholder="₹20k–35k/mo"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#D0D5DD] px-3.5 text-sm focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#344054]">Role Description *</label>
              <textarea
                rows={10}
                value={jobForm.description}
                onChange={(e) => setJobForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Describe key responsibilities, qualifications, shift timings, and team details..."
                className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] p-3.5 text-sm focus:border-[#047857] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E4E7EC] pt-4">
              <Button size="md" variant="outline" onClick={() => setJobDrawerOpen(false)}>
                Cancel
              </Button>
              <Button
                size="md"
                variant="primary"
                className="min-w-[180px] font-bold"
                disabled={
                  jobForm.title.trim().length < 2 ||
                  jobForm.location.trim().length < 2 ||
                  jobForm.description.trim().length < 10 ||
                  saveJobMut.isPending
                }
                onClick={() => saveJobMut.mutate()}
              >
                {saveJobMut.isPending ? 'Saving...' : editingJobId ? 'Update Job Post' : 'Publish Job Post'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Briefcase className="h-6 w-6 text-[#047857]" />
            Careers &amp; Applications Management
          </h1>
          <p className="text-xs text-[#667085]">
            Post job openings for Lab Users, Support Desk, Phlebotomists &amp; review incoming applications with resumes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/careers"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#344054] hover:bg-[#F8FAFC]"
          >
            View Live Careers <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Button size="sm" variant="primary" className="gap-1.5 font-bold" onClick={openCreateJob}>
            <Plus className="h-4 w-4" /> Create Job Post
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#667085]">Total Job Posts</p>
          <p className="mt-1 text-2xl font-extrabold text-[#101828]">{jobs.length}</p>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <p className="text-[11px] font-semibold text-[#047857]">Published Openings</p>
          <p className="mt-1 text-2xl font-extrabold text-[#065F46]">
            {jobs.filter((j) => j.status === 'PUBLISHED' && j.isActive).length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
          <p className="text-[11px] font-semibold text-[#1D4ED8]">Total Applications</p>
          <p className="mt-1 text-2xl font-extrabold text-[#1E3A8A]">{apps.length}</p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
          <p className="text-[11px] font-semibold text-[#B45309]">Shortlisted</p>
          <p className="mt-1 text-2xl font-extrabold text-[#92400E]">
            {apps.filter((a) => a.status === 'SHORTLISTED').length}
          </p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('POSTS')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'POSTS'
                ? 'bg-[#101828] text-white'
                : 'border border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#F8FAFC]'
            }`}
          >
            Job Posts ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('APPLICATIONS')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'APPLICATIONS'
                ? 'bg-[#101828] text-white'
                : 'border border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#F8FAFC]'
            }`}
          >
            Applications &amp; Resumes ({apps.length})
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, dept, applicant..."
              className="h-9 w-56 rounded-xl border border-[#E4E7EC] bg-white pl-8 pr-3 text-xs"
            />
          </div>
          {tab === 'APPLICATIONS' ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-semibold"
            >
              <option value="ALL">All Statuses</option>
              {APP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        {tab === 'POSTS' ? (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[10.5px] font-bold uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Job Post</th>
                <th className="p-3.5">Department</th>
                <th className="p-3.5">Location &amp; Mode</th>
                <th className="p-3.5">Experience</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#667085]">
                    No job openings yet. Click <strong>Create Job Post</strong> to add roles for Lab Users, Support Desk, or Phlebotomy.
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => (
                  <tr key={job._id} className="hover:bg-[#FFFDF5]">
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{job.title}</p>
                      <p className="text-[11px] text-[#667085]">
                        {job.employmentType} • Posted {formatIst(job.createdAt)}
                      </p>
                    </td>
                    <td className="p-3.5 font-semibold text-[#344054]">{job.department}</td>
                    <td className="p-3.5 text-[#475467]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#667085]" />
                        {job.location}
                      </span>
                      <p className="text-[10.5px] text-[#98A2B3]">{job.workMode}</p>
                    </td>
                    <td className="p-3.5 text-[#344054]">{job.experienceRange}</td>
                    <td className="p-3.5">
                      <EnterpriseBadge tone={job.status === 'PUBLISHED' ? 'success' : 'warning'}>
                        {job.status}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditJob(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteJobMut.mutate(job._id)}
                          className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[10.5px] font-bold uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Applicant</th>
                <th className="p-3.5">Applied Role</th>
                <th className="p-3.5">City &amp; Experience</th>
                <th className="p-3.5">Resume</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {filteredApps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#667085]">
                    No career applications received yet.
                  </td>
                </tr>
              ) : (
                filteredApps.map((app) => (
                  <tr key={app._id} className="hover:bg-[#FFFDF5]">
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{app.fullName}</p>
                      <p className="text-[11px] text-[#667085]">
                        {app.email} • {app.mobile}
                      </p>
                      <p className="text-[10.5px] text-[#98A2B3]">{formatIst(app.createdAt)}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#101828]">{app.jobTitle}</p>
                      <p className="text-[10.5px] text-[#667085]">Ref: {app.referenceNumber}</p>
                    </td>
                    <td className="p-3.5 text-[#344054]">
                      <p>{app.currentCity}{app.state ? `, ${app.state}` : ''}</p>
                      <p className="text-[10.5px] text-[#667085]">
                        {app.qualification} • {app.experience}
                      </p>
                    </td>
                    <td className="p-3.5">
                      {app.resumeUrl ? (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={app.resumeFileName || 'resume'}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8]"
                        >
                          <Download className="h-3 w-3" /> Resume
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#667085]">
                          <FileText className="h-3 w-3" />
                          {app.resumeFileName || 'Not attached'}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <EnterpriseBadge
                        tone={
                          app.status === 'SHORTLISTED' || app.status === 'SELECTED'
                            ? 'success'
                            : app.status === 'REJECTED'
                              ? 'error'
                              : 'info'
                        }
                      >
                        {app.status.replace(/_/g, ' ')}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openApp(app)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Eye className="h-3 w-3" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Inspect Application Drawer */}
      <SideDrawer
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={`Application — ${selectedApp?.fullName ?? ''}`}
      >
        {selectedApp ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-1">
              <p className="text-sm font-extrabold text-[#101828]">{selectedApp.fullName}</p>
              <p className="text-[#475467]">
                {selectedApp.email} • {selectedApp.mobile}
              </p>
              <p className="text-[#475467]">
                Role: <strong>{selectedApp.jobTitle}</strong> ({selectedApp.referenceNumber})
              </p>
              <p className="text-[#475467]">
                Location: {selectedApp.currentCity}
                {selectedApp.state ? `, ${selectedApp.state}` : ''}
              </p>
              <p className="text-[#475467]">
                Qualification: {selectedApp.qualification} • Exp: {selectedApp.experience}
              </p>
              {selectedApp.currentOrganization ? (
                <p className="text-[#475467]">Current Org: {selectedApp.currentOrganization}</p>
              ) : null}
              {selectedApp.expectedSalary ? (
                <p className="text-[#475467]">Expected Salary: {selectedApp.expectedSalary}</p>
              ) : null}
              {selectedApp.noticePeriod ? (
                <p className="text-[#475467]">Notice Period: {selectedApp.noticePeriod}</p>
              ) : null}
              {selectedApp.linkedinUrl ? (
                <a
                  href={selectedApp.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 pt-1 font-bold text-[#1D4ED8] underline"
                >
                  LinkedIn Profile <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>

            {selectedApp.resumeUrl || selectedApp.resumeFileName ? (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#1E3A8A]">Attached Resume</p>
                  <p className="truncate text-[11px] text-[#1D4ED8]">
                    {selectedApp.resumeFileName || 'Candidate Resume'}
                  </p>
                </div>
                {selectedApp.resumeUrl ? (
                  <a
                    href={selectedApp.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={selectedApp.resumeFileName || 'resume'}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#1D4ED8] px-3 text-[11px] font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Open / Download
                  </a>
                ) : null}
              </div>
            ) : null}

            {selectedApp.coverLetter ? (
              <div className="rounded-xl border border-[#E4E7EC] p-3.5">
                <p className="font-bold text-[#101828]">Cover Letter</p>
                <p className="mt-1 whitespace-pre-wrap text-[#475467]">{selectedApp.coverLetter}</p>
              </div>
            ) : null}

            <div className="space-y-3 border-t border-[#E4E7EC] pt-3">
              <div>
                <label className="block font-bold text-[#344054]">Application Status</label>
                <select
                  value={appStatusDraft}
                  onChange={(e) => setAppStatusDraft(e.target.value as JobApplication['status'])}
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] bg-white px-3"
                >
                  {APP_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#344054]">Internal Notes</label>
                <textarea
                  rows={3}
                  value={appNotesDraft}
                  onChange={(e) => setAppNotesDraft(e.target.value)}
                  placeholder="Interview feedback or recruiter notes..."
                  className="mt-1 w-full rounded-xl border border-[#D0D5DD] p-3"
                />
              </div>
              <Button
                size="sm"
                variant="primary"
                className="w-full gap-1.5 font-bold"
                disabled={updateAppMut.isPending}
                onClick={() => updateAppMut.mutate()}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {updateAppMut.isPending ? 'Saving...' : 'Save Review Decision'}
              </Button>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
