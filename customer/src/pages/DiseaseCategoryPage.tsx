import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Droplets,
  FlaskConical,
  Home,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  EmptyState,
  StatusBadge,
  YellowButton,
} from '../components/ui/Primitives';
import { useDiseaseCategoryBySlug } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { getDiseaseCategoryIcon } from '../components/health/diseaseCategoryIcons';
import { discountPercent, formatInr, formatTurnaround } from '../utils/format';

export const DiseaseCategoryPage: React.FC = () => {
  const { categorySlug = '' } = useParams<{ categorySlug: string }>();
  const navigate = useNavigate();
  const { selectedLocation, setModalOpen } = useLocationStore();
  const openLocationModal = () => setModalOpen(true);

  const { data, isLoading, isError, refetch } = useDiseaseCategoryBySlug(categorySlug, {
    city: selectedLocation?.cityName,
    pincode: selectedLocation?.pincode,
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="bg-white py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="h-32 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white" />
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white"
                />
              ))}
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (isError) {
    return (
      <MainLayout>
        <div className="bg-white py-10">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="rounded-2xl border border-[#E7E5DC] bg-white p-8 text-center">
              <h1 className="text-xl font-bold text-[#101828]">Unable to load disease category</h1>
              <p className="mt-2 text-sm text-[#475467]">
                There was a temporary issue retrieving tests for this category. Please retry.
              </p>
              <YellowButton className="mt-5" onClick={() => void refetch()}>
                <RefreshCw className="h-4 w-4" /> Retry
              </YellowButton>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!data?.category) {
    return (
      <MainLayout>
        <div className="bg-white py-10">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <EmptyState
              title="Disease category not found"
              description="The requested health category does not exist or is no longer active."
              action={<YellowButton onClick={() => navigate('/tests')}>Browse Lab Tests</YellowButton>}
            />
          </div>
        </div>
      </MainLayout>
    );
  }

  const { category, tests } = data;
  const Icon = getDiseaseCategoryIcon(category.illustrationKey, category.slug);

  return (
    <MainLayout>
      <div className="bg-white py-6 sm:py-8">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="text-xs text-[#475467]">
            <Link to="/" className="hover:text-[#101828]">
              Home
            </Link>{' '}
            /{' '}
            <Link to="/#explore-packages" className="hover:text-[#101828]">
              Explore Health Checkup Packages
            </Link>{' '}
            / <span className="font-semibold text-[#101828]">{category.name}</span>
          </nav>

          {/* Category Header */}
          <div className="mt-4 rounded-2xl border border-[#E7E5DC] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4C2] text-[#A16207]">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
                    {category.name}
                  </h1>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#475467]">
                    {category.description}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <StatusBadge tone="yellow">
                      {tests.length} {tests.length === 1 ? 'Laboratory Test' : 'Laboratory Tests'}
                    </StatusBadge>
                    {selectedLocation?.cityName ? (
                      <button
                        type="button"
                        onClick={openLocationModal}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E5DC] bg-[#FFFCF2] px-3 py-1 text-xs font-semibold text-[#101828] transition hover:border-[#FDEC00]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
                        <span>
                          {selectedLocation.locality
                            ? `${selectedLocation.locality}, ${selectedLocation.cityName}`
                            : selectedLocation.cityName}
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
              <Link
                to="/tests"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E7E5DC] bg-white px-4 py-2 text-xs font-bold text-[#101828] hover:border-[#FDEC00] hover:bg-[#FFFBEB]"
              >
                All Lab Tests <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Test Cards Grid */}
          {tests.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="No diagnostic tests available in this category"
                description="Browse our full diagnostic catalog or choose another city to view available tests."
                action={
                  <YellowButton onClick={() => navigate('/tests')}>Browse All Tests</YellowButton>
                }
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tests.map((test) => {
                const disc = discountPercent(test.mrpPaise, test.pricePaise);
                const unavailableHere = test.availableInLocation === false;

                return (
                  <article
                    key={test.id}
                    className="flex h-full flex-col justify-between rounded-2xl border border-[#E7E5DC] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#FDEC00] hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge tone="yellow">
                          <FlaskConical className="h-3 w-3" />
                          {test.parameterCount}{' '}
                          {test.parameterCount === 1 ? 'Parameter' : 'Parameters'}
                        </StatusBadge>
                        {test.homeCollection ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                            <Home className="h-3 w-3" /> Home Collection
                          </span>
                        ) : null}
                      </div>

                      <Link to={`/tests/${test.slug}`} className="mt-3 block group">
                        <h2 className="text-base font-bold leading-snug text-[#101828] group-hover:text-[#A16207]">
                          {test.name}
                        </h2>
                      </Link>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#475467]">
                        {test.shortDescription || test.description}
                      </p>

                      <div className="mt-3.5 space-y-1.5 rounded-xl bg-[#FFFCF2] p-3 text-xs text-[#344054]">
                        <p className="flex items-center gap-1.5">
                          <Droplets className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span>Sample: {test.sampleType}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span>
                            Reports in {formatTurnaround(test.reportTurnaroundHours)} •{' '}
                            {test.fastingRequired
                              ? `Fasting ${test.fastingHours ?? 8}h`
                              : 'No Fasting Required'}
                          </span>
                        </p>
                        <p className="truncate font-medium text-[#475467]">
                          Lab: {test.labName}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-[#E7E5DC] pt-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-extrabold text-[#101828]">
                              {formatInr(test.pricePaise)}
                            </span>
                            {test.mrpPaise > test.pricePaise ? (
                              <span className="text-xs text-[#667085] line-through">
                                {formatInr(test.mrpPaise)}
                              </span>
                            ) : null}
                          </div>
                          {disc > 0 ? (
                            <span className="text-[11px] font-bold text-[#15803D]">{disc}% off</span>
                          ) : null}
                        </div>
                        {unavailableHere ? (
                          <span className="rounded-lg bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#DC2626]">
                            Unavailable in {selectedLocation?.cityName}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                        <Link
                          to={`/tests/${test.slug}`}
                          className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E7E5DC] bg-white px-3 text-xs font-bold text-[#101828] transition hover:border-[#FDEC00] hover:bg-[#FFFBEB]"
                        >
                          Know More
                        </Link>
                        <button
                          type="button"
                          disabled={unavailableHere}
                          onClick={() => navigate(`/booking?testId=${test.id}&memberCount=1`)}
                          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F97316] px-3 text-xs font-bold text-white transition hover:bg-[#EA580C] active:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          Book Now
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
