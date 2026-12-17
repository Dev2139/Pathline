import React from "react";

export type Column<T> = { key: string; header: string; align?: "left"|"right"|"center"; className?: string; render?: (row: T) => React.ReactNode; sortable?: boolean; hidden?: boolean };

export function DataTable<T extends Record<string, any>>({
  columns, rows, loading, error, onRetry, rowKey, empty="No records found.", onRowClick, sortKey, sortDir, onSort, page, totalPages, onPageChange, total, footer,
}: {
  columns: Column<T>[]; rows: T[]; loading?: boolean; error?: string | null; onRetry?: () => void; rowKey: (r:T)=>string; empty?: string;
  onRowClick?: (r:T)=>void; sortKey?: string; sortDir?: "asc"|"desc"; onSort?: (key:string)=>void;
  page?: number; totalPages?: number; onPageChange?: (p:number)=>void; total?: number; footer?: React.ReactNode;
}) {
  const visible = columns.filter(c=>!c.hidden);
  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      <div className="overflow-auto">
        <table className="min-w-full text-[13px] text-[#111827]">
          <thead className="bg-[#F9FAFB] text-[#475467]">
            <tr>
              {visible.map(col => (
                <th key={col.key} className={`px-3 py-2.5 font-semibold border-b border-[#E5E7EB] whitespace-nowrap ${col.align==="right"?"text-right":col.align==="center"?"text-center":"text-left"} ${col.sortable?"cursor-pointer select-none":""}`} onClick={()=> col.sortable && onSort?.(col.key)}>
                  <span className="inline-flex items-center gap-1">{col.header}{sortKey===col.key ? (sortDir==="asc"?"▲":"▼") : null}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? Array.from({length:6}).map((_,i)=>(
              <tr key={i} className="animate-pulse">{visible.map(c=><td key={c.key} className="px-3 py-3 border-b border-[#F1F5F9]"><div className="h-3.5 bg-[#EEF2F6] rounded w-3/4"/></td>)}</tr>
            )) : error ? (
              <tr><td colSpan={visible.length} className="px-4 py-10 text-center text-[#B42318]"><div className="font-medium">Could not load data</div><div className="text-xs mt-1 text-[#667085]">{error}</div>{onRetry && <button onClick={onRetry} className="mt-3 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[#111827] text-xs">Retry</button>}</td></tr>
            ) : rows.length===0 ? (
              <tr><td colSpan={visible.length} className="px-4 py-10 text-center text-[#667085]">{empty}</td></tr>
            ) : rows.map(row => (
              <tr key={rowKey(row)} className={`border-b border-[#F1F5F9] hover:bg-[#FAFAFA] ${onRowClick?"cursor-pointer":""}`} onClick={()=>onRowClick?.(row)}>
                {visible.map(col => <td key={col.key} className={`px-3 py-2.5 align-middle ${col.align==="right"?"text-right":col.align==="center"?"text-center":"text-left"} ${col.className||""}`}>{col.render ? col.render(row) : (row[col.key] ?? "—")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(footer || totalPages || typeof total==="number") && (
        <div className="px-3 py-2.5 border-t border-[#E5E7EB] flex items-center justify-between gap-3 text-xs text-[#667085] bg-white">
          <div>{typeof total==="number" ? `${total} records` : ""}{footer}</div>
          {totalPages && totalPages>1 && (
            <div className="flex items-center gap-2">
              <button disabled={(page||1)<=1} onClick={()=>onPageChange?.((page||1)-1)} className="px-2 py-1 rounded border border-[#E5E7EB] disabled:opacity-40">Prev</button>
              <span>Page {page||1} / {totalPages}</span>
              <button disabled={(page||1)>=totalPages} onClick={()=>onPageChange?.((page||1)+1)} className="px-2 py-1 rounded border border-[#E5E7EB] disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function StatusPill({value}:{value?:string}) {
  const v=(value||"").toUpperCase();
  const tone = /(ACTIVE|APPROVED|PAID|PUBLISHED|COMPLETED|RESOLVED|SUCCESS|ONLINE|VERIFIED)/.test(v) ? "bg-[#ECFDF3] text-[#027A48] border-[#ABEFC6]"
    : /(PENDING|UNDER|ASSIGNED|PROCESSING|DRAFT|SCHEDULED|BUSY)/.test(v) ? "bg-[#FFFAEB] text-[#B54708] border-[#FEDF89]"
    : /(REJECTED|CANCELLED|FAILED|SUSPENDED|OVERDUE|DELAYED|EXPIRED|DISABLED|OFFLINE|BREACH)/.test(v) ? "bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]"
    : "bg-[#F2F4F7] text-[#344054] border-[#E4E7EC]";
  const label = (value||"—").replace(/_/g," ").toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${tone}`}>{label}</span>;
}

export function IconAction({title, onClick, children, tone="default"}:{title:string; onClick?:(e:any)=>void; children:React.ReactNode; tone?:"default"|"danger"|"success"}) {
  const colors = tone==="danger"?"hover:bg-[#FEF3F2] text-[#B42318]":tone==="success"?"hover:bg-[#ECFDF3] text-[#027A48]":"hover:bg-[#F2F4F7] text-[#475467]";
  return <button title={title} aria-label={title} onClick={(e)=>{e.stopPropagation(); onClick?.(e);}} className={`inline-flex items-center justify-center w-8 h-8 rounded-md ${colors}`}>{children}</button>;
}
