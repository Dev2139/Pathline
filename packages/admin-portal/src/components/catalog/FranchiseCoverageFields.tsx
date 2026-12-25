import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

function dedupePlace(city: string, district?: string): string {
  const c = city.trim();
  const d = (district ?? '').trim();
  if (!d || d.toLowerCase() === c.toLowerCase()) return c;
  return `${c}, ${d}`;
}

export const FranchiseCoverageFields: React.FC<{
  areas: Array<{
    pincode: string;
    locality: string;
    cityName: string;
    district?: string;
    isActive: boolean;
  }>;
  status: React.ReactNode;
  selectedPincodes: string[];
  eligibleFranchisePinSet: Set<string>;
  onChange: (nextPincodes: string[]) => void;
  disabled?: boolean;
}> = ({ areas, status, selectedPincodes, eligibleFranchisePinSet, onChange, disabled = false }) => {
  const [mode, setMode] = useState<'AUTO' | 'CUSTOM'>(() =>
    selectedPincodes.length > 0 || eligibleFranchisePinSet.size === 0 ? 'CUSTOM' : 'AUTO',
  );
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [coverageFilter, setCoverageFilter] = useState<'ALL' | 'COVERED' | 'UNMAPPED'>('ALL');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(50);

  // ALL active authorized system PIN codes (never restricted only to the selected lab's existing PINs)
  const allActiveAreas = useMemo(() => {
    const byPin = new Map<string, (typeof areas)[number]>();
    for (const area of areas) {
      if (!area.isActive) continue;
      const prior = byPin.get(area.pincode);
      byPin.set(area.pincode, {
        ...area,
        locality: [...new Set([prior?.locality, area.locality].filter(Boolean))].join(', '),
      });
    }
    return [...byPin.values()].sort((a, b) => a.pincode.localeCompare(b.pincode));
  }, [areas]);

  const districts = useMemo(
    () =>
      Array.from(
        new Set(
          allActiveAreas.map((a) => a.district || a.cityName).filter((d): d is string => Boolean(d)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [allActiveAreas],
  );

  const cities = useMemo(
    () =>
      Array.from(new Set(allActiveAreas.map((a) => a.cityName).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [allActiveAreas],
  );

  const selectedSet = useMemo(() => new Set(selectedPincodes), [selectedPincodes]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allActiveAreas.filter((a) => {
      const dist = a.district || a.cityName;
      const labCovered = eligibleFranchisePinSet.has(a.pincode);
      if (districtFilter !== 'ALL' && dist !== districtFilter) return false;
      if (cityFilter !== 'ALL' && a.cityName !== cityFilter) return false;
      if (coverageFilter === 'COVERED' && !labCovered) return false;
      if (coverageFilter === 'UNMAPPED' && labCovered) return false;
      if (selectedOnly && !selectedSet.has(a.pincode)) return false;
      if (!q) return true;
      return (
        a.pincode.includes(q) ||
        a.locality.toLowerCase().includes(q) ||
        a.cityName.toLowerCase().includes(q) ||
        (a.district ?? '').toLowerCase().includes(q)
      );
    });
  }, [allActiveAreas, search, districtFilter, cityFilter, coverageFilter, selectedOnly, selectedSet, eligibleFranchisePinSet]);

  const totalPages = Math.max(1, Math.ceil(filteredAreas.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => filteredAreas.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredAreas, safePage, pageSize],
  );

  const inheritedPins = useMemo(
    () => allActiveAreas.filter((a) => eligibleFranchisePinSet.has(a.pincode)).map((a) => a.pincode),
    [allActiveAreas, eligibleFranchisePinSet],
  );

  const serviceableSelectedCount = useMemo(
    () =>
      selectedPincodes.length > 0
        ? selectedPincodes.filter((pin) => eligibleFranchisePinSet.has(pin)).length
        : inheritedPins.length,
    [selectedPincodes, eligibleFranchisePinSet, inheritedPins.length],
  );

  const unmappedSelectedCount = useMemo(
    () => selectedPincodes.filter((pin) => !eligibleFranchisePinSet.has(pin)).length,
    [selectedPincodes, eligibleFranchisePinSet],
  );

  if (status) return <>{status}</>;

  const togglePin = (pin: string) => {
    if (disabled) return;
    setMode('CUSTOM');
    if (selectedSet.has(pin)) {
      onChange(selectedPincodes.filter((p) => p !== pin));
    } else {
      onChange([...selectedPincodes, pin]);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#101828]">
            <MapPin className="h-4 w-4 text-[#047857]" />
            Serviceable PIN Codes
          </h3>
          <p className="mt-0.5 text-[11px] text-[#667085]">
            {mode === 'AUTO'
              ? `Automatic mode: inheriting ${inheritedPins.length} active PIN zone(s) from selected labs.`
              : `Custom mode: ${selectedPincodes.length} PIN code(s) selected from ${allActiveAreas.length} available system PINs.`}
          </p>
        </div>

        {!disabled ? (
          <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F2F4F7] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('AUTO');
                onChange([]);
              }}
              className={`rounded-lg px-2.5 py-1 transition ${
                mode === 'AUTO' ? 'bg-white text-[#047857] shadow-sm' : 'text-[#667085]'
              }`}
            >
              Auto Lab Coverage
            </button>
            <button
              type="button"
              onClick={() => setMode('CUSTOM')}
              className={`rounded-lg px-2.5 py-1 transition ${
                mode === 'CUSTOM' ? 'bg-white text-[#047857] shadow-sm' : 'text-[#667085]'
              }`}
            >
              Custom PIN Selection
            </button>
          </div>
        ) : null}
      </div>

      {/* Zero lab PIN info banner */}
      {eligibleFranchisePinSet.size === 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-xs text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <p>
            This laboratory currently has no configured service PIN codes. You can select PIN codes
            below and configure laboratory coverage before publishing this catalog item.
          </p>
        </div>
      ) : null}

      {/* Coverage Summary Counters */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-[#667085]">System PINs</p>
          <p className="text-base font-extrabold text-[#101828]">{allActiveAreas.length}</p>
        </div>
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-[#1D4ED8]">Selected</p>
          <p className="text-base font-extrabold text-[#1E3A8A]">
            {selectedPincodes.length === 0 && mode === 'AUTO' ? inheritedPins.length : selectedPincodes.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-[#047857]">Lab Covered</p>
          <p className="text-base font-extrabold text-[#065F46]">{serviceableSelectedCount}</p>
        </div>
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-[#B45309]">Needs Mapping</p>
          <p className="text-base font-extrabold text-[#92400E]">{unmappedSelectedCount}</p>
        </div>
      </div>

      {/* Filters & Bulk Actions */}
      {!disabled ? (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                aria-label="Search serviceable PIN codes"
                placeholder="Search PIN, locality, city..."
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-2.5 text-xs focus:border-[#059669] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter PIN codes by district"
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#101828]"
            >
              <option value="ALL">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select
              aria-label="Filter PIN codes by city"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#101828]"
            >
              <option value="ALL">All Cities ({cities.length})</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Filter by lab coverage"
              value={coverageFilter}
              onChange={(e) => {
                setCoverageFilter(e.target.value as 'ALL' | 'COVERED' | 'UNMAPPED');
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#101828]"
            >
              <option value="ALL">All Coverage Statuses</option>
              <option value="COVERED">Lab Covered Only</option>
              <option value="UNMAPPED">Needs Lab Mapping</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode('CUSTOM');
                  onChange(allActiveAreas.map((a) => a.pincode));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-bold text-[#047857] hover:bg-[#D1FAE5]"
              >
                <CheckSquare className="h-3 w-3" /> Select All Available ({allActiveAreas.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('CUSTOM');
                  onChange(Array.from(new Set([...selectedPincodes, ...filteredAreas.map((a) => a.pincode)])));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 font-bold text-[#946200] hover:bg-[#FFF4C2]"
              >
                Select All Filtered ({filteredAreas.length})
              </button>
              {inheritedPins.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('AUTO');
                    onChange(inheritedPins);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 font-bold text-[#1D4ED8]"
                >
                  Use Lab Coverage ({inheritedPins.length})
                </button>
              ) : null}
              {selectedPincodes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1 font-semibold text-[#475467] hover:bg-[#F8FAFC]"
                >
                  <X className="h-3 w-3" /> Clear Selection
                </button>
              ) : null}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[#475467]">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => {
                  setSelectedOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[#047857]"
              />
              Show selected only
            </label>
          </div>
        </>
      ) : null}

      {/* Paginated PIN List */}
      <div className="max-h-64 divide-y divide-[#F1F5F9] overflow-y-auto rounded-xl border border-[#E4E7EC] bg-[#FAFAFA]">
        {allActiveAreas.length === 0 ? (
          <p className="p-4 text-center text-xs text-[#667085]">
            No active service PIN codes found in the database.
          </p>
        ) : pageRows.length === 0 ? (
          <p className="p-4 text-center text-xs text-[#667085]">
            No PIN codes match your current search or filters.
          </p>
        ) : (
          pageRows.map((area) => {
            const checked = selectedSet.has(area.pincode);
            const labCovered = eligibleFranchisePinSet.has(area.pincode);
            return (
              <label
                key={area.pincode}
                className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition ${
                  checked ? (labCovered ? 'bg-[#ECFDF5]/60' : 'bg-[#FFFBEB]') : 'hover:bg-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={checked}
                    onChange={() => togglePin(area.pincode)}
                    className="h-3.5 w-3.5 rounded accent-[#047857]"
                  />
                  <span className="font-mono font-bold text-[#101828]">{area.pincode}</span>
                  <span className="truncate text-[#344054]">{area.locality}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="hidden text-[10.5px] font-medium text-[#667085] sm:inline">
                    {dedupePlace(area.cityName, area.district)}
                  </span>
                  {labCovered ? (
                    <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                      <ShieldCheck className="h-2.5 w-2.5" /> Lab Covered
                    </span>
                  ) : (
                    <span className="whitespace-nowrap rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                      Needs Mapping
                    </span>
                  )}
                </span>
              </label>
            );
          })
        )}
      </div>

      {/* Pagination Bar */}
      {filteredAreas.length > pageSize ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475467]">
          <div className="flex items-center gap-2">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredAreas.length)} of{' '}
              {filteredAreas.length}
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) as 25 | 50 | 100);
                setPage(1);
              }}
              aria-label="PIN codes per page"
              className="rounded-md border border-[#E4E7EC] bg-white px-1.5 py-0.5 text-[11px]"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#E4E7EC] bg-white px-2 font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="px-1 font-bold">
              {safePage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#E4E7EC] bg-white px-2 font-semibold disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
