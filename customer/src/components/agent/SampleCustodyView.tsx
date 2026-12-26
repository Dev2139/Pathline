import React, { useMemo, useState } from 'react';
import { Barcode, Clock, FlaskConical, Search, ShieldCheck } from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import type { AgentSampleDto } from '../../types/agent';

interface SampleCustodyViewProps {
  samples: AgentSampleDto[];
}

export const SampleCustodyView: React.FC<SampleCustodyViewProps> = ({ samples }) => {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return samples.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${s.sampleCode} ${s.barcode ?? ''} ${s.bookingNumber} ${s.laboratoryName} ${s.containerType ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [samples, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">
            Sample Custody &amp; Barcode Audit Trail
          </h2>
          <p className="text-xs text-[#667085]">
            End-to-end specimen traceability from patient venipuncture to laboratory QC.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'COLLECTED', 'IN_TRANSIT', 'RECEIVED', 'ACCEPTED', 'REJECTED'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  statusFilter === st
                    ? 'bg-[#101828] text-[#FDEC00]'
                    : 'border border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            ),
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search barcode, sample ID, booking #..."
            className="w-full rounded-xl border border-[#D0D5DD] py-2 pl-8 pr-3 text-xs text-[#101828]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-[#98A2B3]" />
          <p className="mt-2 text-sm font-bold text-[#101828]">No Specimens Found</p>
          <p className="mt-1 text-xs text-[#667085]">
            Collected barcoded vacutainers and custody handovers appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const open = expandedId === s._id;
            return (
              <div
                key={s._id}
                className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#101828] px-2.5 py-1 font-mono text-xs font-bold text-[#FDEC00]">
                        <Barcode className="h-3.5 w-3.5" /> {s.barcode || s.sampleCode}
                      </span>
                      <EnterpriseBadge
                        tone={
                          s.status === 'ACCEPTED' || s.status === 'RECEIVED'
                            ? 'success'
                            : s.status === 'REJECTED'
                              ? 'error'
                              : 'info'
                        }
                      >
                        {s.status.replace(/_/g, ' ')}
                      </EnterpriseBadge>
                      {s.condition ? (
                        <EnterpriseBadge tone={s.condition === 'GOOD' ? 'success' : 'warning'}>
                          Condition: {s.condition}
                        </EnterpriseBadge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm font-extrabold text-[#101828]">
                      Booking #{s.bookingNumber} • {s.laboratoryName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#475467]">
                      Tube: {s.containerType || s.sampleType} • Volume: {s.quantityMl ?? '—'} mL •
                      Holder: {s.currentCustodyHolder}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : s._id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                    {open ? 'Hide Custody Log' : `Custody Events (${s.custodyEvents?.length ?? 0})`}
                  </button>
                </div>

                {open ? (
                  <div className="mt-4 space-y-2 border-t border-[#E4E7EC] pt-3">
                    {(s.custodyEvents ?? []).map((ev, idx) => (
                      <div
                        key={`${ev.eventType}-${idx}`}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-[#F8FAFC] p-2.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#101828]">
                            {ev.eventType.replace(/_/g, ' ')}
                          </span>{' '}
                          <span className="text-[#667085]">
                            by {ev.actorName} ({ev.actorRole})
                          </span>
                          {ev.notes ? <p className="mt-0.5 text-[#475467]">{ev.notes}</p> : null}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#667085]">
                          <Clock className="h-3 w-3" />
                          {new Date(ev.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
