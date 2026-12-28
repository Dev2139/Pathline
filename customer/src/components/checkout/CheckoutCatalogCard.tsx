import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Edit3,
  FlaskConical,
  Search,
  TestTubes,
  UtensilsCrossed,
} from 'lucide-react';
import type { EvaluatedCartItem } from '../../types/marketplace';
import type { CartItem } from '../../stores/cartStore';
import { formatInr } from '../../utils/format';

export interface CheckoutPatientOption {
  _id: string;
  fullName: string;
  relationship: string;
  gender?: string;
  dateOfBirth?: string;
}

interface CheckoutCatalogCardProps {
  item: CartItem;
  evalItem?: EvaluatedCartItem;
  patients: CheckoutPatientOption[];
  onTogglePatient: (patientId: string) => void;
  onEditPatient?: (patient: CheckoutPatientOption) => void;
}

function computeAgeLabel(dateOfBirth?: string): string | null {
  if (!dateOfBirth) return null;
  const dt = new Date(dateOfBirth);
  if (Number.isNaN(dt.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dt.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dt.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dt.getUTCDate())) age -= 1;
  return age >= 0 && age <= 130 ? `${age} yrs` : null;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export const CheckoutCatalogCard: React.FC<CheckoutCatalogCardProps> = ({
  item,
  evalItem,
  patients,
  onTogglePatient,
  onEditPatient,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');

  const details = evalItem?.includedTestDetails ?? [];
  const itemMrp = (evalItem?.originalUnitPricePaise ?? item.pricePaise) * item.memberCount;
  const itemTotal = evalItem?.lineTotalPaise ?? item.pricePaise;
  const discountPct =
    itemMrp > itemTotal ? Math.round(((itemMrp - itemTotal) / itemMrp) * 100) : 0;
  const isComplete = item.assignedPatientIds.length === item.memberCount;

  const filteredDetails =
    query.trim() && expanded
      ? details.filter(
          (d) =>
            d.name.toLowerCase().includes(query.toLowerCase()) ||
            d.parameters.some((p) => p.toLowerCase().includes(query.toLowerCase())),
        )
      : details;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm transition hover:border-[#CBD5E1]">
      {/* Card Header */}
      <div className="flex flex-col gap-3 border-b border-[#F1F5F9] p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              item.kind === 'package'
                ? 'bg-[#FEF3C7] text-[#B45309]'
                : 'bg-[#ECFDF5] text-[#047857]'
            }`}
          >
            {item.kind === 'package' ? (
              <TestTubes className="h-5 w-5" />
            ) : (
              <FlaskConical className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                {item.kind === 'package' ? 'Health Package' : 'Pathology Test'}
              </span>
              {evalItem?.category ? (
                <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] capitalize">
                  {evalItem.category.replace(/-/g, ' ')}
                </span>
              ) : null}
              {discountPct > 0 ? (
                <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                  {discountPct}% OFF
                </span>
              ) : null}
            </div>
            <h3 className="mt-1 text-base font-extrabold text-[#0F172A]">{item.name}</h3>
            {evalItem?.laboratoryName ? (
              <p className="mt-0.5 text-xs text-[#64748B]">
                Lab: <span className="font-semibold text-[#334155]">{evalItem.laboratoryName}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex sm:flex-col items-baseline sm:items-end gap-2 shrink-0">
          <p className="text-lg font-extrabold text-[#0F172A]">{formatInr(itemTotal)}</p>
          {itemMrp > itemTotal ? (
            <p className="text-xs text-[#94A3B8] line-through">{formatInr(itemMrp)}</p>
          ) : null}
        </div>
      </div>

      {/* Clinical Details Strip */}
      <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold text-[#334155]">
        {evalItem?.testCount ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-[#E2E8F0]">
            <TestTubes className="h-3.5 w-3.5 text-[#2563EB]" />
            {evalItem.testCount} {evalItem.testCount === 1 ? 'Test' : 'Tests'}
          </span>
        ) : null}
        {evalItem?.parameterCount ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-[#E2E8F0]">
            <FlaskConical className="h-3.5 w-3.5 text-[#7C3AED]" />
            {evalItem.parameterCount} Parameters
          </span>
        ) : null}
        {evalItem?.sampleTypes?.length ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-[#E2E8F0]">
            <Droplets className="h-3.5 w-3.5 text-[#0284C7]" />
            {evalItem.sampleTypes.join(', ')}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-[#E2E8F0]">
          <UtensilsCrossed className="h-3.5 w-3.5 text-[#D97706]" />
          {evalItem?.fastingRequired
            ? `Fasting${evalItem.fastingHours ? ` (${evalItem.fastingHours}h)` : ' required'}`
            : 'No fasting required'}
        </span>
        {evalItem?.reportTurnaroundHours ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 border border-[#E2E8F0]">
            <Clock className="h-3.5 w-3.5 text-[#047857]" />
            Reports in ~{evalItem.reportTurnaroundHours}h
          </span>
        ) : null}
      </div>

      {/* Expandable Included Tests & Parameters */}
      {details.length > 0 ? (
        <div className="border-t border-[#F1F5F9] px-4 py-2.5">
          <button
            type="button"
            onClick={() => {
              setExpanded((prev) => !prev);
              setQuery('');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] hover:underline"
          >
            {expanded ? (
              <>
                Hide Included Tests &amp; Parameters <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                View All Included Tests &amp; Parameters ({details.length}){' '}
                <ChevronDown className="h-4 w-4" />
              </>
            )}
          </button>

          {expanded ? (
            <div className="mt-3 space-y-2.5">
              {details.length > 4 ? (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search included tests or parameters..."
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#047857] focus:bg-white focus:outline-none"
                  />
                </div>
              ) : null}
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredDetails.map((td) => (
                  <div
                    key={td.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                  >
                    <p className="text-xs font-bold text-[#0F172A]">{td.name}</p>
                    {td.sampleType ? (
                      <p className="mt-0.5 text-[10px] font-medium text-[#0284C7]">
                        Sample: {td.sampleType}
                      </p>
                    ) : null}
                    {td.parameters.length > 0 ? (
                      <p className="mt-1 text-[10px] leading-relaxed text-[#64748B]">
                        {td.parameters.join(', ')}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Patient Assignment */}
      <div className="border-t border-[#F1F5F9] p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#0F172A]">
            Assign Patient{item.memberCount > 1 ? 's' : ''} ({item.assignedPatientIds.length}/
            {item.memberCount})
          </p>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isComplete
                ? 'bg-[#ECFDF5] text-[#047857]'
                : 'bg-[#FEF3C7] text-[#B45309]'
            }`}
          >
            {isComplete ? 'Assigned' : 'Selection Required'}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {patients.map((pat) => {
            const selected = item.assignedPatientIds.includes(pat._id);
            const ageLabel = computeAgeLabel(pat.dateOfBirth);
            return (
              <div
                key={pat._id}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition ${
                  selected
                    ? 'border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]/20'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTogglePatient(pat._id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      selected
                        ? 'bg-[#047857] text-white'
                        : 'bg-[#F1F5F9] text-[#334155]'
                    }`}
                  >
                    {selected ? <Check className="h-4 w-4" /> : getInitials(pat.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#0F172A]">{pat.fullName}</p>
                    <p className="text-[10px] text-[#64748B]">
                      {pat.relationship}
                      {pat.gender ? ` • ${pat.gender}` : ''}
                      {ageLabel ? ` • ${ageLabel}` : ''}
                    </p>
                  </div>
                </button>
                {onEditPatient ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditPatient(pat);
                    }}
                    title={`Edit ${pat.fullName}`}
                    aria-label={`Edit ${pat.fullName}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition hover:border-[#047857] hover:text-[#047857]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
};
