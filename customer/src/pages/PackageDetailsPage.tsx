import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Home, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { usePackageBySlug } from '../hooks/useMarketplace';
import { useCartStore } from '../stores/cartStore';
import { formatInr, formatTurnaround } from '../utils/format';

export const PackageDetailsPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: pkg, isLoading } = usePackageBySlug(slug);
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

  if (!pkg) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 lg:px-16">
          <EmptyState
            title="Health package not found"
            description="Explore our full list of preventive health packages."
            action={<YellowButton onClick={() => navigate('/packages')}>View Packages</YellowButton>}
          />
        </div>
      </MainLayout>
    );
  }

  const inCart = items.some((i) => i.id === pkg.id);

  const handleBook = () => {
    if (!inCart) {
      addItem({
        id: pkg.id,
        kind: 'package',
        slug: pkg.slug,
        name: pkg.name,
        labId: pkg.labId,
        labName: pkg.labName,
        pricePaise: pkg.pricePaise,
        mrpPaise: pkg.mrpPaise,
        fastingRequired: pkg.fastingRequired,
        preparation: pkg.preparation,
      });
    }
    navigate('/cart');
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 pb-24 sm:px-8 lg:px-16 lg:pb-12">
        <nav aria-label="Breadcrumb" className="text-xs text-[#667085]">
          <Link to="/" className="hover:text-[#101828]">Home</Link> /{' '}
          <Link to="/packages" className="hover:text-[#101828]">Health Packages</Link> /{' '}
          <span className="font-semibold text-[#101828]">{pkg.name}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
              {pkg.imageUrl ? (
                <img src={pkg.imageUrl} alt={pkg.name} className="h-56 w-full object-cover" />
              ) : null}
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge tone="yellow">{pkg.parameterCount} Parameters</StatusBadge>
                  {pkg.homeCollection ? (
                    <StatusBadge tone="success">
                      <Home className="h-3 w-3" /> Home Collection
                    </StatusBadge>
                  ) : null}
                </div>
                <h1 className="mt-3 text-2xl font-extrabold text-[#101828] sm:text-3xl">
                  {pkg.name}
                </h1>
                <p className="mt-2 text-sm text-[#667085]">Offered by {pkg.labName}</p>
                <p className="mt-4 text-sm text-[#344054]">{pkg.shortDescription}</p>
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#344054]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#A16207]" />
                    Reports in {formatTurnaround(pkg.reportTurnaroundHours)}
                  </span>
                  <span>• {pkg.preparation}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <h2 className="text-lg font-bold text-[#101828]">Included Tests & Panels</h2>
              <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {pkg.includedTests.map((t) => (
                  <li key={t} className="flex items-center gap-2 text-sm text-[#344054]">
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <aside className="hidden lg:block lg:col-span-4">
            <div className="sticky top-28 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
                Package Summary
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#101828]">
                  {formatInr(pkg.pricePaise)}
                </span>
                {pkg.mrpPaise > pkg.pricePaise ? (
                  <span className="text-sm text-[#667085] line-through">
                    {formatInr(pkg.mrpPaise)}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 flex items-center gap-2 text-xs text-[#344054]">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                Includes doorstep sample collection
              </p>
              <div className="mt-6 space-y-2.5">
                <YellowButton className="w-full" size="lg" onClick={handleBook}>
                  Book Package Now
                </YellowButton>
                <YellowButton
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    if (!inCart) {
                      addItem({
                        id: pkg.id,
                        kind: 'package',
                        slug: pkg.slug,
                        name: pkg.name,
                        labId: pkg.labId,
                        labName: pkg.labName,
                        pricePaise: pkg.pricePaise,
                        mrpPaise: pkg.mrpPaise,
                        fastingRequired: pkg.fastingRequired,
                        preparation: pkg.preparation,
                      });
                      toast.success(`${pkg.name} added to cart`);
                    }
                  }}
                >
                  {inCart ? 'In Cart' : 'Add to Cart'}
                </YellowButton>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="fixed bottom-14 left-0 right-0 z-20 flex items-center justify-between border-t border-[#E4E7EC] bg-white px-4 py-3 shadow-lg lg:hidden">
        <div>
          <p className="text-xs text-[#667085]">Package Price</p>
          <p className="text-lg font-extrabold text-[#101828]">{formatInr(pkg.pricePaise)}</p>
        </div>
        <YellowButton onClick={handleBook}>Book Now</YellowButton>
      </div>
    </MainLayout>
  );
};
