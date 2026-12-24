import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type { LabPrintReportResponse, LabReportDetailed } from '../services/labApi.js';
import {
  canRoleAccessLabSection,
  canRoleSignReports,
  formatIstDateTime,
  formatLabStatus,
} from '../utils/labFormatters.js';

export const LabApprovalsPage: React.FC<{
  reports: LabReportDetailed[];
  loading: boolean;
  onRefresh: () => void;
}> = ({ reports, loading, onRefresh }) => {
  const { api, staff } = useLabPortal();
  const isSignatory = canRoleSignReports(staff?.role);
  const [tab, setTab] = useState<'REVIEW' | 'CRITICAL' | 'RETURNED' | 'APPROVED'>('REVIEW');
  const [inspectReport, setInspectReport] = useState<LabReportDetailed | null>(null);
  const [remarks, setRemarks] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (tab === 'REVIEW') return ['AWAITING_CLINICAL_REVIEW', 'CORRECTED'].includes(r.status);
      if (tab === 'CRITICAL') return (r.criticalFlagsCount ?? 0) > 0 && r.status !== 'PUBLISHED';
      if (tab === 'RETURNED') return Boolean(r.returnedReason) && r.status === 'PROCESSING';
      if (tab === 'APPROVED') return ['APPROVED', 'PUBLISHED'].includes(r.status);
      return true;
    });
  }, [reports, tab]);

  const executeReview = async (decision: 'APPROVE' | 'PUBLISH' | 'RETURN' | 'REPEAT') => {
    if (!inspectReport) return;
    if ((decision === 'RETURN' || decision === 'REPEAT') && returnReason.trim().length < 4) {
      toast.error('Please enter a clear correction or repeat justification (min 4 characters).');
      return;
    }
    setBusy(true);
    try {
      await api.reviewReport(inspectReport._id, {
        decision,
        clinicalRemarks: remarks.trim() || undefined,
        reason: returnReason.trim() || undefined,
        reauthPassword: reauthPassword.trim() || undefined,
      });
      toast.success(`Report ${inspectReport.reportNumber}: ${decision.toLowerCase()} completed.`);
      setInspectReport(null);
      setReturnReason('');
      setReauthPassword('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Clinical review action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Clinical Report Review &amp; Signatory Approval
          </h1>
          <p className="text-xs text-[#667085]">
            Verified clinical signatories review parameter results, verify flags &amp; authorize electronic release.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {!isSignatory ? (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
          <strong>Read-Only Clinical View:</strong> Electronic report approval and release require the{' '}
          <code>LAB_SIGNATORY</code> or <code>LAB_OWNER</code> role. Administrators and technicians cannot self-approve clinical results.
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {(
          [
            ['REVIEW', `Awaiting Signatory (${reports.filter((r) => ['AWAITING_CLINICAL_REVIEW', 'CORRECTED'].includes(r.status)).length})`],
            ['CRITICAL', `Critical Alerts (${reports.filter((r) => (r.criticalFlagsCount ?? 0) > 0 && r.status !== 'PUBLISHED').length})`],
            ['RETURNED', 'Returned for Correction'],
            ['APPROVED', 'Approved / Released'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              tab === k ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F6F8FA]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#667085]">
            <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-[#667085]" />
            No reports currently in this signatory queue.
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Report ID</th>
                <th className="p-3.5">Booking &amp; Test</th>
                <th className="p-3.5">Parameters &amp; Flags</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Clinical Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((r) => (
                <tr key={r._id} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5 font-mono font-bold text-[#101828]">
                    {r.reportNumber}
                    <span className="block text-[10px] font-normal text-[#667085]">Version {r.version}</span>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{r.testName}</p>
                    <p className="text-[11px] text-[#667085]">Booking #{r.bookingNumber}</p>
                  </td>
                  <td className="p-3.5">
                    <span>{(r.results ?? []).length} parameter(s)</span>
                    {(r.criticalFlagsCount ?? 0) > 0 ? (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#DC2626]">
                        <AlertTriangle className="h-3 w-3" /> {r.criticalFlagsCount} Critical
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLabStatus(r.status).badgeClass}`}>
                      {formatLabStatus(r.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectReport(r);
                        setRemarks(r.clinicalRemarks ?? '');
                      }}
                      className="rounded-lg bg-[#FFCC00] px-3 py-1.5 text-[11px] font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      Clinical Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer
        open={Boolean(inspectReport)}
        onClose={() => setInspectReport(null)}
        title={`Signatory Review — ${inspectReport?.reportNumber ?? ''}`}
      >
        {inspectReport ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] p-3.5">
              <p className="font-bold text-[#101828]">{inspectReport.testName}</p>
              <p className="text-[#667085]">
                Booking #{inspectReport.bookingNumber} • Version {inspectReport.version}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-[#101828]">Recorded Parameter Results</h3>
              <div className="mt-2 space-y-1.5">
                {(inspectReport.results ?? []).length === 0 ? (
                  <p className="text-[#667085]">Uploaded PDF report or pending structured entry.</p>
                ) : (
                  (inspectReport.results ?? []).map((p, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between rounded-xl border p-2.5 ${
                        p.flag === 'CRITICAL'
                          ? 'border-[#FECACA] bg-[#FEF2F2]'
                          : 'border-[#E5E7EB] bg-white'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-[#101828]">{p.parameterName}</p>
                        <p className="text-[10px] text-[#667085]">Ref: {p.referenceRange || 'Lab SOP'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#101828]">
                          {p.value} {p.unit}
                        </p>
                        <span className="text-[10px] font-bold text-[#D97706]">{p.flag}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {isSignatory && inspectReport.status !== 'PUBLISHED' ? (
              <>
                <div>
                  <label className="font-semibold text-[#101828]">Signatory Clinical Interpretation</label>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E5E7EB] p-2.5"
                    placeholder="Authorized clinical comment..."
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#101828]">
                    Re-authenticate Password (optional verification for electronic release)
                  </label>
                  <input
                    type="password"
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="Confirm signatory password if policy requires"
                    className="mt-1 h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => void executeReview('APPROVE')}
                  >
                    Approve Electronic Review
                  </Button>
                  <Button className="flex-1" disabled={busy} onClick={() => void executeReview('PUBLISH')}>
                    <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Approve &amp; Publish
                  </Button>
                </div>

                <div className="border-t border-[#E5E7EB] pt-3 space-y-2">
                  <label className="font-semibold text-[#DC2626]">Return / Repeat Testing Reason</label>
                  <input
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Required reason to return or request repeat..."
                    className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      disabled={busy}
                      onClick={() => void executeReview('RETURN')}
                    >
                      Return for Correction
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      disabled={busy}
                      onClick={() => void executeReview('REPEAT')}
                    >
                      <RotateCcw className="mr-1 h-3 w-3" /> Repeat Test
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

export const LabReportsPage: React.FC<{
  reports: LabReportDetailed[];
  loading: boolean;
  onRefresh: () => void;
}> = ({ reports, loading, onRefresh }) => {
  const { api, staff } = useLabPortal();
  const canUpload = canRoleAccessLabSection(staff.role, 'results');
  const canPublish = canRoleSignReports(staff.role);
  const [confirmReport, setConfirmReport] = useState<LabReportDetailed | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [amendTarget, setAmendTarget] = useState<LabReportDetailed | null>(null);
  const [amendReason, setAmendReason] = useState('');
  const [printData, setPrintData] = useState<LabPrintReportResponse | null>(null);

  const handlePublish = async () => {
    if (!confirmReport) return;
    setPublishing(true);
    try {
      await api.publishReport(confirmReport._id);
      toast.success(`Report ${confirmReport.reportNumber} published securely to authorized customer.`);
      setConfirmReport(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Publication failed');
    } finally {
      setPublishing(false);
    }
  };

  const handleFileUpload = async (report: LabReportDetailed, file: File) => {
    setUploadingId(report._id);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]!);
      }
      const base64 = btoa(binary);
      const mimeType = file.type === 'text/plain' ? 'text/plain' : 'application/pdf';
      await api.uploadReportFile(report._id, {
        fileName: file.name,
        mimeType,
        contentBase64: base64,
        isCorrection: report.status === 'PUBLISHED',
      });
      toast.success('Uploaded for review. A lab owner or signatory can now open Report Approvals.');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload report file');
    } finally {
      setUploadingId(null);
    }
  };

  const openPrintPreview = async (id: string) => {
    try {
      const data = await api.getReportPrintView(id);
      setPrintData(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load printable clinical report');
    }
  };

  const handleAmend = async () => {
    if (!amendTarget || amendReason.trim().length < 5) {
      toast.error('Please enter an amendment reason (min 5 characters).');
      return;
    }
    try {
      await api.amendReport(amendTarget._id, { correctionReason: amendReason.trim() });
      toast.success(`Opened controlled amendment on ${amendTarget.reportNumber}. Requires signatory re-approval.`);
      setAmendTarget(null);
      setAmendReason('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Amendment failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Reports &amp; PDF Upload
          </h1>
          <p className="text-xs text-[#667085]">
            Match the booking number and test before uploading. A lab owner or signatory
            must review and publish the report before the customer can download it.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <FileCheck2 className="mx-auto h-8 w-8 text-[#667085]" />
          <p className="mt-2 text-base font-bold text-[#101828]">No Diagnostic Reports Yet</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {reports.map((r) => (
            <div key={r._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#667085]">
                  {r.reportNumber} • v{r.version}
                </span>
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${formatLabStatus(r.status).badgeClass}`}>
                  {formatLabStatus(r.status).label}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#101828]">{r.testName}</p>
              <p className="mt-1 text-xs text-[#667085]">
                Booking #{r.bookingNumber}
                {r.signatoryName ? ` • Signed by ${r.signatoryName}` : ''}
                {r.publishedAt ? ` • ${formatIstDateTime(r.publishedAt)}` : ''}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  onClick={() => void openPrintPreview(r._id)}
                  className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
                >
                  <Printer className="h-3.5 w-3.5" /> A4 Report View
                </button>

                {canUpload && <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]">
                  <Upload className="h-3.5 w-3.5 text-[#A16207]" />
                  <span>{uploadingId === r._id ? 'Uploading...' : 'Upload PDF'}</span>
                  <input
                    type="file"
                    accept="application/pdf,text/plain"
                    className="hidden"
                    disabled={uploadingId === r._id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(r, f);
                    }}
                  />
                </label>}

                {r.originalFileName ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const blob = await api.downloadReportBlob(r._id);
                        window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'PDF unavailable');
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#334155]"
                  >
                    <Download className="h-3.5 w-3.5" /> File
                  </button>
                ) : null}

                {r.status === 'PUBLISHED' ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.resendReportDeliverySms(r._id);
                          toast.success(`Report delivery SMS queued for ${r.reportNumber}.`);
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Unable to resend notification');
                        }
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8]"
                    >
                      <Send className="h-3.5 w-3.5" /> Resend SMS
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmendTarget(r)}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 text-xs font-semibold text-[#A16207]"
                    >
                      Amend v{(r.version ?? 1) + 1}
                    </button>
                  </>
                ) : canPublish && ['AWAITING_CLINICAL_REVIEW', 'APPROVED'].includes(r.status) ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReport(r)}
                    className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#FFCC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Publish
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <SideDrawer
        open={Boolean(printData)}
        onClose={() => setPrintData(null)}
        title={`Diagnostic Report — ${printData?.report.reportNumber ?? ''}`}
      >
        {printData ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 space-y-4">
              <div className="flex items-start justify-between border-b-2 border-[#FFCC00] pb-3">
                <div>
                  <p className="text-base font-extrabold text-[#101828]">{printData.laboratory.name}</p>
                  <p className="text-[11px] text-[#667085]">{printData.laboratory.address}</p>
                  {printData.laboratory.accreditations.length > 0 ? (
                    <p className="mt-1 text-[10px] font-bold text-[#16A34A]">
                      Verified: {printData.laboratory.accreditations.join(' · ')}
                    </p>
                  ) : null}
                </div>
                <span className="rounded bg-[#FFF4C2] px-2 py-1 text-[10px] font-bold text-[#A16207]">
                  v{printData.report.version} · Pathline Network
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F6F8FA] p-3 text-[11px]">
                <p><strong>Patient:</strong> {printData.patient.name}</p>
                <p><strong>Booking ID:</strong> #{printData.report.bookingNumber}</p>
                <p><strong>Sample ID:</strong> {printData.specimen.sampleCode} ({printData.specimen.sampleType})</p>
                <p><strong>Received:</strong> {formatIstDateTime(printData.specimen.receivedAt)}</p>
                <p><strong>Report ID:</strong> {printData.report.reportNumber}</p>
                <p><strong>Published:</strong> {formatIstDateTime(printData.report.publishedAt)}</p>
              </div>

              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-[#E5E7EB] text-[#667085]">
                  <tr>
                    <th className="py-1.5">Parameter</th>
                    <th className="py-1.5">Result</th>
                    <th className="py-1.5">Unit</th>
                    <th className="py-1.5">Reference Interval</th>
                    <th className="py-1.5">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(printData.report.results ?? []).map((p, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 font-semibold text-[#101828]">
                        {p.parameterName}
                        {p.methodology ? <span className="block text-[9px] text-[#667085]">{p.methodology}</span> : null}
                      </td>
                      <td className="py-1.5 font-bold">{p.value}</td>
                      <td className="py-1.5">{p.unit || '—'}</td>
                      <td className="py-1.5">{p.referenceRange || '—'}</td>
                      <td className={`py-1.5 font-bold ${p.flag === 'CRITICAL' ? 'text-[#DC2626]' : p.flag !== 'NORMAL' ? 'text-[#D97706]' : 'text-[#16A34A]'}`}>
                        {p.flag}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {printData.report.clinicalRemarks ? (
                <div className="rounded-lg bg-[#F6F8FA] p-2.5 text-[11px]">
                  <strong>Clinical Remarks:</strong> {printData.report.clinicalRemarks}
                </div>
              ) : null}

              <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-[10px] text-[#667085]">
                <span>Electronically verified by: {printData.report.signatoryName || 'Authorized Signatory'}</span>
                <span>Page 1 of 1</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" /> Print A4 Clinical Report
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(amendTarget)}
        onClose={() => setAmendTarget(null)}
        title={`Open Amendment — ${amendTarget?.reportNumber ?? ''}`}
      >
        {amendTarget ? (
          <div className="space-y-4 text-xs">
            <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[#92400E]">
              Published reports are immutable. Opening an amendment increments to{' '}
              <strong>v{(amendTarget.version ?? 1) + 1}</strong> and requires fresh signatory re-approval.
            </p>
            <textarea
              rows={3}
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="Mandatory clinical or clerical correction reason..."
              className="w-full rounded-xl border border-[#E5E7EB] p-3"
            />
            <Button className="w-full" onClick={() => void handleAmend()}>
              Create Versioned Amendment
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      {confirmReport ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[#A66A00]">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-base font-bold text-[#101828]">Confirm Secure Report Publication</h3>
            </div>
            <p className="mt-3 text-xs text-[#667085]">
              Release report <strong>{confirmReport.reportNumber}</strong> (v{confirmReport.version}) to the authorized patient portal? Only authorized signatories can publish.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmReport(null)}>Cancel</Button>
              <Button size="sm" disabled={publishing} onClick={() => void handlePublish()}>
                {publishing ? 'Publishing...' : 'Confirm & Publish'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
