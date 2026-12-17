import React from "react";
import * as Icons from "lucide-react";
import { NavGroupDef } from "../lib/nav";

export function AdminShell({
  scope, title, nav, activeKey, onSelect, onLogout, userName, roleLabel, children, topRight,
}: {
  scope: "super-admin"|"admin"; title: string; nav: NavGroupDef[]; activeKey: string; onSelect: (k:string)=>void; onLogout: ()=>void;
  userName: string; roleLabel: string; children: React.ReactNode; topRight?: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(() => localStorage.getItem("pl_admin_collapsed")==="1");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  React.useEffect(()=>{ localStorage.setItem("pl_admin_collapsed", collapsed?"1":"0"); },[collapsed]);
  const flat = nav.flatMap(g=>g.items);
  const filtered = query.trim() ? flat.filter(i=>i.label.toLowerCase().includes(query.toLowerCase())) : null;
  const Sidebar = (
    <div className={`h-full bg-[#111827] text-[#E5E7EB] flex flex-col ${collapsed?"w-[68px]":"w-[232px]"} transition-all duration-200`}>
      <div className="h-14 px-3 flex items-center justify-between border-b border-[#1F2937]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#FFCC00] text-[#111827] font-extrabold flex items-center justify-center shrink-0">+</div>
          {!collapsed && <div className="min-w-0"><div className="text-sm font-bold text-white leading-tight truncate">Pathline</div><div className="text-[10px] text-[#9CA3AF] truncate">{title}</div></div>}
        </div>
        <button className="hidden lg:inline-flex p-1.5 rounded hover:bg-[#1F2937] text-[#9CA3AF]" onClick={()=>setCollapsed(v=>!v)} aria-label="Toggle sidebar">
          {collapsed ? <Icons.ChevronRight size={16}/> : <Icons.ChevronLeft size={16}/>}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {nav.map(group => (
          <div key={group.label}>
            {!collapsed && <div className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6B7280]">{group.label}</div>}
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = (Icons as any)[item.icon] || Icons.Circle;
                const active = activeKey === item.key || activeKey.endsWith("/"+item.key) || (item.key.includes("/") && activeKey === item.key);
                return (
                  <button key={item.key} onClick={()=>{ onSelect(item.key); setMobileOpen(false); }} title={item.label}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] ${active ? "bg-[#FFCC00] text-[#111827] font-semibold" : "text-[#D1D5DB] hover:bg-[#1F2937] hover:text-white"}`}>
                    <Icon size={16} className="shrink-0" />
                    {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                    {!collapsed && typeof item.badge==="number" && item.badge>0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${active?"bg-[#111827] text-[#FFCC00]":"bg-[#374151] text-[#F9FAFB]"}`}>{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="p-2 border-t border-[#1F2937]">
        <button onClick={onLogout} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-[#D1D5DB] hover:bg-[#1F2937]">
          <Icons.LogOut size={16}/> {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex">
      <aside className="hidden lg:block sticky top-0 h-screen">{Sidebar}</aside>
      {mobileOpen && <div className="lg:hidden fixed inset-0 z-50 flex"><div className="absolute inset-0 bg-black/40" onClick={()=>setMobileOpen(false)}/><div className="relative h-full">{Sidebar}</div></div>}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-[#E5E7EB] px-3 sm:px-5 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button className="lg:hidden p-2 rounded hover:bg-[#F3F4F6]" onClick={()=>setMobileOpen(true)} aria-label="Open menu"><Icons.Menu size={18}/></button>
            <div className="relative hidden md:block">
              <Icons.Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"/>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search pages..." className="h-9 w-[260px] pl-8 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#FFCC00]/40"/>
              {filtered && (
                <div className="absolute top-full mt-1 w-full bg-white border border-[#E5E7EB] rounded-lg shadow-lg p-1 z-30">
                  {filtered.length? filtered.slice(0,8).map(i=> <button key={i.key} onClick={()=>{onSelect(i.key); setQuery("");}} className="w-full text-left px-2.5 py-2 text-[13px] rounded hover:bg-[#F9FAFB]">{i.label}</button>) : <div className="px-2.5 py-2 text-[12px] text-[#667085]">No match</div>}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {topRight}
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E5E7EB]">
              <div className="w-8 h-8 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[12px] font-semibold text-[#374151]">{(userName||"U").slice(0,1).toUpperCase()}</div>
              <div className="leading-tight"><div className="text-[12px] font-semibold text-[#111827] max-w-[140px] truncate">{userName}</div><div className="text-[10px] text-[#667085]">{roleLabel}</div></div>
            </div>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-5 min-w-0">
          <div className="max-w-[1600px] mx-auto min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function PageHeader({title, subtitle, action}:{title:string; subtitle?:string; action?:React.ReactNode}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
      <div><h1 className="text-[24px] sm:text-[28px] font-bold text-[#111827] tracking-tight">{title}</h1>{subtitle && <p className="text-[13px] text-[#667085] mt-0.5">{subtitle}</p>}</div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function KpiCard({label, value, hint, icon}:{label:string; value:React.ReactNode; hint?:string; icon?:React.ReactNode}) {
  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 min-w-0">
      <div className="flex items-start justify-between gap-2"><div className="text-[12px] font-medium text-[#667085]">{label}</div><div className="text-[#9CA3AF]">{icon}</div></div>
      <div className="mt-2 text-[28px] leading-none font-bold text-[#111827] tabular-nums">{value}</div>
      {hint && <div className="mt-1.5 text-[11px] text-[#667085]">{hint}</div>}
    </div>
  );
}
