import {sanitizeRichHtml} from '@pathline/admin-portal';
import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  FlaskConical,
  Home,
  Info,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { AccordionItem, EmptyState, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { useTestBySlug } from '../hooks/useMarketplace';
import { customerApiClient } from '../services/marketplaceService';
import { useCartStore } from '../stores/cartStore';
import { useLocationStore } from '../stores/locationStore';
import { discountPercent, formatInr, formatTurnaround } from '../utils/format';
import type { TestParameterGroup } from '../types/marketplace';

interface TestQuoteResponse {
  kind: 'TEST';
  itemId: string;
  memberCount: 1 | 2;
  unitPricePaise: number;
  mrpPaise: number;
  perPersonPaise: number;
  collectionChargePaise: number;
  totalPaise: number;
  laboratoryName: string;
  available: boolean;
}

const ParameterGroupAccordion: React.FC<{
  group: TestParameterGroup;
  defaultOpen?: boolean;
}> = ({ group, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-xl border border-[#E7E5DC] bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FFFBEB]/60"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-[#101828]">{group.title}</span>
            {group.sampleType ? (
              <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475467]">
                {group.sampleType}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-xs font-bold text-[#946200]">
            {group.parameterCount} {group.parameterCount === 1 ? 'Parameter' : 'Parameters'}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[#475467] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {open ? (
        <div className="border-t border-[#E7E5DC] bg-[#FFFCF2]/60 px-4 py-3">
          <ul className="divide-y divide-[#E7E5DC]/70">
            {group.parameters.map((param, idx) => (
              <li
                key={param.parameterCode || `${param.name}-${idx}`}
                className="py-2.5 first:pt-1 last:pb-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                    <span className="text-sm font-semibold text-[#101828]">{param.name}</span>
                    {param.abbreviation ? (
                      <span className="rounded bg-[#FFF4C2] px-1.5 py-0.5 text-[10px] font-bold text-[#946200]">
                        {param.abbreviation}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475467]">
                    {param.specimenType ? (
                      <span className="rounded-md border border-[#E7E5DC] bg-white px-2 py-0.5">
                        {param.specimenType}
                      </span>
                    ) : null}
                    {param.unit ? (
                      <span className="rounded-md border border-[#E7E5DC] bg-white px-2 py-0.5 font-medium">
                        Unit: {param.unit}
                      </span>
                    ) : null}
                  </div>
                </div>
                {param.description ? (
                  <p className="mt-1 pl-6 text-xs leading-relaxed text-[#475467]">
                    {param.description}
                  </p>
                ) : null}
                {param.referenceRangeNote ? (
                  <p className="mt-1 pl-6 text-[11px] italic text-[#667085]">
                    {param.referenceRangeNote}
                  </p>
                ) : null}
                {param.interpretationNotes ? (
                  <p className="mt-1 pl-6 text-[11px] text-[#475467]">
                    {param.interpretationNotes}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};

export const TestDetailsPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { selectedLocation, setModalOpen } = useLocationStore();
  const openLocationModal = () => setModalOpen(true);
  const { items, addItem } = useCartStore();
  const [memberCount, setMemberCount] = useState<1 | 2>(1);

  const {
    data: test,
    isLoading,
    isError,
    refetch,
  } = useTestBySlug(slug, {
    city: selectedLocation?.cityName,
    pincode: selectedLocation?.pincode,
  });

  const { data: quote } = useQuery({
    queryKey: [
      'test-quote',
      test?.id ?? '',
      memberCount,
      selectedLocation?.cityName ?? '',
      selectedLocation?.pincode ?? '',
    ],
    queryFn: () =>
      customerApiClient.post<TestQuoteResponse>('/catalog/bookings/quote', {
        testId: test!.id,
        memberCount,
        city: selectedLocation?.cityName,
        pincode: selectedLocation?.pincode,
      }),
    enabled: Boolean(test?.id),
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="bg-white py-8">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <div className="h-56 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white" />
                <div className="h-48 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white" />
              </div>
              <div className="h-80 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white lg:col-span-4" />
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
              <h1 className="text-xl font-bold text-[#101828]">Unable to load diagnostic test</h1>
              <p className="mt-2 text-sm text-[#475467]">
                Please check your connection and retry loading test specifications.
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

  if (!test) {
    return (
      <MainLayout>
        <div className="bg-white py-10">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
            <EmptyState
              title="Diagnostic test not found"
              description="The requested test could not be found. Explore our diagnostic catalog for available tests."
              action={<YellowButton onClick={() => navigate('/tests')}>Browse Lab Tests</YellowButton>}
            />
          </div>
        </div>
      </MainLayout>
    );
  }

  const inCart = items.some((i) => i.id === test.id);
  const calculatedCount = test.calculatedParameterCount ?? test.parameterCount;
  const primaryCategory = test.categories?.[0];
  const primaryOffering = test.offerings?.[0];
  const isAvailable =
    quote ? quote.available : test.availableInLocation !== false && test.pricePaise >= 100;
  const displayUnitPrice = quote?.unitPricePaise ?? test.pricePaise;
  const displayMrp = quote?.mrpPaise ?? test.mrpPaise;
  const displayCollectionCharges = quote?.collectionChargePaise ?? test.collectionChargesPaise ?? 0;
  const displayTotalPayable =
    quote?.totalPaise ?? test.pricePaise * memberCount + displayCollectionCharges;
  const displayPerPerson = quote?.perPersonPaise ?? test.pricePaise;
  const displayLabName = quote?.laboratoryName ?? primaryOffering?.laboratoryName ?? test.labName;
  const disc = discountPercent(displayMrp, displayUnitPrice);

  const handleBookNow = () => {
    if (!isAvailable) {
      toast.error('This test is currently unavailable at your selected location.');
      return;
    }
    navigate(`/booking?testId=${test.id}&memberCount=${memberCount}`);
  };

  const handleAddToCart = () => {
    if (!isAvailable) {
      toast.error('This test is currently unavailable at your selected location.');
      return;
    }
    if (!inCart) {
      addItem({
        id: test.id,
        kind: 'test',
        slug: test.slug,
        name: test.name,
        labId: primaryOffering?.laboratoryId ?? test.labId,
        labName: displayLabName,
        pricePaise: displayTotalPayable,
        mrpPaise: displayMrp * memberCount,
        fastingRequired: test.fastingRequired,
        preparation: test.preparation,
        memberCount,
      });
      toast.success(`${test.shortName || test.name} added to cart`);
    }
  };

  return (
    <MainLayout>
      <div className="bg-white py-6 pb-32 sm:py-8 lg:pb-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[#475467]"
          >
            <Link to="/" className="hover:text-[#101828]">
              Home
            </Link>
            <span>/</span>
            <Link to="/tests" className="hover:text-[#101828]">
              Lab Tests
            </Link>
            {primaryCategory ? (
              <>
                <span>/</span>
                <Link
                  to={`/health-categories/${primaryCategory.slug}`}
                  className="hover:text-[#101828]"
                >
                  {primaryCategory.name}
                </Link>
              </>
            ) : null}
            <span>/</span>
            <span className="font-semibold text-[#101828]">{test.name}</span>
          </nav>

          {/* Location Unavailability Alert Banner */}
          {!isAvailable ? (
            <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                <div>
                  <p className="text-sm font-bold text-[#991B1B]">
                    This test is currently unavailable at your selected location.
                  </p>
                  <p className="mt-0.5 text-xs text-[#7F1D1D]">
                    {selectedLocation?.cityName
                      ? `No active partner laboratory covers ${selectedLocation.cityName}${
                          selectedLocation.pincode ? ` (${selectedLocation.pincode})` : ''
                        } for this offering right now.`
                      : 'Select a serviceable city or PIN code to verify booking availability.'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={openLocationModal}
                  className="rounded-xl border border-[#DC2626]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  Change Location
                </button>
                <Link
                  to="/contact"
                  className="rounded-xl bg-[#101828] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1F2937]"
                >
                  Contact Support
                </Link>
              </div>
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Content Area (~67%) */}
            <div className="space-y-6 lg:col-span-8">
              {/* A. Test Overview */}
              <section className="rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="yellow">
                    <FlaskConical className="h-3 w-3" />
                    {calculatedCount} {calculatedCount === 1 ? 'Parameter' : 'Parameters'}
                  </StatusBadge>
                  {test.homeCollection ? (
                    <StatusBadge tone="success">
                      <Home className="h-3 w-3" /> Home Collection Available
                    </StatusBadge>
                  ) : null}
                  {test.labVisitAvailable !== false ? (
                    <StatusBadge tone="neutral">
                      <Building2 className="h-3 w-3" /> Lab Visit Available
                    </StatusBadge>
                  ) : null}
                  {test.contentReviewStatus === 'PENDING_REVIEW' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E7E5DC] bg-[#FFFCF2] px-2.5 py-0.5 text-[11px] font-medium text-[#475467]">
                      <Info className="h-3 w-3 text-[#A16207]" /> Pending Clinical Sign-Off
                    </span>
                  ) : null}
                </div>

                <h1 className="mt-3 text-2xl font-extrabold text-[#101828] sm:text-3xl">
                  {test.name}
                </h1>
                {test.shortName && test.shortName !== test.name ? (
                  <p className="mt-1 text-xs font-semibold text-[#A16207]">
                    Common Abbreviation: {test.shortName}
                    {test.aliases && test.aliases.length > 0
                      ? ` • Also known as: ${test.aliases.join(', ')}`
                      : ''}
                  </p>
                ) : null}

                {test.categories && test.categories.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {test.categories.map((cat) => (
                      <Link
                        key={cat.slug}
                        to={`/health-categories/${cat.slug}`}
                        className="rounded-full border border-[#E7E5DC] bg-[#FFFCF2] px-3 py-1 text-xs font-semibold text-[#101828] transition hover:border-[#FDEC00] hover:bg-[#FFF4C2]"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                ) : null}

                <p className="mt-4 text-sm leading-relaxed text-[#475467] sm:text-base">
                  {test.shortDescription || test.description}
                </p>

                <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#FDEC00]/40 bg-[#FFFBEB] p-4 sm:grid-cols-3">
                  <div className="flex items-center gap-3">
                    <Droplets className="h-5 w-5 shrink-0 text-[#A16207]" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-[#475467]">
                        Sample Type
                      </p>
                      <p className="text-xs font-bold text-[#101828]">{test.sampleType}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 shrink-0 text-[#A16207]" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-[#475467]">
                        Report Time
                      </p>
                      <p className="text-xs font-bold text-[#101828]">
                        {formatTurnaround(test.reportTurnaroundHours)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <FlaskConical className="h-5 w-5 shrink-0 text-[#A16207]" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-[#475467]">Fasting</p>
                      <p className="text-xs font-bold text-[#101828]">
                        {test.fastingRequired
                          ? `${test.fastingHours ?? 8} Hours Required`
                          : 'No Fasting Required'}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* G. Dynamic Tests Included & Parameters Accordion */}
              <section className="rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-[#101828]">Tests Included</h2>
                <p className="mt-1 text-sm text-[#475467]">
                  This test includes{' '}
                  <span className="font-bold text-[#101828]">{calculatedCount}</span>{' '}
                  {calculatedCount === 1 ? 'parameter' : 'parameters'}.
                </p>

                {test.parameterGroups && test.parameterGroups.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {test.parameterGroups.map((group, idx) => (
                      <ParameterGroupAccordion
                        key={group.groupId}
                        group={group}
                        defaultOpen={idx === 0}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl border border-[#E7E5DC] bg-[#FFFCF2] p-4 text-xs text-[#475467]">
                    Detailed parameter breakdown is pending laboratory configuration for this
                    offering.
                  </p>
                )}
              </section>

              {/* B, C, D, E: Clinical Overview */}
              {test.aboutTest ||
              test.clinicalPurpose ||
              test.whatItMeasures ||
              (test.indications && test.indications.length > 0) ? (
                <section className="space-y-5 rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                  {test.aboutTest ? (
                    <div>
                      <h2 className="text-lg font-bold text-[#101828]">About the Test</h2>
                      <div className="mt-2 text-sm leading-relaxed text-[#475467]" dangerouslySetInnerHTML={{__html:sanitizeRichHtml(test.aboutTest)}}/>
                      {test.limitations ? (
                        <p className="mt-2 text-xs leading-relaxed text-[#667085]">
                          <strong>Clinical Limitations:</strong> {test.limitations}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {test.clinicalPurpose ? (
                    <div className="border-t border-[#E7E5DC] pt-4">
                      <h3 className="text-base font-bold text-[#101828]">Why Is This Test Done?</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475467]">
                        {test.clinicalPurpose}
                      </p>
                    </div>
                  ) : null}

                  {test.indications && test.indications.length > 0 ? (
                    <div className="border-t border-[#E7E5DC] pt-4">
                      <h3 className="text-base font-bold text-[#101828]">
                        Who May Need This Test?
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-sm text-[#475467]">
                        {test.indications.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {test.whatItMeasures ? (
                    <div className="border-t border-[#E7E5DC] pt-4">
                      <h3 className="text-base font-bold text-[#101828]">
                        What Does This Test Measure?
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475467]">
                        {test.whatItMeasures}
                      </p>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* F & H: Preparation & Understanding Results */}
              <section className="space-y-5 rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-[#101828]">Test Preparation</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475467]">{test.preparation}</p>
                  <p className="mt-2 rounded-xl bg-[#FFFCF2] px-3.5 py-2.5 text-xs text-[#475467]">
                    Never discontinue prescribed medications without consulting your healthcare
                    professional first.
                  </p>
                </div>

                {test.generalResultInformation ? (
                  <div className="border-t border-[#E7E5DC] pt-4">
                    <h2 className="text-lg font-bold text-[#101828]">Understanding Test Results</h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                      {test.generalResultInformation}
                    </p>
                    <p className="mt-2 text-xs text-[#667085]">
                      Note: Normal reference intervals vary depending on laboratory methodology,
                      reporting units, age, biological sex, pregnancy status, and individual
                      clinical factors. Always interpret results with a qualified physician.
                    </p>
                  </div>
                ) : null}
              </section>

              {/* K. Optional Medical Reviewer Section (only if configured and active) */}
              {test.medicalReviewer ? (
                <section className="rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                    Medically Reviewed By
                  </p>
                  <div className="mt-3 flex items-center gap-4">
                    {test.medicalReviewer.profileImage ? (
                      <img
                        src={test.medicalReviewer.profileImage}
                        alt={test.medicalReviewer.name}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : null}
                    <div>
                      <p className="text-sm font-bold text-[#101828]">
                        {test.medicalReviewer.name}
                      </p>
                      <p className="text-xs text-[#475467]">
                        {test.medicalReviewer.qualification} •{' '}
                        {test.medicalReviewer.specialization}
                      </p>
                    </div>
                  </div>
                </section>
              ) : null}

              {/* I. FAQs */}
              {test.faqs.length > 0 ? (
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-[#101828]">Frequently Asked Questions</h2>
                  {test.faqs.map((faq) => (
                    <AccordionItem key={faq.q} question={faq.q} answer={faq.a} />
                  ))}
                </section>
              ) : null}

              {/* J. Related Laboratory Tests */}
              {test.relatedTests && test.relatedTests.length > 0 ? (
                <section className="rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#101828]">Related Laboratory Tests</h2>
                    {primaryCategory ? (
                      <Link
                        to={`/health-categories/${primaryCategory.slug}`}
                        className="text-xs font-bold text-[#A16207] hover:underline"
                      >
                        View all in {primaryCategory.name} →
                      </Link>
                    ) : null}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {test.relatedTests.map((rel) => (
                      <Link
                        key={rel.id}
                        to={`/tests/${rel.slug}`}
                        className="flex flex-col justify-between rounded-xl border border-[#E7E5DC] bg-[#FFFCF2]/50 p-4 transition hover:border-[#FDEC00] hover:bg-[#FFFBEB]"
                      >
                        <div>
                          <p className="text-sm font-bold text-[#101828]">{rel.name}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-[#475467]">
                            {rel.shortDescription || rel.sampleType}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#475467]">
                            {rel.parameterCount}{' '}
                            {rel.parameterCount === 1 ? 'Parameter' : 'Parameters'}
                          </span>
                          <span className="font-extrabold text-[#101828]">
                            {formatInr(rel.pricePaise)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            {/* Right Sticky Booking Summary (~33%) */}
            <aside className="hidden lg:block lg:col-span-4">
              <div className="sticky top-28 rounded-2xl border border-[#E7E5DC] bg-white p-6 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                  Booking Summary
                </p>
                <h2 className="mt-1.5 text-base font-bold text-[#101828]">{test.name}</h2>

                {selectedLocation?.cityName ? (
                  <button
                    type="button"
                    onClick={openLocationModal}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#475467] hover:text-[#101828]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
                    <span>
                      Location:{' '}
                      <strong className="text-[#101828]">{selectedLocation.cityName}</strong>
                    </span>
                  </button>
                ) : null}

                {/* Member Selector */}
                <div className="mt-4">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475467]">
                    <Users className="h-3.5 w-3.5 text-[#A16207]" /> Members
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([1, 2] as const).map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setMemberCount(count)}
                        className={`h-9 rounded-xl border text-xs font-bold transition ${
                          memberCount === count
                            ? 'border-[#FDEC00] bg-[#FFF4C2] text-[#101828]'
                            : 'border-[#E7E5DC] bg-white text-[#475467] hover:border-[#FDEC00]'
                        }`}
                      >
                        {count === 1 ? '1 Member' : '2 Members'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="mt-5 space-y-2 border-t border-[#E7E5DC] pt-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-[#101828]">
                      {formatInr(displayTotalPayable)}
                    </span>
                    {displayMrp > displayUnitPrice ? (
                      <span className="text-sm text-[#667085] line-through">
                        {formatInr(displayMrp * memberCount)}
                      </span>
                    ) : null}
                    {disc > 0 ? (
                      <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                        {disc}% off
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#475467]">
                    {test.diagnosticBrand && <span className="block font-semibold text-[#101828]">{test.diagnosticBrand}</span>}
                    Selected Lab: <strong className="text-[#101828]">{displayLabName}</strong>
                  </p>
                  <div className="space-y-1.5 pt-2 text-xs text-[#475467]">
                    <div className="flex justify-between">
                      <span>Price per person</span>
                      <span className="font-semibold text-[#101828]">
                        {formatInr(displayPerPerson)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Home collection charges</span>
                      <span className="font-semibold text-[#101828]">
                        {displayCollectionCharges === 0
                          ? 'Free'
                          : formatInr(displayCollectionCharges)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Report turnaround</span>
                      <span className="font-semibold text-[#101828]">
                        {formatTurnaround(test.reportTurnaroundHours)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#E7E5DC] pt-4 text-xs text-[#344054]">
                  <p className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" />
                    Verified digital report in your private locker
                  </p>
                </div>

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    disabled={!isAvailable}
                    onClick={handleBookNow}
                    className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#F97316] px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#EA580C] active:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isAvailable ? 'Book Now' : 'Unavailable Here'}
                  </button>
                  <YellowButton
                    variant="outline"
                    className="w-full"
                    disabled={!isAvailable || inCart}
                    onClick={handleAddToCart}
                  >
                    {inCart ? 'Already in Cart' : 'Add to Cart'}
                  </YellowButton>
                </div>

                <Link
                  to="/compare"
                  className="mt-4 block text-center text-xs font-semibold text-[#A16207] hover:underline"
                >
                  Compare this test across other labs →
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Compact Mobile Bottom Booking Action Bar */}
      <div className="fixed bottom-14 left-0 right-0 z-20 flex items-center justify-between border-t border-[#E7E5DC] bg-white px-4 py-3 shadow-lg lg:hidden">
        <div>
          <p className="text-[11px] font-medium text-[#475467]">
            Total ({memberCount} {memberCount === 1 ? 'Member' : 'Members'})
          </p>
          <p className="text-lg font-extrabold text-[#101828]">{formatInr(displayTotalPayable)}</p>
        </div>
        <button
          type="button"
          disabled={!isAvailable}
          onClick={handleBookNow}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F97316] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#EA580C] active:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isAvailable ? 'Book Now' : 'Unavailable'}
        </button>
      </div>
    </MainLayout>
  );
};
