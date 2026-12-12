import React from 'react';
import { LogOut, ShieldCheck, Building2 } from 'lucide-react';
import { useLabAuthStore } from '../stores/labAuthStore';

interface LabManagementPageProps {
  mode: 'catalogue' | 'settlements' | 'profile';
  catalogue: {
    tests: Array<{ _id: string; code: string; name: string; pricePaise: number }>;
    packages: Array<{ _id: string; name: string; parameterCount: number; pricePaise: number }>;
  };
  settlements: Array<{
    _id: string;
    settlementRef: string;
    periodLabel: string;
    netPayablePaise: number;
    status: string;
  }>;
}

export const LabManagementPage: React.FC<LabManagementPageProps> = ({ mode, catalogue, settlements }) => {
  const { staff, logout } = useLabAuthStore();

  if (mode === 'catalogue') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Tests &amp; Packages</h2>
          <p className="text-xs text-[#667085]">Diagnostic tests and health packages active for your laboratory.</p>
        </div>

        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <h3 className="text-sm font-bold text-[#101828]">Diagnostic Tests ({catalogue.tests.length})</h3>
          <div className="mt-3 divide-y divide-[#E5E7EB]">
            {catalogue.tests.map((t) => (
              <div key={t._id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-[#101828]">{t.name}</p>
                  <p className="text-xs text-[#667085]">{t.code}</p>
                </div>
                <span className="font-bold text-[#101828]">₹{Math.round(t.pricePaise / 100)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
          <h3 className="text-sm font-bold text-[#101828]">Health Packages ({catalogue.packages.length})</h3>
          <div className="mt-3 divide-y divide-[#E5E7EB]">
            {catalogue.packages.map((p) => (
              <div key={p._id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-[#101828]">{p.name}</p>
                  <p className="text-xs text-[#667085]">{p.parameterCount} parameters</p>
                </div>
                <span className="font-bold text-[#101828]">₹{Math.round(p.pricePaise / 100)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (mode === 'settlements') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Your Laboratory Earnings</h2>
          <p className="text-xs text-[#667085]">Track completed settlements and payout statuses.</p>
        </div>
        {settlements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
            <p className="text-sm font-bold text-[#101828]">Your Earnings Will Appear Here</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] rounded-2xl border border-[#E5E7EB] bg-white p-4">
            {settlements.map((s) => (
              <div key={s._id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-bold text-[#101828]">{s.settlementRef}</p>
                  <p className="text-xs text-[#667085]">{s.periodLabel}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#101828]">₹{Math.round(s.netPayablePaise / 100)}</p>
                  <span className="rounded-full bg-[#FFF5CC] px-2 py-0.5 text-[10px] font-semibold text-[#101828]">
                    {s.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#079669]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Laboratory Account
          </span>
          <h2 className="mt-2 text-xl font-bold text-[#101828]">{staff?.fullName}</h2>
          <p className="text-xs text-[#667085]">{staff?.email} • {staff?.role}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
            <Building2 className="h-3.5 w-3.5" />
            <span>{staff?.laboratoryName}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-bold text-[#DC2626]"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );
};
