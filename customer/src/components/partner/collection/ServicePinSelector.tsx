import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { MAX_PREFERRED_PINCODES } from '@pathline/validation';
import { collectionOnboardingService } from '../../../services/collectionOnboardingService';
import { ServicePinCard } from './ServicePinCard';
import type { ServicePinOption } from './types';

interface ServicePinSelectorProps {
  selectedPincodes: string[];
  error?: string;
  onChange: (nextPincodes: string[]) => void;
}

export function ServicePinSelector({
  selectedPincodes,
  error,
  onChange,
}: ServicePinSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [allPins, setAllPins] = useState<ServicePinOption[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState(false);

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
    setLimitWarning(false);

    if (selectedPincodes.includes(pin.pincode)) {
      onChange(selectedPincodes.filter((code) => code !== pin.pincode));
      return;
    }

    if (selectedPincodes.length >= MAX_PREFERRED_PINCODES) {
      setLimitWarning(true);
      return;
    }

    onChange([...selectedPincodes, pin.pincode]);
  };

  const handleRemoveChip = (pincode: string) => {
    setLimitWarning(false);
    onChange(selectedPincodes.filter((code) => code !== pincode));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStateFilter('ALL');
  };

  const isMaxReached = selectedPincodes.length >= MAX_PREFERRED_PINCODES;

  return (
    <div
      id="cp-preferredPincodes"
      tabIndex={-1}
      className="rounded-[16px] border border-[#E5E7EB] bg-[#FFFCF2] p-4 sm:p-5 focus:outline-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm font-bold text-[#101828] sm:text-base">
            Select Preferred Service PIN Codes (Max {MAX_PREFERRED_PINCODES})
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">
            Choose up to {MAX_PREFERRED_PINCODES} initial PIN codes where you can pick up doorstep
            patient samples.
          </p>
        </div>

        <span
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${
            selectedPincodes.length > 0
              ? 'border border-[#EAB308] bg-[#FFF4CC] text-[#9A6B12]'
              : 'border border-[#E5E7EB] bg-white text-[#475467]'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {selectedPincodes.length} / {MAX_PREFERRED_PINCODES} Selected
          </span>
        </span>
      </div>

      {/* Selected PIN Chips */}
      {selectedPincodes.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap gap-2" aria-label="Selected service PIN codes">
          {selectedPincodes.map((pin) => {
            const meta = pinLookup.get(pin);
            return (
              <span
                key={pin}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EAB308] bg-[#FFF4CC] px-3 py-1 text-xs font-bold text-[#101828]"
              >
                <span>{pin}</span>
                {meta ? (
                  <span className="font-medium text-[#667085]">
                    · {meta.locality}
                  </span>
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
            placeholder="Search PIN or locality..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search PIN or locality"
            className="h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-10 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25"
          />
        </div>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          aria-label="Filter PIN codes by state"
          className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#101828] focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25 md:w-56"
        >
          <option value="ALL">All Available States / Regions</option>
          {states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleResetFilters}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#344054] transition-colors hover:border-[#FACC15] hover:bg-[#FFF9E5]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Filter</span>
        </button>
      </div>

      {/* Max 3 limit message */}
      {limitWarning ? (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2 text-xs font-semibold text-[#92400E]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Maximum {MAX_PREFERRED_PINCODES} initial service PIN codes reached. Deselect a PIN
            above before choosing another.
          </span>
        </div>
      ) : null}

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
              Service may not yet be active in the searched PIN/region, or try adjusting your
              filter.
            </p>
          </div>
        ) : (
          <div className="max-h-[340px] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredPins.map((pin) => (
                <ServicePinCard
                  key={pin.id}
                  pin={pin}
                  selected={selectedPincodes.includes(pin.pincode)}
                  disabledByLimit={isMaxReached}
                  onToggle={handleToggle}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {error ? (
        <p className="mt-3 text-xs font-medium text-[#DC2626]">{error}</p>
      ) : null}

      <p className="mt-4 flex items-start gap-2 rounded-[10px] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#475467] ring-1 ring-[#E5E7EB]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" aria-hidden="true" />
        <span>
          Need to expand coverage to more areas later? You can request access for additional PIN
          codes from your Technician Portal after account approval.
        </span>
      </p>
    </div>
  );
}
