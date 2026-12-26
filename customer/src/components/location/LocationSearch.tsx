import React, { useEffect, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { useLocationSearch } from '../../hooks/useLocationQueries';
import type { LocationSearchResult } from '../../types/location.types';

export const LocationSearch: React.FC<{
  onSelectResult: (result: LocationSearchResult) => void;
  onCheckPincode?: (pincode: string) => void;
}> = ({ onSelectResult, onCheckPincode }) => {
  const [input, setInput] = useState('');
  const [debounced, setDebounced] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(input.trim()), 180);
    return () => clearTimeout(t);
  }, [input]);

  const { data: results = [], isFetching, isError } = useLocationSearch(debounced);
  const showDropdown = debounced.length >= 2;
  const isCompletePin = /^[1-9]\d{5}$/.test(input.trim());

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && showDropdown && results.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp' && showDropdown && results.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        onSelectResult(results[activeIndex]);
        setInput('');
        setDebounced('');
        return;
      }
      if (isCompletePin && onCheckPincode) {
        onCheckPincode(input.trim());
        setInput('');
        setDebounced('');
        return;
      }
      if (results.length > 0 && results[0]) {
        onSelectResult(results[0]);
        setInput('');
        setDebounced('');
      }
    }
  };

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#667085]" aria-hidden="true" />
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search for your city, area or PIN code (e.g. Dehradun, 248001)"
          aria-label="Search for your city, area or PIN code"
          aria-autocomplete="list"
          className="h-12 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-11 pr-28 text-sm text-[#101828] placeholder:text-[#667085] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFF4C2]"
        />
        {isFetching ? (
          <Loader2 className="absolute right-10 h-4 w-4 animate-spin text-[#A16207]" />
        ) : null}
        {isCompletePin && onCheckPincode ? (
          <button
            type="button"
            onClick={() => {
              onCheckPincode(input.trim());
              setInput('');
              setDebounced('');
            }}
            className="absolute right-10 rounded-lg bg-[#FDEC00] px-2.5 py-1 text-[11px] font-bold text-[#101828] transition hover:bg-[#F5B800]"
          >
            Check PIN
          </button>
        ) : null}
        {input ? (
          <button
            type="button"
            onClick={() => {
              setInput('');
              setDebounced('');
            }}
            aria-label="Clear search"
            className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[#667085] hover:bg-[#E4E7EC]/60 hover:text-[#101828]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          role="listbox"
          aria-label="Location suggestions"
          className="absolute left-0 right-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-xl border border-[#E4E7EC] bg-white p-1.5 shadow-xl"
        >
          {isError ? (
            <p className="px-3 py-4 text-center text-xs text-[#DC2626]">
              Unable to search locations right now. Please select a city below.
            </p>
          ) : results.length === 0 && !isFetching ? (
            <div className="px-3 py-3 text-center text-xs text-[#667085]">
              <p>
                No matching Uttarakhand city, area, or PIN code found for &ldquo;{debounced}&rdquo;.
              </p>
              {isCompletePin && onCheckPincode ? (
                <button
                  type="button"
                  onClick={() => {
                    onCheckPincode(input.trim());
                    setInput('');
                    setDebounced('');
                  }}
                  className="mt-2 inline-flex items-center rounded-lg bg-[#FFF4C2] px-3 py-1 font-bold text-[#946200] hover:bg-[#FDEC00] hover:text-[#101828]"
                >
                  Check serviceability for PIN {input.trim()}
                </button>
              ) : null}
            </div>
          ) : (
            results.map((item, idx) => {
              const key =
                item.type === 'area' && item.area
                  ? `area-${item.area.id}`
                  : `city-${item.city.id}`;
              return (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={idx === activeIndex}
                  onClick={() => {
                    onSelectResult(item);
                    setInput('');
                    setDebounced('');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                    idx === activeIndex ? 'bg-[#FFF4C2]' : 'hover:bg-[#FFF9E5]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#A16207]" />
                    <span>
                      <strong className="font-semibold text-[#101828]">
                        {item.type === 'area' && item.area
                          ? `${item.area.locality}, ${item.city.name}`
                          : item.city.name}
                      </strong>
                      <span className="ml-2 text-xs text-[#667085]">
                        {item.city.district && item.city.district !== item.city.name
                          ? `${item.city.district}, ${item.city.state}`
                          : item.city.state}
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-[#15803D]">
                    {item.type === 'area' && item.area ? item.area.pincode : 'Select City →'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
};
