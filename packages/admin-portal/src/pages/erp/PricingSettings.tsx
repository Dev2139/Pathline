import { useUnsavedChanges } from '../../components/catalog/useUnsavedChanges.js';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type {
  PricingConfigResponse,
  PricingConfigRuleRecord as Rule,
} from '../../services/adminApi.js';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const money = (n: number) => currency.format(n / 100);
const units = (s: string) => Math.round(Number(s) * 100);
export function contribution(
  price: number,
  fee: number,
  cost: number,
  payout: number,
  bps: number,
) {
  const gross = price + fee;
  const handling = Math.round((gross * bps) / 10000);
  const net = gross - cost - payout - handling;
  return { gross, handling, net, margin: gross ? ((100 * net) / gross).toFixed(2) : '0.00' };
}
const card = 'rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4';
const primary = 'rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
const fields =
  'grid gap-4 text-sm [&_input]:rounded-lg [&_select]:rounded-lg [&_input]:border [&_select]:border [&_input]:p-2 [&_select]:p-2 [&_label]:grid [&_label]:gap-1 [&_input]:min-w-0 [&_select]:min-w-0';
function Calculator({ data }: { data: PricingConfigResponse }) {
  const [preset, setPreset] = useState(''),
    [price, setPrice] = useState(''),
    [cost, setCost] = useState(''),
    [home, setHome] = useState(''),
    [agent, setAgent] = useState(''),
    [manual, setManual] = useState(''),
    [override, setOverride] = useState(''),
    [method, setMethod] = useState('ONLINE_ALL');
  const fee =
    data.homeCollectionSlabs.find((r) => r.isActive && r._id === home)?.collectionChargePaise ?? 0;
  const payout =
    data.agentPayoutRules.find((r) => r._id === agent)?.baseFeePaise ??
    (manual ? units(manual) : undefined);
  const applicable = data.paymentGatewayFees.filter(
    (r) =>
      r.isActive &&
      (!r.paymentMethod || r.paymentMethod === 'ONLINE_ALL' || r.paymentMethod === method),
  );
  const rate =
    override ||
    (applicable.length
      ? String(applicable.reduce((v, r) => v + (r.percentageBps ?? r.commissionBps), 0) / 100)
      : '');
  const { gross, handling, net, margin } = contribution(
    units(price),
    fee,
    units(cost),
    payout ?? 0,
    units(rate),
  );
  const valid =
    price !== '' &&
    cost !== '' &&
    rate !== '' &&
    payout !== undefined &&
    Math.min(+cost, +price, +rate, payout) >= 0 &&
    +rate <= 100;
  return (
    <section className={card}>
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="font-bold text-xl">Live Diagnostic Net Profit Calculator</h2>
          <p>
            Gross Revenue − Lab Processing Cost − Phlebotomist Payout − Payment Handling Fees =
            Estimated Contribution Profit
          </p>
        </div>
        <label>
          Preset Package
          <select
            value={preset}
            onChange={(e) => {
              const id = e.target.value;
              setPreset(id);
              const p = data.officialPackages.find((r) => r._id === id);
              setPrice(p ? String(p.pricePaise / 100) : '');
              setCost(p?.b2bCostPaise == null ? '' : String(p.b2bCostPaise / 100));
            }}
          >
            <option value="">Custom Manual Input</option>
            {data.officialPackages.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <label>
            Patient Selling Price (₹)
            <input
              type="number"
              min="0"
              step=".01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <label>
            Doorstep Collection Fee (₹)
            <select value={home} onChange={(e) => setHome(e.target.value)}>
              <option value="">No Home Collection</option>
              {data.homeCollectionSlabs
                .filter((r) => r.isActive)
                .map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name} · {money(r.collectionChargePaise)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Partner Lab B2B Net Cost (₹)
            <input
              type="number"
              min="0"
              step=".01"
              placeholder="Missing · enter cost"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
          <label>
            Phlebotomist Doorstep Payout (₹)
            <select value={agent} onChange={(e) => setAgent(e.target.value)}>
              <option value="">Manual simulation</option>
              {data.agentPayoutRules.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name} · base {money(r.baseFeePaise)}
                </option>
              ))}
            </select>
            {!agent && (
              <input
                aria-label="Manual simulation payout"
                type="number"
                step=".01"
                min="0"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
            )}
          </label>
          <label>
            Payment method
            <select
              value={method}
              onChange={(e) => {
                setMethod(e.target.value);
                setOverride('');
              }}
            >
              {Array.from(
                new Set([
                  'ONLINE_ALL',
                  ...data.paymentGatewayFees.map((r) => r.paymentMethod || 'ONLINE_ALL'),
                ]),
              ).map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Payment Handling Fee (%)
            <input
              type="number"
              min="0"
              max="100"
              step=".01"
              placeholder="Enter simulation rate"
              value={rate}
              onChange={(e) => setOverride(e.target.value)}
            />
          </label>
          <label>
            Total Paid by Patient (₹)
            <input readOnly value={money(gross)} />
          </label>
        </div>
        <div className="space-y-4 bg-slate-50 rounded-xl p-4" aria-live="polite">
          {Object.entries({
            'Gross Inflow (Patient)': gross,
            'Lab B2B Settlement': cost ? units(cost) : undefined,
            'Phlebotomist Doorstep Payout': payout,
            'Payment Gateway / Processing Fees': rate ? handling : undefined,
          }).map(([k, v]) => (
            <div className="flex justify-between gap-3" key={k}>
              {k}
              <b>{v == null ? 'Missing' : money(v)}</b>
            </div>
          ))}
          {valid ? (
            <div className={net < 0 ? 'text-red-700' : 'text-emerald-700'}>
              Net PATHLINE Contribution <strong className="block text-2xl">{money(net)}</strong>
              Contribution Margin {margin}%
            </div>
          ) : (
            'Enter all costs and a valid rate to estimate contribution.'
          )}
        </div>
      </div>
      <p>Simulation only. Contribution excludes unmodeled taxes, refunds and business overheads.</p>
    </section>
  );
}
function RuleEditor({ rule: r, close }: { rule: Rule; close: () => void }) {
  const [dirty, setDirty] = useState(false);
  useUnsavedChanges(dirty);
  const cancel = () => {
    if (!save.isPending && (!dirty || confirm('Discard unsaved pricing changes?'))) close();
  };
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => adminApi.updatePricingConfigRule(r._id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'pricing-config'] });
      toast.success('Configuration saved');
      close();
    },
  });
  const home = r.ruleType === 'HOME_COLLECTION',
    gateway = r.ruleType === 'PAYMENT_GATEWAY';
  const zones = useQuery({
    queryKey: ['admin', 'territories'],
    queryFn: adminApi.getTerritories,
    enabled: home,
  });
  const pins = Array.from(
    new Map(
      (zones.data?.areas ?? []).filter((a) => a.isActive).map((a) => [a.pincode, a]),
    ).values(),
  );
  const amount = (label: string, name: string, value?: number | null) => (
    <label>
      {label}
      <input
        required={name !== 'max'}
        name={name}
        type="number"
        min="0"
        step=".01"
        max={name === 'rate' ? 100 : undefined}
        defaultValue={value == null ? '' : value / 100}
      />
    </label>
  );
  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
      className="m-auto rounded-xl w-full max-w-md backdrop:bg-black/40"
    >
      <form
        onChange={() => setDirty(true)}
        className={card}
        onSubmit={(e) => {
          e.preventDefault();
          if (save.isPending) return;
          const f = new FormData(e.currentTarget);
          const val = (key: string) => String(f.get(key) ?? '').trim();
          save.mutate({
            name: val('name'),
            description: val('description'),
            isActive: f.has('active'),
            ...(home
              ? {
                  zoneCategory: val('zone'),
                  servicePincodes: f.getAll('pins'),
                  collectionChargePaise: units(val('fee')),
                }
              : gateway
                ? { paymentMethod: val('method'), percentageBps: units(val('rate')) }
                : {
                    minOrderPaise: units(val('min')),
                    maxOrderPaise: val('max') ? units(val('max')) : null,
                    markupPaise: units(val('fee')),
                  }),
          });
        }}
      >
        <h3 className="text-lg font-semibold">Edit {r.name}</h3>
        <label>
          Name
          <input name="name" required minLength={2} defaultValue={r.name} />
        </label>
        <label>
          Description
          <input name="description" defaultValue={r.description} />
        </label>
        {home ? (
          <>
            <label>
              Service zone category
              <input name="zone" required defaultValue={r.zoneCategory} />
            </label>
            <fieldset>
              <legend>Assigned service PINs</legend>
              <p className="text-xs">
                Active fees replace the listing collection fee for future home orders in these PINs.
                Leave empty for no override.
              </p>
              <div className="max-h-36 overflow-auto">
                {zones.error?.message}
                {pins.map((a) => (
                  <label key={a.pincode}>
                    <span>
                      <input
                        name="pins"
                        type="checkbox"
                        value={a.pincode}
                        defaultChecked={r.servicePincodes?.includes(a.pincode)}
                      />{' '}
                      {a.pincode} · {a.locality}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {amount('Collection fee (₹)', 'fee', r.collectionChargePaise)}
          </>
        ) : gateway ? (
          <>
            <label>
              Applicable payment method
              <input required name="method" defaultValue={r.paymentMethod} />
            </label>
            {amount('Rate (%)', 'rate', r.percentageBps ?? r.commissionBps)}
          </>
        ) : (
          <>
            {amount('Minimum order (₹)', 'min', r.minOrderPaise)}
            {amount('Maximum inclusive (₹) · blank for unlimited', 'max', r.maxOrderPaise)}
            {amount('Platform fee (₹)', 'fee', r.markupPaise)}
          </>
        )}
        <label>
          <span>
            <input type="checkbox" name="active" defaultChecked={r.isActive} /> Active
          </span>
        </label>
        {save.error && <p role="alert">{save.error.message}</p>}
        <div className="flex justify-between">
          <button type="button" disabled={save.isPending} onClick={cancel}>
            Cancel
          </button>
          <button className={primary} disabled={save.isPending || (home && !zones.data)}>
            Save Changes
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function PricingSettings() {
  const { adminApi, hasPermission } = useAdminPortal();
  const { data, error } = useQuery({
    queryKey: ['admin', 'pricing-config'],
    queryFn: adminApi.getPricingConfig,
  });
  const [editing, set] = useState<Rule>();
  if (error || !data)
    return (
      <section>
        <h1>Live Diagnostic Net Profit Calculator</h1>
        <p>{error?.message ?? 'Loading pricing…'}</p>
      </section>
    );
  return (
    <div className={fields}>
      <Calculator data={data} />
      <div className="grid gap-4 xl:grid-cols-3">
        {(
          [
            [
              'Home Collection Slabs',
              'Doorstep phlebotomy fees',
              'Fee Amount',
              data.homeCollectionSlabs,
            ],
            [
              'Platform Fee Slabs',
              'PATHLINE internal platform fee tiers',
              'Platform Cut',
              data.platformFeeSlabs,
            ],
            [
              'Payment Gateway Fee',
              'Online transaction processing',
              'Processing Rate',
              data.paymentGatewayFees,
            ],
          ] as const
        ).map(([title, description, col, rows]) => (
          <section key={title} className={card}>
            <h2 className="font-semibold text-lg">{title}</h2>
            <p>{description}</p>
            <table className="text-left w-full [&_td]:py-3 [&_tr]:border-b">
              <thead>
                <tr>
                  <th>{title === 'Payment Gateway Fee' ? 'Gateway' : 'Slab'}</th>
                  <th>{col}</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._id}>
                    <td>
                      {r.name} {!r.isActive && '· Inactive'}
                      <small className="block text-slate-500">
                        {r.ruleType === 'PLATFORM_FEE'
                          ? money(r.minOrderPaise ?? 0) +
                            ' – ' +
                            (r.maxOrderPaise == null ? '∞' : money(r.maxOrderPaise))
                          : r.description}
                      </small>
                    </td>
                    <td>
                      {r.ruleType === 'PAYMENT_GATEWAY'
                        ? ((r.percentageBps ?? r.commissionBps) / 100).toFixed(2) + '%'
                        : money(
                            r.ruleType === 'HOME_COLLECTION'
                              ? r.collectionChargePaise
                              : r.markupPaise,
                          )}
                    </td>
                    <td>
                      {hasPermission('catalogue.manage') && (
                        <button className="text-teal-700 font-semibold" onClick={() => set(r)}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <p>
        Internal platform fees await settlement approval. Verify proposed gateway rates against the
        provider contract. Only mapped home fees change future checkout totals.
      </p>
      <AdminCollectionFeePolicyCard />
      {editing && <RuleEditor rule={editing} close={() => set(undefined)} />}
    </div>
  );
}

function AdminCollectionFeePolicyCard() {
  const { adminApi, hasPermission } = useAdminPortal();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'collection-fee-policy'],
    queryFn: () => adminApi.getCollectionFeePolicy(),
  });
  const [thresholdInr, setThresholdInr] = useState('');
  const [feeInr, setFeeInr] = useState('');
  const effectiveThreshold =
    thresholdInr !== '' ? thresholdInr : String(Math.round((data?.freeThresholdPaise ?? 99900) / 100));
  const effectiveFee =
    feeInr !== '' ? feeInr : String(Math.round((data?.feePaise ?? 20000) / 100));

  const saveMut = useMutation({
    mutationFn: (payload: { freeThresholdPaise: number; feePaise: number }) =>
      adminApi.setCollectionFeePolicy(payload),
    onSuccess: (res) => {
      toast.success(
        `Collection fee saved: ₹${Math.round(res.feePaise / 100)} below ₹${Math.round(res.freeThresholdPaise / 100)} (FREE at/above).`,
      );
      setThresholdInr(String(Math.round(res.freeThresholdPaise / 100)));
      setFeeInr(String(Math.round(res.feePaise / 100)));
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-fee-policy'] });
      void qc.invalidateQueries({ queryKey: ['sa', 'collection-fee-policy'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save policy'),
  });

  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Home Collection Fee Policy</h2>
          <p className="text-xs text-slate-600">
            Charge a collection fee when the order total is below the minimum threshold. Orders at
            or above the threshold get <strong>FREE</strong> home collection.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          ₹{Math.round((data?.feePaise ?? 20000) / 100)} below ₹
          {Math.round((data?.freeThresholdPaise ?? 99900) / 100)}
        </span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = Number(effectiveThreshold);
          const f = Number(effectiveFee);
          if (!Number.isFinite(t) || t < 0 || !Number.isFinite(f) || f < 0) {
            toast.error('Enter valid non-negative rupee amounts.');
            return;
          }
          saveMut.mutate({
            freeThresholdPaise: Math.round(t * 100),
            feePaise: Math.round(f * 100),
          });
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="text-xs font-semibold text-slate-700">
          Free Collection Threshold (₹)
          <input
            type="number"
            min={0}
            step="1"
            disabled={!hasPermission('bookings.manage')}
            value={effectiveThreshold}
            onChange={(e) => setThresholdInr(e.target.value)}
            className="mt-1 block h-10 w-44 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-900"
          />
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Collection Fee Below Threshold (₹)
          <input
            type="number"
            min={0}
            step="1"
            disabled={!hasPermission('bookings.manage')}
            value={effectiveFee}
            onChange={(e) => setFeeInr(e.target.value)}
            className="mt-1 block h-10 w-44 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-900"
          />
        </label>
        {hasPermission('bookings.manage') ? (
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="inline-flex h-10 items-center rounded-lg bg-[#22C55E] px-5 text-xs font-bold text-white hover:bg-[#16A34A] disabled:opacity-50"
          >
            {saveMut.isPending ? 'Saving...' : 'Save Collection Fee'}
          </button>
        ) : null}
      </form>
    </section>
  );
}
