import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplet,
  FlaskConical,
  Home,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  TestTube,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { useDiseaseCategories, usePackageBySlug } from '../hooks/useMarketplace';
import { useSeoMeta } from '../hooks/useSeoMeta';
import { useLocationStore } from '../stores/locationStore';
import { useCartStore } from '../stores/cartStore';
import { customerApiClient, marketplaceService } from '../services/marketplaceService';
import { discountPercent, formatInr, formatTurnaround } from '../utils/format';
import { getDiseaseCategoryIcon } from '../components/health/diseaseCategoryIcons';

interface PackageQuoteResponse {
  kind: 'PACKAGE';
  itemId: string;
  configurationVersion?: number;
  memberCount: 1 | 2 | 3 | 4;
  unitPricePaise: number;
  mrpPaise: number;
  perPersonPaise: number;
  originalTotalPaise?: number;
  groupSavingsPaise?: number;
  discountPercent?: number;
  collectionChargePaise: number;
  totalPaise: number;
  laboratoryName: string;
  available: boolean;
}

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const PackageDetailsPage: React.FC = () => {
  const {
    slug = '',
    packageSlug = '',
    citySlug = '',
  } = useParams<{ slug?: string; citySlug?: string; packageSlug?: string }>();
  const resolvedSlug = packageSlug || slug;
  const navigate = useNavigate();

  const { selectedLocation, setSelectedLocation, setModalOpen: setLocationModalOpen } =
    useLocationStore();
  const { items: cartItems, addItem } = useCartStore();

  const effectiveCity =
    selectedLocation?.cityName || (citySlug && citySlug !== 'location' ? citySlug.replace(/-/g, ' ') : undefined);

  const {
    data: pkg,
    isLoading,
    isError,
    refetch,
  } = usePackageBySlug(resolvedSlug, {
    city: effectiveCity,
    pincode: selectedLocation?.pincode,
  });

  const { data: diseaseCategories = [] } = useDiseaseCategories();

  const [memberCount, setMemberCount] = useState<1 | 2 | 3 | 4>(1);
  const [expandedTests, setExpandedTests] = useState<Set<string>>(new Set());
  const [showAllAliases, setShowAllAliases] = useState(false);
  const [activeNavId, setActiveNavId] = useState('overview');
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [callbackName, setCallbackName] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackSubmitting, setCallbackSubmitting] = useState(false);

  const { data: quote } = useQuery({
    queryKey: [
      'package-quote',
      pkg?.id ?? '',
      memberCount,
      effectiveCity ?? '',
      selectedLocation?.pincode ?? '',
    ],
    queryFn: () =>
      customerApiClient.post<PackageQuoteResponse>('/catalog/bookings/quote', {
        packageId: pkg!.id,
        memberCount,
        city: effectiveCity,
        pincode: selectedLocation?.pincode,
      }),
    enabled: Boolean(pkg?.id),
  });

  useEffect(() => {
    setExpandedTests(new Set());
    setShowAllAliases(false);
  }, [resolvedSlug]);

  const sectionLinks = useMemo(() => {
    if (!pkg) return [];
    const list = [
      { id: 'overview', label: 'Overview' },
      { id: 'tests-included', label: 'Tests Included' },
    ];
    if (pkg.referenceRanges && pkg.referenceRanges.length > 0) {
      list.push({ id: 'reference-ranges', label: 'Reference Ranges' });
    }
    list.push({ id: 'faqs', label: 'FAQs' });
    if (pkg.medicalReviewer) {
      list.push({ id: 'doctor-info', label: 'Doctor Information' });
    }
    return list;
  }, [pkg]);

  useEffect(() => {
    if (sectionLinks.length === 0 || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveNavId(entry.target.id);
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 },
    );

    for (const sec of sectionLinks) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [sectionLinks]);

  const structuredData = useMemo(() => {
    if (!pkg || pkg.seo?.indexable === false) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: pkg.name,
      description: pkg.seo?.metaDescription || pkg.shortDescription,
      sku: pkg.packageCode || pkg.slug,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: (pkg.pricePaise / 100).toFixed(0),
        availability:
          pkg.availableInLocation !== false
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    };
  }, [pkg]);

  useSeoMeta({
    title: pkg?.seo?.metaTitle || (pkg ? `${pkg.name} | Pathline Diagnostics` : undefined),
    description: pkg?.seo?.metaDescription || pkg?.shortDescription,
    indexable: pkg?.seo?.indexable ?? true,
    structuredData,
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="bg-[#FFFCF2] py-8">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-14">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <div className="h-72 animate-pulse rounded-2xl border border-[#E9E5D8] bg-white" />
                <div className="h-56 animate-pulse rounded-2xl border border-[#E9E5D8] bg-white" />
              </div>
              <div className="h-96 animate-pulse rounded-2xl border border-[#E9E5D8] bg-white lg:col-span-4" />
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (isError) {
    return (
      <MainLayout>
        <div className="bg-[#FFFCF2] py-10">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-14">
            <div className="rounded-2xl border border-[#E9E5D8] bg-white p-8 text-center">
              <h1 className="text-xl font-bold text-[#101828]">Unable to load health package</h1>
              <p className="mt-2 text-sm text-[#667085]">
                Temporary connection issue while loading this health checkup package.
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

  if (!pkg) {
    return (
      <MainLayout>
        <div className="bg-[#FFFCF2] py-10">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-14">
            <EmptyState
              title="Health package not found"
              description="Explore approved preventive health packages available in your location."
              action={<YellowButton onClick={() => navigate('/packages')}>View Packages</YellowButton>}
            />
          </div>
        </div>
      </MainLayout>
    );
  }

  const cityName = effectiveCity || '';
  const unitPricePaise = quote?.unitPricePaise ?? pkg.pricePaise;
  const mrpPaise = quote?.mrpPaise ?? pkg.mrpPaise;
  const collectionChargePaise = quote?.collectionChargePaise ?? pkg.collectionChargesPaise ?? 0;
  const maxMembers = Math.max(1, Math.min(4, pkg.maxMembers ?? 4));
  const totalPaise =
    quote?.totalPaise ??
    (memberCount === 2 ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2) : pkg.pricePaise * memberCount) +
      collectionChargePaise;
  const perPersonPaise =
    quote?.perPersonPaise ??
    Math.round((totalPaise - collectionChargePaise) / Math.max(1, memberCount));
  const labName = quote?.laboratoryName ?? pkg.labName;
  const isAvailable =
    quote ? quote.available : pkg.availableInLocation !== false && unitPricePaise >= 100;

  const tests = pkg.includedTestDetails ?? [];
  const testCount = pkg.testCount || pkg.includedTests.length;
  const parameterCount = pkg.parameterCount;
  const hasCompleteTests = !pkg.incompleteCatalogue && (tests.length > 0 || pkg.includedTests.length > 0);
  const inCart = cartItems.some((i) => i.id === pkg.id);
  const disc = discountPercent(mrpPaise, unitPricePaise);

  const aliases = (pkg.aliases ?? []).filter((a) => a.toLowerCase() !== pkg.name.toLowerCase());
  const visibleAliases = showAllAliases ? aliases : aliases.slice(0, 3);

  const supportPhone = pkg.supportConfig?.supportPhone || '+91 1800-000-2400';
  const supportWhatsapp = (pkg.supportConfig?.supportWhatsapp || '9118000002400').replace(/\D/g, '');
  const whatsappMessage = encodeURIComponent(
    `Hello Pathline Diagnostics, I would like assistance booking ${pkg.name}${
      cityName ? ` in ${cityName}` : ''
    }.`,
  );

  const scrollToSection = (id: string) => {
    setActiveNavId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const syncCartAndNavigateCheckout = () => {
    addItem({
      id: pkg.id,
      kind: 'package',
      slug: pkg.slug,
      name: pkg.name,
      labId: pkg.labId,
      labName,
      pricePaise: Math.max(100, totalPaise - collectionChargePaise),
      mrpPaise: mrpPaise * memberCount,
      fastingRequired: pkg.fastingRequired,
      preparation: pkg.preparation,
      memberCount,
      maxMembers,
      twoMemberPricePaise: pkg.twoMemberPricePaise,
      memberPricingTiers: pkg.memberPricingTiers,
      city: selectedLocation?.cityName,
      pincode: selectedLocation?.pincode,
    });
  };

  const handleBook = () => {
    if (!isAvailable) {
      toast.error('This package is currently unavailable at your selected location.');
      return;
    }
    syncCartAndNavigateCheckout();
    navigate('/checkout');
  };

  const handleAddToCart = () => {
    if (!isAvailable) {
      toast.error('This package is currently unavailable at your selected location.');
      return;
    }
    syncCartAndNavigateCheckout();
    toast.success(`${pkg.name} added to cart (${memberCount} ${memberCount === 1 ? 'Member' : 'Members'})`);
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
        state: selectedLocation?.state || 'Uttarakhand',
        city: selectedLocation?.cityName || cityName || 'Haldwani',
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
      <div className="bg-[#FFFCF2] py-6 pb-32 sm:py-8 lg:pb-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-14">
          {/* 1. Dynamic Breadcrumb Navigation */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]"
          >
            <Link to="/" className="hover:text-[#101828]">
              Home
            </Link>
            <span>/</span>
            <Link to="/packages" className="hover:text-[#101828]">
              Health Checkup Packages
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

          {/* Unavailable Location Alert */}
          {!isAvailable ? (
            <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                <div>
                  <p className="text-sm font-bold text-[#991B1B]">
                    This package is currently unavailable at your selected location.
                  </p>
                  <p className="mt-0.5 text-xs text-[#7F1D1D]">
                    {cityName
                      ? `No active approved laboratory covers ${cityName} for this package.`
                      : 'Select a serviceable city to verify booking availability.'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="rounded-xl border border-[#DC2626]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  Change Location
                </button>
                <Link
                  to="/contact"
                  className="rounded-xl bg-[#101828] px-3.5 py-2 text-xs font-bold text-white"
                >
                  Contact Support
                </Link>
              </div>
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2.15fr)_minmax(310px,0.9fr)]">
            {/* LEFT COLUMN (~70%) */}
            <div className="min-w-0 space-y-6">
              {/* 2. Highlighted Package Hero Summary Card */}
              <section className="rounded-2xl border border-[#FFC700]/60 bg-[#FFF6D8] p-5 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  {pkg.featured ? (
                    <span className="inline-flex rounded-full bg-[#FFC700] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#101828]">
                      Featured Package
                    </span>
                  ) : null}
                  {pkg.medicalReviewStatus === 'PENDING' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E9E5D8] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#667085]">
                      <Info className="h-3 w-3 text-[#A16207]" /> Pending Clinical Sign-Off
                    </span>
                  ) : null}
                </div>

                <h1 className="mt-3 text-2xl font-extrabold leading-tight text-[#101828] sm:text-4xl">
                  {pkg.name}
                  {cityName ? ` in ${cityName}` : ''}
                </h1>

                {pkg.shortDescription ? (
                  <p className="mt-3 text-sm leading-relaxed text-[#344054] sm:text-base">
                    {pkg.shortDescription}
                  </p>
                ) : null}

                {/* Also Known As Aliases Chips */}
                {aliases.length > 0 ? (
                  <div className="mt-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                      Also Known As
                    </span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {visibleAliases.map((alias) => (
                        <span
                          key={alias}
                          className="rounded-full border border-[#E9E5D8] bg-white px-3 py-1 text-xs font-medium text-[#344054]"
                        >
                          {alias}
                        </span>
                      ))}
                      {aliases.length > 3 ? (
                        <button
                          type="button"
                          onClick={() => setShowAllAliases((prev) => !prev)}
                          className="rounded-full border border-[#FFC700] bg-white px-3 py-1 text-xs font-bold text-[#A16207] hover:bg-[#FFFBEB]"
                        >
                          {showAllAliases ? 'Show Less' : `+${aliases.length - 3} More`}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* White Package Information Summary Panel */}
                <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#E9E5D8] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
                  <SummaryCell
                    icon={pkg.homeCollection ? <Home /> : <Building2 />}
                    label="Available Via"
                    value={
                      pkg.homeCollection && pkg.labVisitAvailable !== false
                        ? 'Home Sample Collection & Lab Visit'
                        : pkg.homeCollection
                          ? 'Home Sample Collection'
                          : 'Laboratory Visit'
                    }
                  />
                  <SummaryCell
                    icon={<Users />}
                    label="Suitable For"
                    value={
                      pkg.recommendedPatientGroup ||
                      pkg.genderEligibility ||
                      (pkg.minimumAge ? `${pkg.minimumAge}+ years` : 'Adults & Clinical Review')
                    }
                  />
                  <button
                    type="button"
                    onClick={() => scrollToSection('tests-included')}
                    className="text-left transition hover:opacity-80"
                  >
                    <SummaryCell
                      icon={<FlaskConical />}
                      label="Tests & Parameters"
                      value={`${testCount} Tests • ${parameterCount} Parameters →`}
                    />
                  </button>
                  <SummaryCell
                    icon={<Clock />}
                    label="Earliest Reports In"
                    value={formatTurnaround(pkg.reportTurnaroundHours)}
                  />
                  <SummaryCell
                    icon={<Droplet />}
                    label="Preparation"
                    value={
                      pkg.fastingRequired
                        ? `${pkg.fastingHours ?? 8} Hours Fasting Required`
                        : 'No Fasting Required'
                    }
                  />
                  <SummaryCell
                    icon={<TestTube />}
                    label="Sample Type"
                    value={
                      pkg.sampleTypes && pkg.sampleTypes.length > 0
                        ? pkg.sampleTypes.join(', ')
                        : 'Blood'
                    }
                  />
                </div>
              </section>

              {/* 3. Sticky Section Navigation Bar (with Scroll-Spy) */}
              <div className="sticky top-[68px] z-20 rounded-xl border border-[#E9E5D8] bg-white/95 px-2 py-2 shadow-sm backdrop-blur">
                <nav
                  aria-label="Package sections"
                  className="flex items-center gap-1.5 overflow-x-auto"
                >
                  {sectionLinks.map((sec) => {
                    const isActive = activeNavId === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => scrollToSection(sec.id)}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                          isActive
                            ? 'bg-[#FFC700] text-[#101828]'
                            : 'text-[#667085] hover:bg-[#FFF6D8]/60 hover:text-[#101828]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* 4. Overview of [Package Name] */}
              <section
                id="overview"
                className="scroll-mt-36 rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8"
              >
                <h2 className="text-xl font-extrabold text-[#101828] sm:text-2xl">
                  Overview of {pkg.name}
                  {cityName ? ` in ${cityName}` : ''}
                </h2>

                {pkg.medicalContentBlocks && pkg.medicalContentBlocks.length > 0 ? (
                  <div className="mt-5 space-y-6">
                    {pkg.medicalContentBlocks.map((block) => (
                      <div key={block.blockId} className="border-t border-[#E9E5D8] pt-5 first:border-t-0 first:pt-0">
                        <h3 className="text-base font-bold text-[#101828]">{block.heading}</h3>
                        {block.content ? (
                          <p
                            className={`mt-2 text-sm leading-relaxed ${
                              block.contentType === 'WARNING_NOTE'
                                ? 'rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[#344054]'
                                : block.contentType === 'INFO_NOTE'
                                  ? 'rounded-xl border border-[#E9E5D8] bg-[#FFFCF2] p-3.5 text-[#344054]'
                                  : 'text-[#344054]'
                            }`}
                          >
                            {block.content}
                          </p>
                        ) : null}

                        {block.listItems && block.listItems.length > 0 ? (
                          block.contentType === 'NUMBERED_LIST' ? (
                            <ol className="mt-3 space-y-2 text-sm text-[#344054]">
                              {block.listItems.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF6D8] text-[11px] font-bold text-[#101828]">
                                    {idx + 1}
                                  </span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <ul className="mt-3 space-y-2 text-sm text-[#344054]">
                              {block.listItems.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          )
                        ) : null}

                        {block.tableRows && block.tableRows.length > 0 ? (
                          <div className="mt-3 overflow-x-auto rounded-xl border border-[#E9E5D8]">
                            <table className="w-full text-left text-xs">
                              <tbody className="divide-y divide-[#E9E5D8]">
                                {block.tableRows.map((row, idx) => (
                                  <tr key={idx}>
                                    <th className="bg-[#FFFCF2] px-3.5 py-2.5 font-semibold text-[#101828]">
                                      {row.label}
                                    </th>
                                    <td className="px-3.5 py-2.5 text-[#344054]">{row.value}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-[#344054]">
                    {pkg.description || pkg.shortDescription || 'Detailed medical overview is pending clinical review.'}
                  </p>
                )}
              </section>

              {/* 5. Dynamic Tests Included & Parameter Accordion */}
              <section
                id="tests-included"
                className="scroll-mt-36 rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#101828]">Tests Included</h2>
                    <p className="mt-1 text-sm text-[#667085]">
                      {pkg.name} includes{' '}
                      <strong className="text-[#101828]">{testCount}</strong>{' '}
                      {testCount === 1 ? 'test' : 'tests'} and{' '}
                      <strong className="text-[#101828]">{parameterCount}</strong>{' '}
                      {parameterCount === 1 ? 'parameter' : 'parameters'}.
                    </p>
                  </div>
                  {tests.length > 1 ? (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedTests(new Set(tests.map((test) => test.id)))}
                        className="text-xs font-bold text-[#A16207] hover:underline"
                      >
                        Expand All
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedTests(new Set())}
                        className="text-xs font-bold text-[#667085] hover:underline"
                      >
                        Collapse All
                      </button>
                    </div>
                  ) : null}
                </div>

                {!hasCompleteTests ? (
                  <div className="mt-5 rounded-xl bg-[#FFF6D8] p-4 text-sm text-[#344054]">
                    Included test information is pending laboratory configuration review.
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {tests.map((test) => {
                      const open = expandedTests.has(test.id);
                      const details = test.parameterDetails ?? [];
                      return (
                        <div
                          key={test.id}
                          className="overflow-hidden rounded-xl border border-[#E9E5D8] bg-white"
                        >
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => toggleTest(test.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FFF6D8]/40"
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF6D8] text-[#A16207]">
                                <FlaskConical className="h-4 w-4" />
                              </span>
                              <span className="min-w-0">
                                <strong className="block truncate text-sm font-bold text-[#101828]">
                                  {test.name}
                                </strong>
                                <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                                  <span>{test.parameterCount} parameters</span>
                                  {test.sampleType ? <span>• {test.sampleType}</span> : null}
                                </span>
                              </span>
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-[#667085] transition-transform ${
                                open ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {open ? (
                            <div className="border-t border-[#E9E5D8] bg-[#FFFCF2] px-4 py-4 text-sm text-[#344054]">
                              {test.description ? (
                                <p className="text-xs leading-relaxed text-[#667085]">
                                  {test.description}
                                </p>
                              ) : null}
                              {details.length > 0 ? (
                                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {details.map((param, idx) => (
                                    <li
                                      key={`${param.name}-${idx}`}
                                      className="flex items-start gap-2 rounded-lg border border-[#E9E5D8] bg-white px-3 py-2 text-xs"
                                    >
                                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A36A]" />
                                      <div>
                                        <span className="font-semibold text-[#101828]">
                                          {param.name}
                                          {param.abbreviation ? ` (${param.abbreviation})` : ''}
                                        </span>
                                        {param.unit ? (
                                          <span className="ml-1.5 text-[11px] text-[#667085]">
                                            • {param.unit}
                                          </span>
                                        ) : null}
                                        {param.description ? (
                                          <p className="mt-0.5 text-[11px] text-[#667085]">
                                            {param.description}
                                          </p>
                                        ) : null}
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : test.parameters.length > 0 ? (
                                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {test.parameters.map((parameter) => (
                                    <li key={parameter} className="text-xs text-[#344054]">
                                      • {parameter}
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                              {test.slug ? (
                                <Link
                                  to={`/tests/${test.slug}`}
                                  className="mt-3 inline-block text-xs font-bold text-[#A16207] hover:underline"
                                >
                                  View full {test.name} clinical details →
                                </Link>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 6. Verified Reference Ranges Table (only when verified data exists) */}
              {pkg.referenceRanges && pkg.referenceRanges.length > 0 ? (
                <section
                  id="reference-ranges"
                  className="scroll-mt-36 rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8"
                >
                  <h2 className="text-xl font-extrabold text-[#101828]">
                    Reference Range Information
                  </h2>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead>
                        <tr className="bg-[#FFF6D8] text-[#101828]">
                          <th className="rounded-l-lg px-3.5 py-2.5 font-bold">Parameter</th>
                          <th className="px-3.5 py-2.5 font-bold">Reference / Interval</th>
                          <th className="px-3.5 py-2.5 font-bold">Unit</th>
                          <th className="px-3.5 py-2.5 font-bold">Age Group</th>
                          <th className="rounded-r-lg px-3.5 py-2.5 font-bold">Sex / Context</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E9E5D8]">
                        {pkg.referenceRanges.map((row, idx) => (
                          <tr key={`${row.parameterName}-${idx}`}>
                            <td className="px-3.5 py-2.5 font-semibold text-[#101828]">
                              {row.parameterName}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#344054]">
                              {row.qualitativeReference ||
                                [row.comparator, row.lowerLimit, row.upperLimit ? `– ${row.upperLimit}` : '']
                                  .filter(Boolean)
                                  .join(' ') ||
                                'Lab-specific'}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#667085]">{row.unit || '—'}</td>
                            <td className="px-3.5 py-2.5 text-[#667085]">{row.ageRange || 'All'}</td>
                            <td className="px-3.5 py-2.5 text-[#667085]">
                              {row.applicableSex || row.physiologicalContext || 'General'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-[#667085]">
                    Reference intervals may vary depending on the laboratory, testing methodology,
                    age and other clinical factors. Please refer to your actual laboratory report
                    and consult your healthcare professional for interpretation.
                  </p>
                </section>
              ) : null}

              {/* 7. Location-Based Availability & Pricing Table */}
              {pkg.cityPrices && pkg.cityPrices.length > 0 ? (
                <section className="rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8">
                  <h2 className="text-xl font-extrabold text-[#101828]">
                    {pkg.name} Price in Other Locations
                  </h2>
                  <p className="mt-1 text-xs text-[#667085]">
                    Showing actual approved Pathline locations offering this health checkup package.
                  </p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#FFF6D8] text-[#101828]">
                          <th className="rounded-l-lg px-4 py-3 font-bold">Location</th>
                          <th className="px-4 py-3 font-bold">Availability</th>
                          <th className="px-4 py-3 font-bold">Price</th>
                          <th className="rounded-r-lg px-4 py-3 font-bold">Select</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E9E5D8]">
                        {pkg.cityPrices.map((row) => (
                          <tr key={`${row.city}-${row.state}`}>
                            <td className="px-4 py-3 font-semibold text-[#101828]">
                              {row.city}, {row.state}
                            </td>
                            <td className="px-4 py-3 font-medium text-[#16A36A]">Available</td>
                            <td className="px-4 py-3 font-bold text-[#101828]">
                              {formatInr(row.pricePaise)}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedLocation({
                                    cityId: toSlug(row.city),
                                    cityName: row.city,
                                    state: row.state,
                                    serviceabilityStatus: 'available',
                                  });
                                  navigate(`/packages/${toSlug(row.city)}/${pkg.slug}`);
                                }}
                                className="font-bold text-[#A16207] hover:underline"
                              >
                                View Package →
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              {/* 8. Frequently Asked Questions */}
              <section
                id="faqs"
                className="scroll-mt-36 rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8"
              >
                <h2 className="text-xl font-extrabold text-[#101828]">
                  Frequently Asked Questions
                </h2>
                <div className="mt-4 divide-y divide-[#E9E5D8]">
                  {pkg.resolvedFaqs && pkg.resolvedFaqs.length > 0 ? (
                    pkg.resolvedFaqs.map((faq) => (
                      <details key={faq.faqId} className="group py-4">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-[#101828]">
                          <span>{faq.question}</span>
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#667085] transition group-open:rotate-180" />
                        </summary>
                        <p className="mt-2 text-sm leading-relaxed text-[#344054]">{faq.answer}</p>
                      </details>
                    ))
                  ) : (
                    <p className="py-4 text-sm text-[#667085]">
                      Package-specific FAQs are pending editorial verification.
                    </p>
                  )}
                </div>
              </section>

              {/* 9. Optional Doctor / Medical Reviewer Information (only when globally enabled & configured) */}
              {pkg.medicalReviewer ? (
                <section
                  id="doctor-info"
                  className="scroll-mt-36 rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Medical Reviewer Information
                  </p>
                  <div className="mt-4 flex items-center gap-4">
                    {pkg.medicalReviewer.profileImage ? (
                      <img
                        src={pkg.medicalReviewer.profileImage}
                        alt={pkg.medicalReviewer.name}
                        className="h-14 w-14 rounded-full object-cover"
                      />
                    ) : null}
                    <div>
                      <h2 className="text-base font-bold text-[#101828]">
                        {pkg.medicalReviewer.name}
                      </h2>
                      <p className="text-xs text-[#344054]">
                        {pkg.medicalReviewer.qualification} • {pkg.medicalReviewer.specialization}
                      </p>
                      {pkg.medicalReviewer.registrationNumber ? (
                        <p className="mt-0.5 text-xs text-[#667085]">
                          Reg: {pkg.medicalReviewer.registrationNumber}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </section>
              ) : null}

              {/* 10. Related Packages, Popular Tests & Disease Categories */}
              {pkg.relatedPackages && pkg.relatedPackages.length > 0 ? (
                <section className="rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8">
                  <h2 className="text-xl font-extrabold text-[#101828]">
                    Related Health Checkup Packages
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {pkg.relatedPackages.map((item) => (
                      <Link
                        key={item.id}
                        to={`/health-packages/${item.slug}`}
                        className="flex flex-col justify-between rounded-xl border border-[#E9E5D8] bg-[#FFFCF2] p-4 transition hover:border-[#FFC700] hover:bg-[#FFF6D8]/40"
                      >
                        <div>
                          <h3 className="text-sm font-bold text-[#101828]">{item.name}</h3>
                          <p className="mt-1 line-clamp-2 text-xs text-[#667085]">
                            {item.shortDescription}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#667085]">
                            {item.parameterCount} Parameters
                          </span>
                          <span className="font-extrabold text-[#101828]">
                            {formatInr(item.pricePaise)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}

              {pkg.popularTests && pkg.popularTests.length > 0 ? (
                <section className="rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8">
                  <h2 className="text-lg font-extrabold text-[#101828]">
                    Most Popular Laboratory Tests
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {pkg.popularTests.map((t) => (
                      <Link
                        key={t.id}
                        to={`/tests/${t.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E5D8] bg-[#FFFCF2] px-3 py-1.5 text-xs font-semibold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF6D8]"
                      >
                        <FlaskConical className="h-3.5 w-3.5 text-[#A16207]" />
                        <span>{t.shortName || t.name}</span>
                        <span className="text-[#667085]">• {formatInr(t.pricePaise)}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}

              {diseaseCategories.length > 0 ? (
                <section className="rounded-2xl border border-[#E9E5D8] bg-white p-5 sm:p-8">
                  <h2 className="text-lg font-extrabold text-[#101828]">
                    Explore Disease Categories
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {diseaseCategories.map((cat) => {
                      const CatIcon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                      return (
                        <Link
                          key={cat.id}
                          to={`/health-categories/${cat.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9E5D8] bg-[#FFFCF2] px-3 py-2 text-xs font-semibold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF6D8]"
                        >
                          <CatIcon className="h-3.5 w-3.5 text-[#A16207]" />
                          <span>{cat.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ) : null}
            </div>

            {/* RIGHT COLUMN (~30% Sticky Booking & Need Help Support) */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-4">
                <div className="rounded-2xl border border-[#E9E5D8] bg-white p-6 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Package Pricing & Booking
                  </p>
                  <h2 className="mt-1 text-base font-bold text-[#101828]">{pkg.name}</h2>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-[#101828]">
                      {formatInr(totalPaise)}
                    </span>
                    {mrpPaise > unitPricePaise ? (
                      <span className="text-sm text-[#667085] line-through">
                        {formatInr(mrpPaise * memberCount)}
                      </span>
                    ) : null}
                    {disc > 0 ? (
                      <StatusBadge tone="success">{disc}% off</StatusBadge>
                    ) : null}
                  </div>
                  {memberCount > 1 ? (
                    <p className="mt-1 text-xs text-[#667085]">
                      {formatInr(perPersonPaise)} per person • {memberCount} members
                    </p>
                  ) : null}

                  {/* Location & Lab info */}
                  <div className="mt-4 space-y-2 border-t border-[#E9E5D8] pt-4 text-xs text-[#344054]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
                        <span>{cityName || 'All Serviceable Cities'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setLocationModalOpen(true)}
                        className="font-bold text-[#A16207] hover:underline"
                      >
                        Change
                      </button>
                    </div>
                    <p className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#16A36A]" />
                      <span>Lab: {labName}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Home className="h-3.5 w-3.5 text-[#16A36A]" />
                      <span>
                        Home Collection:{' '}
                        {collectionChargePaise === 0
                          ? 'Free'
                          : formatInr(collectionChargePaise)}
                      </span>
                    </p>
                  </div>

                  {/* Members Toggle (1..maxMembers) */}
                  <div className="mt-4">
                    <span className="block text-xs font-bold text-[#344054]">Members</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {Array.from({ length: maxMembers }, (_, i) => (i + 1) as 1 | 2 | 3 | 4).map(
                        (count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => setMemberCount(count)}
                            className={`h-9 rounded-xl border text-xs font-bold transition ${
                              memberCount === count
                                ? 'border-[#FFC700] bg-[#FFF6D8] text-[#101828]'
                                : 'border-[#E9E5D8] bg-white text-[#667085] hover:border-[#FFC700]'
                            }`}
                          >
                            {count === 1 ? '1 Member' : `${count} Members`}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    <button
                      type="button"
                      disabled={!isAvailable || inCart}
                      onClick={handleAddToCart}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFC700] px-4 text-sm font-extrabold text-[#101828] shadow-sm transition hover:bg-[#FFD000] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {inCart ? (
                        <>
                          <Check className="h-4 w-4 text-[#16A36A]" />
                          Added to Cart
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          Add to Cart
                        </>
                      )}
                    </button>
                    <YellowButton
                      variant="outline"
                      className="w-full"
                      size="lg"
                      disabled={!isAvailable}
                      onClick={handleBook}
                    >
                      {isAvailable ? 'Book Now →' : 'Unavailable Here'}
                    </YellowButton>
                  </div>
                </div>

                {/* Need Help? Support Card */}
                <div className="rounded-2xl border border-[#E9E5D8] bg-[#FFF6D8] p-5">
                  <h3 className="text-base font-extrabold text-[#101828]">Need Help?</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#344054]">
                    Contact our support team for assistance with tests, reports or bookings.
                  </p>
                  <div className="mt-4 space-y-2">
                    <a
                      href={`https://wa.me/${supportWhatsapp}?text=${whatsappMessage}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#16A36A] px-4 text-xs font-bold text-white transition hover:bg-[#15803D]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp to Book
                    </a>
                    <a
                      href={`tel:${supportPhone.replace(/\s+/g, '')}`}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E9E5D8] bg-white px-4 text-xs font-bold text-[#101828] transition hover:border-[#FFC700]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#A16207]" />
                      Call {supportPhone}
                    </a>
                    <button
                      type="button"
                      onClick={() => setCallbackOpen(true)}
                      className="w-full pt-1 text-center text-xs font-bold text-[#A16207] hover:underline"
                    >
                      Or Request an Instant Callback
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sticky Booking Action Bar */}
      <div className="fixed bottom-14 left-0 right-0 z-30 flex items-center justify-between border-t border-[#E9E5D8] bg-white px-4 py-3 shadow-lg lg:hidden">
        <div>
          <p className="text-[11px] font-medium text-[#667085]">
            {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
          </p>
          <p className="text-lg font-extrabold text-[#101828]">{formatInr(totalPaise)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!isAvailable || inCart}
            onClick={handleAddToCart}
            aria-label="Add to cart"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E9E5D8] bg-[#FFFCF2] px-3 text-xs font-bold text-[#101828] disabled:opacity-45"
          >
            <ShoppingCart className="h-4 w-4" />
          </button>
          <YellowButton disabled={!isAvailable} onClick={handleBook}>
            {isAvailable ? 'Book Now →' : 'Unavailable'}
          </YellowButton>
        </div>
      </div>

      {/* Callback Modal */}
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
                className="mt-1 h-11 w-full rounded-[8px] border border-[#E9E5D8] px-3 text-sm"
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
                className="mt-1 h-11 w-full rounded-[8px] border border-[#E9E5D8] px-3 text-sm"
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

function SummaryCell({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF6D8] text-[#A16207] [&>svg]:h-4 [&>svg]:w-4">
        {icon}
      </span>
      <div className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
          {label}
        </span>
        <strong className="mt-0.5 block text-xs font-bold leading-snug text-[#101828]">
          {value}
        </strong>
      </div>
    </div>
  );
}
