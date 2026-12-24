import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  FlaskConical,
  History,
  Printer,
  RefreshCw,
  ScanBarcode,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type { LabApi, LabSampleDetailed } from '../services/labApi.js';
import { formatIstDateTime, formatLabStatus } from '../utils/labFormatters.js';

interface LabSamplesPageProps {
  samples: LabSampleDetailed[];
  loading: boolean;
  onRefresh: () => void;
}

const SAMPLE_TABS = [
  { key: 'awaiting', label: 'Awaiting Samples' },
  { key: 'received', label: 'Samples Received' },
  { key: 'accepted', label: 'Accepted Samples' },
  { key: 'rejected', label: 'Rejected Samples' },
  { key: 'recollection', label: 'Recollection Required' },
  { key: 'storage', label: 'Sample Storage' },
  { key: 'disposal', label: 'Disposal Records' },
] as const;

const REJECT_REASONS = [
  'Hemolyzed / Compromised specimen integrity',
  'Insufficient sample volume (QNS)',
  'Improper collection container / wrong anticoagulant',
  'Unlabelled or mislabelled specimen tube',
  'Clotted sample in EDTA tube',
  'Transport temperature excursion / leakage',
] as const;

const CONDITIONS = ['GOOD', 'HEMOLYZED', 'CLOTTED', 'INSUFFICIENT', 'LEAKAGE', 'WRONG_TUBE', 'UNLABELLED'] as const;
const DEPARTMENTS = ['Haematology', 'Biochemistry', 'Clinical Pathology', 'Microbiology & Serology', 'Immunology', 'Molecular Diagnostics'] as const;

export const LabSamplesPage: React.FC<LabSamplesPageProps> = ({ samples, loading, onRefresh }) => {
  const { api } = useLabPortal();
  const [tab, setTab] = useState<(typeof SAMPLE_TABS)[number]['key']>('awaiting');
  const [scanInput, setScanInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<LabSampleDetailed | null>(null);
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>('GOOD');
  const [department, setDepartment] = useState<(typeof DEPARTMENTS)[number]>('Haematology');
  const [containerType, setContainerType] = useState('EDTA Lavender Top / Vacutainer');
  const [rejectModal, setRejectModal] = useState<LabSampleDetailed | null>(null);
  const [rejectReason, setRejectReason] = useState<string>(REJECT_REASONS[0]);
  const [storageModal, setStorageModal] = useState<LabSampleDetailed | null>(null);
  const [storageLoc, setStorageLoc] = useState('Rack A-12 · Bio-Refrigerator 1');
  const [storageTemp, setStorageTemp] = useState('2°C – 8°C');
  const [custodySample, setCustodySample] = useState<LabSampleDetailed | null>(null);
  const [barcodeSample, setBarcodeSample] = useState<LabSampleDetailed | null>(null);

  const filtered = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    return samples.filter((s) => {
      if (tab === 'awaiting' && !['LABEL_GENERATED', 'COLLECTED', 'IN_TRANSIT'].includes(s.status)) return false;
      if (tab === 'received' && s.status !== 'RECEIVED') return false;
      if (tab === 'accepted' && s.status !== 'ACCEPTED') return false;
      if (tab === 'rejected' && s.status !== 'REJECTED') return false;
      if (tab === 'recollection' && s.status !== 'REJECTED') return false;
      if (tab === 'storage' && (!s.storageLocation || Boolean(s.disposedAt))) return false;
      if (tab === 'disposal' && !s.disposedAt) return false;
      if (!q) return true;
      return (
        s.sampleCode.toLowerCase().includes(q) ||
        (s.barcode ?? '').toLowerCase().includes(q) ||
        s.bookingNumber.toLowerCase().includes(q) ||
        s.sampleType.toLowerCase().includes(q)
      );
    });
  }, [samples, tab, scanInput]);

  const executeCustody = async (
    sample: LabSampleDetailed,
    payload: Parameters<LabApi['sampleCustody']>[1],
    successText: string,
  ) => {
    setBusyId(sample._id);
    try {
      await api.sampleCustody(sample._id, payload);
      toast.success(successText);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Specimen operation failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Sample Accessioning &amp; Chain of Custody
          </h1>
          <p className="text-xs text-[#667085]">
            Barcode verification, specimen condition check, department routing, storage &amp; recollection control.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667085]" />
            <input
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan barcode, sample ID, booking #..."
              className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#FFCC00]"
            />
          </div>
          <Button size="sm" variant="outline" onClick={onRefresh}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {SAMPLE_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              tab === t.key ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F6F8FA]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-[#667085]" />
          <p className="mt-2 text-sm font-bold text-[#101828]">No Specimens in {SAMPLE_TABS.find((t) => t.key === tab)?.label}</p>
          <p className="mt-1 text-xs text-[#667085]">
            Specimens matching your scan or status tab will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Accession / Barcode</th>
                <th className="p-3.5">Booking &amp; Specimen</th>
                <th className="p-3.5">Condition / Dept</th>
                <th className="p-3.5">Custody / Storage</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((s) => (
                <tr key={s._id} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#101828]">
                      <ScanBarcode className="h-3.5 w-3.5 text-[#A16207]" />
                      {s.sampleCode}
                    </span>
                    <span className="block font-mono text-[10px] text-[#667085]">
                      {s.barcode || s.sampleCode}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">#{s.bookingNumber} • {s.sampleType}</p>
                    <p className="text-[11px] text-[#667085]">{s.containerType || 'Standard Clinical Tube'}</p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#101828]">{s.department || 'Pending Routing'}</p>
                    <p className="text-[11px] text-[#667085]">
                      Condition: {formatLabStatus(s.condition || 'GOOD').label}
                    </p>
                  </td>
                  <td className="p-3.5 text-[#334155]">
                    <p>{s.currentCustodyHolder}</p>
                    {s.dropoffOtpVerifiedAt ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                        <ShieldCheck className="h-3 w-3" />
                        Drop OTP Verified{s.dropoffOtpVerifiedByName ? ` (${s.dropoffOtpVerifiedByName})` : ''}
                      </p>
                    ) : ['COLLECTED', 'IN_TRANSIT'].includes(s.status) ? (
                      <p className="mt-0.5 text-[10px] font-semibold text-[#B45309]">
                        Awaiting sample receipt
                      </p>
                    ) : null}
                    {s.storageLocation ? (
                      <p className="text-[10px] text-[#0D9488]">{s.storageLocation} ({s.storageTemp})</p>
                    ) : null}
                    {s.disposedAt ? (
                      <p className="text-[10px] text-[#DC2626]">Disposed: {formatIstDateTime(s.disposedAt)}</p>
                    ) : null}
                  </td>
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLabStatus(s.status).badgeClass}`}>
                      {formatLabStatus(s.status).label}
                    </span>
                    {s.rejectionReason ? (
                      <p className="mt-1 max-w-[180px] text-[10px] text-[#DC2626]">{s.rejectionReason}</p>
                    ) : null}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {s.status === 'IN_TRANSIT' || (s.status === 'COLLECTED' && s.collectedByAgentId) ? (
                        <small>Awaiting verified handover</small>
                      ) : s.status === 'COLLECTED' ? (
                        <button
                          type="button"
                          disabled={busyId === s._id}
                          onClick={() => setReceiveTarget(s)}
                          className="rounded-lg bg-[#FFCC00] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:bg-[#EAB308]"
                        >
                          Receive &amp; Verify
                        </button>
                      ) : null}
                      {s.status === 'RECEIVED' ? (
                        <button
                          type="button"
                          disabled={busyId === s._id}
                          onClick={() =>
                            void executeCustody(
                              s,
                              { action: 'ACCEPT', department: s.department || 'Haematology' },
                              `Accepted specimen ${s.sampleCode}`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Accept
                        </button>
                      ) : null}
                      {s.status === 'RECEIVED' ? (
                        <button
                          type="button"
                          onClick={() => setRejectModal(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-bold text-[#DC2626]"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      ) : null}
                      {s.status === 'ACCEPTED' && !s.disposedAt ? (
                        <button
                          type="button"
                          onClick={() => setStorageModal(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2 py-1 text-[11px] font-semibold text-[#334155]"
                          title="Assign storage rack"
                        >
                          <Archive className="h-3 w-3" /> Store
                        </button>
                      ) : null}
                      {s.storageLocation && !s.disposedAt ? (
                        <button
                          type="button"
                          onClick={() =>
                            void executeCustody(
                              s,
                              { action: 'DISPOSE', disposalMethod: 'Autoclave Biohazard Disposal' },
                              `Recorded disposal for ${s.sampleCode}`,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2 py-1 text-[11px] font-semibold text-[#667085]"
                          title="Record biohazard disposal"
                        >
                          <Trash2 className="h-3 w-3" /> Dispose
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setBarcodeSample(s)}
                        className="rounded-lg border border-[#E5E7EB] px-2 py-1 text-[11px] text-[#334155]"
                        title="Print Accession Barcode"
                      >
                        <Printer className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustodySample(s)}
                        className="rounded-lg border border-[#E5E7EB] px-2 py-1 text-[11px] text-[#334155]"
                        title="View Chain of Custody"
                      >
                        <History className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SideDrawer
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Receive Specimen — ${receiveTarget?.sampleCode ?? ''}`}
      >
        {receiveTarget ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F6F8FA] p-3">
              <p className="font-bold text-[#101828]">Booking #{receiveTarget.bookingNumber} • {receiveTarget.sampleType}</p>
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Specimen Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as (typeof CONDITIONS)[number])}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{formatLabStatus(c).label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Route to Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as (typeof DEPARTMENTS)[number])}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Collection Container</label>
              <input
                value={containerType}
                onChange={(e) => setContainerType(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] px-3"
              />
            </div>
            <Button
              className="w-full"
              disabled={busyId === receiveTarget._id}
              onClick={async () => {
                await executeCustody(
                  receiveTarget,
                  { action: 'RECEIVE', condition, department, containerType },
                  `Specimen ${receiveTarget.sampleCode} received & routed to ${department}`,
                );
                setReceiveTarget(null);
              }}
            >
              Confirm Specimen Receipt
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(rejectModal)}
        onClose={() => setRejectModal(null)}
        title={`Reject Specimen ${rejectModal?.sampleCode ?? ''}`}
      >
        {rejectModal ? (
          <div className="space-y-4 text-xs">
            <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[#92400E]">
              Rejecting this specimen triggers a targeted recollection escalation without cancelling unrelated tests.
            </p>
            <div>
              <label className="font-semibold text-[#101828]">Clinical Rejection Reason</label>
              <select
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
              >
                {REJECT_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <Button
              className="w-full"
              disabled={busyId === rejectModal._id}
              onClick={async () => {
                await executeCustody(
                  rejectModal,
                  { action: 'REJECT', reason: rejectReason },
                  `Specimen ${rejectModal.sampleCode} rejected and recollection flagged`,
                );
                setRejectModal(null);
              }}
            >
              Confirm Specimen Rejection
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(storageModal)}
        onClose={() => setStorageModal(null)}
        title={`Sample Archive Storage — ${storageModal?.sampleCode ?? ''}`}
      >
        {storageModal ? (
          <div className="space-y-4 text-xs">
            <input
              value={storageLoc}
              onChange={(e) => setStorageLoc(e.target.value)}
              placeholder="Rack / Shelf ID"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
            <input
              value={storageTemp}
              onChange={(e) => setStorageTemp(e.target.value)}
              placeholder="Storage temperature (e.g., 2°C – 8°C)"
              className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
            <Button
              className="w-full"
              onClick={async () => {
                await executeCustody(
                  storageModal,
                  { action: 'STORE', storageLocation: storageLoc, storageTemp },
                  `Assigned ${storageModal.sampleCode} to ${storageLoc}`,
                );
                setStorageModal(null);
              }}
            >
              Save Storage Record
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(custodySample)}
        onClose={() => setCustodySample(null)}
        title={`Chain of Custody — ${custodySample?.sampleCode ?? ''}`}
      >
        {custodySample ? (
          <div className="space-y-3 text-xs">
            {(custodySample.custodyEvents ?? []).map((ev, i) => (
              <div key={i} className="rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] p-3">
                <p className="font-bold text-[#101828]">{formatLabStatus(ev.eventType).label}</p>
                <p className="text-[#334155]">{ev.actorName} ({formatLabStatus(ev.actorRole).label})</p>
                {ev.notes ? <p className="mt-1 text-[#667085]">{ev.notes}</p> : null}
                <p className="mt-1 text-[10px] text-[#667085]">{formatIstDateTime(ev.timestamp)}</p>
              </div>
            ))}
            {(custodySample.custodyEvents ?? []).length === 0 ? (
              <p className="text-[#667085]">No custody handoffs logged yet.</p>
            ) : null}
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(barcodeSample)}
        onClose={() => setBarcodeSample(null)}
        title={`Accession Label — ${barcodeSample?.sampleCode ?? ''}`}
      >
        {barcodeSample ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-center shadow-xs">
              <p className="font-mono text-xs font-bold text-[#667085]">ACCESSION ID ONLY (PII-FREE)</p>
              <p className="mt-1 font-mono text-lg font-extrabold text-[#101828]">
                {barcodeSample.sampleCode}
              </p>
              <svg viewBox="0 0 220 56" className="mx-auto my-3 h-14 w-56" aria-label="Sample barcode">
                {Array.from({ length: 34 }).map((_, idx) => (
                  <rect
                    key={idx}
                    x={10 + idx * 6}
                    y={6}
                    width={idx % 3 === 0 ? 3 : 1.8}
                    height={40}
                    fill="#101828"
                  />
                ))}
              </svg>
              <p className="text-[11px] text-[#334155]">
                {barcodeSample.sampleType} • Booking #{barcodeSample.bookingNumber}
              </p>
            </div>
            <Button className="w-full" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" /> Print Accession Label
            </Button>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
