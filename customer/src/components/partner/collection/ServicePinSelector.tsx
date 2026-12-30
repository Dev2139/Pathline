import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { collectionOnboardingService } from '../../../services/collectionOnboardingService';
import { ServicePinCard } from './ServicePinCard';
import type { ServicePinOption } from './types';

interface ServicePinSelectorProps {
  selectedPincodes: string[];
  error?: string;
  variant?: 'collection' | 'laboratory';
  maxSelect?: number;
  onChange: (nextPincodes: string[]) => void;
}

export function ServicePinSelector({
  selectedPincodes,
  error,
  variant = 'collection',
  maxSelect,
  onChange,
}: ServicePinSelectorProps) {
  const isLab = variant === 'laboratory';
  const effectiveMax = maxSelect ?? (isLab ? undefined : 2);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [allPins, setAllPins] = useState<ServicePinOption[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadPins = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await collectionOnboardingService.getServicePins();
      setAllPins(res.items);
      setStates(res.states);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'Unable to load available service PIN codes.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPins();
  }, []);

  const pinLookup = useMemo(() => {
    return new Map(allPins.map((p) => [p.pincode, p]));
  }, [allPins]);

  const filteredPins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPins.filter((pin) => {
      if (stateFilter !== 'ALL' && pin.state.toLowerCase() !== stateFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        pin.pincode.toLowerCase().includes(q) ||
        pin.locality.toLowerCase().includes(q) ||
        pin.cityName.toLowerCase().includes(q) ||
        pin.state.toLowerCase().includes(q)
      );
    });
  }, [allPins, searchQuery, stateFilter]);

  const handleToggle = (pin: ServicePinOption) => {
    if (!pin.isActive || !pin.homeCollectionAvailable) return;
    if (selectedPincodes.includes(pin.pincode)) {
      setLimitNotice(null);
      onChange(selectedPincodes.filter((code) => code !== pin.pincode));
      return;
    }
    if (effectiveMax && selectedPincodes.length >= effectiveMax) {
      setLimitNotice(
        `You can select up to ${effectiveMax} serviceable PIN codes during onboarding. Additional PIN codes can be requested after approval.`,
      );
      return;
    }
    setLimitNotice(null);
    onChange([...selectedPincodes, pin.pincode]);
  };

  const handleRemoveChip = (pincode: string) => {
    setLimitNotice(null);
    onChange(selectedPincodes.filter((code) => code !== pincode));
  };

  const handleSelectAllFiltered = () => {
    const eligibleFiltered = filteredPins
      .filter((p) => p.isActive && p.homeCollectionAvailable)
      .map((p) => p.pincode);
    const merged = Array.from(new Set([...selectedPincodes, ...eligibleFiltered]));
    if (effectiveMax && merged.length > effectiveMax) {
      setLimitNotice(
        `You can select up to ${effectiveMax} serviceable PIN codes during onboarding. Additional PIN codes can be requested after approval.`,
      );
      onChange(merged.slice(0, effectiveMax));
      return;
    }
    setLimitNotice(null);
    onChange(merged);
  };

  const handleClearSelection = () => {
    setLimitNotice(null);
    onChange([]);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStateFilter('ALL');
  };

  return (
    <div
      id="cp-preferredPincodes"
      tabIndex={-1}
      className="rounded-[16px] border border-[#E5E7EB] bg-[#FFFCF2] p-4 sm:p-5 focus:outline-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm font-bold text-[#101828] sm:text-base">
            {isLab ? 'Select Serviceable PIN Codes (Optional)' : 'Select Preferred Service PIN Codes'}
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">
            {isLab
              ? 'Choose additional PIN codes where your laboratory can process samples and serve customers.'
              : `Select up to ${effectiveMax ?? 2} serviceable PIN codes during onboarding. Additional PIN codes can be requested after onboarding with admin approval.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${
              selectedPincodes.length > 0
                ? 'border border-[#FDEC00] bg-[#FFF4CC] text-[#9A6B12]'
                : 'border border-[#E5E7EB] bg-white text-[#475467]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {effectiveMax
                ? `${selectedPincodes.length} / ${effectiveMax} Selected`
                : `${selectedPincodes.length} Selected`}
            </span>
          </span>

          {!effectiveMax && filteredPins.length > 0 ? (
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#E7DCC1] bg-white px-2.5 text-[11px] font-bold text-[#9A6B12] hover:bg-[#FFF4CC]"
            >
              <CheckSquare className="h-3 w-3" aria-hidden="true" />
              <span>Select Visible ({filteredPins.length})</span>
            </button>
          ) : null}

          {selectedPincodes.length > 0 ? (
            <button
              type="button"
              onClick={handleClearSelection}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#FCA5A5] bg-white px-2.5 text-[11px] font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Selected PIN Chips */}
      {selectedPincodes.length > 0 ? (
        <div
          className="mt-3.5 flex max-h-28 flex-wrap gap-2 overflow-y-auto"
          aria-label="Selected service PIN codes"
        >
          {selectedPincodes.map((pin) => {
            const meta = pinLookup.get(pin);
            return (
              <span
                key={pin}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FDEC00] bg-[#FFF4CC] px-3 py-1 text-xs font-bold text-[#101828]"
              >
                <span>{pin}</span>
                {meta ? (
                  <span className="font-medium text-[#667085]">· {meta.locality}</span>
                ) : null}
                <button
                  type="button"
                  onClick={() => handleRemoveChip(pin)}
                  aria-label={`Remove PIN ${pin}`}
                  className="ml-0.5 rounded-full p-0.5 text-[#667085] hover:bg-[#FDE68A] hover:text-[#101828]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}

      {/* Search & Filter Row */}
      <div className="mt-4 flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#667085]"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search PIN, locality, city, or district..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search PIN or locality"
            className="h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-10 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FDEC00] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
          />
        </div>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          aria-label="Filter PIN codes by state"
          className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#101828] focus:border-[#FDEC00] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25 md:w-56"
        >
          <option value="ALL">All Available States ({allPins.length})</option>
          {states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#344054] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Filter</span>
        </button>
      </div>

      {/* PIN Grid States */}
      <div className="mt-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white py-10 text-sm text-[#667085]">
            <Loader2 className="h-4 w-4 animate-spin text-[#A16207]" />
            <span>Loading active service PIN codes...</span>
          </div>
        ) : fetchError ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[12px] border border-[#FCA5A5] bg-[#FEF2F2] p-6 text-center">
            <p className="text-sm font-semibold text-[#DC2626]">{fetchError}</p>
            <button
              type="button"
              onClick={() => void loadPins()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#DC2626]/30 bg-white px-3.5 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : allPins.length === 0 ? (
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 text-center text-sm text-[#667085]">
            No serviceable coverage zones are currently published. Please check back or contact
            operations support.
          </div>
        ) : filteredPins.length === 0 ? (
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 text-center">
            <p className="text-sm font-semibold text-[#101828]">
              No matching service PIN codes found
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              Try clearing your search or selecting another state above.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-2 text-[11px] font-medium text-[#667085]">
              Showing {filteredPins.length} of {allPins.length} available service PIN codes
            </p>
            <div className="max-h-[380px] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredPins.map((pin) => (
                  <ServicePinCard
                    key={pin.id}
                    pin={pin}
                    hideLabNames={isLab}
                    selected={selectedPincodes.includes(pin.pincode)}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {limitNotice ? (
        <p className="mt-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]">
          {limitNotice}
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-xs font-medium text-[#DC2626]">{error}</p>
      ) : null}

      <p className="mt-4 flex items-start gap-2 rounded-[10px] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#475467] ring-1 ring-[#E5E7EB]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" aria-hidden="true" />
        <span>
          {isLab
            ? 'Need to add more serviceable PIN codes later? Your assigned regional admin can update your laboratory coverage after onboarding approval.'
            : 'Need to expand coverage to more areas later? You can request access for additional PIN codes from your Technician Portal after account approval.'}
        </span>
      </p>
    </div>
  );
}
