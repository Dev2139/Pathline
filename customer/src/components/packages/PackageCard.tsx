import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Building2,
  Check,
  Clock3,
  Droplet,
  Flame,
  Home,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import type { HealthPackage, MemberPricingTier } from '../../types/marketplace';
import { discountPercent, formatInr, formatTurnaround } from '../../utils/format';
import { useAuthStore } from '../../stores/authStore';
import { useCartStore } from '../../stores/cartStore';
import { useLocationStore } from '../../stores/locationStore';
import { marketplaceService } from '../../services/marketplaceService';

interface PackageCardProps {
  pkg: HealthPackage;
  variant?: 'carousel' | 'grid';
  onAddedToCart?: (pkg: HealthPackage, memberCount: 1 | 2 | 3 | 4) => void;
}

export const PackageCard: React.FC<PackageCardProps> = ({
  pkg,
  variant = 'grid',
  onAddedToCart,
}) => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const { items, addItem } = useCartStore();

  const tiers = useMemo<MemberPricingTier[]>(() => {
    if (pkg.memberPricingTiers && pkg.memberPricingTiers.length > 0) {
      return pkg.memberPricingTiers;
    }
    const maxMembers = Math.max(1, Math.min(4, pkg.maxMembers ?? 4));
    const list: MemberPricingTier[] = [];
    for (let m = 1; m <= maxMembers; m += 1) {
      const count = m as 1 | 2 | 3 | 4;
      const total =
        count === 2 && pkg.twoMemberPricePaise
          ? pkg.twoMemberPricePaise
          : pkg.pricePaise * count;
      const orig = Math.max(pkg.pricePaise, pkg.mrpPaise) * count;
      const savings = Math.max(0, orig - total);
      list.push({
        memberCount: count,
        totalPricePaise: total,
        perPersonPaise: Math.round(total / count),
        originalPricePaise: orig,
        savingsPaise: savings,
        discountPercent: discountPercent(orig, total),
      });
    }
    return list;
  }, [pkg]);

  const [memberCount, setMemberCount] = useState<1 | 2 | 3 | 4>(1);
  const [busyAction, setBusyAction] = useState<'cart' | 'book' | null>(null);

  const activeTier = tiers.find((t) => t.memberCount === memberCount) ?? tiers[0]!;
  const inCartItem = items.find((i) => i.id === pkg.id || i.itemKey === `PACKAGE:${pkg.id}`);
  const testCount = pkg.testCount || pkg.includedTests.length || 1;
  const paramCount = Math.max(1, pkg.parameterCount || 1);
  const topTests = pkg.includedTests.slice(0, 4);
  const remainingTests = Math.max(0, pkg.includedTests.length - topTests.length);
  const audienceLabel =
    pkg.recommendedAudiences && pkg.recommendedAudiences.length > 0
      ? pkg.recommendedAudiences.slice(0, 2).join(' · ')
      : pkg.recommendedPatientGroup || 'Everyone';
  const detailsUrl = `/health-packages/${pkg.slug}`;

  const syncCartWithServerIfAuthed = async (count: 1 | 2 | 3 | 4) => {
    if (!isAuthenticated) return;
    try {
      await marketplaceService.addServerCartItem({
        itemType: 'PACKAGE',
        itemId: pkg.id,
        memberCount: count,
        collectionMethod: 'HOME',
        city: selectedLocation?.cityName,
        pincode: selectedLocation?.pincode,
      });
    } catch {
      // Fall back cleanly if guest or unauthenticated session cookie expired
    }
  };

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busyAction) return;
    setBusyAction('cart');
    try {
      addItem({
        id: pkg.id,
        kind: 'package',
        slug: pkg.slug,
        name: pkg.name,
        labId: pkg.labId,
        labName: pkg.labName,
        pricePaise: activeTier.totalPricePaise,
        mrpPaise: activeTier.originalPricePaise,
        fastingRequired: pkg.fastingRequired,
        preparation: pkg.preparation,
        memberCount,
        maxMembers: pkg.maxMembers ?? 4,
        twoMemberPricePaise: pkg.twoMemberPricePaise,
        memberPricingTiers: tiers,
        city: selectedLocation?.cityName,
        pincode: selectedLocation?.pincode,
      });
      await syncCartWithServerIfAuthed(memberCount);
      onAddedToCart?.(pkg, memberCount);
      if (!onAddedToCart) {
        toast.success(`${pkg.name} added to cart (${memberCount} ${memberCount === 1 ? 'Member' : 'Members'})`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleBookNow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busyAction) return;
    setBusyAction('book');
    try {
      addItem({
        id: pkg.id,
        kind: 'package',
        slug: pkg.slug,
        name: pkg.name,
        labId: pkg.labId,
        labName: pkg.labName,
        pricePaise: activeTier.totalPricePaise,
        mrpPaise: activeTier.originalPricePaise,
        fastingRequired: pkg.fastingRequired,
        preparation: pkg.preparation,
        memberCount,
        maxMembers: pkg.maxMembers ?? 4,
        twoMemberPricePaise: pkg.twoMemberPricePaise,
        memberPricingTiers: tiers,
        city: selectedLocation?.cityName,
        pincode: selectedLocation?.pincode,
      });
      await syncCartWithServerIfAuthed(memberCount);
      navigate('/checkout');
    } finally {
      setBusyAction(null);
    }
  };

  const widthClasses =
    variant === 'carousel'
      ? 'w-[86%] shrink-0 snap-start sm:w-[48%] lg:w-[calc((100%-40px)/3)]'
      : 'w-full';

  return (
    <article
      data-package-card
      className={`flex h-full min-h-[430px] flex-col rounded-[14px] border border-[#E7E5DF] bg-white shadow-[0_2px_10px_rgba(16,24,40,0.05)] transition duration-200 hover:border-[#FFC700] hover:shadow-[0_6px_18px_rgba(255,199,0,0.12)] ${widthClasses}`}
    >
      {/* Top Body */}
      <div className="flex flex-1 flex-col p-5">
        {/* Badges Row */}
        <div className="flex min-h-[24px] flex-wrap items-center gap-1.5">
          {pkg.isMostBooked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC700] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#101828]">
              <Flame className="h-3 w-3" /> Most Booked
            </span>
          ) : null}
          {pkg.isBestValue ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
              <Award className="h-3 w-3" /> Best Value
            </span>
          ) : null}
          {pkg.featured && !pkg.isMostBooked && !pkg.isBestValue ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1C2] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#92400E]">
              <Sparkles className="h-3 w-3" /> Recommended
            </span>
          ) : null}
          {pkg.verifiedValueData && pkg.verifiedSavingsPercent && pkg.verifiedSavingsPercent >= 10 ? (
            <span className="ml-auto rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
              Save {pkg.verifiedSavingsPercent}% vs Individual Tests
            </span>
          ) : null}
        </div>

        {/* Title & Tests vs Parameters Box */}
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-[17px] font-bold leading-[1.32] text-[#101828]">
              <Link to={detailsUrl} className="hover:text-[#B8860B] focus:outline-none">
                {pkg.name}
              </Link>
            </h3>
            <p className="mt-1 text-[11px] font-semibold text-[#667085]">
              {testCount} {testCount === 1 ? 'Test' : 'Tests'} · {paramCount}{' '}
              {paramCount === 1 ? 'Parameter' : 'Parameters'}
            </p>
          </div>

          <div className="flex h-[58px] w-[68px] shrink-0 flex-col items-center justify-center rounded-[10px] border border-[#F8E58A] bg-[#FFFBEB] text-center">
            <strong className="text-[19px] font-extrabold leading-5 text-[#101828]">
              {paramCount}
            </strong>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-[#B8860B]">
              Parameters
            </span>
          </div>
        </div>

        {/* Included Tests Summary */}
        <div className="mt-3.5 border-t border-dashed border-[#E7E5DF] pt-3">
          {pkg.includedTests.length > 0 ? (
            <p className="text-[12px] leading-[1.45] text-[#475467]">
              <strong className="font-semibold text-[#101828]">Tests Included:</strong>{' '}
              {topTests.join(', ')}
              {remainingTests > 0 ? ` + ${remainingTests} more` : ''}
            </p>
          ) : (
            <p className="text-[12px] text-[#667085]">
              {pkg.shortDescription || 'Comprehensive diagnostic health panel.'}
            </p>
          )}
          <Link
            to={detailsUrl}
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-[#B8860B] hover:text-[#101828]"
          >
            View All {testCount} {testCount === 1 ? 'Test' : 'Tests'} &amp; Details{' '}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Recommended Audience */}
        <div className="mt-3 flex items-center gap-1.5 text-[12px] text-[#475467]">
          <Users className="h-3.5 w-3.5 shrink-0 text-[#B8860B]" />
          <span>
            <strong className="font-semibold text-[#101828]">Recommended for:</strong>{' '}
            {audienceLabel}
          </span>
        </div>

        {/* Member Selector */}
        <div
          className="mt-3 flex items-center justify-between gap-2 border-t border-[#F2F4F7] pt-3"
          onClick={(e) => e.stopPropagation()}
        >
          <label
            htmlFor={`member-select-${pkg.id}-${variant}`}
            className="text-[11px] font-semibold text-[#667085]"
          >
            Select Members
          </label>
          <select
            id={`member-select-${pkg.id}-${variant}`}
            aria-label={`Select members for ${pkg.name}`}
            value={memberCount}
            onChange={(e) => setMemberCount(Number(e.target.value) as 1 | 2 | 3 | 4)}
            className="h-9 rounded-full border border-[#F0D98A] bg-[#FFFCF2] px-3 text-xs font-bold text-[#101828] outline-none focus:border-[#FFC700]"
          >
            {tiers.map((t) => (
              <option key={t.memberCount} value={t.memberCount}>
                {t.memberCount} {t.memberCount === 1 ? 'Member' : 'Members'}
              </option>
            ))}
          </select>
        </div>

        {/* Collection & Preparation Compact Badges */}
        <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] text-[#475467]">
          <span className="flex items-center gap-1.5">
            <Droplet
              className={`h-3.5 w-3.5 shrink-0 ${
                pkg.fastingRequired ? 'text-[#B8860B]' : 'text-[#15803D]'
              }`}
            />
            {pkg.fastingRequired
              ? pkg.fastingHours
                ? `${pkg.fastingHours}h Fasting`
                : 'Fasting Req.'
              : 'No Fasting'}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5 shrink-0 text-[#B8860B]" />
            Reports in {formatTurnaround(pkg.reportTurnaroundHours)}
          </span>
          <span className="flex items-center gap-1.5">
            <Home
              className={`h-3.5 w-3.5 shrink-0 ${
                pkg.homeCollection !== false ? 'text-[#15803D]' : 'text-[#98A2B3]'
              }`}
            />
            {pkg.homeCollection !== false ? 'Home Collection' : 'No Home Collect'}
          </span>
          <span className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#B8860B]" />
            {pkg.labVisitAvailable !== false ? 'Lab Visit Available' : 'Home Only'}
          </span>
        </div>
      </div>

      {/* Aligned Pricing Footer */}
      <div className="mt-auto rounded-b-[14px] border-t border-[#F0D98A] bg-[#FFFCF2] p-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[20px] font-extrabold leading-6 text-[#101828]">
                {formatInr(activeTier.totalPricePaise)}
              </span>
              {activeTier.originalPricePaise > activeTier.totalPricePaise ? (
                <span className="text-xs text-[#667085] line-through">
                  {formatInr(activeTier.originalPricePaise)}
                </span>
              ) : null}
              {activeTier.discountPercent > 0 ? (
                <span className="text-[11px] font-bold text-[#15803D]">
                  {activeTier.discountPercent}% OFF
                </span>
              ) : null}
            </div>
            {memberCount > 1 ? (
              <p className="mt-0.5 text-[11px] font-medium text-[#667085]">
                {formatInr(activeTier.perPersonPaise)} / person · {memberCount} members
              </p>
            ) : pkg.individualTestTotalPaise &&
              pkg.individualTestTotalPaise > activeTier.totalPricePaise ? (
              <p className="mt-0.5 text-[11px] font-medium text-[#15803D]">
                Save {formatInr(pkg.individualTestTotalPaise - activeTier.totalPricePaise)} vs
                individual tests
              </p>
            ) : (
              <p className="mt-0.5 text-[11px] text-[#667085]">{pkg.labName}</p>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleAddToCart}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border text-xs font-bold transition ${
              inCartItem
                ? 'border-[#15803D]/30 bg-emerald-50 text-[#15803D] hover:bg-emerald-100'
                : 'border-[#E7E5DF] bg-white text-[#101828] hover:border-[#FFC700] hover:bg-[#FFF9E5]'
            } disabled:opacity-60`}
          >
            {inCartItem ? (
              <>
                <Check className="h-3.5 w-3.5" /> Added ({inCartItem.memberCount})
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5" />{' '}
                {busyAction === 'cart' ? 'Adding...' : 'Add to Cart'}
              </>
            )}
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleBookNow}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] bg-[#FFD000] px-3 text-xs font-extrabold text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition hover:bg-[#FFC700] hover:shadow-[0_0_0_3px_rgba(255,199,0,0.28)] focus:outline-none focus:ring-2 focus:ring-[#FFC700] disabled:opacity-60"
          >
            {busyAction === 'book' ? 'Opening...' : 'Book Now'}{' '}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
