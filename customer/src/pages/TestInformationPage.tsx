import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Clock, Droplets, Info } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { marketplaceService } from '../services/marketplaceService';

export const TestInformationPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const { data: tests = [], isLoading } = useQuery({
    queryKey: ['tests', 'info'],
    queryFn: () => marketplaceService.getTests(),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tests;
    return tests.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.sampleType.toLowerCase().includes(q) ||
        t.preparation.toLowerCase().includes(q),
    );
  }, [tests, search]);

  return (
    <MainLayout>
      <section className="bg-gradient-to-b from-[#FFFDF7] to-[#FFFBEB] py-10">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Understand Your Tests. Make Informed Healthcare Decisions.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#667085]">
            Explore diagnostic tests, understand their purpose, learn how to prepare and discover what your results may indicate.
          </p>
          <div className="relative mt-5 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search test information..."
              className="h-11 w-full rounded-xl border border-[#E4E7EC] bg-white pl-10 pr-3.5 text-sm outline-none focus:border-[#FFC700]"
            />
          </div>
        </div>
      </section>

      <section className="bg-white py-8">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#FFFBEB] p-3.5 text-xs text-[#344054]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
            <span>
              Medical Disclaimer: Diagnostic test information is for general educational awareness only. Test results must be interpreted by a qualified healthcare professional.
            </span>
          </div>

          {isLoading ? (
            <p className="text-sm text-[#667085]">Loading test information...</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((t) => (
                <div key={t.id} className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5">
                  <div>
                    <h2 className="text-base font-bold text-[#101828]">{t.name}</h2>
                    <div className="mt-2 space-y-1 text-xs text-[#667085]">
                      <p className="flex items-center gap-1.5">
                        <Droplets className="h-3.5 w-3.5 text-[#A16207]" />
                        <span>Sample: {t.sampleType}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#A16207]" />
                        <span>Report in {t.reportTurnaroundHours} hrs • {t.fastingRequired ? 'Fasting Required' : 'No Fasting Required'}</span>
                      </p>
                      <p className="pt-1 text-[#344054]">{t.preparation}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#E4E7EC] pt-3">
                    <span className="text-sm font-bold text-[#101828]">₹{Math.round(t.pricePaise / 100)}</span>
                    <Link
                      to={`/tests/${t.slug}`}
                      className="rounded-xl bg-[#FFC700] px-3.5 py-2 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      Book This Test
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
};
