import React, { useMemo, useState } from 'react';
import { Building2, CheckSquare, Search, X } from 'lucide-react';
import type { LabRecord } from '../../services/adminApi.js';

export const PerformingFranchiseSelector: React.FC<{
  status: React.ReactNode;
  states: string[];
  brandName: string;
  onChangeBrand: (brand: string) => void;
  labs: LabRecord[];
  selectedLabIds: string[];
  onChangeLabs: (nextIds: string[]) => void;
  disabled?: boolean;
}> = ({
  status,
  states,
  brandName,
  onChangeBrand,
  labs,
  selectedLabIds,
  onChangeLabs,
  disabled = false,
}) => {
  const [labSearch, setLabSearch] = useState('');

  const activeFranchises = useMemo(
    () => labs.filter((l) => l.isActive && l.verificationStatus === 'APPROVED'),
    [labs],
  );

  const filteredLabs = useMemo(() => {
    const q = labSearch.trim().toLowerCase();
    return activeFranchises.filter((l) => {
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        (l.district ?? '').toLowerCase().includes(q) ||
        l.state.toLowerCase().includes(q) ||
        (l.pincodes ?? []).some((p) => p.includes(q))
      );
    });
  }, [activeFranchises, labSearch]);

  const selectedSet = useMemo(() => new Set(selectedLabIds), [selectedLabIds]);
  const inheritedPinCount = useMemo(() => {
    const targetLabs =
      selectedLabIds.length > 0
        ? activeFranchises.filter((l) => selectedSet.has(l._id))
        : activeFranchises;
    return new Set(targetLabs.flatMap((l) => l.pincodes ?? [])).size;
  }, [activeFranchises, selectedLabIds.length, selectedSet]);

  const toggleLab = (id: string) => {
    if (disabled) return;
    if (selectedSet.has(id)) {
      onChangeLabs(selectedLabIds.filter((item) => item !== id));
    } else {
      onChangeLabs([...selectedLabIds, id]);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-[#344054]">
          Diagnostic Brand Name <span className="text-[#DC2626]">*</span>
        </label>
        <input
          type="text"
          aria-label="Diagnostic Brand Name"
          placeholder="Enter diagnostic brand name"
          required
          maxLength={160}
          disabled={disabled}
          value={brandName}
          onChange={(e) => onChangeBrand(e.target.value)}
          className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
        />
        <p className="mt-1 text-[11px] text-[#667085]">
          The display name does not change the performing laboratory.
        </p>
      </div>

      {status ?? (
        <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#101828]">
                <Building2 className="h-3.5 w-3.5 text-[#0F766E]" />
                Performing Franchise Laboratories
              </p>
              <p className="text-[11px] text-[#667085]">
                {selectedLabIds.length === 0
                  ? `Default: Inherited by all ${activeFranchises.length} active franchise(s) in ${states.join(', ')} (${inheritedPinCount} PINs)`
                  : `${selectedLabIds.length} franchise(s) selected (${inheritedPinCount} inherited PINs)`}
              </p>
            </div>
            {!disabled && activeFranchises.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeLabs(filteredLabs.map((l) => l._id))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2 py-1 text-[11px] font-bold text-[#946200] hover:bg-[#FFF4C2]"
                >
                  <CheckSquare className="h-3 w-3" /> Select All
                </button>
                {selectedLabIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onChangeLabs([])}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-white px-2 py-1 text-[11px] font-semibold text-[#475467]"
                  >
                    <X className="h-3 w-3" /> Clear
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {!disabled ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                placeholder="Search franchise by branch name, city, district, state or PIN..."
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white pl-8 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
          ) : null}

          <div className="max-h-40 divide-y divide-[#E4E7EC] overflow-y-auto rounded-lg border border-[#E4E7EC] bg-white">
            {filteredLabs.length === 0 ? (
              <p className="p-3 text-center text-[11px] text-[#667085]">
                {activeFranchises.length === 0
                  ? 'No eligible franchise laboratories. Configure approved branches in Partner Labs.'
                  : 'No franchise laboratories match your search.'}
              </p>
            ) : (
              filteredLabs.map((lab) => {
                const checked = selectedSet.has(lab._id);
                return (
                  <label
                    key={lab._id}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs ${
                      checked ? 'bg-[#FFFBEB]' : 'hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={checked}
                        onChange={() => toggleLab(lab._id)}
                        className="h-3.5 w-3.5 rounded accent-[#101828]"
                      />
                      <span className="truncate font-semibold text-[#101828]">{lab.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#667085]">
                      {Array.from(new Set([lab.city, lab.district, lab.state].filter(Boolean))).join(', ')} •{' '}
                      <span className={(lab.pincodes ?? []).length === 0 ? 'font-semibold text-[#B45309]' : 'font-semibold text-[#047857]'}>
                        {(lab.pincodes ?? []).length} PINs
                      </span>
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
