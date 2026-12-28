import {downloadRows,groupOrders,istDay} from '../../utils/operations.js';
import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  FlaskConical,
  History,
  LayoutGrid,
  List,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BOOKING_STATES,
  canTransitionBookingState,
  type BookingState,
} from '@pathline/shared-types';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { BookingRecord, CallbackRecord, ReportMetadataRecord } from '../../services/adminApi.js';
import {
  escapeCsvCell,
  formatInr,
  formatIstDateTime,
  formatLifecycleStatus,
} from '../../utils/formatters.js';

function toEnterpriseTone(
  tone: ReturnType<typeof formatLifecycleStatus>['tone'],
): 'yellow' | 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  if (tone === 'danger') return 'error';
  if (tone === 'purple' || tone === 'teal') return 'info';
  return tone;
}

function getTodayIso(): string {
  const now = new Date();
  return istDay(now);
}

/* -------------------------------------------------------------------------- */
/* 1. Patient Bookings & Orders (Patient-wise Grouped View + All Orders)      */
/* -------------------------------------------------------------------------- */

const ADMIN_BOOKING_FILTER_STATES: BookingState[] = [
  BOOKING_STATES.AGENT_ASSIGNMENT_PENDING,
  BOOKING_STATES.AGENT_ASSIGNED,
  BOOKING_STATES.AGENT_EN_ROUTE,
  BOOKING_STATES.AGENT_ARRIVED,
  BOOKING_STATES.PATIENT_VERIFIED,
  BOOKING_STATES.SAMPLE_COLLECTED,
  BOOKING_STATES.SAMPLE_IN_TRANSIT,
  BOOKING_STATES.SAMPLE_RECEIVED,
  BOOKING_STATES.SAMPLE_ACCEPTED,
  BOOKING_STATES.PROCESSING,
  BOOKING_STATES.REPORT_UNDER_REVIEW,
  BOOKING_STATES.REPORT_APPROVED,
  BOOKING_STATES.REPORT_PUBLISHED,
  BOOKING_STATES.COMPLETED,
  BOOKING_STATES.COLLECTION_FAILED,
  BOOKING_STATES.RECOLLECTION_REQUIRED,
  BOOKING_STATES.RESCHEDULED,
  BOOKING_STATES.CANCELLED,
];

const ADMIN_OVERRIDE_TARGETS: BookingState[] = [
  BOOKING_STATES.AGENT_ASSIGNMENT_PENDING,
  BOOKING_STATES.RESCHEDULED,
  BOOKING_STATES.COLLECTION_FAILED,
  BOOKING_STATES.RECOLLECTION_REQUIRED,
  BOOKING_STATES.CANCELLED,
];

const bookingDisplayTitle = (b: BookingRecord): string =>
  b.packageSnapshot?.name?.trim() || b.testsSummary.join(', ');

export const PatientBookingsErpPage: React.FC = () => {
  const { adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();

  const [viewMode, setViewMode] = useState<'ALL_ORDERS' | 'PATIENT_WISE'>('ALL_ORDERS');
  const [acceptTarget, setAcceptTarget] = useState<BookingRecord | null>(null);
  const [labSampleRef, setLabSampleRef] = useState('');
  const [acceptNote, setAcceptNote] = useState('');
  const [acceptingSample, setAcceptingSample] = useState(false);

  const handleConfirmAcceptSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptTarget) return;
    if (labSampleRef.trim().length < 2) {
      toast.error('Please enter a valid Lab ID / Accession Number.');
      return;
    }
    setAcceptingSample(true);
    try {
      await adminApi.acceptSample(acceptTarget._id, {
        labSampleRef: labSampleRef.trim(),
        note: acceptNote.trim() || undefined,
      });
      toast.success(
        `Sample accepted for ${acceptTarget.bookingNumber} (Lab ID: ${labSampleRef.trim()}). Now ready in Reports Vault.`,
      );
      setAcceptTarget(null);
      setLabSampleRef('');
      setAcceptNote('');
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to accept sample');
    } finally {
      setAcceptingSample(false);
    }
  };
  const [patientLayout, setPatientLayout] = useState<'LIST' | 'GRID'>('LIST');
  const [timeframe, setTimeframe] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<BookingRecord | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [nextStage, setNextStage] = useState('');
  const [stageNote, setStageNote] = useState('');

  const [pin,setPin]=useState('');
  const [agent,setAgent]=useState('');
  const [page,setPage]=useState(0);
  const [ascending,setAscending]=useState(false);
  useEffect(()=>setPage(0),[pin,agent,timeframe,search,statusFilter,ascending]);
  const { data: selectedDetail } = useQuery({
    queryKey: ['admin', 'booking-detail', selectedOrder?._id],
    queryFn: () => adminApi.getBookingDetail(selectedOrder!._id),
    enabled: Boolean(selectedOrder?._id),
    refetchInterval: 15_000,
  });

  const { data: bookings = [], isLoading,isError,refetch } = useQuery({
    queryKey: ['admin', 'bookings','directory',statusFilter],
    queryFn: async ({signal})=>{
      const rows:BookingRecord[]=[];
      for(let page=1;!signal.aborted;page++){
        const batch=await adminApi.getBookings({status:statusFilter,page});
        if(page>1 && batch[0]?._id===rows[0]?._id)break;
        rows.push(...batch);
        if(batch.length<100)break;
      }
      return Array.from(new Map(rows.map(row=>[row._id,row])).values());
    }
  });

  const { data: agents = [] } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: adminApi.getAgents,
  });

  const assignMutation = useMutation({
    mutationFn: ({
      bookingId,
      agentId,
      allowReassign,
    }: {
      bookingId: string;
      agentId: string;
      allowReassign: boolean;
    }) => adminApi.assignAgent(bookingId, agentId, allowReassign,allowReassign?window.prompt('Reason for reassignment')?.trim()??'':undefined),
    onSuccess: (updated) => {
      toast.success(`Assigned phlebotomist to ${updated.bookingNumber}`);
      setSelectedOrder(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'sla-breaches'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  const transitionMutation = useMutation({
    mutationFn: ({
      bookingId,
      status,
      reason,
    }: {
      bookingId: string;
      status: string;
      reason?: string;
    }) => adminApi.transitionBooking(bookingId, status, reason),
    onSuccess: (updated) => {
      toast.success(`Order ${updated.bookingNumber} moved to ${updated.status}`);
      setSelectedOrder(updated);
      setStageNote('');
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Transition failed'),
  });

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayIso = getTodayIso();
    const monday=new Date(todayIso);
    monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    return bookings.filter(b=>{
      const day=b.createdAt?istDay(new Date(b.createdAt)):b.appointmentDate;
      if(timeframe==='TODAY' && day!==todayIso)return false;
      if(timeframe==='WEEK' && day<istDay(monday))return false;
      if(timeframe==='MONTH' && day.slice(0,7)!==todayIso.slice(0,7))return false;
      if(!b.pincode.startsWith(pin)||agent && b.assignedAgentId!==agent)return false;
      return !q || [b.bookingNumber,b.customerName,b.patientName,b.customerId,b.phone,b.email,b.customerPhoneMasked,b.pincode,b.laboratoryName,...(b.patients??[]).flatMap(p=>[p.fullName,p.patientId])].some(value=>value?.toLowerCase().includes(q));
    });
  },[bookings,search,timeframe,pin,agent]);
  const patientGroups=useMemo(()=>groupOrders(filteredOrders),[filteredOrders]);
  const exportOrders=(excel:boolean)=>downloadRows('pathline-bookings',[['Booking','Date','Patient','PIN','Lab','Technician','Status','Payment','INR'],...filteredOrders.map(row=>[row.bookingNumber,row.createdAt,row.patientName,row.pincode,row.laboratoryName,row.assignedAgentName,row.status,row.paymentStatus,row.totalPaise/100])],excel);

  const approvedPhlebos = useMemo(
    () =>
      agents.filter(
        (a) => a.approvalStatus === 'APPROVED' && a.agentType === 'PHLEBOTOMIST',
      ),
    [agents],
  );

  const openManageDrawer = (b: BookingRecord) => {
    setSelectedOrder(b);
    setSelectedAgentId('');
    const allowed = ADMIN_OVERRIDE_TARGETS.filter((target) =>
      canTransitionBookingState(b.status as BookingState, target),
    );
    setNextStage(allowed[0] ?? '');
    setStageNote('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <ClipboardList className="h-6 w-6 text-[#1D4ED8]" />
            Patient-wise Test Bookings &amp; Logistics
          </h1>
          <p className="text-xs text-[#667085]">
            Browse orders organized by patient for easy search and single-click access to all history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportOrders(false)}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Bookings CSV
          </Button>
          <Button variant="outline" size="sm" onClick={()=>exportOrders(true)}>Excel</Button>
          <Button variant="outline" size="sm" onClick={()=>onNavigate('reports')}>Reports Vault</Button>
          <Button variant="outline" size="sm" onClick={()=>onNavigate('activity-logs')}>Activity &amp; Audit Logs</Button>
          <Button size="sm"

            className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
            onClick={() => onNavigate('book-order')}
          >
            <Plus className="mr-1 h-4 w-4" /> Book Patient Order
          </Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('ALL_ORDERS')}
              className={`rounded-lg px-3 py-1.5 ${
                viewMode === 'ALL_ORDERS' ? 'bg-[#101828] text-white' : 'text-[#667085]'
              }`}
            >
              All Individual Orders ({filteredOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('PATIENT_WISE')}
              className={`rounded-lg px-3 py-1.5 ${
                viewMode === 'PATIENT_WISE' ? 'bg-[#101828] text-white' : 'text-[#667085]'
              }`}
            >
              Patient-wise View ({patientGroups.length})
            </button>
          </div>

          <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-white p-1 text-xs font-semibold">
            {(['ALL', 'TODAY', 'WEEK', 'MONTH'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`rounded-lg px-2.5 py-1 ${
                  timeframe === tf ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085]'
                }`}
              >
                {tf === 'ALL'
                  ? 'All Time'
                  : tf === 'TODAY'
                    ? 'Today'
                    : tf === 'WEEK'
                      ? 'This Week'
                      : 'This Month'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Booking code, patient, PIN, lab..."
              className="h-9 w-full rounded-xl border border-[#E4E7EC] pl-8 pr-3 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            {ADMIN_BOOKING_FILTER_STATES.map((st) => (
              <option key={st} value={st}>
                {formatLifecycleStatus(st).label}
              </option>
            ))}
          </select>
          <input className="h-9 rounded-xl border px-3 text-xs" placeholder="PIN territory" value={pin} maxLength={6} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/>
          <select className="h-9 rounded-xl border px-3 text-xs" aria-label="Technician" value={agent} onChange={e=>setAgent(e.target.value)}><option value="">All technicians</option>{agents.map(a=><option key={a._id} value={a._id}>{a.fullName}</option>)}</select>
          {viewMode === 'PATIENT_WISE' ? (
            <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPatientLayout('LIST')}
                aria-label="List view"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                  patientLayout === 'LIST'
                    ? 'bg-[#101828] font-bold text-[#FFCC00]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setPatientLayout('GRID')}
                aria-label="Grid view"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 ${
                  patientLayout === 'GRID'
                    ? 'bg-[#101828] font-bold text-[#FFCC00]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </button>
            </div>
          ) : null}
          <Button variant="outline" size="sm" onClick={()=>{setPin('');setAgent('');setTimeframe('ALL');setSearch('');setStatusFilter('ALL')}}>Reset filters</Button>
        </div>
      </div>
      {isError?<Button onClick={()=>void refetch()}>Loading failed. Retry</Button>:isLoading?<div className="h-32 animate-pulse rounded-xl bg-white" role="status">Loading bookings...</div>:!filteredOrders.length?<p className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">No matching bookings</p>:null}
      {viewMode==='ALL_ORDERS' && <div className="flex gap-3 items-center text-xs"><Button variant="outline" size="sm" onClick={()=>setAscending(!ascending)}>{ascending?'Oldest first':'Newest first'}</Button><Button size="sm" disabled={!page} onClick={()=>setPage(page-1)}>Previous</Button>Page {page+1}<Button size="sm" disabled={(page+1)*25>=filteredOrders.length} onClick={()=>setPage(page+1)}>Next</Button></div>}

      {viewMode === 'PATIENT_WISE' ? (
        patientLayout === 'LIST' ? (
          <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wide text-[#667085]">
                <tr>
                  <th className="p-3.5">Patient / Account</th>
                  <th className="p-3.5">Contact &amp; Location</th>
                  <th className="p-3.5 text-center">Orders</th>
                  <th className="p-3.5">Latest Activity</th>
                  <th className="p-3.5 text-right">Total Value</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {patientGroups.map((pg) => {
                  const latestOrd = pg.orders[0];
                  const completedCount = pg.orders.filter((x) => x.status === 'COMPLETED').length;
                  const pendingCount = pg.orders.filter((x) => !['CANCELLED', 'COMPLETED'].includes(x.status)).length;
                  return (
                    <tr key={pg.key} className="transition hover:bg-[#FFF9E5]/40">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-50 text-xs font-extrabold text-teal-800">
                            {pg.patientName.split(' ').slice(0, 2).map((x) => x[0]).join('')}
                          </span>
                          <div>
                            <p className="font-heading text-sm font-extrabold text-[#101828]">
                              {pg.patientName}
                            </p>
                            <p className="font-mono text-[10px] text-[#667085]">
                              {pg.key.startsWith('unlinked-') ? 'Patient ID unavailable' : pg.key}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-[#344054]">
                          {latestOrd?.email || pg.phoneMasked}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {pg.phoneMasked} • {pg.city} (PIN {pg.pincode})
                        </p>
                      </td>
                      <td className="p-3.5 text-center">
                        <span className="inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                          {pg.orders.length} Order{pg.orders.length === 1 ? '' : 's'}
                        </span>
                        <p className="mt-1 text-[10px] text-[#667085]">
                          {completedCount} done • {pendingCount} pending
                        </p>
                      </td>
                      <td className="p-3.5">
                        {latestOrd ? (
                          <>
                            <p className="font-mono font-bold text-[#1D4ED8]">{latestOrd.bookingNumber}</p>
                            <p className="text-[11px] text-[#667085]">
                              {latestOrd.createdAt?.slice(0, 10) || latestOrd.appointmentDate} •{' '}
                              {formatLifecycleStatus(latestOrd.status).label}
                            </p>
                          </>
                        ) : (
                          <span className="text-[#98A2B3]">—</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right tabular-nums">
                        <p className="text-sm font-extrabold text-[#047857]">
                          {formatInr(pg.totalSpentPaise)}
                        </p>
                      </td>
                      <td className="p-3.5 text-right">
                        {latestOrd ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openManageDrawer(latestOrd)}
                            >
                              Manage Latest
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSearch(pg.patientName);
                                setViewMode('ALL_ORDERS');
                              }}
                            >
                              View All
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {patientGroups.map((pg) => (
              <div key={pg.key} className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E7EC] pb-3">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-50 text-xs font-extrabold text-teal-800">
                      {pg.patientName.split(' ').slice(0, 2).map((x) => x[0]).join('')}
                    </span>
                    <div>
                      <p className="font-heading text-sm font-extrabold text-[#101828]">
                        {pg.patientName}
                      </p>
                      <small className="block font-mono text-[11px] text-[#667085]">
                        {pg.key.startsWith('unlinked-') ? 'Patient ID unavailable' : pg.key}
                      </small>
                      {pg.orders[0]?.email ? (
                        <p className="text-xs font-semibold text-[#101828]">{pg.orders[0].email}</p>
                      ) : null}
                      <p className="text-xs text-[#667085]">
                        {pg.phoneMasked} • {pg.city} (PIN {pg.pincode})
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                      {pg.orders.length} Order(s)
                    </span>
                    <p className="mt-1 text-xs font-extrabold text-[#047857]">
                      {formatInr(pg.totalSpentPaise)}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-xs text-[#475467]">
                  Latest {pg.orders[0]?.createdAt?.slice(0, 10) || '—'} •{' '}
                  {pg.orders.filter((x) => x.status === 'COMPLETED').length} completed •{' '}
                  {pg.orders.filter((x) => !['CANCELLED', 'COMPLETED'].includes(x.status)).length}{' '}
                  pending
                </p>
                <details className="mt-3 space-y-2"><summary className="cursor-pointer text-sm font-bold text-teal-700">View Orders</summary>
                  {pg.orders.map((ord) => {
                    const st = formatLifecycleStatus(ord.status);
                    return (
                      <div
                        key={ord._id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#1D4ED8]">
                            {ord.bookingNumber}
                          </span>
                          <p className="text-[11px] text-[#475467]">
                            {bookingDisplayTitle(ord)} • {ord.appointmentDate} ({ord.appointmentSlot})
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <EnterpriseBadge tone={toEnterpriseTone(st.tone)}>{st.label}</EnterpriseBadge>
                          <Button size="sm" variant="outline" onClick={() => openManageDrawer(ord)}>
                            Manage
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </details>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Individual Orders Table */
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[1060px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="whitespace-nowrap p-3.5">Booking Code</th>
                <th className="whitespace-nowrap p-3.5">Patient &amp; Account</th>
                <th className="whitespace-nowrap p-3.5">Slot &amp; PIN</th>
                <th className="whitespace-nowrap p-3.5">Tests / Partner Lab</th>
                <th className="whitespace-nowrap p-3.5">Phlebotomist</th>
                <th className="whitespace-nowrap p-3.5">Status</th>
                <th className="whitespace-nowrap p-3.5 text-right">Amount</th>
                <th className="whitespace-nowrap p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-[#667085]">
                    Loading diagnostic bookings...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-[#667085]">
                    No orders match the current filters.
                  </td>
                </tr>
              ) : (
                (ascending?[...filteredOrders].reverse():filteredOrders).slice(page*25,page*25+25).map((b) => {
                  const st = formatLifecycleStatus(b.status);
                  return (
                    <tr key={b._id} className="hover:bg-[#FFF9E5]/40">
                      <td className="whitespace-nowrap p-3.5 font-mono font-bold text-[#1D4ED8]">{b.bookingNumber}</td>
                      <td className="p-3.5">
                        <p className="font-bold text-[#101828]">{b.patientName || b.customerName}</p>
                        <p className="text-[11px] text-[#667085]">{b.customerPhoneMasked}</p>
                      </td>
                      <td className="p-3.5">
                        <p className="font-semibold text-[#344054]">
                          {b.appointmentDate} • {b.appointmentSlot}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {b.city} (PIN {b.pincode})
                        </p>
                      </td>
                      <td className="p-3.5 max-w-[240px]">
                        <p className="truncate font-semibold text-[#101828]">
                          {bookingDisplayTitle(b)}
                        </p>
                        <p className="text-[11px] text-[#667085]">{b.laboratoryName}</p>
                      </td>
                      <td className="p-3.5">
                        {b.assignedAgentName ? (
                          <span className="font-semibold text-[#047857]">{b.assignedAgentName}</span>
                        ) : (
                          <EnterpriseBadge tone="warning">Unassigned</EnterpriseBadge>
                        )}
                      </td>
                      <td className="whitespace-nowrap p-3.5">
                        <EnterpriseBadge tone={toEnterpriseTone(st.tone)}>{st.label}</EnterpriseBadge>
                      </td>
                      <td className="whitespace-nowrap p-3.5 text-right tabular-nums">
                        <p className="font-bold text-[#101828]">{formatInr(b.totalPaise)}</p>
                        <p className="text-[10px] text-[#667085]">{b.paymentStatus}</p>
                      </td>
                      <td className="whitespace-nowrap p-3.5 text-right">
                        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                          {b.status === 'SAMPLE_RECEIVED' ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setAcceptTarget(b);
                                setLabSampleRef('');
                                setAcceptNote('');
                              }}
                              className="shrink-0 whitespace-nowrap bg-[#047857] text-white hover:bg-[#065F46]"
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5 shrink-0" /> Accept
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openManageDrawer(b)}
                            className="shrink-0 whitespace-nowrap"
                          >
                            Manage
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Accept Sample Drawer */}
      <SideDrawer
        open={Boolean(acceptTarget)}
        onClose={() => setAcceptTarget(null)}
        title={`Accept Sample — ${acceptTarget?.bookingNumber ?? ''}`}
      >
        {acceptTarget ? (
          <form onSubmit={handleConfirmAcceptSample} className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-[#065F46]">
              <p className="font-bold">Confirm Laboratory Sample Receipt</p>
              <p className="mt-1">
                Patient: <strong>{acceptTarget.patientName || acceptTarget.customerName}</strong> •
                Lab: <strong>{acceptTarget.laboratoryName}</strong>
              </p>
              <p className="mt-0.5 text-[11px]">
                Once accepted, this booking moves directly to <strong>Reports Vault</strong> for
                PDF/image report upload.
              </p>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#101828]">
                Lab ID / Sample Accession Number *
              </label>
              <input
                required
                minLength={2}
                value={labSampleRef}
                onChange={(e) => setLabSampleRef(e.target.value)}
                placeholder="e.g. LAB-2026-00482"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs font-mono uppercase focus:border-[#047857] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#101828]">
                Verification Remarks (Optional)
              </label>
              <textarea
                rows={3}
                value={acceptNote}
                onChange={(e) => setAcceptNote(e.target.value)}
                placeholder="Any temperature, tube seal, or lab intake note..."
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAcceptTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={acceptingSample || labSampleRef.trim().length < 2}
                className="bg-[#047857] font-bold text-white hover:bg-[#065F46]"
              >
                {acceptingSample ? 'Accepting...' : 'Accept & Move to Reports'}
              </Button>
            </div>
          </form>
        ) : null}
      </SideDrawer>

      {/* Order Inspector & Dispatch SideDrawer */}
      <SideDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Order Control — ${selectedOrder?.bookingNumber ?? ''}`}
      >
        {selectedOrder ? (
          <div className="space-y-5 text-xs">
            <div className="space-y-1.5 rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-extrabold text-[#101828]">
                  {selectedOrder.bookingNumber}
                </span>
                <EnterpriseBadge
                  tone={toEnterpriseTone(formatLifecycleStatus(selectedOrder.status).tone)}
                >
                  {formatLifecycleStatus(selectedOrder.status).label}
                </EnterpriseBadge>
              </div>
              <p className="font-bold text-[#101828]">
                {selectedOrder.patientName || selectedOrder.customerName} (
                {selectedOrder.customerPhoneMasked})
              </p>
              <p className="text-[#475467]">
                {selectedOrder.addressSummary} • PIN {selectedOrder.pincode} ({selectedOrder.city})
              </p>
              <p className="text-[#475467]">
                Slot: {selectedOrder.appointmentDate} ({selectedOrder.appointmentSlot}) • Lab:{' '}
                <strong>{selectedOrder.laboratoryName}</strong>
              </p>
              <p className="font-semibold text-[#101828]">
                Items: {bookingDisplayTitle(selectedOrder)} • Total{' '}
                {formatInr(selectedOrder.totalPaise)} ({selectedOrder.paymentStatus}
                {selectedOrder.manualPayment || selectedOrder.paymentCollectionMode
                  ? ` • ${selectedOrder.manualPayment || selectedOrder.paymentCollectionMode}`
                  : ''}
                )
              </p>
              {selectedOrder.assignedAgentName ? (
                <p className="text-[#047857] font-semibold">
                  Assigned Phlebotomist: {selectedOrder.assignedAgentName}
                </p>
              ) : null}
            </div>

            {/* Live Phlebo & Order Tracking Status */}
            <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
                  <History className="h-4 w-4" /> Live Phlebo &amp; Order Tracking Status
                </p>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] border border-[#BFDBFE]">
                  {formatLifecycleStatus(selectedDetail?.booking?.status ?? selectedOrder.status).label}
                </span>
              </div>

              {(() => {
                const liveBooking = selectedDetail?.booking ?? selectedOrder;
                const liveStatus = liveBooking.status;
                const history = liveBooking.statusHistory ?? [];
                const stageOrder = [
                  'CONFIRMED',
                  'AGENT_ASSIGNED',
                  'AGENT_EN_ROUTE',
                  'AGENT_ARRIVED',
                  'PATIENT_VERIFIED',
                  'SAMPLE_COLLECTED',
                  'SAMPLE_IN_TRANSIT',
                  'SAMPLE_RECEIVED',
                  'SAMPLE_ACCEPTED',
                  'PROCESSING',
                  'REPORT_PUBLISHED',
                  'COMPLETED',
                ];
                const reached = new Set(history.map((h) => h.to));
                reached.add(liveStatus);
                const liveIdx = stageOrder.indexOf(liveStatus);
                const milestones = [
                  { label: 'Booking Confirmed', keys: ['CONFIRMED'] },
                  { label: 'Phlebo Assigned', keys: ['AGENT_ASSIGNED'] },
                  { label: 'On the Way', keys: ['AGENT_EN_ROUTE'] },
                  { label: 'Arrived / Verified', keys: ['AGENT_ARRIVED', 'PATIENT_VERIFIED'] },
                  { label: 'Sample Collected', keys: ['SAMPLE_COLLECTED'] },
                  { label: 'In Transit to Lab', keys: ['SAMPLE_IN_TRANSIT'] },
                  { label: 'Submitted to Lab', keys: ['SAMPLE_RECEIVED'] },
                  { label: 'Lab Accepted', keys: ['SAMPLE_ACCEPTED', 'PROCESSING'] },
                  { label: 'Report / Completed', keys: ['REPORT_PUBLISHED', 'COMPLETED'] },
                ];

                return (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {milestones.map((m) => {
                        const isDone =
                          m.keys.some((k) => reached.has(k)) ||
                          m.keys.some((k) => liveIdx >= 0 && stageOrder.indexOf(k) <= liveIdx);
                        const isCurrent = m.keys.includes(liveStatus);
                        return (
                          <div
                            key={m.label}
                            className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold ${
                              isCurrent
                                ? 'border-[#1D4ED8] bg-[#DBEAFE] text-[#1E3A8A]'
                                : isDone
                                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                                  : 'border-[#E4E7EC] bg-white text-[#98A2B3]'
                            }`}
                          >
                            {isDone ? '✓ ' : ''}
                            {m.label}
                          </div>
                        );
                      })}
                    </div>

                    {selectedDetail?.booking?.handover ? (
                      <div className="rounded-lg border border-[#A7F3D0] bg-white p-2.5 text-[11px] space-y-1">
                        <p className="font-bold text-[#065F46]">
                          Lab Handover Details (
                          {selectedDetail.booking.handover.verificationMethod === 'MANUAL_PHOTO'
                            ? 'Manual Photo Verification'
                            : 'OTP Verified'}
                          )
                        </p>
                        <p className="text-[#344054]">
                          Receiver: <strong>{selectedDetail.booking.handover.receiverName}</strong>
                          {selectedDetail.booking.handover.receiverMobile
                            ? ` • +91 ${selectedDetail.booking.handover.receiverMobile}`
                            : ''}
                          {selectedDetail.booking.handover.handedOverAt
                            ? ` • ${formatIstDateTime(selectedDetail.booking.handover.handedOverAt)}`
                            : ''}
                        </p>
                        {selectedDetail.booking.handover.receiverPhotoUrl ? (
                          <img
                            src={selectedDetail.booking.handover.receiverPhotoUrl}
                            alt="Lab receiver proof"
                            className="mt-1 h-20 w-20 rounded-lg border border-[#E4E7EC] object-cover"
                          />
                        ) : null}
                      </div>
                    ) : null}

                    {selectedDetail?.samples?.length ? (
                      <div className="rounded-lg border border-[#E4E7EC] bg-white p-2.5 text-[11px] space-y-1">
                        <p className="font-bold text-[#101828]">Specimen Custody Log</p>
                        {selectedDetail.samples.map((s) => (
                          <div key={s._id} className="space-y-0.5 text-[#475467]">
                            <p className="font-semibold text-[#101828]">
                              Barcode: {s.barcode || 'Pending'} • {s.status || 'LOGGED'}
                              {s.currentCustodyHolder ? ` • Holder: ${s.currentCustodyHolder}` : ''}
                            </p>
                            {(s.custodyEvents ?? []).slice(-4).map((ev, idx) => (
                              <p key={idx} className="pl-2 text-[10px] text-[#667085]">
                                {formatIstDateTime(ev.timestamp)} —{' '}
                                <strong>{ev.eventType.replace(/_/g, ' ')}</strong>
                                {ev.notes ? `: ${ev.notes}` : ''}
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {history.length > 0 ? (
                      <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-[#E4E7EC] bg-white p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#667085]">
                          Status Timeline ({history.length})
                        </p>
                        {[...history].reverse().map((h, i) => (
                          <div
                            key={i}
                            className="flex flex-wrap items-baseline justify-between gap-1 border-b border-[#F2F4F7] pb-1 text-[10px] last:border-b-0 last:pb-0"
                          >
                            <span className="font-bold text-[#101828]">
                              {formatLifecycleStatus(h.to).label}
                              {h.reason ? (
                                <span className="font-normal text-[#475467]"> — {h.reason}</span>
                              ) : null}
                            </span>
                            <span className="shrink-0 text-[#667085]">
                              {formatIstDateTime(h.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                );
              })()}
            </div>

            <div className="space-y-2 rounded-xl border border-[#E4E7EC] p-4">
              <p className="font-bold text-[#101828]">Assign / Re-assign Field Phlebotomist</p>
              <select
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                <option value="">-- Select Approved Phlebotomist --</option>
                {approvedPhlebos.map((a) => {
                  const pinMatch = (a.pincodes ?? []).includes(selectedOrder.pincode);
                  return (
                    <option key={a._id} value={a._id}>
                      {pinMatch ? '★ PIN Match — ' : ''}
                      {a.fullName} ({a.city} • {a.availability})
                    </option>
                  );
                })}
              </select>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="bg-[#FFCC00] font-bold text-[#101828]"
                  disabled={!selectedAgentId || assignMutation.isPending}
                  onClick={() =>
                    assignMutation.mutate({
                      bookingId: selectedOrder._id,
                      agentId: selectedAgentId,
                      allowReassign: Boolean(selectedOrder.assignedAgentName),
                    })
                  }
                >
                  {selectedOrder.assignedAgentName ? 'Re-assign Phlebotomist' : 'Dispatch Phlebotomist'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={assignMutation.isPending}
                  onClick={() => {
                    const match = approvedPhlebos.find((a) =>
                      (a.pincodes ?? []).includes(selectedOrder.pincode),
                    );
                    if (!match) {
                      toast.error(`No active phlebo assigned to PIN ${selectedOrder.pincode}`);
                      return;
                    }
                    assignMutation.mutate({
                      bookingId: selectedOrder._id,
                      agentId: match._id,
                      allowReassign: Boolean(selectedOrder.assignedAgentName),
                    });
                  }}
                >
                  Auto-Match PIN {selectedOrder.pincode}
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E4E7EC] p-4">
              <p className="font-bold text-[#101828]">Advance / Override Order Stage</p>
              {(() => {
                const allowedStages = ADMIN_OVERRIDE_TARGETS.filter((target) =>
                  canTransitionBookingState(selectedOrder.status as BookingState, target),
                );
                if (allowedStages.length === 0) {
                  return (
                    <p className="text-[11px] text-[#667085]">
                      Current stage ({formatLifecycleStatus(selectedOrder.status).label}) advances
                      through field phlebotomist or laboratory workflows.
                    </p>
                  );
                }
                return (
                  <>
                    <select
                      value={nextStage}
                      onChange={(e) => setNextStage(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                    >
                      {allowedStages.map((st) => (
                        <option key={st} value={st}>
                          {formatLifecycleStatus(st).label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={stageNote}
                      onChange={(e) => setStageNote(e.target.value)}
                      placeholder="Transition reason / coordinator remark..."
                      className="h-9 w-full rounded-xl border border-[#E4E7EC] px-3"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        !nextStage || stageNote.trim().length<3 ||
                        nextStage === selectedOrder.status ||
                        transitionMutation.isPending
                      }
                      onClick={() =>
                        transitionMutation.mutate({
                          bookingId: selectedOrder._id,
                          status: nextStage,
                          reason: stageNote.trim() || undefined,
                        })
                      }
                    >
                      Update Order Status
                    </Button>
                  </>
                );
              })()}
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. 2-Step Order Builder (Book Patient Order)                               */
/* -------------------------------------------------------------------------- */

type ManualMode='CASH_PAID'|'MANUAL_UPI'|'PAY_AT_COLLECTION';
export const BookPatientOrderErpPage: React.FC = () => {
  const { adminApi, user, onNavigate } = useAdminPortal();
  const qc = useQueryClient();

  const [step, setStep] = useState<1 | 2>(1);
  const [catalogTab, setCatalogTab] = useState<'ALL' | 'PACKAGES' | 'TESTS'>('ALL');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('ALL');
  const [catalogLab, setCatalogLab] = useState('ALL');
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [catalogSort, setCatalogSort] = useState<'DEFAULT' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC'>('DEFAULT');
  const [selectedPkgIds, setSelectedPkgIds] = useState<string[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);
  const [createdOrder, setCreatedOrder] = useState<BookingRecord | null>(null);

  const [submissionKey,setKey]=useState(()=>crypto.randomUUID());
  const [source,setSource]=useState<string>();
  const [receipt,setReceipt]=useState('');
  const [email,setEmail]=useState('');
  const [lookup,setLookup]=useState('');
  const {data:matches=[]}=useQuery({queryKey:['admin','patients','lookup',lookup],enabled:lookup.trim().length>=3,queryFn:()=>adminApi.getPatients(lookup)});
  const [patientForm, setPatientForm] = useState({
    customerName: '',
    patientName: '',
    phone: '',
    state: user.assignedStates[0] ?? '',
    city: '',
    pincode: '',
    addressSummary: '',
    laboratoryName: '',
    appointmentDate: getTodayIso(),
    appointmentSlot: '',
    paymentMode: 'PAY_AT_COLLECTION' as ManualMode,
    assignedAgentId: '',
  });

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('pathline_prefill_order');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CallbackRecord>;
        setSource(parsed._id);setEmail(parsed.email??'');
        window.sessionStorage.removeItem('pathline_prefill_order');
        setPatientForm((f) => ({
          ...f,
          customerName: parsed.fullName ?? f.customerName,
          patientName: parsed.fullName ?? f.patientName,
          phone: parsed.phone ?? f.phone,
          state: parsed.state || f.state,
          city: parsed.city || f.city,
          pincode: parsed.pincode || f.pincode,
          addressSummary: parsed.address || f.addressSummary,
          appointmentDate: parsed.preferredDate || f.appointmentDate,
        }));
      }
    } catch {
      // Ignore sessionStorage unavailability in test environments
    }
  }, []);

  const [discountPercentInput, setDiscountPercentInput] = useState('0');
  const [discountRemark, setDiscountRemark] = useState('');

  const { data: discountLimitData } = useQuery({
    queryKey: ['admin', 'discount-limit'],
    queryFn: adminApi.getAdminDiscountLimit,
    staleTime: 60_000,
  });
  const maxDiscountPercent = discountLimitData?.maxDiscountPercent ?? 20;

  const { data: options, isLoading } = useQuery({
    queryKey: ['admin', 'order-builder-options'],
    queryFn: adminApi.getOrderBuilderOptions,
  });

  const packages = options?.packages ?? [];
  const tests = options?.tests ?? [];
  const labs = options?.labs ?? [];
  const serviceAreas = options?.serviceAreas ?? [];
  const agents = options?.agents ?? [];

  useEffect(() => {
    if (!patientForm.laboratoryName && labs.length > 0) {
      setPatientForm((f) => ({ ...f, laboratoryName: labs[0]!.name }));
    }
  }, [labs, patientForm.laboratoryName]);

  const selectedPackages = packages.filter((p) => selectedPkgIds.includes(p._id));
  const selectedTests = tests.filter((t) => selectedTestIds.includes(t._id));

  const totals = useMemo(() => {
    const mrpPaise =
      selectedPackages.reduce((s, p) => s + p.mrpPaise, 0) +
      selectedTests.reduce((s, t) => s + t.mrpPaise, 0);
    const basePayablePaise =
      selectedPackages.reduce((s, p) => s + p.pricePaise, 0) +
      selectedTests.reduce((s, t) => s + t.pricePaise, 0);
    const rawPct = Number(discountPercentInput);
    const discountPercent = Number.isFinite(rawPct) && rawPct > 0 ? rawPct : 0;
    const discountExceedsLimit = discountPercent > maxDiscountPercent;
    const effectivePct = discountExceedsLimit ? 0 : discountPercent;
    const adminDiscountPaise =
      effectivePct > 0 ? Math.round((basePayablePaise * effectivePct) / 100) : 0;
    const payablePaise = Math.max(100, basePayablePaise - adminDiscountPaise);
    return {
      mrpPaise,
      basePayablePaise,
      discountPercent,
      discountExceedsLimit,
      adminDiscountPaise,
      payablePaise,
      savingsPaise: Math.max(0, mrpPaise - basePayablePaise),
    };
  }, [selectedPackages, selectedTests, discountPercentInput, maxDiscountPercent]);

  const createOrderMutation = useMutation({
    mutationFn: () => {
      const testsSummary = [
        ...selectedPackages.map((p) => p.name),
        ...selectedTests.map((t) => t.name),
      ];
      const digits = patientForm.phone.replace(/\D/g, '').slice(-10);
      const maskedPhone =
        digits.length >= 6 ? `${digits.slice(0, 2)}XXXX${digits.slice(-4)}` : patientForm.phone;

      if(patientForm.paymentMode!=='PAY_AT_COLLECTION'&&!window.confirm(patientForm.paymentMode==='CASH_PAID'?'Confirm cash received and receipt issued?':'Record UTR for verification? Payment will remain pending.'))throw new Error('Cancelled');
      return adminApi.createManualBooking({
        submissionKey,sourceCallbackId:source,email:email||undefined,confirmed:true,receipt:patientForm.paymentMode==='PAY_AT_COLLECTION'?undefined:receipt,
        customerName: patientForm.customerName.trim(),
        customerPhone: /^[6-9]\d{9}$/.test(digits) ? digits : undefined,
        customerPhoneMasked: maskedPhone,
        patientName: (patientForm.patientName || patientForm.customerName).trim(),
        state: patientForm.state.trim(),
        city: patientForm.city.trim(),
        pincode: patientForm.pincode.trim(),
        addressSummary: patientForm.addressSummary.trim(),
        laboratoryName: patientForm.laboratoryName || labs[0]?.name || 'Pathline Partner Lab',
        testsSummary,
        testIds: selectedTestIds,
        packageIds: selectedPkgIds,
        appointmentDate: patientForm.appointmentDate,
        appointmentSlot: patientForm.appointmentSlot,
        totalPaise: totals.payablePaise,
        ...(totals.discountPercent > 0
          ? {
              discountPercent: totals.discountPercent,
              discountRemark: discountRemark.trim(),
            }
          : {}),
        paymentMode: patientForm.paymentMode,
        assignedAgentId: patientForm.assignedAgentId || undefined,
      });
    },
    onSuccess: (booking) => {
      toast.success(`Order ${booking.bookingNumber} booked and routed!`);
      setCreatedOrder(booking);void qc.invalidateQueries({queryKey:['admin','callbacks']});
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to create booking'),
  });

  const catalogCategories = useMemo(() => {
    const s = new Set<string>();
    packages.forEach((p) => p.categorySlug && s.add(p.categorySlug));
    tests.forEach((t) => t.categorySlug && s.add(t.categorySlug));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [packages, tests]);

  const catalogLabs = useMemo(() => {
    const s = new Set<string>();
    packages.forEach((p) => p.laboratoryName && s.add(p.laboratoryName));
    tests.forEach((t) => t.laboratoryName && s.add(t.laboratoryName));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [packages, tests]);

  const q = catalogSearch.trim().toLowerCase();
  const sortItems = <T extends { name: string; pricePaise: number }>(list: T[]) => {
    const copy = [...list];
    if (catalogSort === 'PRICE_ASC') copy.sort((a, b) => a.pricePaise - b.pricePaise);
    else if (catalogSort === 'PRICE_DESC') copy.sort((a, b) => b.pricePaise - a.pricePaise);
    else if (catalogSort === 'NAME_ASC') copy.sort((a, b) => a.name.localeCompare(b.name));
    return copy;
  };
  const visiblePackages = sortItems(
    packages.filter((p) => {
      if (catalogTab === 'TESTS') return false;
      if (catalogCategory !== 'ALL' && p.categorySlug !== catalogCategory) return false;
      if (catalogLab !== 'ALL' && p.laboratoryName !== catalogLab) return false;
      if (recommendedOnly && !p.isRecommended) return false;
      if (selectedOnly && !selectedPkgIds.includes(p._id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.packageCode ?? '').toLowerCase().includes(q) ||
        (p.laboratoryName ?? '').toLowerCase().includes(q)
      );
    }),
  );
  const visibleTests = sortItems(
    tests.filter((t) => {
      if (catalogTab === 'PACKAGES') return false;
      if (catalogCategory !== 'ALL' && t.categorySlug !== catalogCategory) return false;
      if (catalogLab !== 'ALL' && t.laboratoryName !== catalogLab) return false;
      if (recommendedOnly && !t.isRecommended) return false;
      if (selectedOnly && !selectedTestIds.includes(t._id)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.laboratoryName ?? '').toLowerCase().includes(q)
      );
    }),
  );

  const togglePkg = (id: string) =>
    setSelectedPkgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleTest = (id: string) =>
    setSelectedTestIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const labId=labs.find(l=>l.name===patientForm.laboratoryName)?._id??'';
  const {data:slots=[]}=useQuery({queryKey:['admin','slots',labId,patientForm.appointmentDate,patientForm.pincode],enabled:!!labId&&patientForm.pincode.length===6,queryFn:()=>adminApi.availableSlots(labId,patientForm.appointmentDate,patientForm.pincode)});
  const slotOptions=slots.filter(s=>{
    const instant=(v:string)=>Date.parse(patientForm.appointmentDate+'T'+v+':00+05:30');
    return s.isActive&&s.bookedCount+s.reservedCount<s.capacity&&instant(s.startTime)>Date.now()&&instant(s.endTime)-instant(s.startTime)===3600000;
  }).map(s=>s.startTime+' - '+s.endTime);
  const prioritizedAgents=agents.filter(a=>a.pincodes.includes(patientForm.pincode)&&a.availability==='ONLINE');
  const names=[...selectedPackages.flatMap(p=>p.includedTestNames??[]),...selectedTests.map(t=>t.name)].map(n=>n.trim().toLowerCase());
  const overlaps=names.filter((n,i)=>names.indexOf(n)!==i);
  if (createdOrder) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#A7F3D0] bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#047857]" />
        <h2 className="mt-3 font-heading text-2xl font-extrabold text-[#101828]">
          Order Confirmed: {createdOrder.bookingNumber}
        </h2>
        <p className="mt-1 text-sm text-[#475467]">
          Scheduled for {createdOrder.patientName} ({createdOrder.pincode}) •{' '}
          {createdOrder.appointmentDate} at {createdOrder.appointmentSlot}.
        </p>
        <p className="mt-2 font-bold text-[#047857]">
          Total {formatInr(createdOrder.totalPaise)} • {createdOrder.paymentStatus}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setCreatedOrder(null);setKey(crypto.randomUUID());setSource(undefined);setReceipt('');setEmail('');
              setSelectedPkgIds([]);
              setSelectedTestIds([]);
              setStep(1);
            }}
          >
            Book Another Patient Order
          </Button>
          <Button
            className="bg-[#FFCC00] font-bold text-[#101828]"
            onClick={() => onNavigate('bookings')}
          >
            Open Patient Bookings Queue
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <ShoppingCart className="h-6 w-6 text-[#A16207]" />
            Internal Diagnostic Package &amp; Test Booking
          </h1>
          <p className="text-xs text-[#667085]">
            Book health packages and individual tests on behalf of patients with technician allotment and payment confirmation.
            <button className="block py-2 font-bold text-teal-700" onClick={()=>onNavigate('bookings')}>Back to Patient Bookings</button>
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-white p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`rounded-lg px-3.5 py-1.5 ${
              step === 1 ? 'bg-[#FFCC00] text-[#101828]' : 'text-[#667085]'
            }`}
          >
            1. Select Packages &amp; Tests ({selectedPkgIds.length + selectedTestIds.length})
          </button>
          <button
            type="button"
            disabled={selectedPkgIds.length + selectedTestIds.length === 0}
            onClick={() => setStep(2)}
            className={`rounded-lg px-3.5 py-1.5 disabled:opacity-50 ${
              step === 2 ? 'bg-[#FFCC00] text-[#101828]' : 'text-[#667085]'
            }`}
          >
            2. Patient &amp; Dispatch Slot
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {step === 1 ? (
            <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1 text-xs font-bold">
                  {(['ALL', 'PACKAGES', 'TESTS'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCatalogTab(t)}
                      className={`rounded-lg px-3 py-1.5 ${
                        catalogTab === t ? 'bg-[#101828] text-white' : 'text-[#667085]'
                      }`}
                    >
                      {t === 'ALL'
                        ? 'All Catalog'
                        : t === 'PACKAGES'
                          ? `Health Packages (${packages.length})`
                          : `Pathology Tests (${tests.length})`}
                    </button>
                  ))}
                </div>
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search package or pathology test..."
                    className="h-9 w-full rounded-xl border border-[#E4E7EC] pl-8 pr-3 text-xs"
                  />
                </div>
              </div>

              {/* Filter Toolbar for Easy Package & Test Selection */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs">
                <select
                  aria-label="Filter by category"
                  value={catalogCategory}
                  onChange={(e) => setCatalogCategory(e.target.value)}
                  className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-semibold text-[#101828]"
                >
                  <option value="ALL">All Categories</option>
                  {catalogCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by lab"
                  value={catalogLab}
                  onChange={(e) => setCatalogLab(e.target.value)}
                  className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-semibold text-[#101828]"
                >
                  <option value="ALL">All Labs / Brands</option>
                  {catalogLabs.map((labName) => (
                    <option key={labName} value={labName}>
                      {labName}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Sort catalog"
                  value={catalogSort}
                  onChange={(e) =>
                    setCatalogSort(e.target.value as 'DEFAULT' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC')
                  }
                  className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-semibold text-[#101828]"
                >
                  <option value="DEFAULT">Sort: Default</option>
                  <option value="PRICE_ASC">Price: Low–High</option>
                  <option value="PRICE_DESC">Price: High–Low</option>
                  <option value="NAME_ASC">Name: A–Z</option>
                </select>
                <button
                  type="button"
                  onClick={() => setRecommendedOnly((v) => !v)}
                  className={`h-8 rounded-lg border px-2.5 font-semibold ${
                    recommendedOnly
                      ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#B45309]'
                      : 'border-[#E4E7EC] bg-white text-[#475467]'
                  }`}
                >
                  ★ Recommended
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOnly((v) => !v)}
                  className={`h-8 rounded-lg border px-2.5 font-semibold ${
                    selectedOnly
                      ? 'border-[#101828] bg-[#101828] text-[#FFCC00]'
                      : 'border-[#E4E7EC] bg-white text-[#475467]'
                  }`}
                >
                  Selected ({selectedPkgIds.length + selectedTestIds.length})
                </button>
                {(catalogSearch ||
                  catalogCategory !== 'ALL' ||
                  catalogLab !== 'ALL' ||
                  recommendedOnly ||
                  selectedOnly ||
                  catalogSort !== 'DEFAULT') ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogSearch('');
                      setCatalogCategory('ALL');
                      setCatalogLab('ALL');
                      setRecommendedOnly(false);
                      setSelectedOnly(false);
                      setCatalogSort('DEFAULT');
                    }}
                    className="ml-auto font-semibold text-[#DC2626] hover:underline"
                  >
                    Reset Filters
                  </button>
                ) : null}
              </div>

              {isLoading ? (
                <p className="py-6 text-center text-xs text-[#667085]">Loading order catalog...</p>
              ) : (
                <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1 text-xs">
                  {visiblePackages.map((p) => {
                    const checked = selectedPkgIds.includes(p._id);
                    return (
                      <label
                        key={p._id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
                          checked ? 'border-[#FFCC00] bg-[#FFF9E5]/60' : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePkg(p._id)}
                            className="mt-1"
                          />
                          <div>
                            <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                              <Package className="h-3.5 w-3.5 text-[#047857]" />
                              {p.name}
                              {p.isRecommended ? (
                                <EnterpriseBadge tone="yellow">Recommended</EnterpriseBadge>
                              ) : null}
                            </p>
                            <p className="text-[11px] text-[#667085]">
                              {p.parameterCount} Parameters • {p.laboratoryName} •{' '}
                              {p.reportTurnaroundHours
                                ? `Report in ${p.reportTurnaroundHours}h`
                                : 'Standard TAT'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[10px] text-[#98A2B3] line-through mr-1.5">
                            {formatInr(p.mrpPaise)}
                          </span>
                          <span className="font-extrabold text-[#101828]">
                            {formatInr(p.pricePaise)}
                          </span>
                        </div>
                      </label>
                    );
                  })}

                  {visibleTests.map((t) => {
                    const checked = selectedTestIds.includes(t._id);
                    return (
                      <label
                        key={t._id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
                          checked ? 'border-[#FFCC00] bg-[#FFF9E5]/60' : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTest(t._id)}
                            className="mt-1"
                          />
                          <div>
                            <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                              <FlaskConical className="h-3.5 w-3.5 text-[#0284C7]" />
                              {t.name}{' '}
                              <span className="font-mono text-[10px] text-[#667085]">({t.code})</span>
                            </p>
                            <p className="text-[11px] text-[#667085]">
                              {t.sampleType} • {t.parameterCount} params • {t.laboratoryName}
                            </p>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[10px] text-[#98A2B3] line-through mr-1.5">
                            {formatInr(t.mrpPaise)}
                          </span>
                          <span className="font-extrabold text-[#101828]">
                            {formatInr(t.pricePaise)}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm">
              {!source && <><input placeholder="Find registered account (3+ characters)" className="w-full rounded-xl border p-3" value={lookup} onChange={e=>setLookup(e.target.value)}/>{matches.slice(0,6).map(p=><button key={p._id} className="block text-teal-700" onClick={()=>{setLookup('');setEmail(p.email??'');setPatientForm(f=>({...f,phone:p.phone,customerName:p.fullName??'',patientName:p.fullName??'',city:p.city??'',state:p.state??'',addressSummary:p.addressSummary??'',pincode:p.primaryPincode??''}))}}>{p.fullName} ? {p.phone}</button>)}</>}
              <input type="email" placeholder="Email (optional for new account)" className="w-full rounded-xl border p-3" value={email} onChange={e=>setEmail(e.target.value)}/>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#344054]">Customer Account Name</label>
                  <input
                    value={patientForm.customerName}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, customerName: e.target.value }))
                    }
                    placeholder="Account holder"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Patient Name</label>
                  <input
                    value={patientForm.patientName}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, patientName: e.target.value }))
                    }
                    placeholder="Leave blank if same"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Mobile Number</label>
                  <input
                    value={patientForm.phone}
                    onChange={(e) => setPatientForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="10-digit mobile"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#344054]">State</label>
                  <input
                    value={patientForm.state}
                    onChange={(e) => setPatientForm((f) => ({ ...f, state: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">City</label>
                  <input
                    value={patientForm.city}
                    onChange={(e) => setPatientForm((f) => ({ ...f, city: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">PIN Code</label>
                  <input
                    list="pathline-service-pins"
                    maxLength={6}
                    value={patientForm.pincode}
                    onChange={(e) => setPatientForm((f) => ({ ...f, pincode: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
                  />
                  <datalist id="pathline-service-pins">
                    {serviceAreas.map((sa) => (
                      <option key={sa._id} value={sa.pincode}>
                        {sa.locality} ({sa.cityName})
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#344054]">
                  Doorstep Collection Address
                </label>
                <input
                  value={patientForm.addressSummary}
                  onChange={(e) =>
                    setPatientForm((f) => ({ ...f, addressSummary: e.target.value }))
                  }
                  placeholder="House No, Street, Landmark..."
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#344054]">Processing Partner Lab</label>
                  <select
                    value={patientForm.laboratoryName}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, laboratoryName: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  >
                    {labs.map((l) => (
                      <option key={l._id} value={l.name}>
                        {l.name} ({l.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Collection Date</label>
                  <input
                    type="date"
                    min={getTodayIso()} value={patientForm.appointmentDate}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, appointmentDate: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Collection Slot</label>
                  <select
                    value={patientForm.appointmentSlot}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, appointmentSlot: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  >
                    <option value="">Select available slot</option>{slotOptions.map((sl) => (
                      <option key={sl} value={sl}>
                        {sl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#344054]">Payment Mode (Admin — 3 Options)</label>
                  <div className="mt-2 space-y-2">
                    {([
                      { mode: 'MANUAL_UPI', title: 'Online Payment (UPI / UTR)', desc: 'Mark booking as paid online via UPI, card, or bank transfer.' },
                      { mode: 'CASH_PAID', title: 'Cash (Collected by Admin)', desc: 'Counted in Payment Settlement so admin can settle with partner labs.' },
                      { mode: 'PAY_AT_COLLECTION', title: 'Pay at Doorstep', desc: 'Collect payment at sample collection time.' },
                    ] as const).map((opt) => (
                      <label
                        key={opt.mode}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                          patientForm.paymentMode === opt.mode
                            ? 'border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]/20'
                            : 'border-[#E4E7EC] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mode"
                          className="mt-0.5 accent-[#047857]"
                          checked={patientForm.paymentMode === opt.mode}
                          onChange={() => {
                            setReceipt('');
                            setPatientForm((f) => ({ ...f, paymentMode: opt.mode }));
                          }}
                        />
                        <span>
                          <strong className="block text-[#101828]">{opt.title}</strong>
                          <span className="text-[11px] text-[#667085]">{opt.desc}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {patientForm.paymentMode !== 'PAY_AT_COLLECTION' && (
                    <input
                      className="mt-2 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs"
                      placeholder={
                        patientForm.paymentMode === 'CASH_PAID'
                          ? 'Cash receipt number (optional)'
                          : 'Online UPI / UTR / payment reference'
                      }
                      value={receipt}
                      onChange={(e) => setReceipt(e.target.value)}
                    />
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">
                    Assign Phlebotomist Immediately (Optional)
                  </label>
                  <select
                    value={patientForm.assignedAgentId}
                    onChange={(e) =>
                      setPatientForm((f) => ({ ...f, assignedAgentId: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  >
                    <option value="">Broadcast to Live Dispatch Pool (All PIN Agents)</option>
                    {prioritizedAgents.map((a) => {
                      const pinHit = (a.pincodes ?? []).includes(patientForm.pincode.trim());
                      return (
                        <option key={a._id} value={a._id}>
                          {pinHit ? '★ PIN Match — ' : ''}
                          {a.fullName} ({a.city})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-[#101828]">
                    Additional Admin Discount (Optional)
                  </h3>
                  <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857]">
                    Max allowed: {maxDiscountPercent}% (set by Super Admin)
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#344054]">
                      Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={maxDiscountPercent}
                      step="0.5"
                      value={discountPercentInput}
                      onChange={(e) => setDiscountPercentInput(e.target.value)}
                      placeholder="0"
                      className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#101828] outline-none focus:border-[#22C55E]"
                    />
                    {totals.discountExceedsLimit ? (
                      <p className="mt-1 text-[10.5px] font-semibold text-rose-600">
                        Exceeds Super Admin limit ({maxDiscountPercent}%).
                      </p>
                    ) : null}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#344054]">
                      Discount Remarks {totals.discountPercent > 0 ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      value={discountRemark}
                      onChange={(e) => setDiscountRemark(e.target.value)}
                      maxLength={300}
                      placeholder="e.g. Senior citizen / repeat patient courtesy discount"
                      className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828] outline-none focus:border-[#22C55E]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Summary Sidebar */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFCF2] p-5 text-xs shadow-sm">
            <h2 className="font-heading text-base font-extrabold text-[#101828]">
              Order Pricing Summary ({selectedPackages.length + selectedTests.length} Items)
            </h2>
            {!!overlaps.length&&<p role="alert" className="text-amber-800">Overlapping tests ? {overlaps.join(", ")}</p>}
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
              {selectedPackages.length === 0 && selectedTests.length === 0 ? (
                <p className="text-[#667085]">Select health packages or pathology tests on the left.</p>
              ) : (
                <>
                  {selectedPackages.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-[#FDE68A]"
                    >
                      <span className="font-semibold text-[#101828]">{p.name}</span>
                      <span className="font-bold">{formatInr(p.pricePaise)}</span>
                    </div>
                  ))}
                  {selectedTests.map((t) => (
                    <div
                      key={t._id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-[#FDE68A]"
                    >
                      <span className="font-semibold text-[#101828]">{t.name}</span>
                      <span className="font-bold">{formatInr(t.pricePaise)}</span>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-[#FDE68A] pt-3">
              <div className="flex justify-between text-[#475467]">
                <span>Total MRP</span>
                <span>{formatInr(totals.mrpPaise)}</span>
              </div>
              <div className="flex justify-between text-[#047857] font-semibold">
                <span>Catalog Discount</span>
                <span>-{formatInr(totals.savingsPaise)}</span>
              </div>
              {totals.adminDiscountPaise > 0 ? (
                <div className="flex justify-between text-[#16A34A] font-semibold">
                  <span>Admin Discount ({totals.discountPercent}%)</span>
                  <span>-{formatInr(totals.adminDiscountPaise)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm font-extrabold text-[#101828] pt-1">
                <span>Final Payable</span>
                <span>{formatInr(totals.payablePaise)}</span>
              </div>
            </div>

            <div className="mt-4">
              {step === 1 ? (
                <Button
                  size="sm"
                  className="w-full bg-[#FFCC00] font-bold text-[#101828]"
                  disabled={selectedPackages.length + selectedTests.length === 0}
                  onClick={() => setStep(2)}
                >
                  Continue to Patient &amp; Slot →
                </Button>
              ) : (
                <div className="space-y-2">
                  <Button
                    size="sm"
                    className="w-full bg-[#FFCC00] font-bold text-[#101828]"
                    disabled={
                      !patientForm.customerName.trim() ||
                      !/^[6-9]\d{9}$/.test(patientForm.phone) ||
                      !slotOptions.includes(patientForm.appointmentSlot) ||
                      (!names.length && !selectedPackages.length) ||
                      (patientForm.paymentMode !== 'PAY_AT_COLLECTION' && receipt.trim().length < 4) ||
                      totals.discountExceedsLimit ||
                      (totals.discountPercent > 0 && discountRemark.trim().length < 3) ||
                      !patientForm.addressSummary.trim() ||
                      createOrderMutation.isPending
                    }
                    onClick={() => createOrderMutation.mutate()}
                  >
                    {createOrderMutation.isPending ? 'Creating Order...' : 'Confirm / Create Patient Booking'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => setStep(1)}
                  >
                    ← Back to Catalog
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Prescriptions & Callback Appointments Queue                             */
/* -------------------------------------------------------------------------- */

export const PrescriptionsAppointmentsPage: React.FC<{appointments?:boolean}> = ({appointments=false}) => {
  const { adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ['admin', 'callbacks'],
    queryFn: adminApi.getCallbacks,
  });

  const callbacks=leads.filter(c=>appointments?!c.prescriptionId:!!c.prescriptionId);
  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'PENDING' | 'CONTACTED' | 'CONVERTED' | 'CLOSED';
    }) => adminApi.updateCallbackStatus(id, { status }),
    onSuccess: () => {
      toast.success('Callback appointment status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'callbacks'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return callbacks.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.requestCode.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        c.phone.includes(q) || [c.city,c.pincode,c.email].some(v=>v?.toLowerCase().includes(q)) ||
        (c.testOrPackage ?? '').toLowerCase().includes(q)
      );
    });
  }, [callbacks, search, statusFilter]);

  const convertToOrder = (cb: CallbackRecord) => {
    try {
      window.sessionStorage.setItem('pathline_prefill_order', JSON.stringify(cb));
    } catch {
      // Ignore storage failures
    }
    onNavigate('book-order');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <CalendarClock className="h-6 w-6 text-[#A16207]" />
          {appointments ? 'Callback Requests' : 'Prescriptions'}
        </h1>
        <p className="text-xs text-[#667085]">
          Follow up on callback leads and prescription uploads, contact via WhatsApp, and convert directly into bookings.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
          <p className="font-bold text-[#667085]">TOTAL LEADS</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#101828]">
            {callbacks.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
          <p className="font-bold text-[#B45309]">PENDING CALL</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#B45309]">
            {callbacks.filter((c) => c.status === 'PENDING').length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
          <p className="font-bold text-[#1D4ED8]">CONTACTED</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#1D4ED8]">
            {callbacks.filter((c) => c.status === 'CONTACTED').length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <p className="font-bold text-[#047857]">CONVERTED</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#047857]">
            {callbacks.filter((c) => c.status === 'CONVERTED').length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search request code, patient name, mobile or requested test..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONTACTED">Contacted</option>
          <option value="CONVERTED">Converted</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Lead Code</th>
              <th className="p-3.5">Patient &amp; Mobile</th>
              <th className="p-3.5">City &amp; PIN</th>
              <th className="p-3.5">Requested Tests / Notes</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#667085]">
                  Loading callbacks...
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-mono font-bold text-[#1D4ED8]">{c.requestCode}</td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{c.fullName}</p>
                    <p className="flex items-center gap-1 font-mono text-[11px] text-[#667085]">
                      <Phone className="h-3 w-3" /> {c.phone}
                    </p>
                  </td>
                  <td className="p-3.5">
                    {c.city}, {c.state} {c.pincode ? `(${c.pincode})` : ''}
                  </td>
                  <td className="p-3.5 max-w-[260px]">
                    <p className="font-semibold text-[#101828]">
                      {c.testOrPackage || 'Prescription Consultation'}
                    </p>
                    {c.otherRequirements ? (
                      <p className="text-[11px] text-[#667085]">{c.otherRequirements}</p>
                    ) : null}
                  </td>
                  <td className="p-3.5">
                    <select
                      value={c.status}
                      onChange={(e) =>
                        statusMutation.mutate({
                          id: c._id,
                          status: e.target.value as 'PENDING' | 'CONTACTED' | 'CONVERTED' | 'CLOSED',
                        })
                      }
                      className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-2 text-xs font-bold"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="CONTACTED">CONTACTED</option>
                      {c.status==="CONVERTED"&&<option value="CONVERTED">CONVERTED</option>}
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                  <td className="p-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2 whitespace-nowrap">
                      <a
                        href={`https://wa.me/91${c.phone.replace(/\D/g, '').slice(-10)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] px-3 text-xs font-bold text-[#047857] transition hover:bg-[#D1FAE5]"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                        <span>WhatsApp</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                      <Button
                        size="sm"
                        className="h-9 shrink-0 whitespace-nowrap bg-[#16A34A] px-3.5 text-xs font-bold text-white hover:bg-[#15803D]"
                        onClick={() => convertToOrder(c)}
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        <span>Convert to Order</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. PHI-Safe Upload Reports (PDF)                                        */
/* -------------------------------------------------------------------------- */

const AdminReportUploadForm: React.FC<{
  initialValues?: {
    bookingNumber?: string;
    customerId?: string;
    patientName?: string;
    testName?: string;
  };
  onSuccess: () => void;
  onCancel: () => void;
}> = ({ initialValues, onSuccess, onCancel }) => {
  const { adminApi } = useAdminPortal();
  const [bookingNumber, setBookingNumber] = useState(initialValues?.bookingNumber ?? '');
  const [customerId, setCustomerId] = useState(initialValues?.customerId ?? '');
  const [patientName, setPatientName] = useState(initialValues?.patientName ?? '');
  const [testName, setTestName] = useState(initialValues?.testName ?? '');
  const [note, setNote] = useState('');
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Please upload a PDF or image smaller than 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUrl(reader.result);
        setFileName(file.name);
        setMimeType(file.type || 'application/pdf');
        setFileSize(file.size);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingNumber.trim()) {
      toast.error('Enter the Order / Booking ID (e.g. PL-2026-89119D).');
      return;
    }
    if (!fileDataUrl) {
      toast.error('Select a report PDF or image file.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await adminApi.uploadReport({
        bookingNumber: bookingNumber.trim().toUpperCase(),
        customerId: customerId.trim() || undefined,
        patientName: patientName.trim() || undefined,
        testName: testName.trim() || undefined,
        fileName: fileName || 'report.pdf',
        mimeType: mimeType || undefined,
        fileDataUrl,
        note: note.trim() || undefined,
      });
      toast.success(
        `Report ${created.reportNumber} published for ${created.bookingNumber}!`,
      );
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-[#065F46]">
        <p className="font-bold">Direct Admin Report Publishing</p>
        <p className="mt-0.5 text-[11px]">
          Upload the finalized PDF or image report for the booking. It will immediately publish to
          the customer&apos;s <strong>My Reports</strong> portal and mark the order completed.
        </p>
      </div>

      <div>
        <label className="mb-1 block font-bold text-[#101828]">Order / Booking ID *</label>
        <input
          required
          value={bookingNumber}
          onChange={(e) => setBookingNumber(e.target.value)}
          placeholder="e.g. PL-2026-89119D"
          className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs font-mono uppercase focus:border-[#047857] focus:outline-none"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-bold text-[#101828]">Customer ID (Optional)</label>
          <input
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="Auto-filled from booking"
            className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block font-bold text-[#101828]">Patient Name (Optional)</label>
          <input
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Auto-filled from booking"
            className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block font-bold text-[#101828]">Test / Package Name (Optional)</label>
        <input
          value={testName}
          onChange={(e) => setTestName(e.target.value)}
          placeholder="e.g. Health Profile 2.0 (auto-filled if blank)"
          className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block font-bold text-[#101828]">Report File (PDF or Image) *</label>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center transition hover:border-[#047857]">
          {fileName ? (
            <div className="space-y-1">
              <p className="font-bold text-[#047857]">{fileName}</p>
              <p className="text-[11px] text-[#667085]">
                {(fileSize / 1024).toFixed(1)} KB • Click to replace file
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="font-bold text-[#101828]">Click to upload PDF, PNG, JPEG, or WebP</p>
              <p className="text-[11px] text-[#667085]">Maximum file size: 8 MB</p>
            </div>
          )}
          <input
            type="file"
            accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div>
        <label className="mb-1 block font-bold text-[#101828]">Notes (Optional)</label>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Internal remark or report release note"
          className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="button" size="sm" variant="outline" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <button
          type="submit"
          disabled={submitting || !fileDataUrl || !bookingNumber.trim()}
          className="flex-1 rounded-xl bg-[#047857] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Publishing...' : 'Upload & Publish Report'}
        </button>
      </div>
    </form>
  );
};

export const ReportVaultErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [uploadDrawerOpen, setUploadDrawerOpen] = useState(false);
  const [prefillBooking, setPrefillBooking] = useState<{
    bookingNumber?: string;
    customerId?: string;
    patientName?: string;
    testName?: string;
  } | null>(null);
  const [amendReport, setAmendReport] = useState<ReportMetadataRecord | null>(null);
  const [editReport, setEditReport] = useState<ReportMetadataRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPatient, setEditPatient] = useState('');
  const [editStatus, setEditStatus] = useState<'PUBLISHED' | 'CORRECTED' | 'WITHDRAWN' | 'APPROVED'>('PUBLISHED');
  const [editSaving, setEditSaving] = useState(false);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);

  const handleDeleteReport = async (r: ReportMetadataRecord) => {
    if (!window.confirm(`Delete report ${r.reportNumber} (${r.bookingNumber})?`)) return;
    setDeletingReportId(r._id);
    try {
      await adminApi.deleteReport(r._id);
      toast.success(`Report ${r.reportNumber} deleted.`);
      void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete report');
    } finally {
      setDeletingReportId(null);
    }
  };

  const handleSaveEditReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReport) return;
    setEditSaving(true);
    try {
      await adminApi.updateReport(editReport._id, {
        testName: editTitle.trim() || undefined,
        patientReference: editPatient.trim() || undefined,
        status: editStatus,
      });
      toast.success(`Report ${editReport.reportNumber} updated.`);
      setEditReport(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update report');
    } finally {
      setEditSaving(false);
    }
  };
  const PAGE_SIZE = 15;

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: adminApi.getReports,
    refetchInterval: 30_000,
  });

  const { data: allBookings = [] } = useQuery({
    queryKey: ['admin', 'bookings', 'awaiting-reports'],
    queryFn: () => adminApi.getBookings({ status: 'ALL', page: 1 }),
    refetchInterval: 30_000,
  });

  const awaitingReportBookings = useMemo(() => {
    const reportedCodes = new Set(reports.map((r: ReportMetadataRecord) => r.bookingNumber));
    return allBookings.filter(
      (b: BookingRecord) =>
        ['SAMPLE_ACCEPTED', 'PROCESSING'].includes(b.status) && !reportedCodes.has(b.bookingNumber),
    );
  }, [allBookings, reports]);

  const resendMutation = useMutation({
    mutationFn: (id: string) => adminApi.resendReportAlert(id),
    onSuccess: (res) =>
      toast.success(`Patient notification queued for report ${res.reportNumber}`),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to send alert'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r: ReportMetadataRecord) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.reportNumber.toLowerCase().includes(q) ||
        r.bookingNumber.toLowerCase().includes(q) ||
        r.testName.toLowerCase().includes(q) ||
        r.laboratoryName.toLowerCase().includes(q) ||
        (r.patientReference ?? '').toLowerCase().includes(q)
      );
    });
  }, [reports, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <FileText className="h-6 w-6 text-[#047857]" />
            Diagnostic Report Vault (PDF Management)
          </h1>
          <p className="text-xs text-[#667085]">
            Track laboratory PDF results published to patient accounts, verify versions, and resend SMS delivery alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#047857]">
            <ShieldCheck className="h-4 w-4" /> PHI Guard Active
          </span>
          <Button
            size="sm"
            className="bg-[#047857] font-bold text-white hover:bg-[#065F46]"
            onClick={() => setUploadDrawerOpen(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Upload New Report PDF
          </Button>
        </div>
      </div>

      {/* Search & Total Count Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-sm">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Type to instantly filter reports by booking code, patient name, title, lab..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828]"
        >
          <option value="ALL">All Stages</option>
          <option value="PUBLISHED">Active (Patient Visible)</option>
          <option value="APPROVED">Clinically Approved</option>
          <option value="AWAITING_CLINICAL_REVIEW">Under Clinical Review</option>
          <option value="PROCESSING">Processing in Lab</option>
          <option value="AWAITING_SAMPLE">Awaiting Sample</option>
          <option value="DELAYED">Delayed SLA</option>
          <option value="CORRECTED">Corrected Version</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2 text-xs font-extrabold text-[#101828]">
          Total {filtered.length} Report{filtered.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Awaiting Report Upload (Accepted Samples) */}
      <div className="overflow-hidden rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/60 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-5 py-3">
          <div>
            <h2 className="font-heading text-sm font-extrabold text-[#92400E]">
              Awaiting Report Upload ({awaitingReportBookings.length})
            </h2>
            <p className="text-[11px] text-[#B45309]">
              Accepted samples from Patient Bookings appear here for PDF/image report upload. All
              details auto-fill.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setPrefillBooking(null);
              setUploadDrawerOpen(true);
            }}
            className="shrink-0 whitespace-nowrap bg-[#047857] font-bold text-white hover:bg-[#065F46]"
          >
            <FilePlus2 className="mr-1.5 h-3.5 w-3.5 shrink-0" /> Add Report
          </Button>
        </div>
        <div className="overflow-x-auto bg-white">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wide text-[#475467]">
              <tr>
                <th className="whitespace-nowrap px-4 py-3">Booking Code</th>
                <th className="whitespace-nowrap px-4 py-3">Patient</th>
                <th className="whitespace-nowrap px-4 py-3">Tests / Package</th>
                <th className="whitespace-nowrap px-4 py-3">Partner Lab</th>
                <th className="whitespace-nowrap px-4 py-3">Stage</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {awaitingReportBookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-xs text-[#667085]">
                    No accepted bookings are waiting for a report right now. When you click{' '}
                    <strong>Accept</strong> on a submitted sample in{' '}
                    <strong>Patient Bookings</strong>, it appears here automatically.
                  </td>
                </tr>
              ) : (
                awaitingReportBookings.map((b: BookingRecord) => (
                  <tr key={b._id} className="hover:bg-[#FFFBEB]/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-[#1D4ED8]">
                      {b.bookingNumber}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-bold text-[#101828]">
                      {b.patientName || b.customerName}
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-[#344054]">
                      {bookingDisplayTitle(b)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#344054]">
                      {b.laboratoryName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <EnterpriseBadge tone="warning">
                        {b.status === 'SAMPLE_ACCEPTED' ? 'Sample Accepted' : 'Processing'}
                      </EnterpriseBadge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Button
                        size="sm"
                        onClick={() => {
                          setPrefillBooking({
                            bookingNumber: b.bookingNumber,
                            customerId: b.customerId,
                            patientName: b.patientName || b.customerName,
                            testName: bookingDisplayTitle(b),
                          });
                          setUploadDrawerOpen(true);
                        }}
                        className="shrink-0 whitespace-nowrap bg-[#047857] font-bold text-white hover:bg-[#065F46]"
                      >
                        <FilePlus2 className="mr-1.5 h-3.5 w-3.5 shrink-0" /> Add Report
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Released Medical Reports Table Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3.5">
          <h2 className="font-heading text-sm font-extrabold text-[#101828]">
            Released Medical Reports ({filtered.length})
          </h2>
          {totalPages > 1 ? (
            <span className="text-[11px] font-semibold text-[#667085]">
              Page {safePage} of {totalPages}
            </span>
          ) : null}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wide text-[#475467]">
              <tr>
                <th className="p-4">Report Title &amp; Version</th>
                <th className="p-4">Booking Code</th>
                <th className="p-4">Patient Name</th>
                <th className="p-4">Partner Lab</th>
                <th className="p-4">Uploaded On</th>
                <th className="p-4">State</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={7} className="p-4">
                      <div className="h-8 rounded-lg bg-[#F2F4F7]" />
                    </td>
                  </tr>
                ))
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-xs text-[#667085]">
                    No medical reports match your search or stage filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((r) => (
                  <tr key={r._id} className="transition hover:bg-[#FFF9E5]/40">
                    <td className="p-4">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FEE2E2] text-[10px] font-extrabold text-[#DC2626]">
                          PDF
                        </span>
                        <div>
                          <p className="font-bold text-[#101828]">
                            {r.testName || 'Comprehensive Diagnostic Pathology Report'}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-bold text-[#047857]">
                              Version {r.version}
                            </span>
                            <span className="font-mono text-[10px] text-[#667085]">
                              {r.reportNumber}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-4 font-mono font-bold text-[#1D4ED8]">{r.bookingNumber}</td>
                    <td className="p-4">
                      <p className="font-bold text-[#101828]">{r.patientReference}</p>
                    </td>
                    <td className="p-4 font-medium uppercase text-[#344054]">
                      {r.laboratoryName}
                    </td>
                    <td className="p-4 font-mono text-[11px] text-[#475467]">
                      {r.updatedAt ? formatIstDateTime(r.updatedAt) : '—'}
                    </td>
                    <td className="p-4">
                      <EnterpriseBadge
                        tone={
                          ['PUBLISHED', 'APPROVED'].includes(r.status)
                            ? 'success'
                            : r.status === 'DELAYED' || r.status === 'WITHDRAWN'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {r.status === 'PUBLISHED'
                          ? 'Active (Patient Visible)'
                          : r.status.replace(/_/g, ' ')}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          title="Download Report"
                          aria-label={`Download report ${r.reportNumber}`}
                          onClick={() =>
                            toast.info(
                              `Report ${r.reportNumber} PDF is encrypted in the lab vault. Use the Lab Portal to download verified PHI files.`,
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-[#344054] transition hover:bg-[#F8FAFC]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Amend Report"
                          aria-label={`Amend report ${r.reportNumber}`}
                          onClick={() => setAmendReport(r)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] transition hover:bg-[#FEF3C7]"
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Resend SMS Alert"
                          aria-label={`Resend SMS for report ${r.reportNumber}`}
                          disabled={resendMutation.isPending}
                          onClick={() => resendMutation.mutate(r._id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] transition hover:bg-[#D1FAE5] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Edit Report"
                          aria-label={`Edit report ${r.reportNumber}`}
                          onClick={() => {
                            setEditReport(r);
                            setEditTitle(r.testName || '');
                            setEditPatient(r.patientReference || '');
                            setEditStatus(
                              r.status === 'CORRECTED' || r.status === 'WITHDRAWN' || r.status === 'APPROVED'
                                ? r.status
                                : 'PUBLISHED',
                            );
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Report"
                          aria-label={`Delete report ${r.reportNumber}`}
                          disabled={deletingReportId === r._id}
                          onClick={() => void handleDeleteReport(r)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] transition hover:bg-[#FEE2E2] disabled:opacity-50"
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
        </div>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-[#E4E7EC] px-5 py-3 text-xs">
            <span className="text-[#667085]">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
              {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Upload New Report PDF / Image SideDrawer */}
      <SideDrawer
        open={uploadDrawerOpen}
        onClose={() => {
          setUploadDrawerOpen(false);
          setPrefillBooking(null);
        }}
        title={
          prefillBooking?.bookingNumber
            ? `Upload Report — ${prefillBooking.bookingNumber}`
            : 'Upload Report (PDF or Image)'
        }
      >
        <AdminReportUploadForm
          key={prefillBooking?.bookingNumber ?? 'manual'}
          initialValues={prefillBooking ?? undefined}
          onSuccess={() => {
            setUploadDrawerOpen(false);
            setPrefillBooking(null);
            void qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
            void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
          }}
          onCancel={() => {
            setUploadDrawerOpen(false);
            setPrefillBooking(null);
          }}
        />
      </SideDrawer>

      {/* Edit Report SideDrawer */}
      <SideDrawer
        open={Boolean(editReport)}
        onClose={() => setEditReport(null)}
        title={`Edit Report — ${editReport?.reportNumber ?? ''}`}
      >
        {editReport ? (
          <form onSubmit={handleSaveEditReport} className="space-y-4 text-xs">
            <div>
              <label className="mb-1 block font-bold text-[#101828]">Report / Test Name</label>
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#101828]">Patient Name / Reference</label>
              <input
                required
                value={editPatient}
                onChange={(e) => setEditPatient(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#101828]">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as typeof editStatus)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
              >
                <option value="PUBLISHED">Published (Patient Visible)</option>
                <option value="CORRECTED">Corrected</option>
                <option value="APPROVED">Approved</option>
                <option value="WITHDRAWN">Withdrawn (Hidden)</option>
              </select>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => setEditReport(null)}
              >
                Cancel
              </Button>
              <button
                type="submit"
                disabled={editSaving}
                className="flex-1 rounded-xl bg-[#047857] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#065F46] disabled:opacity-50"
              >
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : null}
      </SideDrawer>

      {/* Amend Report SideDrawer */}
      <SideDrawer
        open={Boolean(amendReport)}
        onClose={() => setAmendReport(null)}
        title={`Amend Report — ${amendReport?.reportNumber ?? ''}`}
      >
        {amendReport ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-1">
              <p className="font-bold text-[#101828]">{amendReport.testName}</p>
              <p className="font-mono text-[#1D4ED8]">{amendReport.bookingNumber}</p>
              <p className="text-[#475467]">
                Lab: <strong>{amendReport.laboratoryName}</strong> • Current Version:{' '}
                <strong>v{amendReport.version}</strong>
              </p>
            </div>
            <p className="text-[#475467]">
              To preserve medical audit integrity, amendments must be issued as a new signed
              version (v{amendReport.version + 1}) by the laboratory signatory in the Lab Portal.
            </p>
            <Button
              size="sm"
              className="w-full bg-[#047857] font-bold text-white"
              onClick={() => {
                resendMutation.mutate(amendReport._id);
                setAmendReport(null);
              }}
            >
              Queue Patient SMS Alert for Current Version
            </Button>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Activity & Audit Logs                                                   */
/* -------------------------------------------------------------------------- */

export const ActivityLogsErpPage: React.FC = () => {
  const { adminApi, superAdminApi, user } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';

  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [selectedLog, setSelectedLog] = useState<{
    _id: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    resourceType: string;
    result: string;
    summary: string;
    createdAt: string;
  } | null>(null);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin', 'erp-activity-logs', isSuperAdmin],
    queryFn: () =>
      isSuperAdmin ? superAdminApi.getAuditLogs() : adminApi.getStateActivityLogs(),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const today = getTodayIso();
    const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7);

    return logs.filter((l) => {
      const isoDay = String(l.createdAt ?? '').slice(0, 10);
      if (dateFilter === 'TODAY' && isoDay !== today) return false;
      if (dateFilter === 'WEEK' && isoDay < weekAgo) return false;
      if (dateFilter === 'MONTH' && !isoDay.startsWith(monthPrefix)) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.resourceType.toLowerCase().includes(q)
      );
    });
  }, [logs, search, dateFilter]);

  const counts = useMemo(
    () => ({
      total: logs.length,
      rescheduled: logs.filter((l) => /RESCHED|INTERVEN|TRANSITION/i.test(l.action)).length,
      cancellations: logs.filter((l) => /CANCEL|REJECT|SUSPEND/i.test(l.action)).length,
      dispatches: logs.filter((l) => /ASSIGN|DISPATCH/i.test(l.action)).length,
    }),
    [logs],
  );

  const exportCsv = () => {
    const rows = [
      ['Timestamp', 'Action', 'Resource', 'Actor', 'Role', 'Result', 'Summary']
        .map(escapeCsvCell)
        .join(','),
      ...filtered.map((l) =>
        [
          l.createdAt,
          l.action,
          l.resourceType,
          l.actorEmail,
          l.actorRole,
          l.result,
          l.summary ?? '',
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pathline-activity-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <History className="h-6 w-6 text-[#1D4ED8]" />
            All Activity &amp; Audit Logs
          </h1>
          <p className="text-xs text-[#667085]">
            Complete traceability of dispatches, status updates, payout settlements, and catalog changes.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#047857] font-bold text-white hover:bg-[#065F46]"
          onClick={exportCsv}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" /> Export to CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
        <div className="rounded-2xl border border-[#BFDBFE] bg-white p-4">
          <p className="font-bold text-[#667085]">TOTAL ACTIVITIES</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#101828]">{counts.total}</p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-white p-4">
          <p className="font-bold text-[#667085]">STAGE / INTERVENTIONS</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#D97706]">
            {counts.rescheduled}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FECACA] bg-white p-4">
          <p className="font-bold text-[#667085]">CANCELLATIONS / BLOCKS</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#DC2626]">
            {counts.cancellations}
          </p>
        </div>
        <div className="rounded-2xl border border-[#BAE6FD] bg-white p-4">
          <p className="font-bold text-[#667085]">PHLEBO DISPATCHES</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#0284C7]">
            {counts.dispatches}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor email, booking code, action, summary..."
            className="h-9 w-full rounded-xl border border-[#E4E7EC] pl-9 pr-3 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {(['TODAY', 'WEEK', 'MONTH', 'ALL'] as const).map((df) => (
            <button
              key={df}
              type="button"
              onClick={() => setDateFilter(df)}
              className={`rounded-full px-3 py-1.5 ${
                dateFilter === df
                  ? 'bg-[#101828] text-white'
                  : 'border border-[#E4E7EC] text-[#475467]'
              }`}
            >
              {df === 'TODAY'
                ? 'Today'
                : df === 'WEEK'
                  ? 'Last 7 Days'
                  : df === 'MONTH'
                    ? 'This Month'
                    : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Timestamp (IST)</th>
              <th className="p-3.5">Action / Event</th>
              <th className="p-3.5">Who Performed</th>
              <th className="p-3.5">Activity Details &amp; Summary</th>
              <th className="p-3.5 text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#667085]">
                  Loading activity trail...
                </td>
              </tr>
            ) : (
              filtered.map((l) => (
                <tr key={l._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-mono text-[11px] text-[#475467]">
                    {formatIstDateTime(l.createdAt)}
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={l.result === 'SUCCESS' ? 'info' : 'error'}>
                      {l.action.replace(/_/g, ' ')}
                    </EnterpriseBadge>
                    <p className="mt-0.5 text-[10px] text-[#667085]">{l.resourceType}</p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{l.actorEmail}</p>
                    <p className="text-[10px] font-semibold text-[#667085]">{l.actorRole}</p>
                  </td>
                  <td className="p-3.5 max-w-md text-[#344054]">{l.summary}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(l)}
                      className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SideDrawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Trail Event Details"
      >
        {selectedLog ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-1.5">
              <p className="font-mono font-bold text-[#1D4ED8]">{selectedLog.action}</p>
              <p className="text-[#475467]">{formatIstDateTime(selectedLog.createdAt)}</p>
              <p className="font-semibold text-[#101828]">
                Actor: {selectedLog.actorEmail} ({selectedLog.actorRole})
              </p>
              <p className="text-[#344054]">Resource: {selectedLog.resourceType}</p>
            </div>
            <div className="rounded-xl border border-[#E4E7EC] p-4">
              <p className="font-bold text-[#101828]">Summary</p>
              <p className="mt-1 text-[#344054]">{selectedLog.summary}</p>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
