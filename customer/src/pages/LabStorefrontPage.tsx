import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Home, MapPin, ShieldCheck, Star } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { TestCard } from '../components/tests/TestCard';
import { PackageCard } from '../components/packages/PackageCard';
import { useLabBySlug, usePackages, useTests } from '../hooks/useMarketplace';
import { formatTurnaround } from '../utils/format';

export const LabStorefrontPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'tests' | 'packages' | 'info'>('tests');
  const [search, setSearch] = useState('');

  const { data: lab, isLoading } = useLabBySlug(slug);
  const { data: tests = [] } = useTests(lab ? { labId: lab.id, q: search || undefined } : undefined);
  const { data: packages = [] } = usePackages();

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
          <LoadingSkeleton count={3} className="lg:grid-cols-3" />
        </div>
      </MainLayout>
    );
  }

  if (!lab) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
          <EmptyState
            title="Laboratory not found"
            description="Explore all verified partner laboratories on our marketplace."
            action={<YellowButton onClick={() => navigate('/labs')}>Browse Partner Labs</YellowButton>}
          />
        </div>
      </MainLayout>
    );
  }

  const labPackages = packages.filter((p) => p.labId === lab.id);

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="overflow-hidden rounded-[20px] border border-[#E4E7EC] bg-white shadow-sm">
          {lab.coverImageUrl ? (
            <img src={lab.coverImageUrl} alt={lab.name} className="h-52 w-full object-cover sm:h-64" />
          ) : null}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap gap-2">
                  {lab.accreditations.map((acc) => (
                    <StatusBadge key={acc} tone="info">
                      <ShieldCheck className="h-3 w-3" />
                      {acc}
                    </StatusBadge>
                  ))}
                  {lab.homeCollection ? (
                    <StatusBadge tone="success">
                      <Home className="h-3 w-3" />
                      Doorstep Collection
                    </StatusBadge>
                  ) : null}
                </div>
                <h1 className="mt-3 text-2xl font-extrabold text-[#101828] sm:text-3xl">
                  {lab.name}
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[#667085]">
                  <MapPin className="h-4 w-4 text-[#A16207]" />
                  {lab.branchArea}, {lab.city} • Open {lab.operatingHours}
                </p>
              </div>
              {lab.rating !== null ? (
                <div className="rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-4 py-2 text-center">
                  <p className="flex items-center justify-center gap-1 text-lg font-extrabold text-[#101828]">
                    <Star className="h-4 w-4 fill-[#FFCC00] text-[#FFCC00]" />
                    {lab.rating.toFixed(1)}
                  </p>
                  <p className="text-[11px] text-[#667085]">{lab.reviewCount} verified reviews</p>
                </div>
              ) : null}
            </div>
            <p className="mt-4 text-sm text-[#344054]">{lab.description}</p>
            <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#101828]">
              <Clock className="h-4 w-4 text-[#A16207]" />
              Avg. report turnaround: {formatTurnaround(lab.reportTurnaroundHours)} • Next slot:{' '}
              {lab.nextSlotLabel}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-3">
          <div className="flex gap-2">
            {[
              { id: 'tests', label: `Lab Tests (${tests.length})` },
              { id: 'packages', label: `Health Packages (${labPackages.length})` },
              { id: 'info', label: 'Lab Information' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                  tab === item.id ? 'bg-[#FFCC00] text-[#101828]' : 'bg-white text-[#344054]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab === 'tests' ? (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tests in this lab..."
              className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs sm:w-64"
            />
          ) : null}
        </div>

        <div className="mt-6">
          {tab === 'tests' ? (
            tests.length === 0 ? (
              <EmptyState title="No tests found" description="Try another search keyword." />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {tests.map((t) => (
                  <TestCard key={t.id} test={t} />
                ))}
              </div>
            )
          ) : null}

          {tab === 'packages' ? (
            labPackages.length === 0 ? (
              <EmptyState
                title="No packages listed for this branch"
                description="Browse individual tests or view all health packages."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {labPackages.map((p) => (
                  <PackageCard key={p.id} pkg={p} />
                ))}
              </div>
            )
          ) : null}

          {tab === 'info' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-sm text-[#344054] space-y-2">
              <p><strong>Operating Hours:</strong> {lab.operatingHours}</p>
              <p><strong>Serviceable PIN Codes (Demo):</strong> {lab.pincodes.join(', ')}</p>
              <p><strong>Credentials:</strong> {lab.accreditations.join(', ')}</p>
            </div>
          ) : null}
        </div>
      </div>
    </MainLayout>
  );
};
