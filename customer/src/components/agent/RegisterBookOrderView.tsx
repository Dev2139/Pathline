import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Search,
  ShoppingCart,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { agentPortalService, formatInr } from '../../services/agentPortalService';
import type { AgentCatalogItemDto, RegisterOrderResultDto } from '../../types/agent';

interface RegisterBookOrderViewProps {
  onOrderCreated: () => void;
  onGoToQueue: () => void;
}

export const RegisterBookOrderView: React.FC<RegisterBookOrderViewProps> = ({
  onOrderCreated,
  onGoToQueue,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PACKAGES' | 'TESTS'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [labFilter, setLabFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC'>('DEFAULT');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [selectedMap, setSelectedMap] = useState<
    Record<string, { item: AgentCatalogItemDto; memberCount: number }>
  >({});
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const todayIstDate = useMemo(
    () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10),
    [],
  );

  const [routingMode, setRoutingMode] = useState<'SELF_COLLECT' | 'SAMPLE_ONLY' | 'LEAD_ONLY_POOL'>(
    'SELF_COLLECT',
  );
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [ageYears, setAgeYears] = useState('32');
  const [addressSummary, setAddressSummary] = useState('');
  const [pincode, setPincode] = useState('');
  const [date, setDate] = useState(() =>
    new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10),
  );
  const [slotId, setSlotId] = useState('');
  const [collectionInstructions, setCollectionInstructions] = useState('');
  const [patientConsentConfirmed, setPatientConsentConfirmed] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'PAY_AT_COLLECTION'>('ONLINE');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `AGT-WEB-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
  const [createdResult, setCreatedResult] = useState<RegisterOrderResultDto | null>(null);

  const catalogQuery = useQuery({
    queryKey: ['agent-catalog', pincode],
    queryFn: () =>
      agentPortalService.getCatalog(
        /^[1-9]\d{5}$/.test(pincode) ? { pincode } : undefined,
      ),
  });

  useEffect(() => {
    const firstPin =
      catalogQuery.data?.agentPincodes?.[0] ||
      catalogQuery.data?.serviceableAreas?.[0]?.pincode ||
      '';
    if (!pincode && firstPin) setPincode(firstPin);
  }, [catalogQuery.data, pincode]);

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const leadCheckQuery = useQuery({
    queryKey: ['agent-lead-check', cleanPhone],
    enabled: /^[6-9]\d{9}$/.test(cleanPhone),
    queryFn: () => agentPortalService.checkLeadByPhone(cleanPhone),
  });

  const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);
  const primaryLabId = selectedList[0]?.item.laboratoryId;

  const slotsQuery = useQuery({
    queryKey: ['agent-slots', date, pincode, primaryLabId ?? ''],
    enabled: /^[1-9]\d{5}$/.test(pincode) && /^\d{4}-\d{2}-\d{2}$/.test(date),
    queryFn: () =>
      agentPortalService.getSlots({
        date,
        pincode,
        laboratoryId: primaryLabId,
      }),
  });

  useEffect(() => {
    if (slotsQuery.data && slotsQuery.data.length > 0) {
      if (!slotsQuery.data.some((s) => s.id === slotId)) {
        setSlotId(slotsQuery.data[0]!.id);
      }
    } else {
      setSlotId('');
    }
  }, [slotsQuery.data, slotId]);

  const categoryOptions = useMemo(() => {
    const s = new Set<string>();
    for (const item of catalogQuery.data?.items ?? []) {
      if (item.category) s.add(item.category);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [catalogQuery.data?.items]);

  const labOptions = useMemo(() => {
    const s = new Set<string>();
    for (const item of catalogQuery.data?.items ?? []) {
      if (item.laboratoryName) s.add(item.laboratoryName);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [catalogQuery.data?.items]);

  const visibleCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (catalogQuery.data?.items ?? []).filter((item) => {
      if (typeFilter === 'PACKAGES' && item.itemType !== 'PACKAGE') return false;
      if (typeFilter === 'TESTS' && item.itemType !== 'TEST') return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (labFilter !== 'ALL' && item.laboratoryName !== labFilter) return false;
      if (selectedOnly && !selectedMap[item.id]) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.laboratoryName.toLowerCase().includes(q) ||
        item.includedTestNames.some((t) => t.toLowerCase().includes(q))
      );
    });
    if (sortBy === 'PRICE_ASC') return [...list].sort((a, b) => a.pricePaise - b.pricePaise);
    if (sortBy === 'PRICE_DESC') return [...list].sort((a, b) => b.pricePaise - a.pricePaise);
    if (sortBy === 'NAME_ASC') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [catalogQuery.data?.items, typeFilter, categoryFilter, labFilter, selectedOnly, selectedMap, sortBy, search]);

  const pricing = useMemo(() => {
    let totalMrp = 0;
    let subtotal = 0;
    let collectionCharge = 0;
    for (const entry of selectedList) {
      totalMrp += Math.max(entry.item.mrpPaise, entry.item.pricePaise) * entry.memberCount;
      subtotal += entry.item.pricePaise * entry.memberCount;
      collectionCharge = Math.max(collectionCharge, entry.item.collectionChargesPaise ?? 0);
    }
    return {
      totalMrp,
      discount: Math.max(0, totalMrp - subtotal),
      subtotal,
      collectionCharge,
      payable: subtotal + collectionCharge,
    };
  }, [selectedList]);

  const allPincodes = useMemo(() => {
    const set = new Set<string>();
    const options: Array<{ pincode: string; label: string }> = [];
    for (const p of catalogQuery.data?.agentPincodes ?? []) {
      set.add(p);
      options.push({ pincode: p, label: `PIN ${p} (Your Active Territory)` });
    }
    for (const area of catalogQuery.data?.serviceableAreas ?? []) {
      if (!set.has(area.pincode)) {
        set.add(area.pincode);
        options.push({
          pincode: area.pincode,
          label: `PIN ${area.pincode} — ${area.locality || area.cityName || 'Serviceable'}`,
        });
      }
    }
    return options;
  }, [catalogQuery.data]);

  const toggleItem = (item: AgentCatalogItemDto) => {
    setSelectedMap((prev) => {
      if (prev[item.id]) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      return { ...prev, [item.id]: { item, memberCount: 1 } };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (selectedList.length === 0) {
      toast.error('Select at least one package or individual test.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (date < todayIstDate) {
      toast.error('Collection date cannot be in the past.');
      return;
    }
    if (!slotId) {
      toast.error('Select an available time slot for collection.');
      return;
    }
    if (!patientConsentConfirmed) {
      toast.error('Confirm patient consent and collection instructions before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await agentPortalService.registerOrder({
        routingMode,
        items: selectedList.map((s) => ({
          itemType: s.item.itemType,
          itemId: s.item.id,
          memberCount: s.memberCount,
        })),
        patientName: patientName.trim(),
        phone: cleanPhone,
        email: email.trim() || undefined,
        gender,
        ageYears: Number(ageYears) || 32,
        addressSummary: addressSummary.trim(),
        pincode,
        date,
        slotId,
        paymentMethod,
        collectionInstructions: collectionInstructions.trim() || undefined,
        patientConsentConfirmed,
        idempotencyKey,
      });
      setCreatedResult(res);
      setSelectedMap({});
      setCollectionInstructions('');
      setIdempotencyKey(`AGT-WEB-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      onOrderCreated();
      toast.success(`Order ${res.orderNumber} submitted successfully!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to register booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#BBF7D0] bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#15803D]" />
        <h2 className="mt-3 font-heading text-2xl font-extrabold text-[#101828]">
          Order Registered ({createdResult.orderNumber})
        </h2>
        <p className="mt-2 text-sm text-[#475467]">
          {createdResult.routingMode === 'SELF_COLLECT'
            ? 'Assigned directly to your active Patient Queue with full business + collection attribution.'
            : createdResult.routingMode === 'SAMPLE_ONLY'
              ? 'Assigned directly to your active Patient Queue as a Sample Collection Only task.'
              : 'Dispatched to eligible collectors in the PIN territory pool with your lead credit.'}
        </p>
        <div className="mt-5 space-y-2 rounded-xl bg-[#F8FAFC] p-4 text-left text-xs">
          {createdResult.bookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-bold text-[#101828]">{b.bookingNumber}</span>
              <span>
                {b.appointmentDate} ({b.appointmentSlot}) • {b.laboratoryName}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onGoToQueue}
            className="rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FDEC00]"
          >
            Go to Patient Queue →
          </button>
          <button
            type="button"
            onClick={() => setCreatedResult(null)}
            className="rounded-xl border border-[#E4E7EC] px-5 py-2.5 text-xs font-bold text-[#344054]"
          >
            Book Another Patient
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
            <ShoppingCart className="h-5 w-5 text-[#0F766E]" /> Quick Diagnostic Order Booking Flow
          </h2>
          <p className="text-xs text-[#667085]">
            Step 1: Choose Packages &amp; Pathology Tests • Step 2: Lead Routing, Patient Info
            &amp; 1-Hr Slots
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Step 1 */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-base font-extrabold text-[#101828]">
                Step 1: Select Health Packages &amp; Tests
              </h3>
              <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-bold text-[#101828]">
                {selectedList.length} Selected
              </span>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#98A2B3]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Quick search packages or tests by name, code, or lab..."
                className="w-full rounded-xl border border-[#D0D5DD] py-2.5 pl-9 pr-3 text-xs text-[#101828]"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ['ALL', `All Offerings (${catalogQuery.data?.items.length ?? 0})`],
                  [
                    'PACKAGES',
                    `Packages (${catalogQuery.data?.items.filter((i) => i.itemType === 'PACKAGE').length ?? 0})`,
                  ],
                  [
                    'TESTS',
                    `Individual Tests (${catalogQuery.data?.items.filter((i) => i.itemType === 'TEST').length ?? 0})`,
                  ],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    typeFilter === key
                      ? 'bg-[#0F766E] text-white'
                      : 'border border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Filter Toolbar */}
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-lg border border-[#D0D5DD] bg-white px-2.5 font-semibold text-[#101828]"
              >
                <option value="ALL">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by lab"
                value={labFilter}
                onChange={(e) => setLabFilter(e.target.value)}
                className="h-8 rounded-lg border border-[#D0D5DD] bg-white px-2.5 font-semibold text-[#101828]"
              >
                <option value="ALL">All Partner Labs</option>
                {labOptions.map((lab) => (
                  <option key={lab} value={lab}>
                    {lab}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort offerings"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'DEFAULT' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC')
                }
                className="h-8 rounded-lg border border-[#D0D5DD] bg-white px-2.5 font-semibold text-[#101828]"
              >
                <option value="DEFAULT">Sort: Default</option>
                <option value="PRICE_ASC">Price: Low–High</option>
                <option value="PRICE_DESC">Price: High–Low</option>
                <option value="NAME_ASC">Name: A–Z</option>
              </select>
              <button
                type="button"
                onClick={() => setSelectedOnly((v) => !v)}
                className={`h-8 rounded-lg border px-2.5 font-bold ${
                  selectedOnly
                    ? 'border-[#101828] bg-[#101828] text-[#FDEC00]'
                    : 'border-[#D0D5DD] bg-white text-[#475467]'
                }`}
              >
                Selected ({selectedList.length})
              </button>
              {(search ||
                categoryFilter !== 'ALL' ||
                labFilter !== 'ALL' ||
                selectedOnly ||
                sortBy !== 'DEFAULT') ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('ALL');
                    setLabFilter('ALL');
                    setSelectedOnly(false);
                    setSortBy('DEFAULT');
                  }}
                  className="ml-auto font-bold text-[#DC2626] hover:underline"
                >
                  Reset
                </button>
              ) : null}
            </div>

            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {catalogQuery.isLoading ? (
                <p className="py-6 text-center text-xs text-[#667085]">Loading published catalog...</p>
              ) : visibleCatalog.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#667085]">
                  No published offerings match your filter.
                </p>
              ) : (
                visibleCatalog.map((item) => {
                  const chosen = Boolean(selectedMap[item.id]);
                  const expanded = expandedItemId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 transition ${
                        chosen
                          ? 'border-[#0F766E] bg-[#F0FDFA]'
                          : 'border-[#E4E7EC] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={chosen}
                            onChange={() => toggleItem(item)}
                            className="mt-1 h-4 w-4 accent-[#0F766E]"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                  item.itemType === 'PACKAGE'
                                    ? 'bg-[#DBEAFE] text-[#1E40AF]'
                                    : 'bg-[#F3E8FF] text-[#6B21A8]'
                                }`}
                              >
                                {item.itemType}
                              </span>
                              {item.category ? (
                                <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold capitalize text-[#475467]">
                                  {item.category}
                                </span>
                              ) : null}
                              <span className="text-sm font-extrabold text-[#101828]">
                                {item.name}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] font-medium text-[#475467]">
                              {item.includedTestNames.length} Tests • {item.laboratoryName} •{' '}
                              {item.fastingRequired
                                ? `Fasting ${item.fastingHours ?? '10–12'}h required`
                                : 'No fasting required'}
                            </p>
                            {item.includedTestNames.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setExpandedItemId(expanded ? null : item.id)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E]"
                              >
                                <FlaskConical className="h-3 w-3" />{' '}
                                {expanded ? 'Hide Included Tests' : 'View Included Tests'}
                              </button>
                            ) : null}
                            {expanded ? (
                              <div className="mt-1.5 space-y-1 rounded-lg bg-white p-2 text-[11px] text-[#344054]">
                                <p>{item.includedTestNames.join(', ')}</p>
                                {item.preparation ? (
                                  <p className="font-medium text-[#0F766E]">
                                    Prep: {item.preparation}
                                  </p>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </label>

                        <div className="text-right">
                          <p className="text-sm font-extrabold text-[#0F766E]">
                            {formatInr(item.pricePaise)}
                          </p>
                          {item.mrpPaise > item.pricePaise ? (
                            <p className="text-[11px] text-[#98A2B3] line-through">
                              {formatInr(item.mrpPaise)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pricing Breakdown Card */}
          <div className="rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#115E59] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-sm font-extrabold">Order Pricing Breakdown</h4>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                {selectedList.length} Items
              </span>
            </div>
            <div className="mt-3 space-y-1 text-xs text-white/90">
              <div className="flex justify-between">
                <span>Total MRP:</span>
                <span>{formatInr(pricing.totalMrp)}</span>
              </div>
              <div className="flex justify-between">
                <span>Diagnostic Discount:</span>
                <span>-{formatInr(pricing.discount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Sample Collection Charge:</span>
                <span>{formatInr(pricing.collectionCharge)}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/20 pt-3">
              <span className="font-heading text-sm font-extrabold">Patient Payable:</span>
              <span className="font-heading text-xl font-extrabold text-[#FDEC00]">
                {formatInr(pricing.payable)}
              </span>
            </div>
          </div>
        </div>

        {/* Step 2 */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5"
        >
          <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
            <UserPlus className="h-5 w-5 text-[#0F766E]" /> Step 2: Patient &amp; Schedule Details
          </h3>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#101828]">
              Collection Category Routing *
            </label>
            <select
              value={routingMode}
              onChange={(e) => setRoutingMode(e.target.value as typeof routingMode)}
              className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-bold text-[#101828]"
            >
              <option value="SELF_COLLECT">
                1. Business &amp; sample collection (Assigned to Me)
              </option>
              <option value="SAMPLE_ONLY">
                2. Sample Collection Only (Assigned to Me, no lead credit)
              </option>
              <option value="LEAD_ONLY_POOL">
                3. Business Generation Only (Assign to Pool / Other Collector)
              </option>
            </select>
            <p className="mt-1 text-[11px] font-medium text-[#15803D]">
              {routingMode === 'SELF_COLLECT'
                ? '✓ Allotted to your Patient Queue with business + collection credit.'
                : routingMode === 'SAMPLE_ONLY'
                  ? '✓ Allotted to your Patient Queue as a collection-only assignment.'
                  : '↳ Dispatched to eligible collectors in the PIN pool with your lead credit.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Patient Full Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Mobile Number (10 digits) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98xxxxxxxx"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Email (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@email.com"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Age (Years)</label>
              <input
                type="number"
                min={1}
                max={120}
                value={ageYears}
                onChange={(e) => setAgeYears(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as typeof gender)}
                className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#101828]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {leadCheckQuery.data?.existingCustomerName && !patientName.trim() ? (
            <button
              type="button"
              onClick={() => setPatientName(leadCheckQuery.data?.existingCustomerName ?? '')}
              className="w-full rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-left text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
            >
              Existing patient found: {leadCheckQuery.data.existingCustomerName} — Tap to auto-fill
              name
            </button>
          ) : null}

          {leadCheckQuery.data?.hasRecentBookings ? (
            <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
              <div>
                <p className="font-bold">Recent Order Detected for this Mobile Number</p>
                <p className="text-[11px]">
                  Latest booking{' '}
                  <strong>{leadCheckQuery.data.latestBooking?.bookingNumber}</strong> (
                  {leadCheckQuery.data.latestBooking?.status}) on{' '}
                  {leadCheckQuery.data.latestBooking?.appointmentDate}. Confirm this is a separate
                  visit before proceeding.
                </p>
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#344054]">
              Doorstep Pickup Address *
            </label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={addressSummary}
              onChange={(e) => setAddressSummary(e.target.value)}
              placeholder="House/Flat No., Building, Landmark..."
              className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#344054]">
              Service PIN Code *
            </label>
            <select
              required
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
            >
              <option value="">Select serviceable PIN...</option>
              {allPincodes.map((opt) => (
                <option key={opt.pincode} value={opt.pincode}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Collection Date *
              </label>
              <input
                type="date"
                required
                min={todayIstDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                1-Hour Time Slot *
              </label>
              <select
                required
                value={slotId}
                onChange={(e) => setSlotId(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
              >
                {slotsQuery.data && slotsQuery.data.length > 0 ? (
                  slotsQuery.data.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.startTime} – {s.endTime} ({s.remaining} left)
                    </option>
                  ))
                ) : (
                  <option value="">
                    {slotsQuery.isLoading ? 'Loading slots...' : 'No slots available'}
                  </option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#344054]">
              Additional Collection Instructions (Optional)
            </label>
            <input
              type="text"
              value={collectionInstructions}
              onChange={(e) => setCollectionInstructions(e.target.value)}
              placeholder="e.g. Gate landmark, senior citizen butterfly needle requested"
              className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs text-[#344054]">
            <input
              type="checkbox"
              checked={patientConsentConfirmed}
              onChange={(e) => setPatientConsentConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0F766E]"
            />
            <span>
              Patient consent and pre-collection fasting/preparation requirements verified.
            </span>
          </label>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#344054]">Payment Mode</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('ONLINE')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                  paymentMethod === 'ONLINE'
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E4E7EC] text-[#475467]'
                }`}
              >
                Prepaid Online
              </button>
              {catalogQuery.data?.payAtCollectionEnabled ? (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('PAY_AT_COLLECTION')}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    paymentMethod === 'PAY_AT_COLLECTION'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#E4E7EC] text-[#475467]'
                  }`}
                >
                  Pay at Doorstep
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || selectedList.length === 0 || !slotId}
            className="w-full rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] py-3 text-xs font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? 'Submitting Patient Order...' : '✓ Confirm & Submit Patient Order'}
          </button>
        </form>
      </div>
    </div>
  );
};
