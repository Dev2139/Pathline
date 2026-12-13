import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { marketplaceService } from '../services/marketplaceService';

export const PackageInformationPage: React.FC = () => {
  const { data: packages = [], isLoading } = useQuery({
    queryKey: ['packages', 'info'],
    queryFn: () => marketplaceService.getPackages(),
  });

  return (
    <MainLayout>
      <section className="bg-gradient-to-b from-[#FFFDF7] to-[#FFFBEB] py-10">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Know What&apos;s Included in Your Health Checkup.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#667085]">
            Understand the tests, parameters and preparation requirements included in each health package before choosing the right checkup for your needs.
          </p>
        </div>
      </section>

      <section className="bg-white py-8">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          {isLoading ? (
            <p className="text-sm text-[#667085]">Loading package information...</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {packages.map((pkg) => (
                <div key={pkg.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#101828]">{pkg.name}</h2>
                      <p className="text-xs text-[#667085]">{pkg.parameterCount} parameters</p>
                    </div>
                    <span className="text-base font-extrabold text-[#101828]">₹{Math.round(pkg.pricePaise / 100)}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(pkg.includedTests ?? []).map((t: string) => (
                      <span key={t} className="inline-flex items-center gap-1 rounded-lg bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-medium text-[#101828]">
                        <CheckCircle2 className="h-3 w-3 text-[#059669]" />
                        {t}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex justify-end border-t border-[#E4E7EC] pt-3">
                    <Link
                      to={`/packages/${pkg.slug}`}
                      className="rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      Book This Package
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
