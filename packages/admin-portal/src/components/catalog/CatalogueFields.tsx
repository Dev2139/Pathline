import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { TestRecord } from '../../services/adminApi.js';

export function useCatalogueCoverage(ids: string[], tests: TestRecord[] = [], owner?: string) {
  const { adminApi, user } = useAdminPortal();
  const query = useQuery({
    queryKey: ['admin', 'catalogue-coverage', user.id, user.assignedStates],
    queryFn: adminApi.getCatalogueCoverage,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: 60000,
    retry: 1,
  });
  const labs = (query.data?.labs ?? [])
    .filter((l) => !owner || l.state === owner)
    .map((l) => ({
      ...l,
      pincodes: (l.pincodes ?? []).filter((pin) =>
        tests.every(
          (t) =>
            (!t.catalogueState || t.catalogueState === l.state) &&
            (!t.performingLaboratoryIds?.length || t.performingLaboratoryIds.includes(l._id)) &&
            (!t.coveredPincodes?.length || t.coveredPincodes.includes(pin)),
        ),
      ),
    }));
  const selected = labs.filter((l) => !ids.length || ids.includes(l._id));
  const eligibleFranchisePinSet = new Set(selected.flatMap((l) => l.pincodes));
  const states = owner ? [owner] : (query.data?.states ?? []);
  return {
    labs,
    eligibleFranchisePinSet,
    states,
    areas: (query.data?.areas ?? []).filter((z) => states.includes(z.state)),
    unavailable: query.isError || query.isLoading || !query.data,
    status: (label: string) =>
      query.isError ? (
        <div role="alert" className="text-xs text-red-700">
          Unable to load {label}. {query.error.message}{' '}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Retry
          </button>
        </div>
      ) : !query.data ? (
        <p role="status" className="text-xs text-[#667085]">
          Loading {label}...
        </p>
      ) : null,
  };
}

type Category = { _id: string; name: string; slug: string; isActive?: boolean };
export function SearchableCategorySelect({
  options,
  value,
  disabled,
  onChange,
}: {
  options: Category[];
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [open, show] = useState(false);
  const [query, search] = useState('');
  const [active, highlight] = useState(0);
  const [position, place] = useState<React.CSSProperties>({});
  const selected = options.find((c) => c.slug === value);
  const rows = options.filter(
    (c) =>
      c.isActive !== false &&
      (c.name + ' ' + c.slug).toLowerCase().includes(query.trim().toLowerCase()),
  );
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const r = input.current!.getBoundingClientRect();
      const above = innerHeight - r.bottom < 220 && r.top > innerHeight - r.bottom;
      place({
        left: r.left,
        width: r.width,
        maxHeight: Math.min(256, Math.max(0, (above ? r.top : innerHeight - r.bottom) - 10)),
        ...(above ? { bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);
  useEffect(() => {
    if (open) document.getElementById(id + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, id, open]);
  const close = () => {
    show(false);
    search('');
    highlight(0);
  };
  const choose = (row: Category) => {
    onChange(row.slug);
    close();
  };
  return (
    <div className="min-w-0">
      <label htmlFor={id + '-field'} className="block text-xs font-semibold text-[#344054]">
        Medical Category <span className="text-[#DC2626]">*</span>
      </label>
      <input
        id={id + '-field'}
        ref={input}
        disabled={disabled}
        role="combobox"
        aria-required="true"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open && rows[active] ? id + active : undefined}
        className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] focus:border-[#FFCC00] disabled:bg-[#F8FAFC]"
        placeholder={selected?.name ?? 'Search medical categories'}
        autoComplete="off"
        value={open ? query : (selected?.name ?? value)}
        onClick={() => show(true)}
        onBlur={close}
        onChange={(e) => {
          search(e.target.value);
          show(true);
          highlight(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            close();
            e.preventDefault();
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show(true);
            highlight(
              Math.max(
                0,
                Math.min(rows.length - 1, open ? active + (e.key === 'ArrowDown' ? 1 : -1) : 0),
              ),
            );
          }
          if (e.key === 'Enter' && open) {
            e.preventDefault();
            if (rows[active]) choose(rows[active]);
          }
        }}
      />
      {open &&
        createPortal(
          <div
            role="listbox"
            id={id}
            style={position}
            className="fixed z-[9999] overflow-y-auto rounded-xl border border-[#E4E7EC] bg-white p-1 text-xs shadow-lg"
            onMouseDown={(e) => e.preventDefault()}
          >
            {rows.length ? (
              rows.map((row, i) => (
                <div
                  role="option"
                  aria-selected={row.slug === value}
                  id={id + i}
                  key={row._id}
                  className={
                    'cursor-pointer rounded-lg p-2.5 hover:bg-[#FFF9E5] ' +
                    (active === i ? 'bg-[#FFF4C2]' : '')
                  }
                  onClick={() => choose(row)}
                >
                  {row.name}
                </div>
              ))
            ) : (
              <p className="p-3 text-[#667085]">No matching medical categories.</p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

export function SelectionActions({
  total,
  selected,
  visible,
  checked,
  filtered,
  onToggle,
  onClear,
}: {
  total: number;
  selected: number;
  visible: number;
  checked: number;
  filtered: boolean;
  onToggle: (all: boolean) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#344054]">
      <label className="flex cursor-pointer items-center gap-2 font-semibold">
        <input
          type="checkbox"
          className="accent-[#101828]"
          disabled={!visible}
          checked={visible > 0 && visible === checked}
          ref={(el) => {
            if (el) el.indeterminate = checked > 0 && checked < visible;
          }}
          onChange={(e) => onToggle(e.target.checked)}
        />
        {filtered ? 'Select all filtered results (' + visible + ')' : 'Select all'}
      </label>
      <span>
        {selected} selected / {total} available
      </span>
      <button
        type="button"
        disabled={!selected}
        className="font-semibold text-[#946200] disabled:opacity-50"
        onClick={onClear}
      >
        Clear selection
      </button>
    </div>
  );
}
