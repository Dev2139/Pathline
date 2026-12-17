import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as Icons from "lucide-react";
import { AdminShell, KpiCard, PageHeader } from "./components/AdminShell";
import { DataTable, IconAction, StatusPill } from "./components/DataTable";
import { adminApi, type Scope } from "./api";
import { buildAdminNav, buildSuperNav } from "./lib/nav";
import { formatInr } from "../../utils/format";

function useDebounced<T>(value: T, ms=300){ const [v,setV]=React.useState(value); React.useEffect(()=>{const t=setTimeout(()=>setV(value),ms); return ()=>clearTimeout(t);},[value,ms]); return v; }
const fmtDate = (v?:string)=> v? new Date(v).toLocaleString("en-IN",{dateStyle:"medium", timeStyle:"short"}):"—";
const fmtDateOnly = (v?:string)=> v? new Date(v).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"—";
const num = (v:any)=> Number(v||0);

function SectionCard({title,children,action}:{title:string;children:React.ReactNode;action?:React.ReactNode}) {
  return <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 min-w-0"><div className="flex items-center justify-between gap-3 mb-3"><h3 className="text-[14px] font-semibold text-[#111827]">{title}</h3>{action}</div>{children}</div>;
}

function Toolbar({children}:{children:React.ReactNode}){ return <div className="bg-white border border-[#E5E7EB] rounded-xl p-3 mb-3 flex flex-wrap items-center gap-2">{children}</div>; }
function Input(props: React.InputHTMLAttributes<HTMLInputElement>){ return <input {...props} className={`h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FFCC00]/40 ${props.className||""}`} />; }
function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>){ return <select {...props} className={`h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FFCC00]/40 ${props.className||""}`} />; }
function Btn({children,variant="primary", ...p}: React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:"primary"|"secondary"|"ghost"|"danger"}) {
  const cls = variant==="primary" ? "bg-[#FFCC00] text-[#111827] hover:bg-[#F5C400] border-[#FFCC00]" : variant==="danger" ? "bg-white text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]" : variant==="ghost" ? "bg-transparent text-[#475467] border-transparent hover:bg-[#F3F4F6]" : "bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F9FAFB]";
  return <button {...p} className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-[13px] font-medium disabled:opacity-50 ${cls} ${p.className||""}`}>{children}</button>;
}

function useSuperCounts() {
  return useQuery({ queryKey:["sa","nav-counts"], queryFn: async()=>{
    const [dash, grievances] = await Promise.all([adminApi.superDashboardBasic().catch(()=>null), adminApi.grievances({status:"OPEN"}).catch(()=>null)]);
    const sum = (dash as any)?.kpis || {};
    const openComplaints = (grievances as any)?.summary?.openTickets ?? (Array.isArray((grievances as any)?.tickets) ? (grievances as any).tickets.filter((t:any)=>t.status==="OPEN").length : 0);
    return { approvals: num(sum.pendingLabApprovals)+num(sum.pendingAgentApprovals), complaints: num(openComplaints), pendingReports: num(sum.reportsPending), pendingSettlements: num(sum.pendingSettlementsCount) };
  }, staleTime: 30000 });
}

export function CustomerAdminWorkspace({scope, routePath, onLogout, userName, onNavigate, roleLabel}:{scope:Scope; routePath:string; onLogout:()=>void; userName:string; onNavigate:(k:string)=>void; roleLabel:string;}) {
  const clean = routePath.replace(/^\/+/,"").replace(/\/+$/,"");
  const activeKey = scope==="super-admin" ? (clean.startsWith("super-admin/")? clean : clean.startsWith("super/")? mapLegacySuper(clean) : "super-admin/dashboard") : (clean || "dashboard");
  const countsQ = useSuperCounts();
  const nav = scope==="super-admin" ? buildSuperNav(scope==="super-admin" ? countsQ.data : undefined) : buildAdminNav();
  const content = scope==="super-admin" ? <SuperContent activeKey={activeKey} onNavigate={onNavigate}/> : <AdminContent activeKey={activeKey} onNavigate={onNavigate}/>;
  return <AdminShell scope={scope} title={scope==="super-admin"?"Super Admin":"Admin"} nav={nav} activeKey={activeKey} onSelect={(k)=>onNavigate(k)} onLogout={onLogout} userName={userName} roleLabel={roleLabel}
    topRight={scope==="super-admin" ? <Btn onClick={()=>onNavigate("super-admin/bookings")}><Icons.Plus size={14}/>Create booking</Btn> : null}>
    {content}
  </AdminShell>;
}

function mapLegacySuper(clean:string){
  const m:Record<string,string>={"super/dashboard":"super-admin/dashboard","super/control-tower":"super-admin/bookings","super/analytics":"super-admin/analytics","super/states":"super-admin/locations","super/admins":"super-admin/admins","super/approvals":"super-admin/approvals","super/agents":"super-admin/agents","super/reports-quality":"super-admin/reports","super/payouts":"super-admin/payments","super/settings":"super-admin/settings","super/roles":"super-admin/roles","super/audit-logs":"super-admin/activity-logs","super-admin/bi":"super-admin/analytics","super-admin/reconciliation":"super-admin/settlements","super-admin/refunds":"super-admin/settlements","super-admin/grievances":"super-admin/complaints","super/catalog-governance":"super-admin/tests","super-admin/catalog-governance":"super-admin/tests","super-admin/system-health":"super-admin/settings","super-admin/live":"super-admin/dashboard"};
  if (m[clean]) return m[clean];
  if (clean.startsWith("super/states/")) return "super-admin/locations";
  if (clean.startsWith("super-admin/labs/") || clean.startsWith("labs/")) return clean.startsWith("super-admin/")?clean:`super-admin/${clean}`;
  return clean.startsWith("super-admin/")?clean:`super-admin/${clean.replace(/^super\//,"")}`;
}

function SuperContent({activeKey,onNavigate}:{activeKey:string; onNavigate:(k:string)=>void}) {
  if (activeKey === "super-admin/dashboard") return <DashboardPage scope="super-admin" onNavigate={onNavigate}/>;
  if (activeKey === "super-admin/analytics") return <AnalyticsPage/>;
  if (activeKey === "super-admin/bookings") return <BookingsPage scope="super-admin"/>;
  if (activeKey === "super-admin/patients") return <PatientsPage/>;
  if (activeKey === "super-admin/reports") return <ReportsPage/>;
  if (activeKey === "super-admin/complaints") return <ComplaintsPage/>;
  if (activeKey === "super-admin/labs" || activeKey.startsWith("super-admin/labs/")) return <LabsPage scope="super-admin" detailId={activeKey.startsWith("super-admin/labs/")?activeKey.split("/").pop():undefined} onNavigate={onNavigate}/>;
  if (activeKey === "super-admin/agents") return <AgentsPage scope="super-admin"/>;
  if (activeKey === "super-admin/approvals") return <ApprovalsPage/>;
  if (activeKey === "super-admin/locations") return <LocationsPage/>;
  if (activeKey === "super-admin/admins") return <AdminsPage/>;
  if (activeKey === "super-admin/tests") return <CataloguePage/>;
  if (activeKey === "super-admin/offers") return <CouponsPage/>;
  if (activeKey === "super-admin/payments") return <PaymentsPage/>;
  if (activeKey === "super-admin/settlements") return <SettlementsPage/>;
  if (activeKey === "super-admin/website-content") return <WebsiteContentPage/>;
  if (activeKey === "super-admin/policies") return <PoliciesPage/>;
  if (activeKey === "super-admin/announcements") return <AnnouncementsPage/>;
  if (activeKey === "super-admin/roles") return <RolesPage/>;
  if (activeKey === "super-admin/settings") return <SettingsPage/>;
  if (activeKey === "super-admin/activity-logs") return <ActivityLogsPage scope="super-admin"/>;
  // legacy fallbacks
  if (activeKey.startsWith("super-admin/control-tower") || activeKey.startsWith("super-admin/live")) return <DashboardPage scope="super-admin" onNavigate={onNavigate}/>;
  return <DashboardPage scope="super-admin" onNavigate={onNavigate}/>;
}
function AdminContent({activeKey,onNavigate}:{activeKey:string; onNavigate:(k:string)=>void}) {
  const key = activeKey.replace(/^admin\/[^/]+\//, "").replace(/^admin\//,"");
  if (key==="dashboard"||key==="") return <DashboardPage scope="admin" onNavigate={onNavigate}/>;
  if (key==="bookings") return <BookingsPage scope="admin"/>;
  if (key==="patients") return <PatientsPage/>;
  if (key==="reports") return <ReportsPage/>;
  if (key==="complaints") return <ComplaintsPage/>;
  if (key==="labs" || key.startsWith("labs/")) return <LabsPage scope="admin" detailId={key.startsWith("labs/")?key.split("/").pop():undefined} onNavigate={onNavigate}/>;
  if (key==="agents") return <AgentsPage scope="admin"/>;
  if (key==="approvals") return <ApprovalsPage readOnly/>;
  if (key==="locations") return <LocationsPage readOnly/>;
  if (key==="payments") return <PaymentsPage/>;
  if (key==="settlements") return <SettlementsPage readOnly/>;
  if (key==="activity-logs") return <ActivityLogsPage scope="admin"/>;
  if (key==="profile") return <SimpleInfoPage title="My Profile" subtitle="Profile details are managed from your account session." />;
  return <DashboardPage scope="admin" onNavigate={onNavigate}/>;
}

function SimpleInfoPage({title,subtitle}:{title:string;subtitle:string}) {
  return <div><PageHeader title={title} subtitle={subtitle}/><div className="bg-white border border-[#E5E7EB] rounded-xl p-5 text-[13px] text-[#667085]">{subtitle}</div></div>;
}
function DashboardPage({scope,onNavigate}:{scope:Scope; onNavigate:(k:string)=>void}) {
  const q = useQuery({ queryKey:[scope,"dashboard"], queryFn: ()=> scope==="super-admin" ? adminApi.superDashboardBasic() : adminApi.adminDashboard() });
  const k = (q.data as any)?.kpis || (q.data as any) || {};
  const recent = useQuery({ queryKey:[scope,"recent-bookings"], queryFn: ()=> adminApi.bookings(scope,{limit:8, page:1}) });
  const rows = Array.isArray((recent.data as any)?.items) ? (recent.data as any).items : (Array.isArray(recent.data)? recent.data : []).slice(0,8);
  const complaints = useQuery({ queryKey:["sa","complaints","open"], queryFn: ()=>adminApi.grievances({status:"OPEN"}), enabled: scope==="super-admin" });
  const openComplaints = (complaints.data as any)?.summary?.openTickets ?? 0;
  const attention = [
    { label:"Pending approvals", value:num(k.pendingLabApprovals)+num(k.pendingAgentApprovals), to: scope==="super-admin"?"super-admin/approvals":"approvals" },
    { label:"Unassigned / pending bookings", value:num(k.pendingCollections)+num(k.pendingAssignments), to: scope==="super-admin"?"super-admin/bookings":"bookings" },
    { label:"Pending reports", value:num(k.reportsPending)+num(k.pendingReports), to: scope==="super-admin"?"super-admin/reports":"reports" },
    { label:"Pending settlements", value:num(k.pendingSettlementsCount), to: scope==="super-admin"?"super-admin/settlements":"settlements" },
    { label:"Unresolved complaints", value:num(openComplaints), to: scope==="super-admin"?"super-admin/complaints":"complaints" },
  ].filter(i=>i.value>0);
  return <div>
    <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString("en-IN",{weekday:"long", day:"2-digit", month:"long", year:"numeric"})} action={<Btn variant="secondary" onClick={()=>q.refetch()}><Icons.RefreshCw size={14}/>Refresh</Btn>} />
    {q.isLoading ? <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">{Array.from({length:6}).map((_,i)=><div key={i} className="h-24 bg-white border border-[#E5E7EB] rounded-xl animate-pulse"/>)}</div> :
    q.isError ? <div className="bg-white border border-[#FECDCA] rounded-xl p-5 text-[13px] text-[#B42318]">Unable to load dashboard. <button className="underline" onClick={()=>q.refetch()}>Retry</button></div> :
    <>
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard label="Total Bookings" value={num(k.totalBookings).toLocaleString("en-IN")} icon={<Icons.CalendarCheck size={16}/>} />
        <KpiCard label="Booking Value" value={formatInr(num(k.grossBookingValuePaise||k.collectedPaymentsPaise))} icon={<Icons.IndianRupee size={16}/>} />
        <KpiCard label="Platform Earnings" value={formatInr(num(k.netPlatformRevenuePaise))} icon={<Icons.TrendingUp size={16}/>} />
        <KpiCard label="Active Laboratories" value={num(k.activeLabs).toLocaleString("en-IN")} icon={<Icons.Building2 size={16}/>} />
        <KpiCard label="Active Collection Agents" value={num(k.activeAgents).toLocaleString("en-IN")} icon={<Icons.Truck size={16}/>} />
        <KpiCard label="Registered Patients" value={num(k.registeredPatients).toLocaleString("en-IN")} icon={<Icons.Users size={16}/>} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
        <SectionCard title="Needs attention" action={<span className="text-[11px] text-[#667085]">{attention.length? `${attention.length} items`:"All clear"}</span>}>
          {attention.length===0 ? <div className="text-[13px] text-[#667085] py-4">No pending operational items.</div> :
            <div className="divide-y divide-[#F1F5F9]">{attention.map(item=>(
              <button key={item.label} onClick={()=>onNavigate(item.to)} className="w-full flex items-center justify-between py-2.5 text-left hover:bg-[#FAFAFA] px-1 rounded">
                <span className="text-[13px] text-[#344054]">{item.label}</span>
                <span className="inline-flex items-center gap-2"><span className="min-w-[28px] text-center px-2 py-0.5 rounded-full bg-[#FFF7CC] text-[#946200] text-[12px] font-semibold">{item.value}</span><Icons.ChevronRight size={14} className="text-[#98A2B3]"/></span>
              </button>
            ))}</div>}
        </SectionCard>
        <SectionCard title="Recent bookings" action={<button className="text-[12px] text-[#946200] font-medium" onClick={()=>onNavigate(scope==="super-admin"?"super-admin/bookings":"bookings")}>View all</button>}>
          <div className="divide-y divide-[#F1F5F9]">
            {rows.length===0 ? <div className="text-[13px] text-[#667085] py-4">No recent bookings.</div> : rows.slice(0,6).map((b:any)=>(
              <div key={b._id||b.bookingNumber} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0"><div className="text-[13px] font-medium text-[#111827] truncate">{b.bookingNumber||b._id}</div><div className="text-[11px] text-[#667085] truncate">{b.patientName||b.customerName||"—"} · {b.laboratoryName||"—"}</div></div>
                <StatusPill value={b.status}/>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Operations summary">
          <div className="space-y-3 text-[13px]">
            {[["Today's bookings", num(k.todayBookings)],["Pending collections", num(k.pendingCollections)],["Samples in transit", num(k.samplesInTransit)],["Completed bookings", num(k.completedBookings)],["Available collection agents", num(k.availableCollectionPartners)]].map(([label,val])=>(
              <div key={String(label)} className="flex items-center justify-between"><span className="text-[#667085]">{label}</span><span className="font-semibold text-[#111827] tabular-nums">{Number(val).toLocaleString("en-IN")}</span></div>
            ))}
          </div>
        </SectionCard>
      </div>
    </>}
  </div>;
}
