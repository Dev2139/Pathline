import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Columns3,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Button } from '@pathline/shared-ui';
import { labApi } from '../services/labApi';
import type { LabNavTab } from '../components/layout/LabShell';
import { formatDurationMinutes, formatLabStatus } from '../utils/labFormatters';

const WORKLIST_TABS = [
  { key: 'my-tasks', label: 'My Tasks' },
  { key: 'incoming', label: 'Incoming Bookings' },
  { key: 'awaiting-samples', label: 'Awaiting Samples' },
  { key: 'processing', label: 'Processing' },
  { key: 'pending-results', label: 'Pending Results' },
  { key: 'awaiting-review', label: 'Awaiting Review' },
  { key: 'awaiting-approval', label: 'Awaiting Approval' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
] as const;

export const LabWorklistPage: React.FC<{ onNavigate: (tab: LabNavTab) => void }> = ({ onNavigate }) => {
  const [tab, setTab] = useState<string>('my-tasks');
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [colsOpen, setColsOpen] = useState(false);
  const [cols, setCols] = useState({
    sample: true,
    dept: true,
    priority: true,
    staff: true,
    sla: true,
  });

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['lab', 'worklist', tab, q, department, priority, page],
    queryFn: () => labApi.getWorklist({ tab, q, department, priority, page, limit: 15 }),
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Live Diagnostic Worklist
          </h1>
          <p className="text-xs text-[#667085]">
            Prioritized by critical flags &amp; SLA deadlines. Workflow transitions enforce validation rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                viewMode === 'table' ? 'bg-[#111827] text-white' : 'text-[#667085]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                viewMode === 'board' ? 'bg-[#111827] text-white' : 'text-[#667085]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Board
            </button>
          </div>
          <Button size="sm" variant="outline" onClick={() => setColsOpen((v) => !v)}>
            <Columns3 className="mr-1.5 h-3.5 w-3.5" />
            Columns
          </Button>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {WORKLIST_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setPage(1);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              tab === t.key
                ? 'bg-[#FFCC00] font-bold text-[#101828]'
                : 'text-[#667085] hover:bg-[#F6F8FA] hover:text-[#101828]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667085]" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search booking #, sample barcode, report #, patient or test..."
            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#FFCC00]"
          />
        </div>
        <select
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
        >
          <option value="ALL">All Departments</option>
          <option value="Haematology">Haematology</option>
          <option value="Biochemistry">Biochemistry</option>
          <option value="Immunology">Immunology</option>
          <option value="Clinical Pathology">Clinical Pathology</option>
          <option value="Microbiology & Serology">Microbiology &amp; Serology</option>
          <option value="Molecular Diagnostics">Molecular Diagnostics</option>
        </select>
        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
        >
          <option value="ALL">All Priorities</option>
          <option value="STAT">STAT (Critical)</option>
          <option value="URGENT">Urgent</option>
          <option value="ROUTINE">Routine</option>
        </select>
      </div>

      {colsOpen ? (
        <div className="flex flex-wrap gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs">
          {(
            [
              ['sample', 'Sample / Report ID'],
              ['dept', 'Department'],
              ['priority', 'Priority'],
              ['staff', 'Assigned Staff'],
              ['sla', 'SLA Countdown'],
            ] as const
          ).map(([k, lbl]) => (
            <label key={k} className="flex items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={cols[k]}
                onChange={() => setCols((c) => ({ ...c, [k]: !c[k] }))}
              />
              {lbl}
            </label>
          ))}
        </div>
      ) : null}

      {isError ? (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#DC2626]">
          Failed to fetch worklist items. Please retry.
        </div>
      ) : isLoading ? (
        <p className="text-xs text-[#667085]">Loading prioritized laboratory worklist...</p>
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((row) => (
            <div
              key={`${row.kind}-${row.id}`}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${
                row.hasCritical ? 'border-[#FECACA] bg-[#FEF2F2]/40' : 'border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#101828]">#{row.bookingNumber}</span>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    formatLabStatus(row.stage).badgeClass
                  }`}
                >
                  {formatLabStatus(row.stage).label}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#101828]">{row.patientName}</p>
              <p className="text-xs text-[#667085]">{row.testOrPackage} • {row.department}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-2 text-xs">
                <span className={row.isOverdue ? 'font-bold text-[#DC2626]' : 'text-[#667085]'}>
                  {row.isOverdue
                    ? `Overdue by ${formatDurationMinutes(Math.abs(row.remainingMinutes))}`
                    : `Remaining: ${formatDurationMinutes(row.remainingMinutes)}`}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate(row.targetTab as LabNavTab)}
                  className="inline-flex items-center gap-1 font-bold text-[#A16207] hover:underline"
                >
                  Open <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="sticky top-0 border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Booking #</th>
                {cols.sample ? <th className="p-3.5">Sample / Report</th> : null}
                <th className="p-3.5">Patient &amp; Test</th>
                {cols.dept ? <th className="p-3.5">Department</th> : null}
                {cols.priority ? <th className="p-3.5">Priority</th> : null}
                <th className="p-3.5">Workflow Stage</th>
                {cols.staff ? <th className="p-3.5">Assigned Staff</th> : null}
                {cols.sla ? <th className="p-3.5">SLA Status</th> : null}
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {items.map((row) => (
                <tr key={`${row.kind}-${row.id}`} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5 font-mono font-bold text-[#101828]">#{row.bookingNumber}</td>
                  {cols.sample ? (
                    <td className="p-3.5 font-mono text-[11px] text-[#334155]">
                      {row.sampleCode || '—'}
                      {row.reportNumber ? <span className="block text-[#667085]">{row.reportNumber}</span> : null}
                    </td>
                  ) : null}
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{row.patientName}</p>
                    <p className="text-[11px] text-[#667085]">{row.testOrPackage}</p>
                  </td>
                  {cols.dept ? <td className="p-3.5">{row.department}</td> : null}
                  {cols.priority ? (
                    <td className="p-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          formatLabStatus(row.priority).badgeClass
                        }`}
                      >
                        {formatLabStatus(row.priority).label}
                      </span>
                    </td>
                  ) : null}
                  <td className="p-3.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        formatLabStatus(row.stage).badgeClass
                      }`}
                    >
                      {formatLabStatus(row.stage).label}
                    </span>
                  </td>
                  {cols.staff ? <td className="p-3.5 text-[#334155]">{row.assignedStaff}</td> : null}
                  {cols.sla ? (
                    <td className="p-3.5">
                      {row.hasCritical ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#DC2626]">
                          <AlertTriangle className="h-3.5 w-3.5" /> Critical Flag
                        </span>
                      ) : row.isOverdue ? (
                        <span className="font-bold text-[#DC2626]">
                          Overdue {formatDurationMinutes(Math.abs(row.remainingMinutes))}
                        </span>
                      ) : (
                        <span className="text-[#16A34A] font-semibold">
                          {formatDurationMinutes(row.remainingMinutes)} left
                        </span>
                      )}
                    </td>
                  ) : null}
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onNavigate(row.targetTab as LabNavTab)}
                      className="rounded-lg bg-[#FFCC00] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      Process →
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#667085]">
                    No worklist tasks in this queue.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[#667085]">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} tasks)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
