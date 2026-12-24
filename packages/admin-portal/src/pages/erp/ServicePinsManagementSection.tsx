import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Download,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { StateTerritoriesData } from '../../services/adminApi.js';

type AreaRow = StateTerritoriesData['areas'][number];

const PAGE_SIZE = 20;

export const ServicePinsErpPage: React.FC = () => {
  const { user, adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING_COVERAGE' | 'INACTIVE'>('ALL');
  const [sortBy, setSortBy] = useState<'PIN_ASC' | 'PIN_DESC' | 'CITY_ASC'>('PIN_ASC');
  const [page, setPage] = useState(1);

  const [drawerMode, setDrawerMode] = useState<'NONE' | 'NEW' | 'EDIT' | 'VIEW'>('NONE');
  const [selectedArea, setSelectedArea] = useState<AreaRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: activeStates = [] } = useQuery({
    queryKey: ['admin', 'active-states',user.id,user.assignedStates],
    queryFn: () => adminApi.getActiveStates(),
  });
  const defaultState = activeStates.length===1?activeStates[0]!.name:'';

  const { data: territories, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'territories',user.id,user.assignedStates],
    queryFn: () => adminApi.getTerritories(),
  });

  const [form, setForm] = useState({
    pincode: '',
    locality: '',
    cityId: '',
    customCityName: '',
    state: defaultState,
    zoneRegion: '',
    district: '',
  });

  const cities = territories?.cities ?? [];
  const areas = territories?.areas ?? [];

  const uniqueDistricts = useMemo(() => {
    const s = new Set<string>();
    areas.forEach((a) => {
      if (a.district) s.add(a.district);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [areas]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = areas.filter((a) => {
      if (districtFilter !== 'ALL' && (a.district || '') !== districtFilter) return false;
      const derivedStatus =
        a.status ??
        (a.isActive === false ? 'INACTIVE' : a.coveringLabsCount > 0 ? 'ACTIVE' : 'PENDING_COVERAGE');
      if (statusFilter !== 'ALL' && derivedStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        a.pincode.includes(q) ||
        a.locality.toLowerCase().includes(q) ||
        a.cityName.toLowerCase().includes(q) ||
        (a.district ?? '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'PIN_DESC') return b.pincode.localeCompare(a.pincode);
      if (sortBy === 'CITY_ASC') return a.cityName.localeCompare(b.cityName) || a.pincode.localeCompare(b.pincode);
      return a.pincode.localeCompare(b.pincode);
    });
  }, [areas, search, districtFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAreas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredAreas.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openCreate = () => {
    setSelectedArea(null);
    setFormError(null);
    setForm({
      pincode: '',
      locality: '',
      cityId: cities[0]?._id ?? '',
      customCityName: '',
      state: defaultState,
      zoneRegion: '',
      district: cities[0]?.district ?? '',
    });
    setDrawerMode('NEW');
  };

  const openAreaDrawer = (area: AreaRow, mode: 'EDIT' | 'VIEW') => {
    setSelectedArea(area);
    setFormError(null);
    const matchingCity = cities.find((c) => c._id === area.cityId || c.name === area.cityName);
    setForm({
      pincode: area.pincode,
      locality: area.locality,
      cityId: matchingCity?._id ?? area.cityId ?? '',
      customCityName: area.cityName,
      state: area.state || defaultState,
      zoneRegion: area.zoneRegion ?? '',
      district: area.district ?? matchingCity?.district ?? '',
    });
    setDrawerMode(mode);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleanedPin = form.pincode.trim();
      if (!/^[1-9]\d{5}$/.test(cleanedPin)) {
        throw new Error('Enter a valid 6-digit Indian PIN code.');
      }
      if (!form.locality.trim() || form.locality.trim().length < 2) {
        throw new Error('Area / Locality name is required.');
      }
      let targetCityId = form.cityId;
      if (!targetCityId && form.customCityName.trim()) {
        const createdCity = (await adminApi.createTerritoryCity({
          name: form.customCityName.trim(),
          district: form.district.trim() || undefined,
          state: form.state || defaultState,
        })) as { _id: string };
        targetCityId = createdCity._id;
      }
      if (!targetCityId) {
        throw new Error('Select or enter a city in the active operational state.');
      }

      if (drawerMode === 'EDIT' && selectedArea) {
        return adminApi.updateTerritoryPincode(selectedArea._id, {
          pincode: cleanedPin,
          locality: form.locality.trim(),
          cityId: targetCityId,
          district: form.district.trim() || undefined,
          zoneRegion: form.zoneRegion.trim() || undefined,
        });
      }

      return adminApi.createTerritoryPincode({
        cityId: targetCityId,
        pincode: cleanedPin,
        locality: form.locality.trim(),
        district: form.district.trim() || undefined,
        zoneRegion: form.zoneRegion.trim() || undefined,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    void qc.invalidateQueries({queryKey:['admin','catalogue-coverage']});
      toast.success(
        drawerMode === 'EDIT'
          ? `Updated service PIN ${form.pincode}.`
          : `Registered service PIN ${form.pincode}.`,
      );
      setDrawerMode('NONE');
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Failed to save service PIN.');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (area: AreaRow) =>
      area.isActive
        ? adminApi.archiveTerritoryPincode(area._id)
        : adminApi.toggleServicePinStatus(area._id, true),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    void qc.invalidateQueries({queryKey:['admin','catalogue-coverage']});
      toast.success('Service PIN status updated.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not update PIN status.');
    },
  });

  const handleExportCsv = () => {
    const header = ['PIN Code', 'Area / Locality', 'City', 'District', 'State', 'Tests', 'Packages', 'Active Phlebos', 'Status'];
    const rows = filteredAreas.map((a) => [
      a.pincode,
      a.locality,
      a.cityName,
      a.district ?? '',
      a.state,
      String(a.catalogTestsCount ?? 0),
      String(a.catalogPackagesCount ?? 0),
      String(a.coveringAgentsCount ?? 0),
      a.status ?? (a.isActive ? 'ACTIVE' : 'INACTIVE'),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'uttarakhand-service-pincodes.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Service PIN Zones Management
          </h1>
          <p className="text-xs text-[#667085]">
            Official serviceable PIN codes and franchise coverage matrix across active operational districts ({areas.length} zones).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add New PIN
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E4E7EC] bg-white p-3.5 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by PIN code, area / post office, city, or district..."
            className="h-9 w-full rounded-lg border border-[#E4E7EC] pl-9 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
          />
        </div>
        <select
          value={districtFilter}
          onChange={(e) => {
            setDistrictFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828]"
        >
          <option value="ALL">All Districts</option>
          {uniqueDistricts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'PENDING_COVERAGE' | 'INACTIVE');
            setPage(1);
          }}
          className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828]"
        >
          <option value="ALL">All Coverage Statuses</option>
          <option value="ACTIVE">Active (Franchise Covered)</option>
          <option value="PENDING_COVERAGE">Pending Franchise Coverage</option>
          <option value="INACTIVE">Inactive / Archived</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'PIN_ASC' | 'PIN_DESC' | 'CITY_ASC')}
          className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828]"
        >
          <option value="PIN_ASC">Sort: PIN Asc</option>
          <option value="PIN_DESC">Sort: PIN Desc</option>
          <option value="CITY_ASC">Sort: City A–Z</option>
        </select>
      </div>

      {/* Exact 7-column Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-4 py-3">PIN Code</th>
                <th className="px-4 py-3">Area / Locality</th>
                <th className="px-4 py-3">City &amp; State</th>
                <th className="px-4 py-3">Catalog Density</th>
                <th className="px-4 py-3">Active Phlebos</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#667085]">
                    Loading service PIN zones...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#DC2626]">
                    Failed to load service PIN zones.{' '}
                    <button type="button" onClick={() => void refetch()} className="underline">
                      Retry
                    </button>
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#667085]">
                    No matching PIN zones found.
                  </td>
                </tr>
              ) : (
                pageItems.map((area) => {
                  const status =
                    area.status ??
                    (area.isActive === false
                      ? 'INACTIVE'
                      : area.coveringLabsCount > 0
                        ? 'ACTIVE'
                        : 'PENDING_COVERAGE');
                  const statusStyle =
                    status === 'ACTIVE'
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : status === 'PENDING_COVERAGE'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#F1F5F9] text-[#64748B]';
                  const statusText =
                    status === 'ACTIVE'
                      ? 'Active'
                      : status === 'PENDING_COVERAGE'
                        ? 'Pending Coverage'
                        : 'Inactive';

                  return (
                    <tr key={area._id} className="hover:bg-[#FFFDF5]">
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#101828]">
                          <MapPin className="h-3.5 w-3.5 text-[#D97706]" />
                          {area.pincode}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101828]">{area.locality}</p>
                        {area.zoneRegion && (
                          <p className="text-[11px] text-[#667085]">{area.zoneRegion}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101828]">
                          {area.cityName}
                          {area.district && area.district !== area.cityName ? ` · ${area.district}` : ''}
                        </p>
                        <p className="text-[11px] text-[#667085]">{area.state}</p>
                      </td>
                      <td className="px-4 py-3">
                        {area.coveringLabsCount > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                              {area.catalogTestsCount ?? 0} Tests
                            </span>
                            <span className="rounded-full bg-[#FEFCE8] px-2 py-0.5 text-[11px] font-semibold text-[#A16207]">
                              {area.catalogPackagesCount ?? 0} Pkgs
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#667085]">0 Tests · 0 Pkgs</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#101828]">
                        {area.coveringAgentsCount ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle}`}>
                          {statusText}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="View Zone Details"
                            aria-label={`View PIN ${area.pincode}`}
                            onClick={() => openAreaDrawer(area, 'VIEW')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#101828]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit PIN Zone"
                            aria-label={`Edit PIN ${area.pincode}`}
                            onClick={() => openAreaDrawer(area, 'EDIT')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FFF9E5] hover:text-[#8A5A00]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={area.isActive ? 'Archive PIN Zone' : 'Restore PIN Zone'}
                            aria-label={area.isActive ? `Archive PIN ${area.pincode}` : `Restore PIN ${area.pincode}`}
                            onClick={() => toggleStatusMutation.mutate(area)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#475569]">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredAreas.length)} of {filteredAreas.length} PIN zones
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span>
                Page {safePage} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit / View PIN Drawer */}
      <SideDrawer
        open={drawerMode !== 'NONE'}
        onClose={() => setDrawerMode('NONE')}
        title={
          drawerMode === 'NEW'
            ? 'Add New PIN'
            : drawerMode === 'EDIT'
              ? `Edit Service PIN — ${selectedArea?.pincode ?? ''}`
              : `Service PIN Zone — ${selectedArea?.pincode ?? ''}`
        }
      >
        {drawerMode === 'VIEW' && selectedArea ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-2">
              <p className="font-mono text-lg font-bold text-[#101828]">{selectedArea.pincode}</p>
              <p className="font-semibold text-[#101828]">{selectedArea.locality}</p>
              <p className="text-[#475569]">
                {[selectedArea.cityName, selectedArea.district, selectedArea.state].filter(Boolean).join(' · ')}
              </p>
              {selectedArea.zoneRegion && (
                <p className="text-[#667085]">Zone / Region: {selectedArea.zoneRegion}</p>
              )}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E4E7EC]">
                <div>
                  <p className="text-[#667085]">Franchises</p>
                  <p className="font-bold text-[#101828]">{selectedArea.coveringLabsCount}</p>
                </div>
                <div>
                  <p className="text-[#667085]">Active Phlebos</p>
                  <p className="font-bold text-[#101828]">{selectedArea.coveringAgentsCount}</p>
                </div>
                <div>
                  <p className="text-[#667085]">Catalog Items</p>
                  <p className="font-bold text-[#101828]">
                    {(selectedArea.catalogTestsCount ?? 0) + (selectedArea.catalogPackagesCount ?? 0)}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDrawerMode('NONE')}>
                Close
              </Button>
              <Button onClick={() => setDrawerMode('EDIT')}>Edit PIN Zone</Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4 text-xs"
          >
            {formError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">Six-Digit PIN Code *</label>
              <input
                required
                maxLength={6}
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                placeholder="e.g., 248001"
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 font-mono text-xs focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">Area / Locality Name *</label>
              <input
                required
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                placeholder="e.g., Rajpur Road / Dehradun GPO"
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">City *</label>
              <input
                required
                list="service-pin-existing-cities"
                value={
                  form.cityId
                    ? (cities.find((c) => c._id === form.cityId)?.name ?? form.customCityName)
                    : form.customCityName
                }
                onChange={(e) => {
                  const val = e.target.value;
                  const chosen = cities.find(
                    (c) => c.name.toLowerCase() === val.trim().toLowerCase(),
                  );
                  setForm({
                    ...form,
                    cityId: chosen?._id ?? '',
                    customCityName: val,
                    district: chosen?.district ?? form.district,
                  });
                }}
                placeholder="Type or select city (e.g., Dholka, Dehradun)"
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:outline-none"
              />
              <datalist id="service-pin-existing-cities">
                {cities.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.district ? `${c.name} (${c.district})` : c.name}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">State *</label>
              <select
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs"
              >
                <option value="">Select state</option>
                {Array.from(
                  new Set([
                    'Andaman and Nicobar Islands',
                    'Andhra Pradesh',
                    'Arunachal Pradesh',
                    'Assam',
                    'Bihar',
                    'Chandigarh',
                    'Chhattisgarh',
                    'Dadra and Nagar Haveli and Daman and Diu',
                    'Delhi',
                    'Goa',
                    'Gujarat',
                    'Haryana',
                    'Himachal Pradesh',
                    'Jammu and Kashmir',
                    'Jharkhand',
                    'Karnataka',
                    'Kerala',
                    'Ladakh',
                    'Lakshadweep',
                    'Madhya Pradesh',
                    'Maharashtra',
                    'Manipur',
                    'Meghalaya',
                    'Mizoram',
                    'Nagaland',
                    'Odisha',
                    'Puducherry',
                    'Punjab',
                    'Rajasthan',
                    'Sikkim',
                    'Tamil Nadu',
                    'Telangana',
                    'Tripura',
                    'Uttar Pradesh',
                    'Uttarakhand',
                    'West Bengal',
                    ...activeStates.map((st) => st.name),
                  ]),
                )
                  .sort((a, b) => a.localeCompare(b))
                  .map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Zone / Region</label>
                <input
                  value={form.zoneRegion}
                  onChange={(e) => setForm({ ...form, zoneRegion: e.target.value })}
                  placeholder="e.g., Garhwal / Kumaon"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">District</label>
                <input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  placeholder="e.g., Dehradun"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E4E7EC] pt-3">
              <Button type="button" variant="outline" onClick={() => setDrawerMode('NONE')}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending
                  ? 'Saving...'
                  : drawerMode === 'EDIT'
                    ? 'Save Changes'
                    : 'Register PIN'}
              </Button>
            </div>
          </form>
        )}
      </SideDrawer>
    </div>
  );
};
