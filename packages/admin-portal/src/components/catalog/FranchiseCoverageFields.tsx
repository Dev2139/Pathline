import React, { useMemo, useState } from 'react';
import { CheckSquare, MapPin, Search, ShieldCheck, X } from 'lucide-react';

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
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');

  const eligibleAreas = useMemo(() => {
    const byPin = new Map<string, (typeof areas)[number]>();
    for (const area of areas) {
      if (!area.isActive || !eligibleFranchisePinSet.has(area.pincode)) continue;
      const prior = byPin.get(area.pincode);
      byPin.set(area.pincode, {
        ...area,
        locality: [...new Set([prior?.locality, area.locality].filter(Boolean))].join(', '),
      });
    }
    return [...byPin.values()].sort((a, b) => a.pincode.localeCompare(b.pincode));
  }, [areas, eligibleFranchisePinSet]);
  const districts = useMemo(
    () =>
      Array.from(
        new Set(
          eligibleAreas.map((a) => a.district || a.cityName).filter((d): d is string => Boolean(d)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [eligibleAreas],
  );

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eligibleAreas.filter((a) => {
      const dist = a.district || a.cityName;
      if (districtFilter !== 'ALL' && dist !== districtFilter) return false;
      if (!q) return true;
      return (
        a.pincode.includes(q) ||
        a.locality.toLowerCase().includes(q) ||
        a.cityName.toLowerCase().includes(q) ||
        (a.district ?? '').toLowerCase().includes(q)
      );
    });
  }, [eligibleAreas, search, districtFilter]);

  const selectedSet = useMemo(() => new Set(selectedPincodes), [selectedPincodes]);
  const effectiveInheritedCount =
    selectedPincodes.length > 0
      ? selectedPincodes.filter((pin) => eligibleFranchisePinSet.has(pin)).length
      : new Set(eligibleAreas.map((a) => a.pincode)).size;

  if (status) return <>{status}</>;
  const togglePin = (pin: string) => {
    if (disabled) return;
    if (selectedSet.has(pin)) {
      onChange(selectedPincodes.filter((p) => p !== pin));
    } else {
      onChange([...selectedPincodes, pin]);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#101828]">
            <MapPin className="h-4 w-4 text-[#A16207]" />
            Serviceable PIN Codes
          </h3>
          <p className="mt-0.5 text-[11px] text-[#667085]">
            {selectedPincodes.length === 0
              ? `Inheriting all ${eligibleAreas.length} eligible franchise PIN zone(s) automatically.`
              : `Restricted to ${selectedPincodes.length} selected eligible PIN code(s).`}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
          <ShieldCheck className="h-3.5 w-3.5" />
          {effectiveInheritedCount} Covered PINs
        </span>
      </div>

      {!disabled ? (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search serviceable PIN codes"
                placeholder="Search PIN, locality, city or district..."
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-2.5 text-xs focus:border-[#FFCC00] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter PIN codes by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#101828] focus:border-[#FFCC00] focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(eligibleAreas.map((a) => a.pincode))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 font-bold text-[#946200] hover:bg-[#FFF4C2]"
              >
                <CheckSquare className="h-3 w-3" /> Select All Eligible ({eligibleAreas.length})
              </button>
              {selectedPincodes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1 font-semibold text-[#475467] hover:bg-[#F8FAFC]"
                >
                  <X className="h-3 w-3" /> Clear selection (inherit all)
                </button>
              ) : null}
            </div>
            <span className="font-semibold text-[#667085]">
              {selectedPincodes.length > 0
                ? `${selectedPincodes.length} selected`
                : 'Default: All eligible PINs'}
            </span>
          </div>
        </>
      ) : null}

      <div className="max-h-56 divide-y divide-[#F1F5F9] overflow-y-auto rounded-xl border border-[#E4E7EC] bg-[#FAFAFA]">
        {eligibleAreas.length === 0 ? (
          <p className="p-4 text-center text-xs text-[#B45309]">
            No eligible PIN codes. Check Partner Labs, Service PIN Zones and included test coverage.
            Assign verified PINs to an active franchise first so this item becomes bookable.
          </p>
        ) : filteredAreas.length === 0 ? (
          <p className="p-4 text-center text-xs text-[#667085]">
            No eligible PIN codes match your filter.
          </p>
        ) : (
          filteredAreas.map((area) => {
            const checked = selectedSet.has(area.pincode);
            return (
              <label
                key={area.pincode}
                className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition ${
                  checked ? 'bg-[#FFFBEB]' : 'hover:bg-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={checked}
                    onChange={() => togglePin(area.pincode)}
                    className="h-3.5 w-3.5 rounded border-[#D0D5DD] accent-[#101828]"
                  />
                  <span className="font-mono font-bold text-[#101828]">{area.pincode}</span>
                  <span className="truncate text-[#344054]">{area.locality}</span>
                </span>
                <span className="shrink-0 text-[10px] font-medium text-[#667085]">
                  {area.cityName}
                  {area.district && area.district !== area.cityName ? `, ${area.district}` : ''}
                </span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
};
