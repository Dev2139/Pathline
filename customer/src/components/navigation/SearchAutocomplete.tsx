import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Building2,
  Droplets,
  FlaskConical,
  HeartPulse,
  Loader2,
  Package,
  Search,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  TestTube,
  UserRound,
  Users,
  Wind,
  X,
  Pill,
  Bug,
} from 'lucide-react';
import { useDiseaseCategories, useLabs, usePackages, useTests } from '../../hooks/useMarketplace';
import { useLocationStore } from '../../stores/locationStore';
import { formatInr } from '../../utils/format';

export const ORGAN_CATEGORIES = [
  { label: 'Thyroid', query: 'Thyroid', icon: Activity },
  { label: 'Liver', query: 'Liver', icon: Stethoscope },
  { label: 'Kidney', query: 'Kidney', icon: ShieldPlus },
  { label: 'Heart', query: 'Heart Lipid', icon: HeartPulse },
  { label: 'Lungs & Respiratory System', query: 'Lungs', icon: Wind },
  { label: 'Blood & Hematology', query: 'CBC Blood', icon: TestTube },
  { label: 'Diabetes & Pancreas', query: 'HbA1c Glucose', icon: Droplets },
  { label: 'Urinary System', query: 'Urine', icon: FlaskConical },
  { label: 'Immunity & Inflammation', query: 'CRP ESR', icon: ShieldPlus },
  { label: 'Hormones & Reproductive Health', query: 'Prolactin Testosterone', icon: Sparkles },
  { label: 'Vitamins & Nutrition', query: 'Vitamin', icon: Pill },
  { label: 'Infectious Diseases', query: 'Widal HIV HBsAg', icon: Bug },
];

export const AUDIENCE_CATEGORIES = [
  { label: "Men's Health", query: 'Men', icon: UserRound },
  { label: "Women's Health", query: 'Women', icon: UserRound },
  { label: 'Senior Citizens', query: 'Senior', icon: Users },
  { label: 'Couple Health', query: 'Couple', icon: Users },
  { label: "Kids & Children's Health", query: 'Child', icon: Sparkles },
  { label: 'General Health', query: 'Health Package', icon: Activity },
];

export const SearchAutocomplete: React.FC<{
  className?: string;
  inputClassName?: string;
  menuOpen?: boolean;
  onSearchOpen?: () => void;
  placeholder?: string;
}> = ({
  menuOpen, onSearchOpen,
  className = '',
  inputClassName = '',
  placeholder = 'Search tests, packages or laboratories',
}) => {
  const navigate = useNavigate();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => { if (menuOpen) setOpen(false); }, [menuOpen]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const showSearch = () => { onSearchOpen?.(); setOpen(true); };
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 280);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open && typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.body.style.overflow = 'hidden';
      mobileInputRef.current?.focus();
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const locationFilter = selectedLocation?.cityName ? { city: selectedLocation.cityName } : undefined;

  const { data: diseaseCategories = [] } = useDiseaseCategories();
  const { data: tests = [], isFetching: testsFetching, isError: testsError } = useTests(
    debounced ? { q: debounced } : undefined,
  );
  const { data: packages = [], isFetching: packagesFetching, isError: packagesError } = usePackages(
    debounced ? { q: debounced } : undefined,
  );
  const { data: labs = [], isFetching: labsFetching, isError: labsError } = useLabs(
    debounced ? { ...locationFilter, q: debounced } : undefined,
  );

  const matchedCategories = debounced
    ? diseaseCategories
        .filter((cat) =>
          `${cat.name} ${cat.shortDescription ?? ''} ${cat.description}`
            .toLowerCase()
            .includes(debounced.toLowerCase()),
        )
        .slice(0, 4)
    : [];

  const popularPackages = packages.slice(0, 6);
  const isSearching = Boolean(debounced) && (testsFetching || packagesFetching || labsFetching);
  const hasError = Boolean(debounced) && (testsError || packagesError || labsError);
  const hasResults =
    matchedCategories.length > 0 || tests.length > 0 || packages.length > 0 || labs.length > 0;

  const submitSearch = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      showSearch();
      return;
    }
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const renderDiscoveryPanel = (isMobile: boolean) => (
    <div className="space-y-5">
      {/* A. Popular Packages */}
      <div>
        <div className="flex items-center justify-between gap-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">Popular Packages</p>
          <button type="button" className="flex items-center gap-1 text-xs font-semibold text-[#946200] hover:underline"
            aria-label="View all Popular Packages" onClick={() => { setOpen(false); navigate('/packages'); }}>
            View All <ArrowRight size={14} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {popularPackages.length > 0 ? (
            popularPackages.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/packages/${pkg.slug}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3D7] bg-[#FFFCF3] px-3 py-1.5 text-xs font-semibold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF5CC]"
              >
                <Package className="h-3.5 w-3.5 text-[#946200]" />
                <span>{pkg.name}</span>
              </button>
            ))
          ) : (
            <span className="text-xs text-[#667085]">Loading available health packages...</span>
          )}
        </div>
      </div>

      {/* B. Organ Wise */}
      <div>
        <div className="flex items-center justify-between gap-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">Organ Wise</p>
          <button type="button" className="flex items-center gap-1 text-xs font-semibold text-[#946200] hover:underline"
            aria-label="View all Organ Wise" onClick={() => { setOpen(false); navigate('/tests?browse=organ'); }}>
            View All <ArrowRight size={14} />
          </button>
        </div>
        <div className={`mt-2 grid gap-2 ${isMobile ? 'grid-cols-2' : 'grid-cols-4'}`}>
          {ORGAN_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/tests?q=${encodeURIComponent(cat.query)}`);
                }}
                className="flex items-center gap-2 rounded-xl border border-[#E8E3D7] bg-white px-2.5 py-2 text-left text-xs font-semibold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-[#946200]">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="leading-snug">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* C. Audience Wise */}
      <div>
        <div className="flex items-center justify-between gap-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">Audience Wise</p>
          <button type="button" className="flex items-center gap-1 text-xs font-semibold text-[#946200] hover:underline"
            aria-label="View all Audience Wise" onClick={() => { setOpen(false); navigate('/packages?browse=audience'); }}>
            View All <ArrowRight size={14} />
          </button>
        </div>
        <div className={`mt-2 ${isMobile ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}`}>
          {AUDIENCE_CATEGORIES.map((aud) => {
            const Icon = aud.icon;
            return (
              <button
                key={aud.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/packages?q=${encodeURIComponent(aud.query)}`);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF5CC]"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#946200]" />
                <span>{aud.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderLiveResults = () => {
    if (isSearching && !hasResults) {
      return (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#667085]">
          <Loader2 className="h-4 w-4 animate-spin text-[#946200]" />
          <span>Searching Pathline catalogue...</span>
        </div>
      );
    }

    if (hasError) {
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          Unable to load search results right now. Press Enter or retry.
        </div>
      );
    }

    if (!hasResults) {
      return (
        <div className="py-6 text-center text-xs text-[#667085]">
          No tests, packages, or laboratories matched &ldquo;{debounced}&rdquo;.
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {matchedCategories.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Disease Categories
            </p>
            <div className="flex flex-wrap gap-2">
              {matchedCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/health-categories/${cat.slug}`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC700] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#101828] transition hover:bg-[#FFF4C2]"
                >
                  <Activity className="h-3.5 w-3.5 text-[#946200]" />
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tests.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Diagnostic Tests
            </p>
            <div className="space-y-1">
              {tests.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/tests/${t.slug}`);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[#FFFBEB]"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#101828]">
                    <FlaskConical className="h-4 w-4 text-[#946200]" />
                    {t.name}
                  </span>
                  <span className="font-bold text-[#101828]">{formatInr(t.pricePaise)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {packages.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Health Packages
            </p>
            <div className="space-y-1">
              {packages.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/packages/${p.slug}`);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[#FFFBEB]"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#101828]">
                    <Package className="h-4 w-4 text-[#946200]" />
                    {p.name}
                  </span>
                  <span className="font-bold text-[#101828]">{formatInr(p.pricePaise)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {labs.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Laboratories
            </p>
            <div className="space-y-1">
              {labs.slice(0, 4).map((lab) => (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/labs/${lab.slug}`);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[#FFFBEB]"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#101828]">
                    <Building2 className="h-4 w-4 text-[#946200]" />
                    {lab.name}
                  </span>
                  <span className="text-[#667085]">{lab.city}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch(query);
        }}
        className="relative flex items-center"
      >
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#667085]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onFocus={showSearch}
          onClick={showSearch}
          onChange={(e) => {
            setQuery(e.target.value);
            showSearch();
          }}
          placeholder={placeholder}
          aria-label="Search diagnostic tests, packages, and laboratories"
          className={`h-12 w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-36 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FFC700] focus:outline-none focus:ring-2 focus:ring-[#FFF4C2] ${inputClassName}`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              showSearch();
            }}
            aria-label="Clear search"
            className="absolute right-32 rounded-md p-1 text-[#667085] hover:text-[#101828]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-1.5 inline-flex h-9 min-w-[116px] items-center justify-center gap-1.5 rounded-lg bg-[#FFC700] px-8 text-sm font-extrabold text-[#101828] shadow-sm transition hover:bg-[#FFB800]"
        >
          Search
        </button>
      </form>

      {/* Desktop Floating Discovery & Results Dropdown */}
      {open && (
        <div className="hidden lg:block">
          <div className="absolute left-1/2 -translate-x-1/2 top-full z-50 mt-2 max-h-[75vh] w-[min(720px,56vw)] overflow-y-auto rounded-2xl border border-[#E8E3D7] bg-white p-5 shadow-2xl">
            {!debounced ? renderDiscoveryPanel(false) : renderLiveResults()}
          </div>
        </div>
      )}

      {/* Mobile Full-Screen Search Overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#FFFCF3] lg:hidden">
          <div className="border-b border-[#E8E3D7] bg-white p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#101828] hover:bg-[#FFFBEB]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch(query);
                }}
                className="relative flex flex-1 items-center"
              >
                <input
                  ref={mobileInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={placeholder}
                  className="h-11 w-full rounded-xl border border-[#FFC700] bg-white pl-3.5 pr-24 text-base text-[#101828] outline-none ring-2 ring-[#FFF4C2]"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 rounded-lg bg-[#FFC700] px-3 py-1.5 text-xs font-bold text-[#101828]"
                >
                  Search
                </button>
              </form>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-20">
            {!debounced ? renderDiscoveryPanel(true) : renderLiveResults()}
          </div>
        </div>
      )}
    </div>
  );
};
