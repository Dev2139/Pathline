import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, FlaskConical, Loader2, Package, Search, Tag } from 'lucide-react';
import { useCategories, useLabs, usePackages, useTests } from '../../hooks/useMarketplace';
import { formatInr } from '../../utils/format';

export const SearchAutocomplete: React.FC<{
  className?: string;
  inputClassName?: string;
  placeholder?: string;
}> = ({
  className = '',
  inputClassName = '',
  placeholder = 'Search tests, packages or laboratories',
}) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(['CBC', 'Thyroid Profile', 'Full Body']);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const { data: tests = [], isFetching: testsFetching } = useTests(
    debounced ? { q: debounced } : undefined,
  );
  const { data: packages = [], isFetching: packagesFetching } = usePackages(
    debounced ? { q: debounced } : undefined,
  );
  const { data: labs = [], isFetching: labsFetching } = useLabs(
    debounced ? { q: debounced } : undefined,
  );
  const { data: categories = [] } = useCategories();
  const isSearching = Boolean(debounced) && (testsFetching || packagesFetching || labsFetching);

  const submitSearch = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => [trimmed, ...prev.filter((x) => x !== trimmed)].slice(0, 4));
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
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
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search diagnostic tests, packages, and laboratories"
          className={`h-11 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-10 pr-24 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FFCC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFF4C2] ${inputClassName}`}
        />
        {isSearching ? (
          <Loader2 className="absolute right-20 h-4 w-4 animate-spin text-[#A16207]" />
        ) : null}
        <button
          type="submit"
          className="absolute right-1.5 rounded-lg bg-[#FFCC00] px-3 py-1.5 text-xs font-semibold text-[#101828] hover:bg-[#F5B800]"
        >
          Search
        </button>
      </form>

      {open ? (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[420px] overflow-y-auto rounded-2xl border border-[#E4E7EC] bg-white p-3 shadow-xl">
          {!debounced ? (
            <div className="space-y-3">
              <div>
                <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Recent Searches
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 px-2">
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => submitSearch(term)}
                      className="rounded-full border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#344054] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Popular Categories
                </p>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {categories.slice(0, 6).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/categories/${cat.slug}`);
                      }}
                      className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-[#344054] hover:bg-[#FFF9E5]"
                    >
                      <Tag className="h-3.5 w-3.5 text-[#A16207]" />
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {tests.length > 0 ? (
                <div>
                  <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                    Lab Tests
                  </p>
                  {tests.slice(0, 4).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/tests/${t.slug}`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-[#FFF9E5]"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#101828]">
                        <FlaskConical className="h-4 w-4 text-[#A16207]" />
                        {t.name}
                      </span>
                      <span className="text-xs font-semibold text-[#101828]">
                        {formatInr(t.pricePaise)} · {t.parameterCount} params
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {packages.length > 0 ? (
                <div>
                  <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                    Health Packages
                  </p>
                  {packages.slice(0, 3).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/packages/${p.slug}`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-[#FFF9E5]"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#101828]">
                        <Package className="h-4 w-4 text-[#A16207]" />
                        {p.name}
                      </span>
                      <span className="text-xs font-semibold text-[#101828]">
                        {formatInr(p.pricePaise)} · {p.parameterCount} params
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {labs.length > 0 ? (
                <div>
                  <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                    Partner Laboratories
                  </p>
                  {labs.slice(0, 3).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/labs/${l.slug}`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-[#FFF9E5]"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#101828]">
                        <Building2 className="h-4 w-4 text-[#A16207]" />
                        {l.name}
                      </span>
                      <span className="text-xs text-[#667085]">{l.branchArea}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              {tests.length === 0 && packages.length === 0 && labs.length === 0 ? (
                <p className="px-2 py-4 text-center text-sm text-[#667085]">
                  No matching tests, packages, or laboratories found for &ldquo;{debounced}&rdquo;.
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
