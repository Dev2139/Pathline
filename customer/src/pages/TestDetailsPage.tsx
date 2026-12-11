import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Droplets, FlaskConical, Home, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { AccordionItem, EmptyState, LoadingSkeleton, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { useTestBySlug } from '../hooks/useMarketplace';
import { useCartStore } from '../stores/cartStore';
import { formatInr, formatTurnaround } from '../utils/format';

export const TestDetailsPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: test, isLoading } = useTestBySlug(slug);
  const { items, addItem } = useCartStore();

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
          <LoadingSkeleton count={2} className="lg:grid-cols-2" />
        </div>
      </MainLayout>
    );
  }

  if (!test) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
          <EmptyState
            title="Diagnostic test not found"
            description="The requested test could not be found. Explore our catalog for available tests."
            action={<YellowButton onClick={() => navigate('/tests')}>Browse Lab Tests</YellowButton>}
          />
        </div>
      </MainLayout>
    );
  }

  const inCart = items.some((i) => i.id === test.id);

  const handleBookNow = () => {
    if (!inCart) {
      addItem({
        id: test.id,
        kind: 'test',
        slug: test.slug,
        name: test.name,
        labId: test.labId,
        labName: test.labName,
        pricePaise: test.pricePaise,
        mrpPaise: test.mrpPaise,
        fastingRequired: test.fastingRequired,
        preparation: test.preparation,
      });
    }
    navigate('/cart');
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 pb-24 sm:px-8 lg:px-16 lg:pb-12">
        <nav aria-label="Breadcrumb" className="text-xs text-[#667085]">
          <Link to="/" className="hover:text-[#101828]">Home</Link> /{' '}
          <Link to="/tests" className="hover:text-[#101828]">Lab Tests</Link> /{' '}
          <span className="font-semibold text-[#101828]">{test.name}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap gap-2">
                <StatusBadge tone="yellow">{test.parameterCount} Parameters</StatusBadge>
                {test.homeCollection ? (
                  <StatusBadge tone="success">
                    <Home className="h-3 w-3" /> Home Collection Available
                  </StatusBadge>
                ) : null}
              </div>
              <h1 className="mt-3 text-2xl font-extrabold text-[#101828] sm:text-4xl">
                {test.name}
              </h1>
              <p className="mt-2 text-sm text-[#667085]">
                Offered by <span className="font-semibold text-[#101828]">{test.labName}</span>
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#344054] sm:text-base">
                {test.description}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl bg-[#FFF9E5] p-4 sm:grid-cols-3">
                <div className="flex items-center gap-3">
                  <Droplets className="h-5 w-5 text-[#A16207]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#667085]">Sample Type</p>
                    <p className="text-xs font-bold text-[#101828]">{test.sampleType}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-[#A16207]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#667085]">Report Time</p>
                    <p className="text-xs font-bold text-[#101828]">
                      {formatTurnaround(test.reportTurnaroundHours)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <FlaskConical className="h-5 w-5 text-[#A16207]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#667085]">Fasting</p>
                    <p className="text-xs font-bold text-[#101828]">
                      {test.fastingRequired ? `${test.fastingHours ?? 8} Hours Required` : 'Not Required'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <h2 className="text-lg font-bold text-[#101828]">Preparation Instructions</h2>
              <p className="mt-2 text-sm text-[#344054]">{test.preparation}</p>

              <h3 className="mt-6 text-base font-bold text-[#101828]">
                Included Parameters ({test.parameters.length} key markers shown)
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {test.parameters.map((param) => (
                  <li key={param} className="flex items-center gap-2 text-sm text-[#344054]">
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    <span>{param}</span>
                  </li>
                ))}
              </ul>
            </div>

            {test.faqs.length > 0 ? (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#101828]">Test FAQs</h2>
                {test.faqs.map((faq) => (
                  <AccordionItem key={faq.q} question={faq.q} answer={faq.a} />
                ))}
              </div>
            ) : null}
          </div>

          <aside className="hidden lg:block lg:col-span-4">
            <div className="sticky top-28 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                Booking Summary
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#101828]">
                  {formatInr(test.pricePaise)}
                </span>
                {test.mrpPaise > test.pricePaise ? (
                  <span className="text-sm text-[#667085] line-through">
                    {formatInr(test.mrpPaise)}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[#667085]">Selected Lab: {test.labName}</p>
              <div className="mt-4 space-y-2 border-t border-[#E4E7EC] pt-4 text-xs text-[#344054]">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                  Verified digital report in your private locker
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <YellowButton className="w-full" size="lg" onClick={handleBookNow}>
                  Book Now
                </YellowButton>
                <YellowButton
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    if (!inCart) {
                      addItem({
                        id: test.id,
                        kind: 'test',
                        slug: test.slug,
                        name: test.name,
                        labId: test.labId,
                        labName: test.labName,
                        pricePaise: test.pricePaise,
                        mrpPaise: test.mrpPaise,
                        fastingRequired: test.fastingRequired,
                        preparation: test.preparation,
                      });
                      toast.success(`${test.shortName} added to cart`);
                    }
                  }}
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

      {/* Mobile sticky bottom booking bar */}
      <div className="fixed bottom-14 left-0 right-0 z-20 flex items-center justify-between border-t border-[#E4E7EC] bg-white px-4 py-3 shadow-lg lg:hidden">
        <div>
          <p className="text-xs text-[#667085]">Total Price</p>
          <p className="text-lg font-extrabold text-[#101828]">{formatInr(test.pricePaise)}</p>
        </div>
        <YellowButton onClick={handleBookNow}>Book Now</YellowButton>
      </div>
    </MainLayout>
  );
};
