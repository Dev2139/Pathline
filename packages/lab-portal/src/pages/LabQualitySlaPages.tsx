import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, KpiCard, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import { formatDurationMinutes, formatIstDateTime, formatLabStatus } from '../utils/labFormatters.js';

export const LabQualityControlPage: React.FC = () => {
  const { api } = useLabPortal();
  const qc = useQueryClient();
  const [incOpen, setIncOpen] = useState(false);
  const [qcOpen, setQcOpen] = useState(false);
  const [ackReportId, setAckReportId] = useState<string | null>(null);
  const [incForm, setIncForm] = useState({
    category: 'Pre-Analytical Specimen Variance',
    affectedSampleCode: '',
    severity: 'MEDIUM',
    rootCause: '',
    correctiveAction: '',
    preventiveAction: '',
  });
  const [qcForm, setQcForm] = useState({
    recordType: 'IQC',
    department: 'Biochemistry',
    testOrAnalyzer: '',
    lotNumber: '',
    status: 'PASS',
    notes: '',
  });
  const [ackForm, setAckForm] = useState({
    recipient: '',
    method: 'Direct Phone Call',
    readBackConfirmed: false,
    notes: '',
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['lab', 'quality'],
    queryFn: () => api.getQuality(),
  });

  const incMut = useMutation({
    mutationFn: () => api.createQualityIncident(incForm),
    onSuccess: () => {
      toast.success('CAPA quality incident logged.');
      setIncOpen(false);
      void qc.invalidateQueries({ queryKey: ['lab', 'quality'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to log incident'),
  });

  const qcMut = useMutation({
    mutationFn: () => api.createQcRecord(qcForm),
    onSuccess: () => {
      toast.success('QC run recorded.');
      setQcOpen(false);
      void qc.invalidateQueries({ queryKey: ['lab', 'quality'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to record QC run'),
  });

  const ackMut = useMutation({
    mutationFn: () => api.acknowledgeCriticalResult(ackReportId!, ackForm),
    onSuccess: () => {
      toast.success('Critical result read-back acknowledged and audit-logged.');
      setAckReportId(null);
      setAckForm({ recipient: '', method: 'Direct Phone Call', readBackConfirmed: false, notes: '' });
      void qc.invalidateQueries({ queryKey: ['lab', 'quality'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Acknowledgement failed'),
  });

  if (isLoading) return <p className="text-xs text-[#667085]">Loading laboratory quality control records...</p>;
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-xs text-[#DC2626]">
        Failed to load Quality Control telemetry. <button type="button" onClick={() => void refetch()} className="font-bold underline">Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Quality Control, CAPA &amp; Critical Result Management
          </h1>
          <p className="text-xs text-[#667085]">
            Log IQC/EQA/Calibration runs, track CAPA incidents, and enforce clinical read-back on critical flags.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setQcOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Log IQC / EQA
          </Button>
          <Button size="sm" onClick={() => setIncOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Register CAPA Incident
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Unacknowledged Critical" value={data.metrics.unacknowledgedCritical} icon={ShieldAlert} tone={data.metrics.unacknowledgedCritical > 0 ? 'error' : 'success'} />
        <KpiCard label="Sample Rejection Rate" value={`${data.metrics.sampleRejectionRatePct}%`} icon={AlertTriangle} tone="warning" />
        <KpiCard label="Repeat Test Rate" value={`${data.metrics.repeatTestingRatePct}%`} icon={RefreshCw} tone="info" />
        <KpiCard label="Open CAPA Incidents" value={data.metrics.openIncidents} hint={`${data.metrics.qcExceptions} QC exceptions`} icon={ShieldCheck} tone="purple" />
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-[#101828]">
          Critical Results Queue ({data.criticalReports.length})
        </h2>
        <div className="mt-3 space-y-2 text-xs">
          {data.criticalReports.length === 0 ? (
            <p className="text-[#667085]">No critical clinical values awaiting acknowledgement.</p>
          ) : (
            data.criticalReports.map((r) => (
              <div
                key={r._id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  r.criticalAcknowledged ? 'border-[#BBF7D0] bg-[#F0FDF4]' : 'border-[#FECACA] bg-[#FEF2F2]'
                }`}
              >
                <div>
                  <p className="font-bold text-[#101828]">
                    {r.reportNumber} • {r.testName} (#{r.bookingNumber})
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    {r.criticalFlagsCount} critical marker(s) • Status: {formatLabStatus(r.status).label}
                  </p>
                </div>
                {r.criticalAcknowledged ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[#16A34A]">
                    <CheckCircle2 className="h-4 w-4" /> Read-Back Documented
                  </span>
                ) : (
                  <Button size="sm" onClick={() => setAckReportId(r._id)}>
                    Acknowledge Read-Back
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            CAPA Quality Incidents ({data.incidents.length})
          </h2>
          <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto text-xs">
            {data.incidents.map((inc) => (
              <div key={inc._id} className="rounded-xl border border-[#E5E7EB] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#101828]">{inc.incidentCode}</span>
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(inc.status).badgeClass}`}>
                    {formatLabStatus(inc.status).label}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-[#101828]">{inc.category}</p>
                {inc.rootCause ? <p className="text-[#667085]">Root cause: {inc.rootCause}</p> : null}
              </div>
            ))}
            {data.incidents.length === 0 ? (
              <p className="text-[#667085]">No CAPA incidents logged.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            IQC / EQA / Calibration Logs ({data.qcRecords.length})
          </h2>
          <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto text-xs">
            {data.qcRecords.map((q) => (
              <div key={q._id} className="flex items-center justify-between rounded-xl border border-[#E5E7EB] p-3">
                <div>
                  <p className="font-bold text-[#101828]">
                    [{q.recordType}] {q.testOrAnalyzer}
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    {q.department} {q.lotNumber ? `• Lot ${q.lotNumber}` : ''} • {q.recordedBy}
                  </p>
                </div>
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${formatLabStatus(q.status).badgeClass}`}>
                  {formatLabStatus(q.status).label}
                </span>
              </div>
            ))}
            {data.qcRecords.length === 0 ? (
              <p className="text-[#667085]">No quality control runs recorded yet. Use “Log IQC / EQA” to record genuine analyzer QC checks.</p>
            ) : null}
          </div>
        </div>
      </div>

      <SideDrawer open={incOpen} onClose={() => setIncOpen(false)} title="Register CAPA Quality Incident">
        <div className="space-y-3 text-xs">
          <input
            placeholder="Incident category"
            value={incForm.category}
            onChange={(e) => setIncForm((f) => ({ ...f, category: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            placeholder="Affected sample code (optional)"
            value={incForm.affectedSampleCode}
            onChange={(e) => setIncForm((f) => ({ ...f, affectedSampleCode: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <select
            value={incForm.severity}
            onChange={(e) => setIncForm((f) => ({ ...f, severity: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
          >
            <option value="LOW">Low Severity</option>
            <option value="MEDIUM">Medium Severity</option>
            <option value="HIGH">High Severity</option>
            <option value="CRITICAL">Critical</option>
          </select>
          <textarea
            rows={2}
            placeholder="Root cause analysis"
            value={incForm.rootCause}
            onChange={(e) => setIncForm((f) => ({ ...f, rootCause: e.target.value }))}
            className="w-full rounded-xl border border-[#E5E7EB] p-2.5"
          />
          <textarea
            rows={2}
            placeholder="Corrective & preventive action (CAPA)"
            value={incForm.correctiveAction}
            onChange={(e) => setIncForm((f) => ({ ...f, correctiveAction: e.target.value }))}
            className="w-full rounded-xl border border-[#E5E7EB] p-2.5"
          />
          <Button className="w-full" disabled={incMut.isPending} onClick={() => incMut.mutate()}>
            Save Quality Incident
          </Button>
        </div>
      </SideDrawer>

      <SideDrawer open={qcOpen} onClose={() => setQcOpen(false)} title="Record Laboratory QC Check">
        <div className="space-y-3 text-xs">
          <select
            value={qcForm.recordType}
            onChange={(e) => setQcForm((f) => ({ ...f, recordType: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
          >
            <option value="IQC">Internal Quality Control (IQC)</option>
            <option value="EQA">External Quality Assessment (EQA)</option>
            <option value="CALIBRATION">Instrument Calibration</option>
            <option value="REAGENT">Reagent Lot Verification</option>
          </select>
          <input
            placeholder="Department (e.g., Biochemistry)"
            value={qcForm.department}
            onChange={(e) => setQcForm((f) => ({ ...f, department: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            placeholder="Analyzer / Assay name *"
            value={qcForm.testOrAnalyzer}
            onChange={(e) => setQcForm((f) => ({ ...f, testOrAnalyzer: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            placeholder="Control / Reagent Lot #"
            value={qcForm.lotNumber}
            onChange={(e) => setQcForm((f) => ({ ...f, lotNumber: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <select
            value={qcForm.status}
            onChange={(e) => setQcForm((f) => ({ ...f, status: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
          >
            <option value="PASS">PASS (Within Control Limits)</option>
            <option value="WARNING">WARNING (Westgard Warning)</option>
            <option value="FAIL">FAIL (Out of Control — Hold Assays)</option>
          </select>
          <Button
            className="w-full"
            disabled={qcMut.isPending || !qcForm.testOrAnalyzer.trim()}
            onClick={() => qcMut.mutate()}
          >
            Save QC Log
          </Button>
        </div>
      </SideDrawer>

      <SideDrawer
        open={Boolean(ackReportId)}
        onClose={() => setAckReportId(null)}
        title="Critical Result Notification & Read-Back"
      >
        <div className="space-y-3 text-xs">
          <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-[#991B1B]">
            Critical alerts cannot be closed without documented clinical read-back confirmation. Avoid sending raw critical lab values in unsecured text alerts.
          </p>
          <input
            placeholder="Notified Clinician / Patient Recipient *"
            value={ackForm.recipient}
            onChange={(e) => setAckForm((f) => ({ ...f, recipient: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            placeholder="Communication Method (e.g., Telephone Read-Back)"
            value={ackForm.method}
            onChange={(e) => setAckForm((f) => ({ ...f, method: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <label className="flex items-center gap-2 font-bold text-[#101828]">
            <input
              type="checkbox"
              checked={ackForm.readBackConfirmed}
              onChange={(e) => setAckForm((f) => ({ ...f, readBackConfirmed: e.target.checked }))}
            />
            Read-back confirmation verbally verified
          </label>
          <textarea
            rows={2}
            placeholder="Clinical notification audit note *"
            value={ackForm.notes}
            onChange={(e) => setAckForm((f) => ({ ...f, notes: e.target.value }))}
            className="w-full rounded-xl border border-[#E5E7EB] p-2.5"
          />
          <Button
            className="w-full"
            disabled={
              ackMut.isPending ||
              !ackForm.readBackConfirmed ||
              ackForm.recipient.trim().length < 2 ||
              ackForm.notes.trim().length < 3
            }
            onClick={() => ackMut.mutate()}
          >
            Confirm Critical Read-Back
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

export const LabSlaEscalationsPage: React.FC = () => {
  const { api } = useLabPortal();
  const qc = useQueryClient();
  const [escTarget, setEscTarget] = useState<{ id: string; code: string } | null>(null);
  const [reason, setReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['lab', 'sla-escalations'],
    queryFn: () => api.getSlaEscalations(),
    staleTime: 25_000,
    refetchInterval: 45_000,
  });

  const resolveMut = useMutation({
    mutationFn: () =>
      api.updateSlaEscalation(escTarget!.id, { status: 'RESOLVED', reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Escalation resolved and synced with Admin Control Tower.');
      setEscTarget(null);
      setReason('');
      void qc.invalidateQueries({ queryKey: ['lab', 'sla-escalations'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Loading SLA timers...</p>;

  const overdueCount = data.timers.filter((t) => t.isOverdue).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-extrabold text-[#101828]">
          SLA Monitoring &amp; Turnaround Escalations
        </h1>
        <p className="text-xs text-[#667085]">
          Target Report TAT: {data.slaTargetHours} hours (read-only platform SLA policy) • Human-readable elapsed &amp; remaining timers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Active SLA Timers" value={data.timers.length} icon={Clock} tone="info" />
        <KpiCard label="Overdue Reports" value={overdueCount} icon={AlertTriangle} tone={overdueCount > 0 ? 'error' : 'success'} />
        <KpiCard label="Synced Escalations" value={data.escalations.length} icon={ClipboardList} tone="warning" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-[#101828]">Active Diagnostic SLA Timers</h2>
        <table className="mt-3 w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">Report / Booking</th>
              <th className="py-2 pr-3">Test &amp; Dept</th>
              <th className="py-2 pr-3">Stage</th>
              <th className="py-2 pr-3">Elapsed</th>
              <th className="py-2">SLA Window</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {data.timers.map((t) => (
              <tr key={t._id}>
                <td className="py-2.5 pr-3 font-mono font-bold text-[#101828]">
                  {t.reportNumber} <span className="text-[#667085] font-normal">(#{t.bookingNumber})</span>
                </td>
                <td className="py-2.5 pr-3">{t.testName} ({t.department})</td>
                <td className="py-2.5 pr-3">
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(t.status).badgeClass}`}>
                    {formatLabStatus(t.status).label}
                  </span>
                </td>
                <td className="py-2.5 pr-3">{formatDurationMinutes(t.elapsedMinutes)}</td>
                <td className="py-2.5 font-bold">
                  {t.isOverdue ? (
                    <span className="text-[#DC2626]">Overdue by {formatDurationMinutes(Math.abs(t.remainingMinutes))}</span>
                  ) : (
                    <span className="text-[#16A34A]">{formatDurationMinutes(t.remainingMinutes)} remaining</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-[#101828]">Escalation Queue</h2>
        <div className="mt-3 space-y-2 text-xs">
          {data.escalations.map((esc) => (
            <div key={esc._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] p-3">
              <div>
                <p className="font-bold text-[#101828]">
                  {esc.escalationCode} • {esc.category}
                </p>
                <p className="text-[#667085]">{esc.description} • {formatIstDateTime(esc.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(esc.status).badgeClass}`}>
                  {formatLabStatus(esc.status).label}
                </span>
                {esc.status !== 'RESOLVED' ? (
                  <Button size="sm" variant="outline" onClick={() => setEscTarget({ id: esc._id, code: esc.escalationCode })}>
                    Resolve
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      <SideDrawer open={Boolean(escTarget)} onClose={() => setEscTarget(null)} title={`Resolve Escalation ${escTarget?.code ?? ''}`}>
        <div className="space-y-3 text-xs">
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Mandatory resolution audit reason..."
            className="w-full rounded-xl border border-[#E5E7EB] p-3"
          />
          <Button className="w-full" disabled={resolveMut.isPending || reason.trim().length < 3} onClick={() => resolveMut.mutate()}>
            Confirm Resolution
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};
