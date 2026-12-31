import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SlidersHorizontal,
  Search,
  LocateFixed,
  Navigation,
  Clock,
  Phone,
  MessageCircle,
  X,
  List,
  Map as MapIcon,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { LoadingSkeleton } from '../components/ui/Primitives';
import { useLabs } from '../hooks/useMarketplace';
import { useCities } from '../hooks/useLocationQueries';
import { useLocationStore } from '../stores/locationStore';
import { useResolvedSupportContact } from '../hooks/useResolvedSupportContact';
import type { PartnerLab } from '../types/marketplace';

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  'delhi ncr': { lat: 28.6139, lng: 77.209 },
  delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  surat: { lat: 21.1702, lng: 72.8311 },
  vadodara: { lat: 22.3072, lng: 73.1812 },
  haldwani: { lat: 29.2183, lng: 79.513 },
  dehradun: { lat: 30.3165, lng: 78.0322 },
  haridwar: { lat: 29.9457, lng: 78.1642 },
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isLabOpenNow(operatingHours?: string): boolean {
  const istHour = new Date(Date.now() + 5.5 * 60 * 60 * 1000).getUTCHours();
  if (!operatingHours) return istHour >= 7 && istHour < 21;
  return istHour >= 7 && istHour < 21;
}

export const LabsPage: React.FC = () => {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const setSelectedLocation = useLocationStore((s) => s.setSelectedLocation);
  const { data: citiesData } = useCities(false);
  const cities = citiesData ?? [];

  const [cityFilter, setCityFilter] = useState<string>(selectedLocation?.cityName ?? 'ALL');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [showAllAreas, setShowAllAreas] = useState(false);

  const [onlyHomeCollection, setOnlyHomeCollection] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [onlyNabl, setOnlyNabl] = useState(false);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [selectedLab, setSelectedLab] = useState<PartnerLab | null>(null);
  const { telHref: supportTelHref, buildWhatsappHref } = useResolvedSupportContact();
  const [contactLab, setContactLab] = useState<PartnerLab | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: labs = [], isLoading, isError, refetch } = useLabs({
    city: cityFilter !== 'ALL' ? cityFilter : undefined,
    q: debouncedQuery || undefined,
  });

  const cleanAreaName = (raw?: string): string =>
    (raw ?? '').replace(/\s+main\s+branch\b/gi, '').trim();

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    labs.forEach((l) => {
      const cleaned = cleanAreaName(l.branchArea);
      if (cleaned) set.add(cleaned);
    });
    const list = Array.from(set).sort();
    const q = areaSearch.trim().toLowerCase();
    return q ? list.filter((a) => a.toLowerCase().includes(q)) : list;
  }, [labs, areaSearch]);

  const displayedAreas = showAllAreas ? availableAreas : availableAreas.slice(0, 6);

  const filteredLabs = useMemo(() => {
    const base = labs.filter((lab) => {
      if (selectedAreas.length > 0 && !selectedAreas.includes(cleanAreaName(lab.branchArea))) return false;
      if (onlyHomeCollection && !lab.homeCollection) return false;
      if (onlyOpenNow && !isLabOpenNow(lab.operatingHours)) return false;
      if (onlyNabl && !lab.accreditations.some((a) => a.toUpperCase().includes('NABL'))) return false;
      return true;
    });

    if (!userCoords) return base;

    return [...base].sort((a, b) => {
      const ac = CITY_COORDS[a.city.toLowerCase()] ?? CITY_COORDS.haldwani!;
      const bc = CITY_COORDS[b.city.toLowerCase()] ?? CITY_COORDS.haldwani!;
      return (
        haversineKm(userCoords.lat, userCoords.lng, ac.lat, ac.lng) -
        haversineKm(userCoords.lat, userCoords.lng, bc.lat, bc.lng)
      );
    });
  }, [labs, selectedAreas, onlyHomeCollection, onlyOpenNow, onlyNabl, userCoords]);

  useEffect(() => {
    if (filteredLabs.length > 0 && (!selectedLab || !filteredLabs.some((l) => l.id === selectedLab.id))) {
      setSelectedLab(filteredLabs[0]!);
    }
  }, [filteredLabs, selectedLab]);

  const activeMapCoords = useMemo(() => {
    if (selectedLab) {
      return CITY_COORDS[selectedLab.city.toLowerCase()] ?? CITY_COORDS.haldwani!;
    }
    if (userCoords) return userCoords;
    return CITY_COORDS[cityFilter.toLowerCase()] ?? CITY_COORDS.haldwani!;
  }, [selectedLab, userCoords, cityFilter]);

  const handleUsePreciseLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setCityFilter('ALL');
        toast.success('Sorted laboratories near your location.');
        setLocating(false);
      },
      () => {
        toast.error('Location permission denied. Use manual city or area filters.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const resetFilters = () => {
    setCityFilter('ALL');
    setQuery('');
    setAreaSearch('');
    setSelectedAreas([]);
    setOnlyHomeCollection(false);
    setOnlyOpenNow(false);
    setOnlyNabl(false);
    setUserCoords(null);
  };

  const handleCityChange = (nextCity: string) => {
    setCityFilter(nextCity);
    setSelectedAreas([]);
    if (nextCity !== 'ALL') {
      const matched = cities.find((c) => c.name.toLowerCase() === nextCity.toLowerCase());
      if (matched) {
        setSelectedLocation({
          cityId: matched.id,
          cityName: matched.name,
          state: matched.state,
          serviceabilityStatus: 'available',
        });
      }
    }
  };

  const renderFiltersPanel = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-[#E8E3D7] pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#946200]" />
          <h2 className="text-sm font-bold text-[#101828]">Filter Pathline Labs</h2>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-[#946200] hover:underline"
        >
          Reset
        </button>
      </div>

      {/* City Selection */}
      <div>
        <label htmlFor="labs-city-select" className="block text-[11px] font-bold uppercase tracking-wider text-[#667085]">
          CITY
        </label>
        <select
          id="labs-city-select"
          value={cityFilter}
          onChange={(e) => handleCityChange(e.target.value)}
          className="mt-1.5 h-10 w-full rounded-xl border border-[#E8E3D7] bg-white px-3 text-xs font-semibold text-[#101828] outline-none focus:border-[#FDEC00]"
        >
          <option value="ALL">All Cities</option>
          {cities.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}, {c.state}
            </option>
          ))}
        </select>
      </div>

      {/* AREA */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">AREA</p>
        <div className="relative mt-1.5">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
          <input
            type="text"
            value={areaSearch}
            onChange={(e) => setAreaSearch(e.target.value)}
            placeholder="Search Area"
            className="h-9 w-full rounded-lg border border-[#E8E3D7] bg-white pl-8 pr-2.5 text-xs outline-none focus:border-[#FDEC00]"
          />
        </div>
        <div className="mt-2.5 space-y-2">
          {displayedAreas.length === 0 ? (
            <p className="text-xs text-[#667085]">No areas match</p>
          ) : (
            displayedAreas.map((area) => (
              <label key={area} className="flex cursor-pointer items-center gap-2 text-xs text-[#101828]">
                <input
                  type="checkbox"
                  checked={selectedAreas.includes(area)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedAreas((p) => [...p, area]);
                    else setSelectedAreas((p) => p.filter((x) => x !== area));
                  }}
                  className="h-4 w-4 accent-[#FDEC00]"
                />
                <span className="truncate">{area}</span>
              </label>
            ))
          )}
          {availableAreas.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllAreas((v) => !v)}
              className="text-xs font-bold text-[#946200] hover:underline"
            >
              {showAllAreas ? 'Show Less' : `Show More (${availableAreas.length - 6})`}
            </button>
          )}
        </div>
      </div>

      {/* SERVICE */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">SERVICE</p>
        <div className="mt-2 space-y-2 text-xs text-[#101828]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={onlyHomeCollection}
              onChange={(e) => setOnlyHomeCollection(e.target.checked)}
              className="h-4 w-4 accent-[#FDEC00]"
            />
            <span>Home Sample Collection</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={onlyOpenNow}
              onChange={(e) => setOnlyOpenNow(e.target.checked)}
              className="h-4 w-4 accent-[#FDEC00]"
            />
            <span>Open Now</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={onlyNabl}
              onChange={(e) => setOnlyNabl(e.target.checked)}
              className="h-4 w-4 accent-[#FDEC00]"
            />
            <span>NABL Accredited</span>
          </label>
        </div>
      </div>
    </div>
  );

  return (
    <MainLayout>
      <div className="bg-[#FFFCF3]">
        <div className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 lg:px-6 lg:py-0">
          {/* Mobile Header Controls */}
          <div className="mb-4 space-y-3 lg:hidden">
            <h1 className="text-xl font-extrabold text-[#101828]">Nearby Labs</h1>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search laboratories, areas or PIN codes"
                className="h-11 w-full rounded-xl border border-[#E8E3D7] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FDEC00]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E8E3D7] bg-white px-3 text-xs font-bold text-[#101828]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#946200]" />
                Filters
              </button>
              <button
                type="button"
                onClick={handleUsePreciseLocation}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FDEC00] px-3 text-xs font-bold text-[#101828]"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {locating ? 'Locating...' : 'Use Precise Location'}
              </button>
              <div className="ml-auto flex gap-1">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className={`flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-bold ${
                    mobileView === 'list' ? 'bg-[#101828] text-white' : 'border border-[#E8E3D7] bg-white text-[#667085]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setMobileView('map')}
                  className={`flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-bold ${
                    mobileView === 'map' ? 'bg-[#101828] text-white' : 'border border-[#E8E3D7] bg-white text-[#667085]'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  Map
                </button>
              </div>
            </div>
          </div>

          {/* Desktop 3-Column Locator Workspace */}
          <div className="lg:grid lg:h-[calc(100vh-132px)] lg:grid-cols-12 lg:gap-4 lg:py-4">
            {/* Left Column (18% ~ 2.5 cols -> col-span-3) */}
            <aside className="hidden overflow-y-auto rounded-2xl border border-[#E8E3D7] bg-white p-4 lg:col-span-3 lg:block">
              {renderFiltersPanel()}
            </aside>

            {/* Middle Column (42% ~ 5 cols -> col-span-5) */}
            <section
              className={`flex flex-col lg:col-span-5 lg:overflow-hidden ${
                mobileView === 'map' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Desktop Search & Results Bar */}
              <div className="hidden space-y-3 pb-3 lg:block">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search laboratories, areas or PIN codes"
                    aria-label="Search laboratories, areas or PIN codes"
                    className="h-11 w-full rounded-xl border border-[#E8E3D7] bg-white pl-10 pr-3.5 text-sm outline-none focus:border-[#FDEC00] focus:ring-2 focus:ring-[#FFF4C2]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#667085]">
                    {filteredLabs.length} lab{filteredLabs.length === 1 ? '' : 's'} found
                    {cityFilter !== 'ALL' ? ` in ${cityFilter}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={handleUsePreciseLocation}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FDEC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#FDEC00]"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    {locating ? 'Locating...' : 'Use Precise Location'}
                  </button>
                </div>
              </div>

              {/* Scrollable Laboratory Cards */}
              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {isLoading ? (
                  <LoadingSkeleton count={4} />
                ) : isError ? (
                  <div className="rounded-2xl border border-red-200 bg-white p-6 text-center">
                    <p className="text-sm font-bold text-[#101828]">Unable to load laboratories</p>
                    <button
                      type="button"
                      onClick={() => void refetch()}
                      className="mt-3 rounded-xl bg-[#FDEC00] px-4 py-2 text-xs font-bold text-[#101828]"
                    >
                      Retry
                    </button>
                  </div>
                ) : filteredLabs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E8E3D7] bg-white p-8 text-center">
                    <MapPin className="mx-auto h-7 w-7 text-[#946200]" />
                    <p className="mt-2 text-sm font-bold text-[#101828]">
                      No laboratories found in your selected area.
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">
                      Try changing city, clearing filters, or searching another locality.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 h-9 rounded-xl bg-[#FDEC00] px-4 text-xs font-bold text-[#101828]"
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  filteredLabs.map((lab) => {
                    const isSelected = selectedLab?.id === lab.id;
                    const openNow = isLabOpenNow(lab.operatingHours);
                    const coords = CITY_COORDS[lab.city.toLowerCase()] ?? CITY_COORDS.haldwani!;
                    const distanceKm = userCoords
                      ? haversineKm(userCoords.lat, userCoords.lng, coords.lat, coords.lng)
                      : null;

                    return (
                      <article
                        key={lab.id}
                        onClick={() => setSelectedLab(lab)}
                        className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition ${
                          isSelected
                            ? 'border-[#FDEC00] bg-[#FFFBEB]/60 ring-1 ring-[#FDEC00]'
                            : 'border-[#E8E3D7] hover:border-[#FDEC00]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-[#101828]">
                              {lab.name}
                            </h3>
                            {distanceKm !== null && (
                              <span className="shrink-0 rounded-full bg-[#FFF4C2] px-2 py-0.5 text-[10px] font-bold text-[#946200]">
                                ~{distanceKm.toFixed(1)} km
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#667085]">
                            {lab.branchArea}, {lab.city}
                            {lab.pincodes?.[0] ? ` • ${lab.pincodes[0]}` : ''}
                          </p>
                          <div className="mt-2 flex items-center gap-3">
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${lab.name} ${lab.branchArea} ${lab.city}`,
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#946200] hover:underline"
                            >
                              <Navigation className="h-3 w-3" />
                              View Directions
                            </a>
                            <Link
                              to={`/labs/${lab.slug}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs font-semibold text-[#101828] hover:underline"
                            >
                              Explore Tests →
                            </Link>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E8E3D7] pt-3">
                          <div className="flex items-center gap-2 text-xs">
                            <Clock className="h-3.5 w-3.5 text-[#667085]" />
                            <span className="text-[#667085]">
                              {lab.operatingHours || '07:00 AM – 09:00 PM'}
                            </span>
                            <span
                              className={`font-bold ${
                                openNow ? 'text-[#15803D]' : 'text-[#DC2626]'
                              }`}
                            >
                              • {openNow ? 'Open Now' : 'Closed'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setContactLab(lab);
                            }}
                            className="h-9 shrink-0 rounded-xl bg-[#FDEC00] px-3.5 text-xs font-bold text-[#101828] hover:bg-[#FDEC00]"
                          >
                            Contact Us
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>

            {/* Right Column (40% ~ 4 cols -> col-span-4) — Stationary Interactive Map */}
            <aside
              className={`relative overflow-hidden rounded-2xl border border-[#E8E3D7] bg-white lg:col-span-4 ${
                mobileView === 'list' ? 'hidden lg:block' : 'block h-[70vh] lg:h-full'
              }`}
            >
              <iframe
                title={selectedLab?.name ?? 'Pathline Laboratories Map'}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${activeMapCoords.lng - 0.035},${
                  activeMapCoords.lat - 0.035
                },${activeMapCoords.lng + 0.035},${activeMapCoords.lat + 0.035}&layer=mapnik&marker=${
                  activeMapCoords.lat
                },${activeMapCoords.lng}`}
                className="h-full w-full border-0"
                loading="lazy"
              />
              {selectedLab && (
                <div className="absolute bottom-3 left-3 right-3 rounded-xl border border-[#E8E3D7] bg-white/95 p-3.5 shadow-lg backdrop-blur-xs">
                  <p className="text-xs font-extrabold text-[#101828]">{selectedLab.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#667085]">
                    {selectedLab.branchArea}, {selectedLab.city}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${selectedLab.name} ${selectedLab.branchArea} ${selectedLab.city}`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FDEC00] px-3 text-[11px] font-bold text-[#101828]"
                    >
                      <Navigation className="h-3 w-3" />
                      View Directions
                    </a>
                    <button
                      type="button"
                      onClick={() => setContactLab(selectedLab)}
                      className="h-8 rounded-lg border border-[#E8E3D7] bg-white px-3 text-[11px] font-bold text-[#101828]"
                    >
                      Contact Us
                    </button>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 lg:hidden">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1 text-[#667085]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderFiltersPanel()}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-5 h-11 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828]"
            >
              Apply Filters ({filteredLabs.length})
            </button>
          </div>
        </div>
      )}

      {/* Contact Laboratory Modal */}
      {contactLab && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-[#E8E3D7] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#101828]">{contactLab.name}</h3>
                <p className="text-xs text-[#667085]">
                  {contactLab.branchArea}, {contactLab.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactLab(null)}
                aria-label="Close contact popup"
                className="rounded-lg p-1 text-[#667085]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-[#344054]">
              <p>
                <strong>Hours:</strong> {contactLab.operatingHours || '07:00 AM – 09:00 PM'}
              </p>
              <p>
                <strong>Collection:</strong>{' '}
                {contactLab.homeCollection ? 'Home Sample Collection & Walk-in' : 'Walk-in Laboratory'}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <a
                href={supportTelHref}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FDEC00] text-xs font-bold text-[#101828]"
              >
                <Phone className="h-3.5 w-3.5" />
                Call Now
              </a>
              <a
                href={buildWhatsappHref(
                  `Hello Pathline, I would like to book a test at ${contactLab.name}.`,
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E8E3D7] bg-white text-xs font-bold text-[#101828]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#059669]" />
                WhatsApp
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${contactLab.name} ${contactLab.branchArea} ${contactLab.city}`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E8E3D7] bg-[#FFFCF3] text-xs font-bold text-[#101828]"
              >
                <Navigation className="h-3.5 w-3.5 text-[#946200]" />
                View Directions
              </a>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
};
