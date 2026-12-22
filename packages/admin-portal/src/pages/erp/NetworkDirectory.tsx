import { useUnsavedChanges } from '../../components/catalog/useUnsavedChanges.js';
import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { LabPerformanceRow as Lab, StateTerritoriesData } from '../../services/adminApi.js';
type Area = StateTerritoriesData['areas'][number];
type Row = Lab | Area;
type Selection = { row?: Row; view?: boolean };
const button = 'rounded-lg px-4 py-2 bg-teal-700 text-white disabled:opacity-50';
const density = (tests = 0, packages = 0) => (
  <div className="grid gap-1 whitespace-nowrap">
    <span className="rounded bg-blue-50 text-blue-800 px-2">{tests} tests</span>
    <span className="rounded bg-amber-50 text-amber-800 px-2">{packages} packages</span>
  </div>
);
const lines = (...items: (string | undefined)[]) => (
  <>
    {items.filter(Boolean).map((x, i) => (
      <div key={i} className={i ? 'text-xs text-slate-500' : 'font-semibold'}>
        {x}
      </div>
    ))}
  </>
);
const status = (a: Area) => a.status?.replaceAll('_', ' ') ?? 'INACTIVE';
const labColumns = [
  'Brand & Logo',
  'Branch / Diagnostics Centre',
  'Lab Code & Type',
  'State & Territory PIN',
  'Support Contact',
  'Contact Person / Manager',
  'Accreditation',
  'Catalog Density',
  'Actions',
];
const pinColumns = [
  'PIN Code',
  'Area / Locality',
  'City & State',
  'Catalog Density',
  'Active Phlebos',
  'Status',
  'Action',
];
function cells(r: Row, brandLogoUrl?: string) {
  if ('pincode' in r)
    return [
      r.pincode,
      r.locality,
      lines(r.cityName, r.district, r.state),
      density(r.catalogTestsCount, r.catalogPackagesCount),
      r.coveringAgentsCount,
      <span className={r.status === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-600'}>
        {status(r)}
      </span>,
    ];
  return [
    <>
      {(r.logoUrl || brandLogoUrl) && (
        <img className="size-10 object-contain" alt="" src={r.logoUrl || brandLogoUrl} />
      )}
      PATHLINE Diagnostics
    </>,
    lines(r.name, r.address, r.verificationStatus),
    lines(r.laboratoryCode, r.laboratoryType),
    lines(r.state, r.district, r.zoneTerritory, r.primaryPincode),
    lines(r.contactEmail, r.contactPhone),
    lines(r.contactPersonName, r.contactPersonDesignation, r.contactPersonMobile),
    r.accreditationStatus?.replaceAll('_', ' '),
    density(r.testsCatalogCount, r.packagesCatalogCount),
  ];
}
export function FranchiseDirectory() {
  return <Directory labs />;
}
export function ZoneDirectory() {
  return <Directory labs={false} />;
}
function Directory({ labs }: { labs: boolean }) {
  const { adminApi, brandLogoUrl } = useAdminPortal(),
    qc = useQueryClient();
  const zones = useQuery({ queryKey: ['admin', 'territories'], queryFn: adminApi.getTerritories });
  const branches = useQuery({
    queryKey: ['admin', 'lab-performance'],
    queryFn: adminApi.getLabPerformance,
    enabled: labs,
  });
  const states = useQuery({
    queryKey: ['admin', 'active-states'],
    queryFn: adminApi.getActiveStates,
  });
  const [selection, select] = useState<Selection>(),
    [search, query] = useState(''),
    [district, filterDistrict] = useState(''),
    [state, filterState] = useState(''),
    [filter, setFilter] = useState(''),
    [page, setPage] = useState(0),
    [reverse, sort] = useState(false);
  const refresh = async () => {
    select(undefined);
    await qc.invalidateQueries({ queryKey: ['admin'] });
    toast.success('Directory updated');
  };
  const archive = useMutation({
    mutationFn: async (row: Row) => {
      if ('pincode' in row) await adminApi.archiveTerritoryPincode(row._id);
      else await adminApi.updateLabStatus(row._id, 'SUSPENDED', 'Archived by administrator');
    },
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  });
  const error = zones.error || states.error || branches.error;
  if (error) return <p role="alert">{error.message}</p>;
  if (!zones.data || !states.data || (labs && !branches.data)) return <p>Loading directory…</p>;
  const active = states.data.map((s) => s.name);
  const rows: Row[] = labs ? (branches.data ?? []) : zones.data.areas;
  const key = (r: Row) => ('pincode' in r ? r.pincode : r.name);
  const filtered = rows
    .filter(
      (r) =>
        active.includes(r.state) &&
        (!state || r.state === state) &&
        (!district || r.district === district) &&
        (!filter || filter === ('pincode' in r ? status(r) : r.verificationStatus)) &&
        [
          key(r),
          r.district,
          'pincode' in r ? r.locality : r.laboratoryCode,
          'pincode' in r ? r.cityName : r.city,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
    )
    .sort((a, b) => key(a).localeCompare(key(b)) * (reverse ? -1 : 1));
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / 15) - 1));
  const options = (label: string, values: (string | undefined)[], update: (v: string) => void) => (
    <select
      aria-label={label}
      onChange={(e) => {
        update(e.target.value);
        setPage(0);
      }}
    >
      <option value="">All {label}</option>
      {Array.from(new Set(values.filter(Boolean))).map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
  const add = labs ? 'Add New Partner Laboratory' : 'Add New PIN';
  return (
    <section className="rounded-2xl border bg-white p-5 space-y-5 text-sm [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_select]:rounded-lg [&_select]:border [&_select]:p-2">
      <header className="flex flex-wrap justify-between gap-3">
        <h1 className="font-bold text-xl">{labs ? 'Partner Labs' : 'Service PIN Zones'}</h1>
        <button className={button} onClick={() => select({})}>
          {add}
        </button>
      </header>
      <div className="flex flex-wrap gap-2">
        <input
          placeholder={labs ? 'Branch, code or city' : 'PIN, locality or city'}
          value={search}
          onChange={(e) => {
            query(e.target.value);
            setPage(0);
          }}
        />
        {options('states', active, filterState)}
        {options(
          'districts',
          rows.map((r) => r.district),
          filterDistrict,
        )}
        {options(
          'statuses',
          rows.map((r) => ('pincode' in r ? status(r) : r.verificationStatus)),
          setFilter,
        )}
        <button onClick={() => sort(!reverse)}>
          {labs ? 'Branch' : 'PIN'} {reverse ? '↓' : '↑'}
        </button>
      </div>
      <div className="overflow-auto">
        <table className="w-full text-left [&_td]:p-3 [&_th]:p-3 [&_tr]:border-b">
          <thead className="bg-slate-50">
            <tr>
              {(labs ? labColumns : pinColumns).map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * 15, current * 15 + 15).map((row) => (
              <tr key={row._id}>
                {cells(row, brandLogoUrl).map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
                <td>
                  <div className="flex gap-1">
                    {(
                      [
                        ['View', Eye],
                        ['Edit', Pencil],
                        ['Archive', Trash2],
                      ] as const
                    ).map(([action, Icon]) => (
                      <button
                        key={action}
                        title={action}
                        aria-label={action}
                        disabled={archive.isPending}
                        className="p-2 hover:bg-slate-100 rounded-lg"
                        onClick={() => {
                          if (action === 'Archive') {
                            if (confirm('Archive ' + key(row) + '?')) archive.mutate(row);
                          } else select({ row, view: action === 'View' });
                        }}
                      >
                        <Icon size={16} />
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p>No matching records</p>}
      <div className="flex gap-4 justify-end">
        <button disabled={!current} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        {current + 1}
        <button
          disabled={(current + 1) * 15 >= filtered.length}
          onClick={() => setPage(current + 1)}
        >
          Next
        </button>
      </div>
      {selection && (
        <Editor
          labs={labs}
          selection={selection}
          zones={zones.data}
          states={active}
          close={() => select(undefined)}
          refresh={refresh}
        />
      )}
    </section>
  );
}
function Editor({
  labs,
  selection: { row, view },
  zones,
  states,
  close,
  refresh,
}: {
  labs: boolean;
  selection: Selection;
  zones: StateTerritoriesData;
  states: string[];
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const { adminApi } = useAdminPortal();
  const lab = row && 'name' in row ? row : undefined,
    area = row && 'pincode' in row ? row : undefined;
  const [state, setState] = useState(row?.state ?? states[0] ?? ''),
    [pin, setPin] = useState(lab?.primaryPincode ?? area?.pincode ?? ''),
    [cityId, setCity] = useState(
      area?.cityId ??
        zones.cities.find((c) => c.name === lab?.city && c.state === state)?._id ??
        '',
    ),
    [logo, setLogo] = useState(lab?.logoUrl),
    [dirty, change] = useState(false);
  useUnsavedChanges(dirty && !view);
  const available = zones.areas.filter((a) => a.isActive && a.state === state);
  const cities = zones.cities.filter(
    (c) =>
      c.state === state &&
      c.isActive &&
      (!labs || available.some((a) => a.pincode === pin && a.cityName === c.name)),
  );
  const city =
    cities.find((c) => c._id === cityId) ?? (cities.length === 1 ? cities[0] : undefined);
  const primary = available.find((a) => a.pincode === pin && a.cityName === city?.name);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1400000)
        throw Error('Use a JPG, PNG or WebP up to 1.4 MB');
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(Error('Cannot read image'));
        reader.readAsDataURL(file);
      });
      return adminApi.uploadLabLogo({ fileName: file.name, dataUrl });
    },
    onSuccess: (r) => setLogo(r.logoUrl),
  });
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? '').trim();
      if (!city) throw Error('Select a valid city');
      const shared = {
        cityId: city._id,
        district: city.district || primary?.district || get('district'),
      };
      if (labs) {
        if (!primary) throw Error('Choose an active registered PIN for this city');
        const payload = {
          ...shared,
          state,
          city: city.name,
          branchArea: primary.locality,
          brandName: 'PATHLINE Diagnostics',
          name: get('name'),
          laboratoryCode: get('code'),
          laboratoryType: get('type'),
          address: get('address'),
          primaryPincode: pin,
          pincodes: Array.from(new Set([pin, ...f.getAll('pins').map(String)])),
          contactEmail: get('email'),
          contactPhone: get('phone') || undefined,
          contactPersonName: get('manager'),
          contactPersonMobile: get('mobile'),
          contactPersonDesignation: get('designation'),
          zoneTerritory: get('zone'),
          accreditationStatus: get('accreditation'),
          logoUrl: logo === lab?.logoUrl ? undefined : logo,
          activateImmediately: f.has('active'),
        };
        if (lab) {
          await adminApi.updateLabDetails(lab._id, payload);
          if (payload.activateImmediately !== lab.isActive)
            await adminApi.updateLabStatus(
              lab._id,
              payload.activateImmediately ? 'APPROVED' : 'SUSPENDED',
            );
        } else await adminApi.createLab(payload);
      } else {
        const payload = {
          ...shared,
          pincode: pin,
          locality: get('locality'),
          zoneRegion: get('zone'),
          isActive: f.has('active'),
        };
        if (area) await adminApi.updateTerritoryPincode(area._id, payload);
        else await adminApi.createTerritoryPincode(payload);
      }
    },
    onSuccess: refresh,
  });
  const cancel = () => {
    if (!save.isPending && (!dirty || confirm('Discard unsaved changes?'))) close();
  };
  const input = (label: string, key: string, value?: string, required = false, type = 'text') => (
    <label>
      {label}
      {required ? ' *' : ''}
      <input name={key} defaultValue={value} required={required} type={type} />
    </label>
  );
  const list = (label: string, key: string, values: string[], value?: string) => (
    <label>
      {label} *
      <select name={key} required defaultValue={value}>
        {Array.from(new Set([...values, ...(value ? [value] : [])])).map((v) => (
          <option key={v} value={v}>
            {v.replaceAll('_', ' ')}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <dialog
      className="m-auto mr-0 w-full max-w-xl h-full max-h-screen p-5 backdrop:bg-black/40"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className="flex justify-between mb-5">
        <h2 className="text-xl font-semibold">
          {view ? 'View' : row ? 'Edit' : 'Add New'} {labs ? 'Partner Laboratory' : 'PIN'}
        </h2>
        <button aria-label="Close" onClick={cancel}>
          <X />
        </button>
      </div>
      <form
        onChange={() => change(true)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!view && !save.isPending) save.mutate(new FormData(e.currentTarget));
        }}
      >
        <fieldset
          disabled={view || save.isPending}
          className="grid sm:grid-cols-2 gap-4 [&_label]:grid [&_label]:gap-1 [&_input]:min-w-0 [&_select]:min-w-0"
        >
          {labs && (
            <>
              {list('Laboratory Brand', 'brand', ['PATHLINE Diagnostics'])}
              {input('Branch / Facility Name', 'name', lab?.name, true)}
              {input('Lab Code', 'code', lab?.laboratoryCode, true)}
              {list(
                'Lab Type',
                'type',
                [
                  'Franchise Diagnostic Centre',
                  'National Reference Laboratory',
                  'Regional Reference Laboratory',
                  'Processing Laboratory',
                  'Collection Centre',
                ],
                lab?.laboratoryType,
              )}
              {list(
                'Accreditation',
                'accreditation',
                ['PENDING_VERIFICATION', 'NOT_ACCREDITED'],
                lab?.accreditationStatus,
              )}
              <label className="sm:col-span-2">
                Registered Physical Address *
                <textarea
                  required
                  minLength={4}
                  className="border rounded-lg p-2"
                  name="address"
                  defaultValue={lab?.address}
                />
              </label>
            </>
          )}
          <label>
            Six-Digit PIN Code *
            <input
              required
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (labs) setCity('');
              }}
            />
          </label>
          {!labs && input('Area / Locality Name', 'locality', area?.locality, true)}
          <label>
            State *
            <select
              required
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setCity('');
              }}
            >
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            City *
            <select required value={city?._id ?? ''} onChange={(e) => setCity(e.target.value)}>
              <option value="">Select city</option>
              {cities.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            District
            <input
              name="district"
              key={city?._id}
              readOnly={!!city?.district}
              defaultValue={city?.district || primary?.district || row?.district}
            />
          </label>
          {input('Zone / Region', 'zone', area?.zoneRegion ?? lab?.zoneTerritory)}
          {labs && (
            <>
              {input('Lab Support Email', 'email', lab?.contactEmail, false, 'email')}
              {input('Support Contact Number', 'phone', lab?.contactPhone, false, 'tel')}
              {input('Contact Person Name', 'manager', lab?.contactPersonName)}
              {input('Contact Person Mobile', 'mobile', lab?.contactPersonMobile, false, 'tel')}
              {input('Designation', 'designation', lab?.contactPersonDesignation)}
              <label>
                Laboratory Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) upload.mutate(f);
                  }}
                />
                {logo && <img alt="Logo preview" src={logo} className="size-16 object-contain" />}
              </label>
              <div className="sm:col-span-2 max-h-48 overflow-auto border rounded-xl p-3">
                Additional service PINs
                {Array.from(new Map(available.map((a) => [a.pincode, a])).values()).map((a) => (
                  <label key={a.pincode}>
                    <span>
                      <input
                        type="checkbox"
                        name="pins"
                        value={a.pincode}
                        defaultChecked={lab?.pincodes?.includes(a.pincode)}
                      />{' '}
                      {a.pincode} · {a.locality} · {a.cityName}
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          <label>
            <span>
              <input type="checkbox" name="active" defaultChecked={row?.isActive ?? true} /> Active
            </span>
          </label>
        </fieldset>
        <p className="text-red-700" role="alert">
          {save.error?.message || upload.error?.message}
        </p>
        <footer className="flex justify-between py-4">
          <button type="button" onClick={cancel}>
            {view ? 'Close' : 'Cancel'}
          </button>
          {!view && (
            <button
              className={button}
              disabled={save.isPending || upload.isPending || upload.isError}
            >
              {labs ? 'Save Laboratory' : row ? 'Save Changes' : 'Register PIN'}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
