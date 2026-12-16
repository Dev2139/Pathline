import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Microscope,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type {
  LabApi,
  LabReportDetailed,
  LabReportParameterResult,
  LabTestRecord,
} from '../services/labApi.js';
import { formatLabStatus } from '../utils/labFormatters.js';

export const LabProcessingPage: React.FC<{
  reports: LabReportDetailed[];
  loading: boolean;
  onRefresh: () => void;
  onOpenResults: () => void;
}> = ({ reports, loading, onRefresh, onOpenResults }) => {
  const { api, staff } = useLabPortal();
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      reports.filter((r) => {
        if (deptFilter !== 'ALL' && (r.department || 'General Pathology') !== deptFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        return r.status !== 'PUBLISHED';
      }),
    [reports, deptFilter, statusFilter],
  );

  const runAction = async (
    reportId: string,
    payload: Parameters<LabApi['processingAction']>[1],
    msg: string,
  ) => {
    setBusyId(reportId);
    try {
      await api.processingAction(reportId, payload);
      toast.success(msg);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Processing update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Department Test Processing
          </h1>
          <p className="text-xs text-[#667085]">
            Assign bench technicians, start analytical runs, and enforce specimen acceptance checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
          >
            <option value="ALL">All Departments</option>
            <option value="Haematology">Haematology</option>
            <option value="Biochemistry">Biochemistry</option>
            <option value="Immunology">Immunology</option>
            <option value="Clinical Pathology">Clinical Pathology</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
          >
            <option value="ALL">Active Queue</option>
            <option value="PROCESSING">Processing</option>
            <option value="AWAITING_CLINICAL_REVIEW">Awaiting Signatory Review</option>
          </select>
          <Button size="sm" variant="outline" onClick={onRefresh}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-8 text-center">
            <Microscope className="mx-auto h-8 w-8 text-[#667085]" />
            <p className="mt-2 text-sm font-bold text-[#101828]">No Active Processing Queue</p>
            <p className="mt-1 text-xs text-[#667085]">Accept received specimens first to queue tests for bench processing.</p>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Report / Booking</th>
                <th className="p-3.5">Test &amp; Department</th>
                <th className="p-3.5">Technician</th>
                <th className="p-3.5">Processing Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((r) => (
                <tr key={r._id} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5 font-mono font-bold text-[#101828]">
                    {r.reportNumber}
                    <span className="block text-[10px] font-normal text-[#667085]">#{r.bookingNumber}</span>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{r.testName}</p>
                    <p className="text-[11px] text-[#667085]">{r.department || 'Biochemistry'}</p>
                    {r.repeatRequested ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#D97706]">
                        <RotateCcw className="h-3 w-3" /> Repeat Ordered
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3.5 text-[#334155]">
                    {r.assignedTechnicianName || 'Unassigned'}
                  </td>
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLabStatus(r.status).badgeClass}`}>
                      {formatLabStatus(r.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {!r.assignedTechnicianName ? (
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() =>
                            void runAction(
                              r._id,
                              { action: 'ASSIGN_TECH', technicianName: staff?.fullName },
                              `Assigned to ${staff?.fullName}`,
                            )
                          }
                          className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#101828]"
                        >
                          Assign to Me
                        </button>
                      ) : null}
                      {!r.processingStartedAt ? (
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => void runAction(r._id, { action: 'START' }, 'Processing run started')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Play className="h-3 w-3" /> Start
                        </button>
                      ) : null}
                      {!r.processingCompletedAt ? (
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() => void runAction(r._id, { action: 'COMPLETE' }, 'Processing run verified complete')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Complete
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={onOpenResults}
                        className="rounded-lg bg-[#FFCC00] px-2.5 py-1 text-[11px] font-bold text-[#101828]"
                      >
                        Enter Results →
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const LabResultEntryPage: React.FC<{
  reports: LabReportDetailed[];
  catalogueTests: LabTestRecord[];
  onRefresh: () => void;
}> = ({ reports, catalogueTests, onRefresh }) => {
  const { api } = useLabPortal();
  const [selectedReport, setSelectedReport] = useState<LabReportDetailed | null>(null);
  const [rows, setRows] = useState<LabReportParameterResult[]>([]);
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const openEntryDrawer = (report: LabReportDetailed) => {
    setSelectedReport(report);
    setRemarks(report.clinicalRemarks ?? '');
    if (report.results && report.results.length > 0) {
      setRows(report.results);
      return;
    }
    // Load validated reference ranges and units from actual configured lab test catalogue
    const matchedTest = catalogueTests.find(
      (t) =>
        t.name.toLowerCase() === report.testName.toLowerCase() ||
        report.testName.toLowerCase().includes(t.name.toLowerCase()),
    );
    if (matchedTest?.parameters && matchedTest.parameters.length > 0) {
      setRows(
        matchedTest.parameters.map((p) => ({
          parameterName: p.name,
          resultType: 'NUMERIC',
          value: '',
          unit: p.unit ?? '',
          referenceRange: p.referenceRangeNote || p.referenceRange || 'Consult Lab SOP',
          methodology: p.methodology || p.method || '',
          flag: 'NORMAL',
          remarks: '',
        })),
      );
    } else {
      setRows([
        {
          parameterName: report.testName,
          resultType: 'NUMERIC',
          value: '',
          unit: '',
          referenceRange: 'Verified Lab Reference Range',
          methodology: '',
          flag: 'NORMAL',
          remarks: '',
        },
      ]);
    }
  };

  const handleSave = async (saveDraft: boolean) => {
    if (!selectedReport) return;
    if (!saveDraft && rows.some((r) => !r.value.trim())) {
      toast.error('All required test parameters must have a recorded result value before submitting.');
      return;
    }
    setSaving(true);
    try {
      await api.submitReportResults(selectedReport._id, {
        results: rows.filter((r) => r.value.trim().length > 0 || !saveDraft),
        saveDraft,
        clinicalRemarks: remarks.trim() || undefined,
      });
      toast.success(
        saveDraft
          ? `Draft results saved for ${selectedReport.reportNumber}`
          : `Results submitted for clinical signatory review (${selectedReport.reportNumber}). Never auto-published.`,
      );
      setSelectedReport(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save test results');
    } finally {
      setSaving(false);
    }
  };

  const editableReports = reports.filter((r) => r.status !== 'PUBLISHED');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-extrabold text-[#101828]">
          Structured Diagnostic Result Entry
        </h1>
        <p className="text-xs text-[#667085]">
          Enter validated test parameter values using configured reference intervals and submit to an Authorized Signatory for review.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {editableReports.map((r) => (
          <div key={r._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#101828]">{r.reportNumber}</span>
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(r.status).badgeClass}`}>
                {formatLabStatus(r.status).label}
              </span>
            </div>
            <p className="mt-2 text-sm font-bold text-[#101828]">{r.testName}</p>
            <p className="text-xs text-[#667085]">Booking #{r.bookingNumber}</p>
            {r.returnedReason ? (
              <p className="mt-2 rounded-lg bg-[#FEF2F2] p-2 text-[11px] font-semibold text-[#DC2626]">
                Signatory Returned: {r.returnedReason}
              </p>
            ) : null}
            <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
              <span className="text-[11px] text-[#667085]">
                {(r.results ?? []).length} parameter(s) recorded
              </span>
              <button
                type="button"
                onClick={() => openEntryDrawer(r)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#FFCC00] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Enter / Edit
              </button>
            </div>
          </div>
        ))}
        {editableReports.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center text-xs text-[#667085]">
            All active reports have already been published.
          </div>
        ) : null}
      </div>

      <SideDrawer
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={`Parameter Results — ${selectedReport?.reportNumber ?? ''}`}
      >
        {selectedReport ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[#92400E]">
              <p className="font-bold">Clinical Safety Policy</p>
              <p>Submitting results routes this report to a qualified Signatory (<code>LAB_SIGNATORY</code>). Reports never auto-publish upon data entry.</p>
            </div>

            {rows.map((row, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-[#E5E7EB] p-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#101828]">{row.parameterName}</p>
                  <span className="text-[10px] text-[#667085]">Ref: {row.referenceRange || 'Lab SOP'}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={row.value}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                value: val,
                                numericValue: Number.isFinite(Number(val)) && val.trim() !== '' ? Number(val) : undefined,
                              }
                            : item,
                        ),
                      );
                    }}
                    placeholder="Observed Value *"
                    className="h-9 rounded-lg border border-[#E5E7EB] px-2.5"
                  />
                  <input
                    value={row.unit ?? ''}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, unit: e.target.value } : item)),
                      )
                    }
                    placeholder="Unit"
                    className="h-9 rounded-lg border border-[#E5E7EB] px-2.5"
                  />
                  <select
                    value={row.flag}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, flag: e.target.value as LabReportParameterResult['flag'] }
                            : item,
                        ),
                      )
                    }
                    className={`h-9 rounded-lg border px-2 font-semibold ${
                      row.flag === 'CRITICAL'
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                        : row.flag !== 'NORMAL'
                          ? 'border-[#D97706] bg-[#FFFBEB] text-[#D97706]'
                          : 'border-[#E5E7EB] bg-white text-[#101828]'
                    }`}
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="LOW">Low</option>
                    <option value="HIGH">High</option>
                    <option value="ABNORMAL">Abnormal</option>
                    <option value="CRITICAL">CRITICAL Alert</option>
                  </select>
                </div>
                {row.flag === 'CRITICAL' ? (
                  <p className="flex items-center gap-1 text-[10px] font-bold text-[#DC2626]">
                    <AlertTriangle className="h-3 w-3" /> Critical value triggers mandatory clinical read-back alert.
                  </p>
                ) : null}
              </div>
            ))}

            <div>
              <label className="font-semibold text-[#101828]">Laboratory Technical Remarks</label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Document dilution factor, assay notes, or specimen observations..."
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] p-2.5"
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" disabled={saving} onClick={() => void handleSave(true)}>
                <Save className="mr-1.5 h-3.5 w-3.5" /> Save Draft
              </Button>
              <Button className="flex-1" disabled={saving} onClick={() => void handleSave(false)}>
                <Send className="mr-1.5 h-3.5 w-3.5" /> Submit for Review
              </Button>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
