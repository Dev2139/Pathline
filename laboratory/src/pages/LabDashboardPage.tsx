import React from 'react';
import { ClipboardList, FlaskConical, Microscope, FileCheck2, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react';
import type { LabNavTab } from '../components/layout/LabShell';
import { useLabAuthStore } from '../stores/labAuthStore';

interface LabDashboardPageProps {
  kpis: {
    incomingBookings: number;
    pendingSamples: number;
    processingSamples: number;
    pendingReports: number;
    publishedReports: number;
  };
  loading: boolean;
  onNavigate: (tab: LabNavTab) => void;
}

export const LabDashboardPage: React.FC<LabDashboardPageProps> = ({ kpis, loading, onNavigate }) => {
  const { staff } = useLabAuthStore();

  const cards: Array<{ label: string; value: number; icon: React.ComponentType<{ className?: string }>; tab: LabNavTab; tone: string }> = [
    { label: 'Incoming Bookings', value: kpis.incomingBookings, icon: ClipboardList, tab: 'bookings', tone: 'bg-[#FFF5CC] text-[#A66A00]' },
    { label: 'Samples Awaiting Receipt', value: kpis.pendingSamples, icon: FlaskConical, tab: 'samples', tone: 'bg-amber-50 text-[#D97706]' },
    { label: 'Tests In Progress', value: kpis.processingSamples, icon: Microscope, tab: 'samples', tone: 'bg-blue-50 text-[#2563EB]' },
    { label: 'Reports Awaiting Auth', value: kpis.pendingReports, icon: FileCheck2, tab: 'reports', tone: 'bg-amber-50 text-[#D97706]' },
    { label: 'Reports Published', value: kpis.publishedReports, icon: CheckCircle2, tab: 'reports', tone: 'bg-emerald-50 text-[#079669]' },
  ];

  return (
    <div className="space-y-5">
      {/* Welcome Card */}
      <section className="rounded-2xl border border-[#FFC700] bg-[#FFFBEB] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#079669]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Partner Laboratory
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold text-[#101828] sm:text-2xl">
              Your Laboratory. Connected to Better Healthcare.
            </h2>
            <p className="mt-1 text-sm text-[#667085]">
              Manage diagnostic bookings, track incoming specimens and deliver verified reports through Pathline.
            </p>
            <p className="mt-2 text-xs font-semibold text-[#101828]">
              {staff?.laboratoryName} • {staff?.fullName} ({staff?.role})
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('samples')}
              className="h-10 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
            >
              Receive Specimens
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="h-10 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FB]"
            >
              Authorize Reports
            </button>
          </div>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate(c.tab)}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-4 text-left transition hover:border-[#FFC700]"
            >
              <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${c.tone}`}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-2xl font-bold text-[#101828]">{loading ? '—' : c.value}</p>
              <p className="mt-0.5 flex items-center justify-between text-xs font-medium text-[#667085]">
                <span>{c.label}</span>
                <ArrowRight className="h-3 w-3" />
              </p>
            </button>
          );
        })}
      </section>
    </div>
  );
};
