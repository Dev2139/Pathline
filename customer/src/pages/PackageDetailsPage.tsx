import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Clock,
  Droplet,
  FlaskConical,
  Home,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { usePackageBySlug, usePackages } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import { marketplaceService } from '../services/marketplaceService';
import { formatInr, formatTurnaround } from '../utils/format';

export const PackageDetailsPage: React.FC = () => {
  const {
    slug = '',
    packageSlug = '',
    citySlug = '',
  } = useParams<{ slug?: string; citySlug?: string; packageSlug?: string }>();
  const resolvedSlug = packageSlug || slug;
  const navigate = useNavigate();
  const selectedLocation = useLocationStore((state) => state.selectedLocation);
  const { data: pkg, isLoading } = usePackageBySlug(resolvedSlug);
  const { data: relatedPackages = [] } = usePackages(
    selectedLocation
      ? { city: selectedLocation.cityName, pincode: selectedLocation.pincode }
      : undefined,
  );
  const [memberCount, setMemberCount] = useState<1 | 2>(1);
  const [expandedTests, setExpandedTests] = useState<Set<string>>(new Set());
  const [expandedDescription, setExpandedDescription] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [callbackName, setCallbackName] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackSubmitting, setCallbackSubmitting] = useState(false);

  const { data: cityPrices = [] } = useQuery({
    queryKey: ['package-city-prices', resolvedSlug],
    queryFn: () => marketplaceService.getPackageCityPrices(resolvedSlug),
    enabled: Boolean(resolvedSlug),
  });

  useEffect(() => {
    setExpandedTests(new Set());
  }, [resolvedSlug]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-8">
          <LoadingSkeleton count={2} className="lg:grid-cols-2" />
        </div>
      </MainLayout>
    );
  }

  if (!pkg) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-8">
          <EmptyState
            title="Health package not found"
            description="Explore approved preventive health packages available in your location."
            action={
              <YellowButton onClick={() => navigate('/packages')}>View Packages</YellowButton>
            }
          />
        </div>
      </MainLayout>
    );
  }

  const cityName = selectedLocation?.cityName?.trim() || citySlug.replace(/-/g, ' ');
  const totalPaise =
    memberCount === 2 ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2) : pkg.pricePaise;
  const perPersonPaise = memberCount === 2 ? Math.round(totalPaise / 2) : pkg.pricePaise;
  const tests = pkg.includedTestDetails ?? [];
  const testCount = pkg.testCount || pkg.includedTests.length;
  const parameterCount = tests.reduce(
    (sum, test) => sum + (test.parameters?.length || test.parameterCount || 0),
    0,
  );
  const hasCompleteTests = !pkg.incompleteCatalogue && pkg.includedTests.length > 0;

  const handleBook = () => {
    navigate(`/booking?packageId=${encodeURIComponent(pkg.id)}&memberCount=${memberCount}`);
  };

  const submitCallback = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\d{10}$/.test(callbackPhone) || !/^[6-9]/.test(callbackPhone)) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setCallbackSubmitting(true);
    try {
      const response = await marketplaceService.createCallback({
        fullName: callbackName.trim() || 'Customer',
        phone: callbackPhone,
        testOrPackage: pkg.name,
        state: selectedLocation?.state || 'Gujarat',
        city: selectedLocation?.cityName || cityName,
        pincode: selectedLocation?.pincode,
        packageId: pkg.id,
        consentToContact: true,
      });
      toast.success(`Callback request saved. Reference: ${response.requestCode}`);
      setCallbackOpen(false);
      setCallbackName('');
      setCallbackPhone('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to submit callback request.');
    } finally {
      setCallbackSubmitting(false);
    }
  };

  const toggleTest = (testId: string) => {
    setExpandedTests((current) => {
      const next = new Set(current);
      if (next.has(testId)) next.delete(testId);
      else next.add(testId);
      return next;
    });
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:px-16 lg:pb-12">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]"
        >
          <Link to="/" className="hover:text-[#101828]">
            Home
          </Link>
          <span>/</span>
          <Link to="/packages" className="hover:text-[#101828]">
            Health Packages
          </Link>
          {cityName ? (
            <>
              <span>/</span>
              <span>{cityName}</span>
            </>
          ) : null}
          <span>/</span>
          <span className="font-semibold text-[#101828]">{pkg.name}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.9fr)_minmax(300px,0.82fr)]">
          <div className="min-w-0 space-y-6">
            <section className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  {pkg.featured ? (
                    <span className="mb-3 inline-flex rounded-full bg-[#FFF1A8] px-3 py-1 text-xs font-bold text-[#101828]">
                      Featured Package
                    </span>
                  ) : null}
                  <h1 className="text-[28px] font-extrabold leading-tight text-[#101828] sm:text-[38px]">
                    {pkg.name}
                    {cityName ? ` in ${cityName}` : ''}
                  </h1>
                  <p className="mt-2 text-sm text-[#667085]">Offered by {pkg.labName}</p>
                </div>
                {testCount > 0 ? (
                  <div className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-[10px] bg-gradient-to-b from-[#FFF5CC] to-white text-center">
                    <strong className="text-2xl text-[#101828]">{testCount}</strong>
                    <span className="text-[9px] font-bold uppercase text-[#667085]">Tests</span>
                  </div>
                ) : null}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-dashed border-[#D0D5DD] pt-5 sm:grid-cols-3 lg:grid-cols-5">
                {pkg.fastingRequired ? (
                  <InfoItem
                    icon={<Droplet />}
                    label="Fasting"
                    value={pkg.fastingHours ? `${pkg.fastingHours} hours` : 'Required'}
                  />
                ) : null}
                {pkg.reportTurnaroundHours ? (
                  <InfoItem
                    icon={<Clock />}
                    label="Reports"
                    value={formatTurnaround(pkg.reportTurnaroundHours)}
                  />
                ) : null}
                {pkg.genderEligibility ? (
                  <InfoItem icon={<Users />} label="Eligibility" value={pkg.genderEligibility} />
                ) : null}
                {pkg.minimumAge || pkg.maximumAge ? (
                  <InfoItem
                    icon={<Users />}
                    label="Age"
                    value={`${pkg.minimumAge ?? 0}+ to ${pkg.maximumAge ?? 'No max'} years`}
                  />
                ) : null}
                {hasCompleteTests ? (
                  <InfoItem icon={<FlaskConical />} label="Included" value={`${testCount} tests`} />
                ) : null}
              </div>

              <div className="mt-6">
                <h2 className="text-lg font-bold text-[#101828]">About the Package</h2>
                {pkg.description || pkg.shortDescription ? (
                  <>
                    <p
                      className={`mt-2 text-sm leading-7 text-[#475467] ${expandedDescription ? '' : 'line-clamp-3'}`}
                    >
                      {pkg.description || pkg.shortDescription}
                    </p>
                    {(pkg.description?.length ?? 0) > 220 ? (
                      <button
                        type="button"
                        onClick={() => setExpandedDescription((value) => !value)}
                        className="mt-2 text-sm font-bold text-[#A16207]"
                      >
                        {expandedDescription ? 'Read Less' : 'Read More'}
                      </button>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-2 text-sm text-[#667085]">
                    Approved package description is pending laboratory review.
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <YellowButton size="lg" onClick={handleBook}>
                  Book Now →
                </YellowButton>
                <YellowButton variant="outline" size="lg" onClick={() => setCallbackOpen(true)}>
                  Request a Callback
                </YellowButton>
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pkg.homeCollection ? (
                <Highlight
                  icon={<Home />}
                  title="Home Collection"
                  detail="Available for this package"
                />
              ) : null}
              {pkg.reportTurnaroundHours ? (
                <Highlight
                  icon={<Clock />}
                  title="Digital Reports"
                  detail={formatTurnaround(pkg.reportTurnaroundHours)}
                />
              ) : null}
              <Highlight
                icon={<ShieldCheck />}
                title="Verified Processing"
                detail="Assigned approved laboratory"
              />
              <Highlight
                icon={<Phone />}
                title="Customer Support"
                detail="Booking assistance available"
              />
            </section>

            <section className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#101828]">Tests Included</h2>
                  <p className="mt-1 text-sm text-[#667085]">
                    {testCount > 0 ? `${testCount} Tests` : 'Test count pending review'}
                    {parameterCount > 0 ? ` • ${parameterCount} Parameters` : ''}
                  </p>
                </div>
                {tests.length > 1 ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedTests(new Set(tests.map((test) => test.id)))}
                      className="text-xs font-bold text-[#A16207]"
                    >
                      Expand All
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedTests(new Set())}
                      className="text-xs font-bold text-[#667085]"
                    >
                      Collapse All
                    </button>
                  </div>
                ) : null}
              </div>
              {!hasCompleteTests ? (
                <div className="mt-5 rounded-[10px] bg-[#FFF9E5] p-4 text-sm text-[#667085]">
                  Included test information is incomplete and requires laboratory review.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#E5E7EB]">
                  {tests.map((test) => {
                    const open = expandedTests.has(test.id);
                    return (
                      <div key={test.id}>
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => toggleTest(test.id)}
                          className="flex min-h-[68px] w-full items-center justify-between gap-3 py-4 text-left"
                        >
                          <span className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF5CC] text-[#A16207]">
                              <FlaskConical className="h-4 w-4" />
                            </span>
                            <span>
                              <strong className="block text-sm text-[#101828]">{test.name}</strong>
                              {test.parameterCount > 0 ? (
                                <small className="text-xs text-[#667085]">
                                  {test.parameterCount} parameters
                                </small>
                              ) : null}
                            </span>
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {open ? (
                          <div className="pb-5 pl-12 pr-2 text-sm text-[#475467]">
                            <p>{test.description || test.preparation}</p>
                            {test.parameters.length > 0 ? (
                              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {test.parameters.map((parameter) => (
                                  <li key={parameter}>• {parameter}</li>
                                ))}
                              </ul>
                            ) : null}
                            {test.sampleType ? (
                              <p className="mt-3 text-xs">
                                <strong>Sample:</strong> {test.sampleType}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {cityPrices.length > 0 ? (
              <section className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 sm:p-8">
                <h2 className="text-xl font-bold text-[#101828]">
                  {pkg.name} Price in Different Cities
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="bg-[#FFF5CC] text-[#344054]">
                        <th className="rounded-l-lg px-4 py-3">City</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="px-4 py-3">Availability</th>
                        <th className="rounded-r-lg px-4 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cityPrices.map((row) => (
                        <tr key={`${row.city}-${row.state}`} className="border-b border-[#E5E7EB]">
                          <td className="px-4 py-3 font-semibold">{row.city}</td>
                          <td className="px-4 py-3">Starting from {formatInr(row.pricePaise)}</td>
                          <td className="px-4 py-3 text-[#16835D]">Available</td>
                          <td className="px-4 py-3">
                            <Link
                              to={`/packages/${toSlug(row.city)}/${pkg.slug}`}
                              className="font-bold text-[#A16207]"
                            >
                              View Package
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            <section className="rounded-[16px] border border-[#E5E7EB] bg-[#FFF9E5] p-5 sm:p-8">
              <h2 className="text-xl font-bold text-[#101828]">Preparation Before Your Test</h2>
              <p className="mt-3 text-sm leading-7 text-[#475467]">
                {pkg.preparation || 'Preparation details are pending laboratory review.'}
              </p>
              {!pkg.preparation ? (
                <button
                  type="button"
                  onClick={() => setCallbackOpen(true)}
                  className="mt-3 text-sm font-bold text-[#A16207]"
                >
                  Contact Support for Clarification
                </button>
              ) : null}
            </section>

            <section className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 sm:p-8">
              <h2 className="text-xl font-bold text-[#101828]">
                How to Book {pkg.name}
                {cityName ? ` in ${cityName}` : ''}
              </h2>
              <div className="mt-5 space-y-4">
                {[
                  [
                    'Booking Made Easy',
                    'Select the package, patients and an available collection slot.',
                  ],
                  ['Booking Assistance', 'Request support if you need help selecting or booking.'],
                  ['Sample Collection', 'Choose home collection or an available laboratory visit.'],
                  [
                    'Laboratory Processing',
                    'The assigned laboratory processes and authorizes results.',
                  ],
                  [
                    'Secure Reports and Support',
                    'Access authorized reports in My Reports and contact support if needed.',
                  ],
                ].map(([title, detail], index) => (
                  <div key={title} className="flex gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFC700] text-xs font-bold text-[#101828]">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#101828]">{title}</h3>
                      <p className="mt-1 text-sm text-[#667085]">{detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 sm:p-8">
              <h2 className="text-xl font-bold text-[#101828]">Frequently Asked Questions</h2>
              <div className="mt-4 divide-y divide-[#E5E7EB]">
                <details className="py-4">
                  <summary className="cursor-pointer text-sm font-bold text-[#101828]">
                    What tests are included in this package?
                  </summary>
                  <p className="mt-2 text-sm leading-7 text-[#667085]">
                    {pkg.includedTests.length > 0
                      ? pkg.includedTests.join(', ')
                      : 'The final included-test list is pending laboratory review.'}
                  </p>
                </details>
                {pkg.fastingRequired ? (
                  <details className="py-4">
                    <summary className="cursor-pointer text-sm font-bold text-[#101828]">
                      Is fasting required?
                    </summary>
                    <p className="mt-2 text-sm leading-7 text-[#667085]">
                      {pkg.fastingHours
                        ? `${pkg.fastingHours} hours of fasting are specified for this package.`
                        : 'Fasting is required; confirm the approved duration with the assigned laboratory.'}
                    </p>
                  </details>
                ) : null}
                {pkg.reportTurnaroundHours ? (
                  <details className="py-4">
                    <summary className="cursor-pointer text-sm font-bold text-[#101828]">
                      When will I receive the report?
                    </summary>
                    <p className="mt-2 text-sm leading-7 text-[#667085]">
                      The assigned laboratory lists a {formatTurnaround(pkg.reportTurnaroundHours)}{' '}
                      report turnaround; the actual release time follows laboratory verification.
                    </p>
                  </details>
                ) : null}
                <details className="py-4">
                  <summary className="cursor-pointer text-sm font-bold text-[#101828]">
                    Can I book this package for two members?
                  </summary>
                  <p className="mt-2 text-sm leading-7 text-[#667085]">
                    Yes. Select 2 Members to require two distinct authorized patient profiles during
                    checkout. Each member's specimens and reports remain separate.
                  </p>
                </details>
                <details className="py-4">
                  <summary className="cursor-pointer text-sm font-bold text-[#101828]">
                    How can I access my reports?
                  </summary>
                  <p className="mt-2 text-sm leading-7 text-[#667085]">
                    After the laboratory authorizes and releases a report, access it privately from
                    My Reports in your Pathline account.
                  </p>
                </details>
              </div>
            </section>

            {relatedPackages.filter((item) => item.id !== pkg.id).length > 0 ? (
              <section>
                <h2 className="text-xl font-bold text-[#101828]">Explore Other Health Packages</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {relatedPackages
                    .filter((item) => item.id !== pkg.id)
                    .slice(0, 4)
                    .map((item) => (
                      <Link
                        key={item.id}
                        to={`/packages/${selectedLocation ? toSlug(selectedLocation.cityName) : 'location'}/${item.slug}`}
                        className="rounded-[12px] border border-[#E5E7EB] bg-white p-5"
                      >
                        <h3 className="font-bold text-[#101828]">{item.name}</h3>
                        <p className="mt-2 text-sm text-[#667085]">{formatInr(item.pricePaise)}</p>
                      </Link>
                    ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-[16px] border border-[#E5E7EB] bg-[#FFF9E5] p-5">
              <p className="text-xs font-bold uppercase text-[#A16207]">Package Summary</p>
              <div className="mt-3">
                <p className="text-3xl font-extrabold text-[#101828]">{formatInr(totalPaise)}</p>
                {memberCount === 2 ? (
                  <p className="mt-1 text-sm text-[#667085]">
                    {formatInr(perPersonPaise)} per person • 2 member total
                  </p>
                ) : pkg.mrpPaise > pkg.pricePaise ? (
                  <p className="mt-1 text-sm text-[#667085] line-through">
                    {formatInr(pkg.mrpPaise)}
                  </p>
                ) : null}
              </div>
              <label className="mt-5 block text-xs font-bold text-[#344054]">
                Members
                <select
                  value={memberCount}
                  onChange={(event) => setMemberCount(event.target.value === '2' ? 2 : 1)}
                  className="mt-1 h-11 w-full rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-sm"
                >
                  <option value="1">1 Member</option>
                  <option value="2">2 Members</option>
                </select>
              </label>
              <p className="mt-4 flex items-center gap-2 text-xs text-[#344054]">
                <MapPin className="h-4 w-4 text-[#A16207]" />
                {cityName || 'Select a location'}
              </p>
              <p className="mt-2 flex items-center gap-2 text-xs text-[#344054]">
                <ShieldCheck className="h-4 w-4 text-[#16835D]" />
                {pkg.labName}
              </p>
              <YellowButton className="mt-5 w-full" size="lg" onClick={handleBook}>
                Book Now →
              </YellowButton>
              <YellowButton
                variant="outline"
                className="mt-2 w-full"
                onClick={() => setCallbackOpen(true)}
              >
                Request a Callback
              </YellowButton>
            </div>
          </aside>
        </div>
      </div>

      <div className="fixed bottom-14 left-0 right-0 z-30 flex items-center justify-between border-t border-[#E5E7EB] bg-white px-4 py-3 shadow-lg lg:hidden">
        <div>
          <p className="text-xs text-[#667085]">Package price</p>
          <p className="text-lg font-extrabold text-[#101828]">{formatInr(totalPaise)}</p>
        </div>
        <YellowButton onClick={handleBook}>Book Now →</YellowButton>
      </div>

      {callbackOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#101828]/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request callback"
        >
          <form
            onSubmit={submitCallback}
            className="w-full max-w-md rounded-t-[16px] bg-white p-5 shadow-xl sm:rounded-[16px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#101828]">Request a Callback</h2>
              <button
                type="button"
                onClick={() => setCallbackOpen(false)}
                className="h-9 w-9 rounded-full text-[#667085]"
              >
                ×
              </button>
            </div>
            <label className="mt-4 block text-xs font-bold text-[#344054]">
              Name
              <input
                value={callbackName}
                onChange={(event) => setCallbackName(event.target.value)}
                className="mt-1 h-11 w-full rounded-[8px] border border-[#E5E7EB] px-3 text-sm"
              />
            </label>
            <label className="mt-3 block text-xs font-bold text-[#344054]">
              Mobile number
              <input
                value={callbackPhone}
                onChange={(event) =>
                  setCallbackPhone(event.target.value.replace(/\D/g, '').slice(0, 10))
                }
                inputMode="tel"
                className="mt-1 h-11 w-full rounded-[8px] border border-[#E5E7EB] px-3 text-sm"
              />
            </label>
            <p className="mt-3 text-xs text-[#667085]">
              Package: {pkg.name}
              {cityName ? ` • ${cityName}` : ''}
            </p>
            <YellowButton type="submit" disabled={callbackSubmitting} className="mt-4 w-full">
              {callbackSubmitting ? 'Submitting…' : 'Request Callback'}
            </YellowButton>
          </form>
        </div>
      ) : null}
    </MainLayout>
  );
};

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF5CC] text-[#A16207] [&>svg]:h-4 [&>svg]:w-4">
        {icon}
      </span>
      <span className="min-w-0">
        <small className="block text-[10px] uppercase text-[#667085]">{label}</small>
        <strong className="block truncate text-xs text-[#101828]">{value}</strong>
      </span>
    </div>
  );
}

function Highlight({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-[10px] border border-[#F2E4A4] bg-[#FFFDF7] p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF5CC] text-[#A16207] [&>svg]:h-4 [&>svg]:w-4">
        {icon}
      </span>
      <span>
        <strong className="block text-xs text-[#101828]">{title}</strong>
        <small className="text-[10px] text-[#667085]">{detail}</small>
      </span>
    </div>
  );
}
