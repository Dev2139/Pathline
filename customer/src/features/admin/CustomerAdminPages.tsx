import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as Icons from "lucide-react";
import { DataTable, IconAction, StatusPill } from "./components/DataTable";
import { KpiCard, PageHeader } from "./components/AdminShell";
import { adminApi, type Scope } from "./api";
import { formatInr } from "../../utils/format";

function useDebounced<T>(value: T, ms=300){ const [v,setV]=React.useState(value); React.useEffect(()=>{const t=setTimeout(()=>setV(value),ms); return ()=>clearTimeout(t);},[value,ms]); return v; }
const fmtDateOnly = (v?:string)=> v? new Date(v).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"—";
const fmtDateTime = (v?:string)=> v? new Date(v).toLocaleString("en-IN",{dateStyle:"medium", timeStyle:"short"}):"—";
const num = (v:any)=> Number(v||0);
function Toolbar({children}:{children:React.ReactNode}){ return <div className="bg-white border border-[#E5E7EB] rounded-xl p-3 mb-3 flex flex-wrap items-center gap-2">{children}</div>; }
function Input(props: React.InputHTMLAttributes<HTMLInputElement>){ return <input {...props} className={`h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/40 ${props.className||""}`} />; }
function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>){ return <select {...props} className={`h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/40 ${props.className||""}`} />; }
function Btn({children,variant="primary", ...p}: React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:"primary"|"secondary"|"ghost"|"danger"}) {
  const cls = variant==="primary" ? "bg-[#FDEC00] text-[#111827] hover:bg-[#F5C400] border-[#FDEC00]" : variant==="danger" ? "bg-white text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]" : variant==="ghost" ? "bg-transparent text-[#475467] border-transparent hover:bg-[#F3F4F6]" : "bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F9FAFB]";
  return <button {...p} className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-[13px] font-medium disabled:opacity-50 ${cls} ${p.className||""}`}>{children}</button>;
}
function Drawer({open,title,onClose,children,width="560px"}:{open:boolean;title:string;onClose:()=>void;children:React.ReactNode;width?:string}) {
  if(!open) return null;
  return <div className="fixed inset-0 z-50 flex justify-end"><div className="absolute inset-0 bg-black/30" onClick={onClose}/><div className="relative h-full bg-white border-l border-[#E5E7EB] shadow-xl w-full overflow-y-auto" style={{maxWidth:width}}>
    <div className="sticky top-0 bg-white border-b border-[#E5E7EB] px-4 py-3 flex items-center justify-between"><h3 className="text-[15px] font-semibold text-[#111827]">{title}</h3><button onClick={onClose} className="p-1.5 rounded hover:bg-[#F3F4F6]"><Icons.X size={16}/></button></div>
    <div className="p-4">{children}</div>
  </div></div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}){ return <label className="block"><div className="text-[12px] font-medium text-[#344054] mb-1">{label}</div>{children}</label>; }
function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>){ return <textarea {...props} className={`w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/40 ${props.className||""}`} />; }
function EmptyTiny({text}:{text:string}){ return <div className="text-[13px] text-[#667085] py-6 text-center">{text}</div>; }

export function BookingsPage({scope}:{scope:Scope}) {
  const [search,setSearch]=React.useState(""); const debounced=useDebounced(search); const [status,setStatus]=React.useState("ALL"); const [page,setPage]=React.useState(1);
  const [selected,setSelected]=React.useState<any>(null);
  const q = useQuery({ queryKey:[scope,"bookings",debounced,status,page], queryFn: ()=>adminApi.bookings(scope,{q:debounced,status, page, limit:20}) });
  const raw:any = q.data;
  const rows:any[] = Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw) ? raw : []);
  const total = raw?.total ?? rows.length; const totalPages = raw?.totalPages ?? 1;
  const filtered = rows.filter((r:any)=> status==="ALL" || (r.status||"")===status).filter((r:any)=> {
    const s=debounced.toLowerCase(); if(!s) return true;
    return [r.bookingNumber,r.customerName,r.patientName,r.laboratoryName,r.assignedAgentName,r.city].some(v=>String(v||"").toLowerCase().includes(s));
  });
  return <div>
    <PageHeader title="Bookings" subtitle="Track and manage bookings." />
    <Toolbar>
      <div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search booking, patient, lab..." value={search} onChange={e=>{setSearch(e.target.value); setPage(1);}} className="pl-8 w-[280px]"/></div>
      <Select value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="ALL">All statuses</option>
        {["CONFIRMED","AGENT_ASSIGNMENT_PENDING","AGENT_ASSIGNED","AGENT_EN_ROUTE","SAMPLE_COLLECTED","SAMPLE_IN_TRANSIT","SAMPLE_RECEIVED","PROCESSING","REPORT_PUBLISHED","COMPLETED","CANCELLED","COLLECTION_FAILED"].map(s=><option key={s} value={s}>{s.replace(/_/g," ")}</option>)}
      </Select>
      <div className="ml-auto text-[12px] text-[#667085]">{total} records</div>
    </Toolbar>
    <DataTable rows={filtered} loading={q.isLoading} error={q.isError ? (q.error as Error).message : null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.bookingNumber)}
      columns={[
        {key:"bookingNumber", header:"Booking ID", render:(r:any)=><span className="font-medium text-[#111827]">{r.bookingNumber||"—"}</span>},
        {key:"patientName", header:"Patient", render:(r:any)=>r.patientName||r.customerName||"—"},
        {key:"testsSummary", header:"Test / Package", render:(r:any)=> Array.isArray(r.testsSummary)? r.testsSummary.slice(0,2).join(", ") : (r.testsSummary||"—")},
        {key:"appointmentDate", header:"Date", render:(r:any)=>fmtDateOnly(r.appointmentDate)},
        {key:"laboratoryName", header:"Laboratory", render:(r:any)=>r.laboratoryName||"—"},
        {key:"assignedAgentName", header:"Agent", render:(r:any)=>r.assignedAgentName||<span className="text-[#98A2B3]">Unassigned</span>},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"paymentStatus", header:"Payment", render:(r:any)=><StatusPill value={r.paymentStatus||"PENDING"}/>},
        {key:"totalPaise", header:"Amount", align:"right", render:(r:any)=> <span className="tabular-nums">{formatInr(num(r.totalPaise))}</span>},
        {key:"actions", header:"", align:"right", render:(r:any)=><IconAction title="View" onClick={()=>setSelected(r)}><Icons.Eye size={15}/></IconAction>},
      ]}
      page={page} totalPages={totalPages} onPageChange={setPage} total={total} empty="No bookings found." />
    <Drawer open={!!selected} title={`Booking ${selected?.bookingNumber||""}`} onClose={()=>setSelected(null)}>
      {selected && <div className="space-y-4 text-[13px]">
        <div className="grid grid-cols-2 gap-3">
          {[["Patient", selected.patientName||selected.customerName],["Phone", selected.customerPhoneMasked||"—"],["Laboratory", selected.laboratoryName],["Agent", selected.assignedAgentName||"Unassigned"],["Date", fmtDateOnly(selected.appointmentDate)],["Slot", selected.appointmentSlot||"—"],["Status", selected.status],["Payment", selected.paymentStatus||"—"],["Amount", formatInr(num(selected.totalPaise))],["Address", selected.addressSummary||"—"]].map(([l,v])=>(
            <div key={String(l)} className="min-w-0"><div className="text-[11px] text-[#667085]">{l}</div><div className="text-[#111827] font-medium break-words">{String(v||"—")}</div></div>
          ))}
        </div>
        <div><div className="text-[11px] text-[#667085] mb-1">Tests</div><div className="text-[#111827]">{Array.isArray(selected.testsSummary)?selected.testsSummary.join(", "): (selected.testsSummary||"—")}</div></div>
      </div>}
    </Drawer>
  </div>;
}

export function LabsPage({scope, detailId, onNavigate}:{scope:Scope; detailId?:string; onNavigate:(k:string)=>void}) {
  const q = useQuery({ queryKey:[scope,"labs"], queryFn: ()=>adminApi.labs(scope) });
  const [search,setSearch]=React.useState(""); const [status,setStatus]=React.useState("ALL");
  const [selected,setSelected]=React.useState<any>(null);
  const rows:any[] = (Array.isArray(q.data)?q.data:[]).filter((r:any)=>{
    const s=search.toLowerCase(); const match = !s || [r.name,r.city,r.state,r.branchArea].some(v=>String(v||"").toLowerCase().includes(s));
    const st = r.verificationStatus || (r.isActive? "APPROVED":"SUSPENDED");
    return match && (status==="ALL" || st===status);
  });
  React.useEffect(()=>{ if(detailId && Array.isArray(q.data)){ const f=(q.data as any[]).find(x=>String(x._id)===detailId); if(f) setSelected(f);} },[detailId,q.data]);
  return <div>
    <PageHeader title="Laboratories" subtitle="Manage laboratory partners and approvals." />
    <Toolbar>
      <div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search laboratory or city..." value={search} onChange={e=>setSearch(e.target.value)} className="pl-8 w-[280px]"/></div>
      <Select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All statuses</option>{["APPROVED","PENDING","REJECTED","SUSPENDED"].map(s=><option key={s} value={s}>{s}</option>)}</Select>
      <div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div>
    </Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"name", header:"Laboratory", render:(r:any)=><div><div className="font-medium text-[#111827]">{r.name}</div><div className="text-[11px] text-[#667085]">{r.branchArea||""}</div></div>},
        {key:"city", header:"City", render:(r:any)=>r.city||"—"},
        {key:"state", header:"State", render:(r:any)=>r.state||"—"},
        {key:"tests", header:"Tests", align:"right", render:(r:any)=> num(r.testCount || r.testsCount || 0) || "—"},
        {key:"bookings", header:"Bookings", align:"right", render:(r:any)=> num(r.bookingsCount||r.totalBookings||0) || "—"},
        {key:"commission", header:"Commission", align:"right", render:(r:any)=> r.commissionBps ? `${(Number(r.commissionBps)/100).toFixed(2)}%` : "—"},
        {key:"verificationStatus", header:"Status", render:(r:any)=><StatusPill value={r.verificationStatus || (r.isActive?"APPROVED":"SUSPENDED")}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> <div className="flex justify-end"><IconAction title="View" onClick={()=>setSelected(r)}><Icons.Eye size={15}/></IconAction></div>},
      ]} empty="No laboratories found." />
    <Drawer open={!!selected} title={selected?.name||"Laboratory"} onClose={()=>{setSelected(null); if(detailId) onNavigate(scope==="super-admin"?"super-admin/labs":"labs");}}>
      {selected && <LabDetail lab={selected} scope={scope} onDone={()=>{q.refetch();}} />}
    </Drawer>
  </div>;
}

function LabDetail({lab, scope, onDone}:{lab:any; scope:Scope; onDone:()=>void}) {
  const qc = useQueryClient();
  const approve = useMutation({ mutationFn: (decision:string)=>adminApi.approveLab(lab._id, decision), onSuccess:()=>{toast.success("Laboratory updated"); qc.invalidateQueries({queryKey:[scope,"labs"]}); onDone();}, onError:(e:any)=>toast.error(e.message||"Update failed") });
  return <div className="space-y-4 text-[13px]">
    <div className="flex items-center gap-2"><StatusPill value={lab.verificationStatus || (lab.isActive?"APPROVED":"SUSPENDED")}/>{lab.city && <span className="text-[#667085]">{lab.city}{lab.state?`, ${lab.state}`:""}</span>}</div>
    <div className="grid grid-cols-2 gap-3">
      {[["Name",lab.name],["City",lab.city],["State",lab.state],["Area",lab.branchArea],["Rating", lab.rating ?? "N/A"],["Report delivery time", lab.reportTurnaroundHours?`${lab.reportTurnaroundHours} hrs`:"—"],["Accreditations",(lab.accreditations||[]).join(", ")||"—"]].map(([l,v])=>(
        <div key={String(l)}><div className="text-[11px] text-[#667085]">{l}</div><div className="font-medium text-[#111827]">{String(v||"—")}</div></div>
      ))}
    </div>
    {scope==="super-admin" && <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5E7EB]">
      <Btn variant="secondary" onClick={()=>approve.mutate("APPROVED")} disabled={approve.isPending}><Icons.Check size={14}/>Approve</Btn>
      <Btn variant="danger" onClick={()=>approve.mutate("REJECTED")} disabled={approve.isPending}><Icons.X size={14}/>Reject</Btn>
      <Btn variant="ghost" onClick={()=>approve.mutate("SUSPENDED")} disabled={approve.isPending}><Icons.Pause size={14}/>Suspend</Btn>
    </div>}
  </div>;
}

export function AgentsPage({scope}:{scope:Scope}) {
  const q = useQuery({ queryKey:[scope,"agents"], queryFn: ()=>adminApi.agents(scope) });
  const [search,setSearch]=React.useState("");
  const rows:any[] = (Array.isArray(q.data)?q.data:[]).filter((r:any)=>{ const s=search.toLowerCase(); return !s || [r.fullName,r.city,r.state,r.phone].some(v=>String(v||"").toLowerCase().includes(s));});
  return <div>
    <PageHeader title="Collection Agents" subtitle="Manage collection partner availability and performance." />
    <Toolbar><div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search agent or city..." value={search} onChange={e=>setSearch(e.target.value)} className="pl-8 w-[280px]"/></div><div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div></Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"fullName", header:"Agent", render:(r:any)=><div><div className="font-medium text-[#111827]">{r.fullName}</div><div className="text-[11px] text-[#667085]">{r.agentType||"—"}</div></div>},
        {key:"type", header:"Type", render:(r:any)=>(r.agentType||"—").replace(/_/g," ")},
        {key:"city", header:"City", render:(r:any)=>[r.city,r.state].filter(Boolean).join(", ")||"—"},
        {key:"availability", header:"Availability", render:(r:any)=><StatusPill value={r.availability||"OFFLINE"}/>},
        {key:"activeAssignments", header:"Assigned", align:"right", render:(r:any)=>num(r.activeAssignments)},
        {key:"completedCollections", header:"Completed", align:"right", render:(r:any)=>num(r.completedCollections)},
        {key:"approvalStatus", header:"Status", render:(r:any)=><StatusPill value={r.approvalStatus||r.status}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> <span className="text-[11px] text-[#667085]">{r.phone||""}</span>},
      ]} empty="No collection agents found." />
  </div>;
}
export function ApprovalsPage({readOnly}:{readOnly?:boolean}) {
  const qc = useQueryClient();
  const labsQ = useQuery({ queryKey:["sa","labs","approvals"], queryFn: ()=>adminApi.labs("super-admin") });
  const agentsQ = useQuery({ queryKey:["sa","agents","approvals"], queryFn: ()=>adminApi.agents("super-admin") });
  const [tab,setTab]=React.useState<"PENDING"|"APPROVED"|"REJECTED"|"SUSPENDED">("PENDING");
  const [kind,setKind]=React.useState<"LABS"|"AGENTS">("LABS");
  const approveLab = useMutation({ mutationFn: ({id,decision}:{id:string;decision:string})=>adminApi.approveLab(id,decision), onSuccess:()=>{toast.success("Laboratory updated"); qc.invalidateQueries({queryKey:["sa","labs","approvals"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const approveAgent = useMutation({ mutationFn: ({id,decision}:{id:string;decision:string})=>adminApi.approveAgent(id,decision), onSuccess:()=>{toast.success("Collection agent updated"); qc.invalidateQueries({queryKey:["sa","agents","approvals"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const labs = (Array.isArray(labsQ.data)?labsQ.data:[]).map((l:any)=>({ ...l, __kind:"LAB", __status:l.verificationStatus|| (l.isActive?"APPROVED":"PENDING") }));
  const agents = (Array.isArray(agentsQ.data)?agentsQ.data:[]).map((a:any)=>({ ...a, __kind:"AGENT", __status:a.approvalStatus||a.status||"PENDING" }));
  const rows = (kind==="LABS"?labs:agents).filter((r:any)=> tab==="PENDING" ? ["PENDING","SUBMITTED","UNDER_REVIEW"].includes(String(r.__status).toUpperCase()) : String(r.__status).toUpperCase()===tab);
  return <div>
    <PageHeader title="Approvals" subtitle="Review laboratory and collection agent onboarding requests." />
    <Toolbar>
      <div className="flex rounded-lg border border-[#E5E7EB] overflow-hidden">{(["LABS","AGENTS"] as const).map(k=><button key={k} onClick={()=>setKind(k)} className={`px-3 h-9 text-[13px] ${kind===k?"bg-[#111827] text-white":"bg-white text-[#475467]"}`}>{k==="LABS"?"Laboratories":"Collection Agents"}</button>)}</div>
      <div className="flex gap-1 ml-2">{(["PENDING","APPROVED","REJECTED","SUSPENDED"] as const).map(t=><button key={t} onClick={()=>setTab(t)} className={`px-3 h-8 rounded-lg text-[12px] ${tab===t?"bg-[#FFF7CC] text-[#946200] font-medium":"text-[#667085] hover:bg-[#F9FAFB]"}`}>{t[0]+t.slice(1).toLowerCase()}</button>)}</div>
      <div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div>
    </Toolbar>
    <DataTable rows={rows} loading={labsQ.isLoading||agentsQ.isLoading} error={(labsQ.isError||agentsQ.isError)? "Could not load approvals.":null} onRetry={()=>{labsQ.refetch();agentsQ.refetch();}} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"name", header:"Applicant", render:(r:any)=><div><div className="font-medium text-[#111827]">{r.name||r.fullName}</div><div className="text-[11px] text-[#667085]">{kind==="LABS"?"Laboratory":"Collection Agent"}</div></div>},
        {key:"type", header:"Type", render:()=> kind==="LABS"?"Laboratory":"Collection Agent"},
        {key:"location", header:"Location", render:(r:any)=>[r.city,r.state].filter(Boolean).join(", ")||"—"},
        {key:"createdAt", header:"Applied On", render:(r:any)=>fmtDateOnly(r.createdAt)},
        {key:"docs", header:"Documents", render:(r:any)=> kind==="LABS" ? (r.accreditations?.length? `${r.accreditations.length} accreditation(s)`:"—") : (r.qualification||"—")},
        {key:"__status", header:"Status", render:(r:any)=><StatusPill value={r.__status}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> !readOnly && tab==="PENDING" ? <div className="flex justify-end gap-1">
          <IconAction title="Approve" tone="success" onClick={()=> kind==="LABS"? approveLab.mutate({id:r._id,decision:"APPROVED"}): approveAgent.mutate({id:r._id,decision:"APPROVED"})}><Icons.Check size={15}/></IconAction>
          <IconAction title="Reject" tone="danger" onClick={()=> { if(confirm("Reject this application?")) kind==="LABS"? approveLab.mutate({id:r._id,decision:"REJECTED"}): approveAgent.mutate({id:r._id,decision:"REJECTED"}); }}><Icons.X size={15}/></IconAction>
        </div> : <span className="text-[11px] text-[#98A2B3]">—</span>},
      ]} empty={`No ${tab.toLowerCase()} ${kind.toLowerCase()} approvals.`} />
  </div>;
}

export function LocationsPage({readOnly}:{readOnly?:boolean}) {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["sa","states"], queryFn: ()=>adminApi.locations() });
  const [search,setSearch]=React.useState("");
  const mut = useMutation({ mutationFn:(payload:any)=>adminApi.upsertState(payload), onSuccess:()=>{toast.success("Location saved"); qc.invalidateQueries({queryKey:["sa","states"]});}, onError:(e:any)=>toast.error(e.message||"Save failed") });
  const rows:any[] = (Array.isArray(q.data)?q.data:[]).filter((r:any)=>{ const s=search.toLowerCase(); return !s || [r.name,r.code].some(v=>String(v||"").toLowerCase().includes(s)); });
  const toggle = (r:any)=> { if(readOnly) return; const next = r.operationalStatus==="ACTIVE"?"PAUSED":"ACTIVE"; adminApi.updateState(r.code||r.name, { operationalStatus: next }).then(()=>{toast.success(`State ${next.toLowerCase()}`); qc.invalidateQueries({queryKey:["sa","states"]});}).catch((e:any)=>toast.error(e.message||"Failed")); };
  return <div>
    <PageHeader title="Service Locations" subtitle="Manage states and service coverage." action={!readOnly ? <Btn onClick={()=>{
      const name = prompt("State name (e.g. Gujarat)"); if(!name) return; const code = prompt("State code (e.g. GJ)") || name.slice(0,2).toUpperCase(); mut.mutate({name, code:code.toUpperCase(), operationalStatus:"ACTIVE"});
    }}><Icons.Plus size={14}/>Add state</Btn>:undefined} />
    <Toolbar><div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search state..." value={search} onChange={e=>setSearch(e.target.value)} className="pl-8 w-[260px]"/></div></Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.code||r.name)}
      columns={[
        {key:"name", header:"State", render:(r:any)=><div className="font-medium text-[#111827]">{r.name}</div>},
        {key:"code", header:"Code", render:(r:any)=>r.code||"—"},
        {key:"activeCities", header:"Cities", align:"right", render:(r:any)=>num(r.activeCities)},
        {key:"activeLabs", header:"Labs", align:"right", render:(r:any)=>num(r.activeLabs)},
        {key:"activeAgents", header:"Agents", align:"right", render:(r:any)=>num(r.activeAgents)},
        {key:"totalBookings", header:"Bookings", align:"right", render:(r:any)=>num(r.totalBookings)},
        {key:"operationalStatus", header:"Status", render:(r:any)=><StatusPill value={r.operationalStatus||"ACTIVE"}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> !readOnly ? <IconAction title={r.operationalStatus==="ACTIVE"?"Pause":"Activate"} onClick={()=>toggle(r)}>{r.operationalStatus==="ACTIVE"?<Icons.Pause size={15}/>:<Icons.Play size={15}/>}</IconAction> : <span/>},
      ]} empty="No service locations found." />
  </div>;
}

export function ComplaintsPage() {
  const qc=useQueryClient();
  const [status,setStatus]=React.useState("ALL");
  const q = useQuery({ queryKey:["sa","grievances",status], queryFn: ()=>adminApi.grievances({status: status==="ALL"?undefined:status}) });
  const rows:any[] = Array.isArray((q.data as any)?.tickets) ? (q.data as any).tickets : (Array.isArray(q.data)?q.data:[]);
  const [selected,setSelected]=React.useState<any>(null);
  const mut = useMutation({ mutationFn: ({id,payload}:{id:string;payload:any})=>adminApi.updateGrievance(id,payload), onSuccess:()=>{toast.success("Complaint updated"); setSelected(null); qc.invalidateQueries({queryKey:["sa","grievances"]});}, onError:(e:any)=>toast.error(e.message||"Update failed") });
  return <div>
    <PageHeader title="Complaints" subtitle="Review and resolve customer complaints." />
    <Toolbar>
      <Select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All statuses</option>{["OPEN","IN_PROGRESS","RESOLVED"].map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</Select>
      <div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div>
    </Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.ticketNumber)}
      columns={[
        {key:"ticketNumber", header:"Ticket", render:(r:any)=><span className="font-medium">{r.ticketNumber||String(r._id||"").slice(-6)}</span>},
        {key:"customerName", header:"Patient", render:(r:any)=>r.customerName||"—"},
        {key:"bookingNumber", header:"Booking", render:(r:any)=>r.bookingNumber||"—"},
        {key:"category", header:"Category", render:(r:any)=>r.category||"—"},
        {key:"createdAt", header:"Date", render:(r:any)=>fmtDateOnly(r.createdAt)},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"assignedTo", header:"Assigned To", render:(r:any)=>r.assignedTo||"—"},
        {key:"actions", header:"", align:"right", render:(r:any)=><IconAction title="View / Update" onClick={()=>setSelected(r)}><Icons.Eye size={15}/></IconAction>},
      ]} empty="No complaints found." />
    <Drawer open={!!selected} title={`Complaint ${selected?.ticketNumber||""}`} onClose={()=>setSelected(null)}>
      {selected && <div className="space-y-4 text-[13px]">
        <div className="grid grid-cols-2 gap-3">{[["Patient",selected.customerName],["Booking",selected.bookingNumber],["Category",selected.category],["Priority",selected.priority],["Status",selected.status]].map(([l,v])=><div key={String(l)}><div className="text-[11px] text-[#667085]">{l}</div><div className="font-medium text-[#111827]">{String(v||"—")}</div></div>)}</div>
        <div><div className="text-[11px] text-[#667085] mb-1">Description</div><div className="text-[#111827]">{selected.description||selected.message||"—"}</div></div>
        <div className="flex gap-2 pt-2 border-t border-[#E5E7EB]">
          <Btn variant="secondary" onClick={()=>mut.mutate({id:selected._id,payload:{status:"IN_PROGRESS"}})} disabled={mut.isPending}>Mark in progress</Btn>
          <Btn onClick={()=>mut.mutate({id:selected._id,payload:{status:"RESOLVED"}})} disabled={mut.isPending}><Icons.Check size={14}/>Resolve</Btn>
        </div>
      </div>}
    </Drawer>
  </div>;
}

export function ReportsPage() {
  const q = useQuery({ queryKey:["admin","reports"], queryFn: ()=>adminApi.reports() });
  const [status,setStatus]=React.useState("ALL"); const [search,setSearch]=React.useState("");
  const rows:any[] = (Array.isArray(q.data)?q.data:[]).filter((r:any)=>{ const s=search.toLowerCase(); const match=!s||[r.reportNumber,r.bookingNumber,r.patientReference,r.laboratoryName,r.testName].some(v=>String(v||"").toLowerCase().includes(s)); const st=String(r.status||"").toUpperCase(); const tabOk = status==="ALL" || st===status || (status==="PENDING" && ["AWAITING_SAMPLE","PROCESSING"].includes(st)) || (status==="OVERDUE" && st==="DELAYED"); return match && tabOk; });
  return <div>
    <PageHeader title="Reports" subtitle="Track report status and publishing." />
    <Toolbar>
      <div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search report, booking, patient..." value={search} onChange={e=>setSearch(e.target.value)} className="pl-8 w-[280px]"/></div>
      <Select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All</option><option value="PENDING">Pending</option><option value="AWAITING_CLINICAL_REVIEW">Under Review</option><option value="PUBLISHED">Published</option><option value="OVERDUE">Overdue</option></Select>
      <div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div>
    </Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.reportNumber)}
      columns={[
        {key:"reportNumber", header:"Report ID", render:(r:any)=><span className="font-medium">{r.reportNumber||"—"}</span>},
        {key:"bookingNumber", header:"Booking", render:(r:any)=>r.bookingNumber||"—"},
        {key:"patientReference", header:"Patient", render:(r:any)=>r.patientReference||"—"},
        {key:"testName", header:"Test", render:(r:any)=>r.testName||"—"},
        {key:"laboratoryName", header:"Laboratory", render:(r:any)=>r.laboratoryName||"—"},
        {key:"createdAt", header:"Date", render:(r:any)=>fmtDateOnly(r.createdAt)},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
      ]} empty="No reports found." />
  </div>;
}

export function PaymentsPage() {
  const q = useQuery({ queryKey:["sa","reconciliation"], queryFn: ()=>adminApi.transactions() });
  const rows:any[] = Array.isArray((q.data as any)?.transactions) ? (q.data as any).transactions : [];
  const s = (q.data as any)?.summary || {};
  return <div>
    <PageHeader title="Revenue & Payments" subtitle="Track collected payments and platform earnings." />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      <KpiCard label="Collected" value={formatInr(num(s.paidPaymentsPaise||s.collectedPaymentsPaise))} />
      <KpiCard label="Platform Earnings" value={formatInr(num(s.netPlatformRevenuePaise||s.platformCommissionPaise))} />
      <KpiCard label="Refunds" value={formatInr(num(s.refundsPaise))} />
      <KpiCard label="Pending" value={formatInr(num(s.pendingPaymentsPaise))} />
    </div>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.transactionNumber)}
      columns={[
        {key:"transactionNumber", header:"Transaction ID", render:(r:any)=><span className="font-medium">{r.transactionNumber||String(r._id||"").slice(-8)}</span>},
        {key:"bookingNumber", header:"Booking", render:(r:any)=>r.bookingNumber||"—"},
        {key:"createdAt", header:"Date", render:(r:any)=>fmtDateOnly(r.createdAt)},
        {key:"method", header:"Method", render:(r:any)=>r.method||r.paymentMethod||"—"},
        {key:"amountPaise", header:"Amount", align:"right", render:(r:any)=><span className="tabular-nums">{formatInr(num(r.amountPaise||r.totalPaise))}</span>},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status||r.paymentStatus}/>},
      ]} empty="No transactions found." />
  </div>;
}

export function SettlementsPage({readOnly}:{readOnly?:boolean}) {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["sa","settlements"], queryFn: ()=>adminApi.settlements() });
  const approve = useMutation({ mutationFn:(id:string)=>adminApi.approveSettlement(id), onSuccess:()=>{toast.success("Settlement approved"); qc.invalidateQueries({queryKey:["sa","settlements"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const markPaid = useMutation({ mutationFn:({id,ref}:{id:string;ref:string})=>adminApi.markSettlementPaid(id,ref), onSuccess:()=>{toast.success("Settlement marked paid"); qc.invalidateQueries({queryKey:["sa","settlements"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div>
    <PageHeader title="Settlements & Refunds" subtitle="Manage laboratory payouts and settlement status." />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"settlementRef", header:"Settlement", render:(r:any)=><span className="font-medium">{r.settlementRef||String(r._id||"").slice(-8)}</span>},
        {key:"laboratoryName", header:"Laboratory", render:(r:any)=>r.laboratoryName||"—"},
        {key:"periodLabel", header:"Period", render:(r:any)=>r.periodLabel||"—"},
        {key:"grossPaise", header:"Gross", align:"right", render:(r:any)=><span className="tabular-nums">{formatInr(num(r.grossPaise))}</span>},
        {key:"commissionPaise", header:"Commission", align:"right", render:(r:any)=><span className="tabular-nums">{formatInr(num(r.commissionPaise))}</span>},
        {key:"netPayablePaise", header:"Net Payable", align:"right", render:(r:any)=><span className="tabular-nums font-medium">{formatInr(num(r.netPayablePaise))}</span>},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> !readOnly ? <div className="flex justify-end gap-1">
          {r.status!=="APPROVED" && r.status!=="PAID" && <IconAction title="Approve" tone="success" onClick={()=>approve.mutate(r._id)}><Icons.Check size={15}/></IconAction>}
          {r.status!=="PAID" && <IconAction title="Mark paid" onClick={()=>{const ref=prompt("Payout reference"); if(ref) markPaid.mutate({id:r._id,ref});}}><Icons.IndianRupee size={15}/></IconAction>}
        </div> : <span/>},
      ]} empty="No settlements found." />
  </div>;
}

export function ActivityLogsPage({scope}:{scope:Scope}) {
  const q = useQuery({ queryKey:[scope,"audit"], queryFn: ()=>adminApi.auditLogs(), enabled: scope==="super-admin" });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  if (scope!=="super-admin") return <div><PageHeader title="Activity Logs" subtitle="Activity logs are available for authorized administrators." /><div className="bg-white border border-[#E5E7EB] rounded-xl p-5 text-[13px] text-[#667085]">No activity log access for this role.</div></div>;
  return <div>
    <PageHeader title="Activity Logs" subtitle="Track important administrative actions." />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"createdAt", header:"Time", render:(r:any)=>fmtDateTime(r.createdAt)},
        {key:"actorEmail", header:"Actor", render:(r:any)=><div><div className="font-medium text-[#111827]">{r.actorEmail||"—"}</div><div className="text-[11px] text-[#667085]">{r.actorRole||""}</div></div>},
        {key:"action", header:"Action", render:(r:any)=>String(r.action||"").replace(/_/g," ")},
        {key:"resourceType", header:"Resource", render:(r:any)=>r.resourceType||"—"},
        {key:"summary", header:"Summary", render:(r:any)=><span className="text-[#475467]">{r.summary||"—"}</span>},
        {key:"result", header:"Result", render:(r:any)=><StatusPill value={r.result}/>},
      ]} empty="No activity logs found." />
  </div>;
}

export function PatientsPage() {
  const [search,setSearch]=React.useState("");
  // fallback: derive from bookings if customer list endpoint not present
  const q = useQuery({ queryKey:["sa","patients-fallback",search], queryFn: async()=> {
    try { return await adminApi.patients({q:search}); } catch { const b:any = await adminApi.bookings("super-admin",{q:search,limit:50,page:1}); const items = Array.isArray(b?.items)?b.items:(Array.isArray(b)?b:[]); const map = new Map(); for(const it of items){ const key=it.customerPhoneMasked||it.patientName||it._id; if(!map.has(key)) map.set(key,{_id:key, name:it.patientName||it.customerName, phone:it.customerPhoneMasked, city:it.city, bookings:0,lastBooking:it.appointmentDate}); map.get(key).bookings++; } return Array.from(map.values()); }
  }});
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div>
    <PageHeader title="Patients" subtitle="View registered patients and booking history." />
    <Toolbar><div className="relative"><Icons.Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/><Input placeholder="Search patient..." value={search} onChange={e=>setSearch(e.target.value)} className="pl-8 w-[280px]"/></div></Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.phone||r.name)}
      columns={[
        {key:"name", header:"Name", render:(r:any)=><span className="font-medium">{r.fullName||r.name||"—"}</span>},
        {key:"phone", header:"Contact", render:(r:any)=>r.phone||r.customerPhoneMasked||"—"},
        {key:"city", header:"City", render:(r:any)=>r.city||"—"},
        {key:"bookings", header:"Bookings", align:"right", render:(r:any)=>num(r.bookingsCount||r.bookings)},
        {key:"lastBooking", header:"Last Booking", render:(r:any)=>fmtDateOnly(r.lastBooking||r.updatedAt)},
      ]} empty="No patients found." />
  </div>;
}

export function CataloguePage() {
  const qc=useQueryClient();
  const tests = useQuery({ queryKey:["admin","tests"], queryFn: ()=>adminApi.tests() });
  const pkgs = useQuery({ queryKey:["admin","packages"], queryFn: ()=>adminApi.packages() });
  const [tab,setTab]=React.useState<"TESTS"|"PACKAGES">("TESTS");
  const publish = useMutation({ mutationFn:(id:string)=>adminApi.publishPackage(id), onSuccess:()=>{toast.success("Package published"); qc.invalidateQueries({queryKey:["admin","packages"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = tab==="TESTS" ? (Array.isArray(tests.data)?tests.data:[]) : (Array.isArray(pkgs.data)?pkgs.data:[]);
  const q = tab==="TESTS"?tests:pkgs;
  return <div>
    <PageHeader title="Tests & Packages" subtitle="Manage catalogue visibility and pricing." />
    <Toolbar><div className="flex rounded-lg border border-[#E5E7EB] overflow-hidden">{(["TESTS","PACKAGES"] as const).map(k=><button key={k} onClick={()=>setTab(k)} className={`px-3 h-9 text-[13px] ${tab===k?"bg-[#111827] text-white":"bg-white text-[#475467]"}`}>{k[0]+k.slice(1).toLowerCase()}</button>)}</div><div className="ml-auto text-[12px] text-[#667085]">{rows.length} records</div></Toolbar>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.slug)}
      columns={tab==="TESTS" ? [
        {key:"name", header:"Test", render:(r:any)=><div><div className="font-medium">{r.name}</div><div className="text-[11px] text-[#667085]">{r.code||""}</div></div>},
        {key:"categorySlug", header:"Category", render:(r:any)=>r.categorySlug||"—"},
        {key:"sampleType", header:"Sample", render:(r:any)=>r.sampleType||"—"},
        {key:"pricePaise", header:"Price", align:"right", render:(r:any)=>formatInr(num(r.pricePaise))},
        {key:"isActive", header:"Status", render:(r:any)=><StatusPill value={r.isActive===false?"SUSPENDED":"ACTIVE"}/>},
      ] : [
        {key:"name", header:"Package", render:(r:any)=><div className="font-medium">{r.name}</div>},
        {key:"testCount", header:"Tests", align:"right", render:(r:any)=>num(r.testCount || r.includedTestNames?.length)},
        {key:"pricePaise", header:"Price", align:"right", render:(r:any)=>formatInr(num(r.pricePaise))},
        {key:"publicationStatus", header:"Status", render:(r:any)=><StatusPill value={r.publicationStatus|| (r.isActive?"ACTIVE":"DRAFT")}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> r.publicationStatus!=="PUBLISHED" ? <IconAction title="Publish" tone="success" onClick={()=>publish.mutate(r._id)}><Icons.Check size={15}/></IconAction> : <span/>},
      ]} empty="No catalogue items found." />
  </div>;
}
export function AdminsPage() {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["sa","admins"], queryFn: ()=>adminApi.admins() });
  const [open,setOpen]=React.useState(false);
  const [form,setForm]=React.useState({fullName:"",email:"",phone:"",role:"STATE_ADMIN",assignedStates:""});
  const create = useMutation({ mutationFn:()=>adminApi.createAdmin({...form, portalScope:"admin", scopeType:"REGIONAL", assignedStates: form.assignedStates.split(",").map(s=>s.trim()).filter(Boolean), sendInvite:true}), onSuccess:()=>{toast.success("Admin invited"); setOpen(false); setForm({fullName:"",email:"",phone:"",role:"STATE_ADMIN",assignedStates:""}); qc.invalidateQueries({queryKey:["sa","admins"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const toggle = useMutation({ mutationFn:({id,status}:{id:string;status:string})=>adminApi.updateAdminStatus(id,status), onSuccess:()=>{toast.success("Admin updated"); qc.invalidateQueries({queryKey:["sa","admins"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div>
    <PageHeader title="Administrators" subtitle="Manage admin users and access." action={<Btn onClick={()=>setOpen(true)}><Icons.Plus size={14}/>Add admin</Btn>} />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id)}
      columns={[
        {key:"fullName", header:"Name", render:(r:any)=><div><div className="font-medium">{r.fullName}</div><div className="text-[11px] text-[#667085]">{r.email}</div></div>},
        {key:"email", header:"Email", render:(r:any)=>r.email||"—"},
        {key:"role", header:"Role", render:(r:any)=>String(r.role||"").replace(/_/g," ")},
        {key:"assignedStates", header:"Assigned Region", render:(r:any)=>Array.isArray(r.assignedStates)&&r.assignedStates.length?r.assignedStates.join(", "): (r.scopeType==="GLOBAL"?"All":"—")},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> <div className="flex justify-end gap-1">
          <IconAction title={r.status==="ACTIVE"?"Suspend":"Activate"} onClick={()=>toggle.mutate({id:r._id,status:r.status==="ACTIVE"?"SUSPENDED":"ACTIVE"})}>{r.status==="ACTIVE"?<Icons.Pause size={15}/>:<Icons.Play size={15}/>}</IconAction>
          <IconAction title="Resend invitation" onClick={()=>adminApi.resendInvite({email:r.email,fullName:r.fullName,role:r.role,portalScope:r.portalScope||"admin",assignedStates:r.assignedStates||[]}).then(()=>toast.success("Invitation sent")).catch((e:any)=>toast.error(e.message||"Failed"))}><Icons.Mail size={15}/></IconAction>
        </div>},
      ]} empty="No administrators found." />
    <Drawer open={open} title="Add administrator" onClose={()=>setOpen(false)}>
      <div className="space-y-3">
        <Field label="Full name"><Input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} className="w-full"/></Field>
        <Field label="Email"><Input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="w-full"/></Field>
        <Field label="Phone (optional)"><Input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="w-full"/></Field>
        <Field label="Assigned states (comma separated)"><Input value={form.assignedStates} onChange={e=>setForm({...form,assignedStates:e.target.value})} placeholder="Gujarat, Maharashtra" className="w-full"/></Field>
        <div className="flex gap-2 pt-2"><Btn onClick={()=>create.mutate()} disabled={create.isPending || !form.fullName || !form.email}>{create.isPending?"Saving...":"Send invitation"}</Btn><Btn variant="secondary" onClick={()=>setOpen(false)}>Cancel</Btn></div>
        <p className="text-[11px] text-[#667085]">An invitation will be issued. The admin sets their password from the invite flow.</p>
      </div>
    </Drawer>
  </div>;
}

export function CouponsPage() {
  const q = useQuery({ queryKey:["sa","coupons"], queryFn: ()=>adminApi.coupons() });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div><PageHeader title="Offers & Coupons" subtitle="Manage discount codes." />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.code)}
      columns={[
        {key:"code", header:"Code", render:(r:any)=><span className="font-medium">{r.code}</span>},
        {key:"discountType", header:"Type", render:(r:any)=>r.discountType||"—"},
        {key:"value", header:"Value", align:"right", render:(r:any)=>String(r.value ?? "—")},
        {key:"usageCount", header:"Uses", align:"right", render:(r:any)=>num(r.usageCount)},
        {key:"isActive", header:"Status", render:(r:any)=><StatusPill value={r.isActive?"ACTIVE":"DISABLED"}/>},
      ]} empty="No coupons found."/>
  </div>;
}

export function RolesPage() {
  const q = useQuery({ queryKey:["sa","roles"], queryFn: ()=>adminApi.roles() });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div><PageHeader title="Roles & Permissions" subtitle="Review role definitions and permission coverage." />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r._id||r.code)}
      columns={[
        {key:"name", header:"Role", render:(r:any)=><div><div className="font-medium">{r.name}</div><div className="text-[11px] text-[#667085]">{r.code}</div></div>},
        {key:"portal", header:"Portal", render:(r:any)=>r.portal||"—"},
        {key:"permissions", header:"Permissions", render:(r:any)=> <span className="text-[12px] text-[#667085]">{Array.isArray(r.permissions)? `${r.permissions.length} permissions` : "—"}</span>},
      ]} empty="No roles found."/>
  </div>;
}

export function SettingsPage() {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["sa","settings"], queryFn: ()=>adminApi.settings() });
  const [draft,setDraft]=React.useState<Record<string,string>>({});
  const mut = useMutation({ mutationFn: ()=>adminApi.updateSettings(Object.entries(draft).map(([key,value])=>({key,value}))), onSuccess:()=>{toast.success("Settings saved"); setDraft({}); qc.invalidateQueries({queryKey:["sa","settings"]});}, onError:(e:any)=>toast.error(e.message||"Save failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div>
    <PageHeader title="Platform Settings" subtitle="Manage operational settings." action={<Btn onClick={()=>mut.mutate()} disabled={mut.isPending || Object.keys(draft).length===0}>{mut.isPending?"Saving...":"Save changes"}</Btn>} />
    <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      <table className="min-w-full text-[13px]"><thead className="bg-[#F9FAFB] text-[#475467]"><tr><th className="px-3 py-2.5 text-left font-semibold border-b border-[#E5E7EB]">Setting</th><th className="px-3 py-2.5 text-left font-semibold border-b border-[#E5E7EB]">Value</th><th className="px-3 py-2.5 text-left font-semibold border-b border-[#E5E7EB]">Description</th></tr></thead>
        <tbody>{q.isLoading ? <tr><td className="px-3 py-6 text-[#667085]" colSpan={3}>Loading...</td></tr> : rows.map((r:any)=>(
          <tr key={r.key} className="border-b border-[#F1F5F9]">
            <td className="px-3 py-2.5 font-medium text-[#111827]">{r.key}</td>
            <td className="px-3 py-2.5"><Input value={draft[r.key] ?? r.value ?? ""} onChange={e=>setDraft(d=>({...d,[r.key]:e.target.value}))} className="w-full max-w-[320px]"/></td>
            <td className="px-3 py-2.5 text-[#667085]">{r.description||r.category||"—"}</td>
          </tr>
        ))}{!q.isLoading && rows.length===0 && <tr><td className="px-3 py-8 text-center text-[#667085]" colSpan={3}>No settings found.</td></tr>}</tbody>
      </table>
    </div>
  </div>;
}

export function AnalyticsPage() {
  const q = useQuery({ queryKey:["sa","analytics"], queryFn: ()=>adminApi.analytics({preset:"30d"}) });
  const a:any = q.data || {};
  const series = Array.isArray(a.trend) ? a.trend : (Array.isArray(a.dailyTrend)?a.dailyTrend:[]);
  const max = Math.max(1,...series.map((x:any)=>num(x.bookings||x.count||0)));
  return <div>
    <PageHeader title="Analytics" subtitle="Business performance overview." />
    {q.isLoading ? <div className="h-40 bg-white border border-[#E5E7EB] rounded-xl animate-pulse"/> :
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
        <h3 className="text-[14px] font-semibold text-[#111827] mb-3">Booking trend</h3>
        {series.length===0 ? <div className="text-[13px] text-[#667085] py-8 text-center">No trend data available.</div> :
        <div className="flex items-end gap-2 h-48">{series.slice(-14).map((d:any,i:number)=>{ const v=num(d.bookings||d.count||0); return <div key={i} className="flex-1 flex flex-col items-center gap-1"><div className="w-full bg-[#FFF7CC] rounded-t" style={{height:`${Math.max(4,(v/max)*160)}px`}} title={`${v}`}/><div className="text-[9px] text-[#98A2B3] truncate w-full text-center">{String(d._id||d.date||d.label||"").slice(5)}</div></div>; })}</div>}
      </div>
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
        <h3 className="text-[14px] font-semibold text-[#111827] mb-3">Performance summary</h3>
        <div className="space-y-3 text-[13px]">
          {[["Bookings", num(a.totalBookings ?? a.kpis?.totalBookings)],["Completed", num(a.completedBookings ?? a.kpis?.completedBookings)],["Booking value", formatInr(num(a.grossBookingValuePaise ?? a.kpis?.grossBookingValuePaise))],["Platform earnings", formatInr(num(a.netPlatformRevenuePaise ?? a.kpis?.netPlatformRevenuePaise))],["Average order value", formatInr(num(a.aovPaise ?? a.kpis?.aovPaise))]].map(([l,v])=>(<div key={String(l)} className="flex justify-between py-2 border-b border-[#F1F5F9] last:border-0"><span className="text-[#667085]">{l}</span><span className="font-semibold text-[#111827] tabular-nums">{typeof v==="number"?v.toLocaleString("en-IN"):v}</span></div>))}
        </div>
      </div>
    </div>}
  </div>;
}

export function WebsiteContentPage() {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["cms","pages"], queryFn: ()=>adminApi.cmsList("PAGE_SECTION") });
  const [form,setForm]=React.useState({title:"", slug:"", content:""}); const [open,setOpen]=React.useState(false);
  const save = useMutation({ mutationFn:()=>adminApi.cmsCreate({title:form.title, slug:form.slug||undefined, type:"PAGE_SECTION", content:form.content, contentFormat:"html"}), onSuccess:()=>{toast.success("Content saved as draft"); setOpen(false); setForm({title:"",slug:"",content:""}); qc.invalidateQueries({queryKey:["cms","pages"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div><PageHeader title="Website Content" subtitle="Manage website sections and public content." action={<Btn onClick={()=>setOpen(true)}><Icons.Plus size={14}/>Add content</Btn>} />
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r.id||r._id)}
      columns={[
        {key:"title", header:"Title", render:(r:any)=><span className="font-medium">{r.title}</span>},
        {key:"slug", header:"Slug", render:(r:any)=>r.slug||"—"},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"publishedVersion", header:"Published", align:"right", render:(r:any)=>r.publishedVersion?`v${r.publishedVersion}`:"—"},
        {key:"lastUpdated", header:"Last updated", render:(r:any)=>fmtDateOnly(r.lastUpdated||r.updatedAt)},
      ]} empty="No website content items yet." />
    <Drawer open={open} title="Add website content" onClose={()=>setOpen(false)}>
      <div className="space-y-3">
        <Field label="Title"><Input className="w-full" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field>
        <Field label="Slug (optional)"><Input className="w-full" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})} placeholder="homepage-hero"/></Field>
        <Field label="Content (HTML supported)"><Textarea rows={10} value={form.content} onChange={e=>setForm({...form,content:e.target.value})}/></Field>
        <div className="flex gap-2"><Btn onClick={()=>save.mutate()} disabled={save.isPending||!form.title}>Save draft</Btn><Btn variant="secondary" onClick={()=>setOpen(false)}>Cancel</Btn></div>
      </div>
    </Drawer>
  </div>;
}
export function PoliciesPage() {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["cms","policies"], queryFn: ()=>adminApi.cmsList("POLICY") });
  const [editing,setEditing]=React.useState<any>(null);
  const [form,setForm]=React.useState({title:"", slug:"", metaDescription:"", content:""});
  const create = useMutation({ mutationFn: ()=>adminApi.cmsCreate({title:form.title, slug:form.slug, type:"POLICY", content:form.content, metaDescription:form.metaDescription, contentFormat:"html"}), onSuccess:()=>{toast.success("Policy saved as draft"); setForm({title:"",slug:"",metaDescription:"",content:""}); qc.invalidateQueries({queryKey:["cms","policies"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const update = useMutation({ mutationFn: ()=>adminApi.cmsUpdate(editing.id || editing._id, {title:form.title, slug:form.slug, content:form.content, metaDescription:form.metaDescription, contentFormat:"html"}), onSuccess:()=>{toast.success("Policy draft updated"); setEditing(null); qc.invalidateQueries({queryKey:["cms","policies"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const publish = useMutation({ mutationFn:(id:string)=>adminApi.cmsPublish(id), onSuccess:()=>{toast.success("Policy published"); qc.invalidateQueries({queryKey:["cms","policies"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  const startEdit = (r:any)=>{ setEditing(r); setForm({title:r.title||"", slug:r.slug||"", metaDescription:r.metaDescription||"", content:r.latestVersion?.content||""}); window.scrollTo({top:0,behavior:"smooth"}); };
  return <div>
    <PageHeader title="Legal & Policies" subtitle="Manage public policy pages (draft, publish, versioned)." />
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-3"><h3 className="text-[14px] font-semibold text-[#111827]">{editing?"Edit policy draft":"Create / update policy"}</h3>{editing && <Btn variant="ghost" onClick={()=>{setEditing(null); setForm({title:"",slug:"",metaDescription:"",content:""});}}>Cancel edit</Btn>}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <Field label="Policy title"><Input className="w-full" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Privacy Policy"/></Field>
        <Field label="Slug"><Select className="w-full" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})}><option value="">Select slug</option><option value="privacy-policy">privacy-policy</option><option value="terms-and-conditions">terms-and-conditions</option><option value="refund-policy">refund-policy</option><option value="cancellation-policy">cancellation-policy</option><option value="cookie-policy">cookie-policy</option></Select></Field>
      </div>
      <div className="mb-3"><Field label="Meta description"><Input className="w-full" value={form.metaDescription} onChange={e=>setForm({...form,metaDescription:e.target.value})} placeholder="Short summary for the page"/></Field></div>
      <Field label="Content (HTML supported; sanitized on server)"><Textarea rows={12} value={form.content} onChange={e=>setForm({...form,content:e.target.value})} placeholder="<h2>Section</h2><p>Policy text...</p>"/></Field>
      <div className="flex gap-2 mt-3">
        <Btn onClick={()=>editing?update.mutate():create.mutate()} disabled={(editing?update.isPending:create.isPending) || !form.title || !form.slug}>{(editing?update.isPending:create.isPending)?"Saving...":(editing?"Save draft":"Create draft")}</Btn>
        {!editing && <span className="text-[11px] text-[#667085] self-center">Creates a draft version. Publish from the table below.</span>}
      </div>
    </div>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r.id||r._id)}
      columns={[
        {key:"title", header:"Policy", render:(r:any)=><div><div className="font-medium">{r.title}</div><div className="text-[11px] text-[#667085]">/{r.slug}</div></div>},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"publishedVersion", header:"Published", align:"right", render:(r:any)=>r.publishedVersion?`v${r.publishedVersion}`:"Draft only"},
        {key:"lastUpdated", header:"Last updated", render:(r:any)=>fmtDateOnly(r.lastUpdated||r.updatedAt)},
        {key:"actions", header:"", align:"right", render:(r:any)=> <div className="flex justify-end gap-1">
          <IconAction title="Edit draft" onClick={()=>startEdit(r)}><Icons.Pencil size={15}/></IconAction>
          <IconAction title="Publish" tone="success" onClick={()=>{ if(confirm(`Publish latest draft of "${r.title}"?`)) publish.mutate(r.id||r._id); }}><Icons.Upload size={15}/></IconAction>
        </div>},
      ]} empty="No policies found. Create one above (draft) then publish." />
  </div>;
}

export function AnnouncementsPage() {
  const qc=useQueryClient();
  const q = useQuery({ queryKey:["cms","announcements"], queryFn: ()=>adminApi.cmsAnnouncements() });
  const [form,setForm]=React.useState({title:"", message:"", audience:"PUBLIC", status:"ACTIVE", startsAt:"", endsAt:""});
  const create = useMutation({ mutationFn:()=>adminApi.cmsCreateAnnouncement({ ...form, startsAt: form.startsAt? new Date(form.startsAt).toISOString(): undefined, endsAt: form.endsAt? new Date(form.endsAt).toISOString(): undefined }), onSuccess:()=>{toast.success("Announcement saved"); setForm({title:"",message:"",audience:"PUBLIC",status:"ACTIVE",startsAt:"",endsAt:""}); qc.invalidateQueries({queryKey:["cms","announcements"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const toggle = useMutation({ mutationFn:(r:any)=>adminApi.cmsUpdateAnnouncement(r.id||r._id,{status:r.status==="ACTIVE"?"INACTIVE":"ACTIVE"}), onSuccess:()=>{toast.success("Announcement updated"); qc.invalidateQueries({queryKey:["cms","announcements"]});}, onError:(e:any)=>toast.error(e.message||"Failed") });
  const rows:any[] = Array.isArray(q.data)?q.data:[];
  return <div>
    <PageHeader title="Announcements" subtitle="Manage public and portal announcements." />
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 mb-4">
      <h3 className="text-[14px] font-semibold text-[#111827] mb-3">Create announcement</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Title"><Input className="w-full" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field>
        <Field label="Audience"><Select className="w-full" value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})}><option value="PUBLIC">Public</option><option value="CUSTOMER">Customer</option><option value="ADMIN">Admin</option><option value="LAB">Laboratory</option><option value="AGENT">Collection Agent</option></Select></Field>
        <div className="md:col-span-2"><Field label="Message"><Textarea rows={3} value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/></Field></div>
        <Field label="Starts at (optional)"><Input type="datetime-local" className="w-full" value={form.startsAt} onChange={e=>setForm({...form,startsAt:e.target.value})}/></Field>
        <Field label="Ends at (optional)"><Input type="datetime-local" className="w-full" value={form.endsAt} onChange={e=>setForm({...form,endsAt:e.target.value})}/></Field>
      </div>
      <div className="mt-3"><Btn onClick={()=>create.mutate()} disabled={create.isPending || !form.title || !form.message}>{create.isPending?"Saving...":"Publish announcement"}</Btn></div>
    </div>
    <DataTable rows={rows} loading={q.isLoading} error={q.isError?(q.error as Error).message:null} onRetry={()=>q.refetch()} rowKey={(r:any)=>String(r.id||r._id)}
      columns={[
        {key:"title", header:"Title", render:(r:any)=><div><div className="font-medium">{r.title}</div><div className="text-[11px] text-[#667085] line-clamp-1">{r.message}</div></div>},
        {key:"audience", header:"Audience", render:(r:any)=><StatusPill value={r.audience}/>},
        {key:"startsAt", header:"Starts", render:(r:any)=>fmtDateOnly(r.startsAt)},
        {key:"endsAt", header:"Ends", render:(r:any)=>fmtDateOnly(r.endsAt)},
        {key:"status", header:"Status", render:(r:any)=><StatusPill value={r.status}/>},
        {key:"actions", header:"", align:"right", render:(r:any)=> <IconAction title={r.status==="ACTIVE"?"Disable":"Enable"} onClick={()=>toggle.mutate(r)}>{r.status==="ACTIVE"?<Icons.Pause size={15}/>:<Icons.Play size={15}/>}</IconAction>},
      ]} empty="No announcements yet." />
  </div>;
}
