import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import type {
  CollectionApplicationDetail,
  CollectionApplicationRecord,
  PartnerApplicationRecord,
  PartnerApplicationStatus,
} from '../services/adminApi.js';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING_VERIFICATION', label: 'Pending Verification' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'CORRECTION_REQUIRED', label: 'Correction Required' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const ENGAGEMENT_OPTIONS = [
  { value: 'ALL', label: 'All Engagement Types' },
  { value: 'FULL_TIME', label: 'Full Time' },
  { value: 'PART_TIME', label: 'Part Time' },
  { value: 'FREELANCE', label: 'Freelance' },
];

function statusTone(status: string): 'warning' | 'info' | 'success' | 'error' | 'neutral' {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'REJECTED':
      return 'error';
    case 'UNDER_REVIEW':
      return 'info';
    case 'CORRECTION_REQUIRED':
    case 'PENDING_VERIFICATION':
      return 'warning';
    default:
      return 'neutral';
  }
}

const LAB_STATUS_OPTIONS: Array<{ value: PartnerApplicationStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'DOCUMENTS_PENDING', label: 'Documents Pending' },
  { value: 'VERIFICATION_IN_PROGRESS', label: 'Verification in Progress' },
  { value: 'COMMERCIAL_DISCUSSION', label: 'Commercial Discussion' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ONBOARDING_IN_PROGRESS', label: 'Onboarding in Progress' },
  { value: 'ACTIVATED', label: 'Activated' },
  { value: 'REJECTED', label: 'Rejected' },
];

export const CollectionApplicationsPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'collection' | 'laboratory'>('collection');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [engagementFilter, setEngagementFilter] = useState('ALL');
  const [pincodeFilter, setPincodeFilter] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [approvedPinsInput, setApprovedPinsInput] = useState('');
  const [docRemarksMap, setDocRemarksMap] = useState<Record<string, string>>({});
  const [adminUploadingType, setAdminUploadingType] = useState<string | null>(null);

  const handleAdminUploadDocument = async (
    appId: string,
    documentType: string,
    file: File | undefined,
  ) => {
    if (!file) return;
    try {
      setAdminUploadingType(documentType);
      await adminApi.uploadCollectionDocument(appId, file, documentType, 'SINGLE');
      toast.success(`${documentType.replace(/_/g, ' ')} uploaded successfully.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin', 'collection-applications'] }),
        qc.invalidateQueries({ queryKey: ['admin', 'collection-application-detail', appId] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setAdminUploadingType(null);
    }
  };
  const [docPreview, setDocPreview] = useState<{
    title: string;
    mimeType: string;
    objectUrl: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['admin', 'collection-applications', statusFilter, engagementFilter, pincodeFilter, search],
    queryFn: () =>
      adminApi.getCollectionApplications({
        q: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        engagementType: engagementFilter !== 'ALL' ? engagementFilter : undefined,
        pincode: pincodeFilter.trim() || undefined,
      }),
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['admin', 'collection-application-detail', selectedId],
    queryFn: () => adminApi.getCollectionApplicationById(selectedId!),
    enabled: Boolean(selectedId),
  });

  const openApplication = (row: CollectionApplicationRecord) => {
    setSelectedId(row._id);
    setReviewNote('');
    setApprovedPinsInput(
      (row.approvedPincodes?.length ? row.approvedPincodes : row.preferredPincodes).join(', '),
    );
  };

  const statusMut = useMutation({
    mutationFn: (payload: {
      id: string;
      status: CollectionApplicationRecord['status'];
      note?: string;
      approvedPincodes?: string[];
    }) =>
      adminApi.updateCollectionApplicationStatus(payload.id, {
        status: payload.status,
        note: payload.note,
        approvedPincodes: payload.approvedPincodes,
      }),
    onSuccess: (updated) => {
      toast.success(`Application ${updated.applicationReference} updated to ${updated.status.replace(/_/g, ' ')}`);
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-applications'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-application-detail', selectedId] });
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to update application status.');
    },
  });

  const docVerifyMut = useMutation({
    mutationFn: (payload: {
      appId: string;
      docId: string;
      verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
      reviewerRemarks?: string;
    }) =>
      adminApi.verifyCollectionDocument(payload.appId, payload.docId, {
        verificationStatus: payload.verificationStatus,
        reviewerRemarks: payload.reviewerRemarks,
      }),
    onSuccess: () => {
      toast.success('Document verification status updated.');
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-applications'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-application-detail', selectedId] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to verify document.');
    },
  });

  const handleOpenPreview = async (app: CollectionApplicationDetail, docId: string, label: string, mimeType: string) => {
    setPreviewLoadingId(docId);
    try {
      const blob = await adminApi.fetchCollectionDocumentBlob(app._id, docId);
      const objectUrl = URL.createObjectURL(blob);
      setDocPreview({ title: label, mimeType: blob.type || mimeType, objectUrl });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load KYC document preview.');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const closePreview = () => {
    if (docPreview?.objectUrl) {
      URL.revokeObjectURL(docPreview.objectUrl);
    }
    setDocPreview(null);
  };

  const parsedApprovedPins = useMemo(
    () =>
      approvedPinsInput
        .split(/[\s,]+/)
        .map((p) => p.trim())
        .filter((p) => /^[1-9]\d{5}$/.test(p)),
    [approvedPinsInput],
  );

  const { data: labApplications = [] } = useQuery({
    queryKey: ['admin', 'partner-applications'],
    queryFn: () => adminApi.getPartnerApplications(),
  });
  const labRequestCount = labApplications.filter((a) => a.partnerType === 'LABORATORY_PARTNER').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Partner Onboarding &amp; Requests
          </h1>
          <p className="text-xs text-[#667085]">
            Review collection partner KYC applications and laboratory collaboration requests routed
            to your assigned state &amp; territory.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFF9E5] px-3 py-1 text-xs font-bold text-[#A16207]">
            <UserCheck className="h-4 w-4" />
            <span>{rows.length} Agents</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1 text-xs font-bold text-[#15803D]">
            <Building2 className="h-4 w-4" />
            <span>{labRequestCount} Labs</span>
          </span>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-[#E4E7EC] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('collection')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'collection'
              ? 'bg-[#047857] text-white shadow-sm'
              : 'bg-white text-[#344054] border border-[#E4E7EC] hover:bg-[#F8FAFC]'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          Collection Agent Requests ({rows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('laboratory')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'laboratory'
              ? 'bg-[#047857] text-white shadow-sm'
              : 'bg-white text-[#344054] border border-[#E4E7EC] hover:bg-[#F8FAFC]'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Lab Collaboration Requests ({labRequestCount})
        </button>
      </div>

      {activeTab === 'laboratory' ? (
        <LabCollaborationRequestsPanel />
      ) : (
      <>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#667085]" />
          <input
            type="search"
            placeholder="Search name, phone, email, or PL-CP reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101828]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={engagementFilter}
            onChange={(e) => setEngagementFilter(e.target.value)}
            aria-label="Filter by engagement"
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101828]"
          >
            {ENGAGEMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative lg:col-span-2">
          <Filter className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#667085]" />
          <input
            type="text"
            maxLength={6}
            placeholder="PIN code..."
            value={pincodeFilter}
            onChange={(e) => setPincodeFilter(e.target.value.replace(/\D/g, ''))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#667085]">
            <Loader2 className="h-4 w-4 animate-spin text-[#A16207]" />
            <span>Loading onboarding applications...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#667085]">
            No collection partner applications match the current filters.
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Reference &amp; Submitted</th>
                <th className="p-3.5">Applicant</th>
                <th className="p-3.5">Role &amp; Experience</th>
                <th className="p-3.5">Region &amp; PIN Coverage</th>
                <th className="p-3.5">KYC Docs</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {rows.map((row) => (
                <tr key={row._id} className="hover:bg-[#FFFCF2]">
                  <td className="p-3.5">
                    <p className="font-bold text-[#A16207]">{row.applicationReference}</p>
                    <p className="text-[11px] text-[#667085]">
                      {new Date(row.submittedAt).toLocaleDateString('en-IN')}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{row.fullName}</p>
                    <p className="text-[11px] text-[#667085]">
                      +91 {row.phone} • {row.email}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#101828]">
                      {row.designation === 'Other' && row.customDesignation
                        ? row.customDesignation
                        : row.designation}
                    </p>
                    <p className="text-[11px] text-[#667085]">
                      {row.totalExperienceYears} yrs • {row.engagementType.replace(/_/g, ' ')}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-medium text-[#101828]">
                      {row.city}, {row.state}
                    </p>
                    <p className="text-[11px] text-[#667085]">
                      PINs:{' '}
                      {(row.approvedPincodes?.length
                        ? row.approvedPincodes
                        : row.preferredPincodes
                      ).join(', ')}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <span className="font-semibold text-[#101828]">
                      {row.verifiedDocCount ?? 0} / {row.totalDocCount ?? row.documents.length}{' '}
                      Verified
                    </span>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={statusTone(row.status)}>
                      {row.status.replace(/_/g, ' ')}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <Button
                      size="sm"
                      className="bg-[#FFCC00] text-[#101828] hover:bg-[#F5B800]"
                      onClick={() => openApplication(row)}
                    >
                      Review
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Review Drawer */}
      <SideDrawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={
          detail
            ? `Review ${detail.applicationReference}`
            : 'Collection Partner Application Review'
        }
      >
        {detailLoading || !detail ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#667085]">
            <Loader2 className="h-4 w-4 animate-spin text-[#A16207]" />
            <span>Loading application details...</span>
          </div>
        ) : (
          <div className="space-y-5 text-xs">
            {/* Applicant Summary */}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-[#101828]">
                    {detail.fullName}
                  </h3>
                  <p className="text-[#475467]">
                    +91 {detail.phone} • {detail.email}
                  </p>
                </div>
                <EnterpriseBadge tone={statusTone(detail.status)}>
                  {detail.status.replace(/_/g, ' ')}
                </EnterpriseBadge>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#E5E7EB] pt-3 text-[11px]">
                <div>
                  <dt className="text-[#667085]">DOB / Age / Gender</dt>
                  <dd className="font-semibold text-[#101828]">
                    {new Date(detail.dateOfBirth).toLocaleDateString('en-IN')}
                    {(() => {
                      const dob = new Date(detail.dateOfBirth);
                      if (Number.isNaN(dob.getTime())) return '';
                      const now = new Date();
                      let age = now.getFullYear() - dob.getFullYear();
                      const m = now.getMonth() - dob.getMonth();
                      if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
                      return age >= 0 ? ` (${age} yrs)` : '';
                    })()}{' '}
                    • {detail.gender || 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#667085]">Residential PIN</dt>
                  <dd className="font-semibold text-[#101828]">{detail.residentialPincode}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#667085]">Residential Address</dt>
                  <dd className="font-medium text-[#101828]">
                    {detail.residentialAddress}, {detail.city}, {detail.state}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Clinical & Additional Info */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
              <h4 className="font-heading text-sm font-bold text-[#101828]">
                Clinical &amp; Conveyance Credentials
              </h4>
              <dl className="mt-2.5 grid grid-cols-2 gap-2.5 text-[11px]">
                <div>
                  <dt className="text-[#667085]">Designation</dt>
                  <dd className="font-semibold text-[#101828]">
                    {detail.designation === 'Other' && detail.customDesignation
                      ? detail.customDesignation
                      : detail.designation}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#667085]">Experience / Qualification</dt>
                  <dd className="font-semibold text-[#101828]">
                    {detail.totalExperienceYears} yrs • {detail.educationalQualification}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#667085]">Languages</dt>
                  <dd className="font-medium text-[#101828]">
                    {detail.languagesKnown.join(', ')}
                    {detail.regionalLanguages.length > 0
                      ? ` (${detail.regionalLanguages.join(', ')})`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#667085]">License Status / Masked ID</dt>
                  <dd className="font-medium text-[#101828]">
                    {detail.vehicleLicenseStatus.replace(/_/g, ' ')}
                    {detail.drivingLicenseNumberMasked
                      ? ` · ${detail.drivingLicenseNumberMasked}`
                      : ''}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Service Coverage */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#A16207]" />
                <h4 className="font-heading text-sm font-bold text-[#101828]">
                  Service Coverage Approval
                </h4>
              </div>
              <p className="mt-1 text-[11px] text-[#667085]">
                Requested PINs ({detail.preferredPincodes.length}):{' '}
                <strong>{detail.preferredPincodes.join(', ')}</strong>
              </p>
              <label
                htmlFor="admin-approved-pins"
                className="mt-2.5 block text-[11px] font-semibold text-[#344054]"
              >
                Approved Service PIN Codes (comma-separated)
              </label>
              <input
                id="admin-approved-pins"
                type="text"
                value={approvedPinsInput}
                onChange={(e) => setApprovedPinsInput(e.target.value)}
                placeholder="e.g. 380015, 380054"
                className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs text-[#101828]"
              />
            </div>

            {/* KYC Documents Verification */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
              <h4 className="font-heading text-sm font-bold text-[#101828]">
                KYC &amp; Credential Documents
              </h4>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                Upload missing documents or replace existing files anytime — before or after approval.
              </p>
              <div className="mt-3 space-y-2.5">
                {(
                  [
                    'PASSPORT_PHOTO',
                    'RESUME_CV',
                    'AADHAAR_CARD',
                    'EDUCATION_PROOF',
                    'DRIVING_LICENSE',
                  ] as const
                ).map((docType) => {
                  const uploadedDocs = detail.documents.filter((d) => d.documentType === docType);
                  if (uploadedDocs.length === 0) {
                    const inputId = `admin-doc-upload-${detail._id}-${docType}`;
                    return (
                      <div
                        key={`missing-${docType}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#FCD34D] bg-[#FFFBEB]/60 p-3"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#101828]">{docType.replace(/_/g, ' ')}</p>
                          <p className="text-[11px] font-medium text-[#B45309]">
                            Pending to upload
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <EnterpriseBadge tone="warning">Pending</EnterpriseBadge>
                          <input
                            id={inputId}
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void handleAdminUploadDocument(detail._id, docType, file);
                            }}
                          />
                          <label
                            htmlFor={inputId}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#047857] px-3 text-[11px] font-bold text-white transition hover:bg-[#065F46]"
                          >
                            {adminUploadingType === docType ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            <span>{adminUploadingType === docType ? 'Uploading…' : 'Upload'}</span>
                          </label>
                        </div>
                      </div>
                    );
                  }
                  return uploadedDocs.map((doc) => {
                    const label = `${doc.documentType.replace(/_/g, ' ')}${
                      doc.side !== 'SINGLE' ? ` (${doc.side})` : ''
                    }`;
                    const replaceId = `admin-doc-replace-${doc.documentId}`;
                    return (
                      <div
                        key={`${doc.documentId}-${doc.side}`}
                        className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-[#101828]">{label}</p>
                            <p className="truncate text-[11px] text-[#667085]">{doc.originalName}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <EnterpriseBadge
                              tone={
                                doc.verificationStatus === 'VERIFIED'
                                  ? 'success'
                                  : doc.verificationStatus === 'REJECTED'
                                    ? 'error'
                                    : 'warning'
                              }
                            >
                              {doc.verificationStatus}
                            </EnterpriseBadge>
                            <input
                              id={replaceId}
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                void handleAdminUploadDocument(detail._id, doc.documentType, file);
                              }}
                            />
                            <label
                              htmlFor={replaceId}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-[11px] font-bold text-[#101828] hover:border-[#047857] hover:text-[#047857]"
                            >
                              <span>Replace</span>
                            </label>
                            <button
                              type="button"
                              disabled={previewLoadingId === doc.documentId}
                              onClick={() =>
                                void handleOpenPreview(detail, doc.documentId, label, doc.mimeType)
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-[11px] font-bold text-[#101828] hover:border-[#FFCC00]"
                            >
                              {previewLoadingId === doc.documentId ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Eye className="h-3 w-3" />
                              )}
                              <span>Preview</span>
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Verification remarks (optional)"
                            value={docRemarksMap[doc.documentId] ?? doc.reviewerRemarks ?? ''}
                            onChange={(e) =>
                              setDocRemarksMap((prev) => ({
                                ...prev,
                                [doc.documentId]: e.target.value,
                              }))
                            }
                            className="h-8 min-w-[160px] flex-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              docVerifyMut.mutate({
                                appId: detail._id,
                                docId: doc.documentId,
                                verificationStatus: 'VERIFIED',
                                reviewerRemarks: docRemarksMap[doc.documentId],
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 text-[11px] font-bold text-[#15803D] hover:bg-[#BBF7D0]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Verify</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              docVerifyMut.mutate({
                                appId: detail._id,
                                docId: doc.documentId,
                                verificationStatus: 'REJECTED',
                                reviewerRemarks: docRemarksMap[doc.documentId],
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FEE2E2] px-2.5 text-[11px] font-bold text-[#DC2626] hover:bg-[#FECACA]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    );
                  });
                })}
              </div>
            </div>

            {/* Decision Controls */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 space-y-3">
              <h4 className="font-heading text-sm font-bold text-[#101828]">
                Administrative Decision
              </h4>
              <textarea
                rows={2}
                placeholder="Reviewer remarks / correction instructions / rejection reason..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                className="w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs text-[#101828]"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={statusMut.isPending}
                  onClick={() =>
                    statusMut.mutate({
                      id: detail._id,
                      status: 'UNDER_REVIEW',
                      note: reviewNote || 'Moved to Under Review',
                    })
                  }
                >
                  Mark Under Review
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={statusMut.isPending}
                  onClick={() =>
                    statusMut.mutate({
                      id: detail._id,
                      status: 'CORRECTION_REQUIRED',
                      note: reviewNote,
                    })
                  }
                >
                  <ShieldAlert className="mr-1 h-3.5 w-3.5 text-[#D97706]" />
                  Request Correction
                </Button>
                <Button
                  size="sm"
                  className="bg-[#FFCC00] text-[#101828] hover:bg-[#F5B800]"
                  disabled={statusMut.isPending}
                  onClick={() =>
                    statusMut.mutate({
                      id: detail._id,
                      status: 'APPROVED',
                      note: reviewNote || 'Credentials verified and technician account activated.',
                      approvedPincodes:
                        parsedApprovedPins.length > 0
                          ? parsedApprovedPins
                          : detail.preferredPincodes,
                    })
                  }
                >
                  Approve &amp; Activate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#FCA5A5] text-[#DC2626] hover:bg-[#FEF2F2]"
                  disabled={statusMut.isPending}
                  onClick={() =>
                    statusMut.mutate({
                      id: detail._id,
                      status: 'REJECTED',
                      note: reviewNote,
                    })
                  }
                >
                  Reject
                </Button>
              </div>
            </div>

            {/* Review History */}
            {detail.reviewHistory?.length > 0 ? (
              <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#667085]">
                  Review Audit Trail
                </h4>
                <ul className="mt-2.5 space-y-2">
                  {detail.reviewHistory.map((item, idx) => (
                    <li key={`${item.timestamp}-${idx}`} className="flex items-start gap-2 text-[11px]">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                      <div>
                        <p className="font-semibold text-[#101828]">
                          {item.actorName} ({item.actorRole}) · {item.toStatus.replace(/_/g, ' ')}
                        </p>
                        {item.note ? <p className="text-[#475467]">{item.note}</p> : null}
                        <p className="text-[#667085]">
                          {new Date(item.timestamp).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </SideDrawer>

      {/* Authenticated Secure Document Preview Modal */}
      {docPreview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={docPreview.title}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#101828]/70 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#A16207]" />
                <span className="font-heading text-sm font-bold text-[#101828]">
                  {docPreview.title}
                </span>
              </div>
              <button
                type="button"
                onClick={closePreview}
                aria-label="Close document preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475467] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4">
              {docPreview.mimeType.startsWith('image/') ? (
                <img
                  src={docPreview.objectUrl}
                  alt={docPreview.title}
                  className="mx-auto max-h-[70vh] rounded-lg object-contain"
                />
              ) : docPreview.mimeType === 'application/pdf' ? (
                <iframe
                  title={docPreview.title}
                  src={docPreview.objectUrl}
                  className="h-[70vh] w-full rounded-lg border border-[#E4E7EC] bg-white"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <p className="text-sm text-[#475467]">
                    Inline browser preview is not supported for this document format.
                  </p>
                  <a
                    href={docPreview.objectUrl}
                    download={docPreview.title}
                    className="inline-flex h-10 items-center rounded-xl bg-[#FFCC00] px-4 text-xs font-bold text-[#101828]"
                  >
                    Download Document
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
      </>
      )}
    </div>
  );
};

const LabCollaborationRequestsPanel: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PartnerApplicationStatus | 'ALL'>('ALL');

  const { data: allApps = [], isLoading } = useQuery({
    queryKey: ['admin', 'partner-applications'],
    queryFn: () => adminApi.getPartnerApplications(),
  });

  const labApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allApps.filter((app: PartnerApplicationRecord) => {
      if (app.partnerType !== 'LABORATORY_PARTNER') return false;
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (app.organizationName ?? '').toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.applicationCode.toLowerCase().includes(q) ||
        app.city.toLowerCase().includes(q) ||
        app.state.toLowerCase().includes(q) ||
        (app.primaryPincode ?? '').includes(q) ||
        app.phone.includes(q)
      );
    });
  }, [allApps, search, statusFilter]);

  const statusMut = useMutation({
    mutationFn: (payload: { id: string; status: PartnerApplicationStatus }) =>
      adminApi.updatePartnerApplicationStatus(payload.id, { status: payload.status }),
    onSuccess: (updated) => {
      toast.success(`Updated ${updated.applicationCode} to ${updated.status.replace(/_/g, ' ')}`);
      void qc.invalidateQueries({ queryKey: ['admin', 'partner-applications'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to update lab request status.');
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#667085]" />
          <input
            type="search"
            placeholder="Search lab name, contact, code, city, state, or PIN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PartnerApplicationStatus | 'ALL')}
            aria-label="Filter lab requests by status"
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101828]"
          >
            {LAB_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-[#E4E7EC] bg-white py-12 text-xs text-[#667085]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading laboratory collaboration requests...
        </div>
      ) : labApps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E4E7EC] bg-white p-10 text-center text-xs text-[#667085]">
          No laboratory collaboration requests found for your assigned region.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="min-w-[820px] w-full text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475467]">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Ref &amp; Laboratory</th>
                <th className="px-4 py-3 whitespace-nowrap">Contact Person</th>
                <th className="px-4 py-3 whitespace-nowrap">Location &amp; PIN</th>
                <th className="px-4 py-3 whitespace-nowrap">Accreditation</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {labApps.map((app) => (
                <tr key={app._id} className="hover:bg-[#FFFCF2]/60">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#101828] whitespace-nowrap">
                      {app.organizationName || 'Unnamed Laboratory'}
                    </p>
                    <p className="text-[11px] text-[#667085] whitespace-nowrap">
                      {app.applicationCode} {app.laboratoryType ? `• ${app.laboratoryType}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#101828] whitespace-nowrap">
                      {app.applicantName}
                    </p>
                    <p className="text-[11px] text-[#667085] whitespace-nowrap">
                      {app.phone} • {app.email}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="flex items-center gap-1 font-semibold text-[#101828] whitespace-nowrap">
                      <MapPin className="h-3.5 w-3.5 text-[#047857]" />
                      {app.city}, {app.state}
                    </p>
                    <p className="text-[11px] text-[#667085] whitespace-nowrap">
                      PIN: {app.primaryPincode || app.pincodes[0] || '—'}
                      {app.pincodes.length > 1 ? ` (+${app.pincodes.length - 1} more)` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-medium text-[#344054]">
                      {app.accreditationStatus || '—'}
                    </p>
                    {app.branchCount ? (
                      <p className="text-[11px] text-[#667085]">
                        {app.branchCount} Branch{app.branchCount > 1 ? 'es' : ''}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <EnterpriseBadge tone={statusTone(app.status)}>
                      {app.status.replace(/_/g, ' ')}
                    </EnterpriseBadge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      aria-label={`Update status for ${app.applicationCode}`}
                      value={app.status}
                      disabled={statusMut.isPending}
                      onChange={(e) =>
                        statusMut.mutate({
                          id: app._id,
                          status: e.target.value as PartnerApplicationStatus,
                        })
                      }
                      className="h-8 rounded-lg border border-[#D0D5DD] bg-white px-2 text-[11px] font-semibold text-[#101828] focus:border-[#047857] focus:outline-none"
                    >
                      {LAB_STATUS_OPTIONS.filter((o) => o.value !== 'ALL').map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};