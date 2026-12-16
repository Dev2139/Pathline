import React, { useMemo, useState } from 'react';
import type { StatePerformanceRow } from '../../services/superAdminApi.js';

export type IndiaMapMetric =
  | 'bookings'
  | 'gbv'
  | 'netRevenue'
  | 'labs'
  | 'agents'
  | 'sla'
  | 'pincodes';

interface IndiaStateShape {
  code: string;
  name: string;
  path: string;
  cx: number;
  cy: number;
}

// Accurate schematic Pan-India SVG polygons covering Indian states & UTs
const INDIA_STATE_SHAPES: IndiaStateShape[] = [
  { code: 'JK', name: 'Jammu and Kashmir', path: 'M165,30 L215,25 L235,55 L205,78 L168,68 Z', cx: 198, cy: 52 },
  { code: 'LA', name: 'Ladakh', path: 'M215,25 L268,38 L262,74 L225,78 L235,55 Z', cx: 245, cy: 55 },
  { code: 'HP', name: 'Himachal Pradesh', path: 'M186,74 L222,74 L232,102 L198,108 L184,92 Z', cx: 207, cy: 90 },
  { code: 'PB', name: 'Punjab', path: 'M152,86 L186,82 L192,115 L156,120 Z', cx: 172, cy: 102 },
  { code: 'UK', name: 'Uttarakhand', path: 'M222,94 L258,98 L266,126 L228,128 Z', cx: 244, cy: 112 },
  { code: 'HR', name: 'Haryana', path: 'M162,118 L198,116 L204,148 L170,152 Z', cx: 184, cy: 134 },
  { code: 'DL', name: 'Delhi', path: 'M198,136 L212,136 L212,150 L198,150 Z', cx: 205, cy: 143 },
  { code: 'RJ', name: 'Rajasthan', path: 'M95,132 L166,124 L182,195 L138,236 L82,202 Z', cx: 135, cy: 180 },
  { code: 'UP', name: 'Uttar Pradesh', path: 'M208,132 L310,148 L314,198 L250,208 L206,176 Z', cx: 262, cy: 170 },
  { code: 'BR', name: 'Bihar', path: 'M314,168 L368,168 L366,204 L312,204 Z', cx: 340, cy: 186 },
  { code: 'SK', name: 'Sikkim', path: 'M370,144 L388,144 L388,162 L370,162 Z', cx: 379, cy: 153 },
  { code: 'AR', name: 'Arunachal Pradesh', path: 'M418,124 L478,122 L476,154 L424,154 Z', cx: 448, cy: 138 },
  { code: 'AS', name: 'Assam', path: 'M394,154 L462,154 L460,180 L394,180 Z', cx: 428, cy: 167 },
  { code: 'NL', name: 'Nagaland', path: 'M460,164 L484,164 L480,186 L456,184 Z', cx: 470, cy: 174 },
  { code: 'MN', name: 'Manipur', path: 'M454,186 L480,188 L476,212 L452,210 Z', cx: 465, cy: 199 },
  { code: 'MZ', name: 'Mizoram', path: 'M442,210 L466,212 L460,242 L438,236 Z', cx: 452, cy: 225 },
  { code: 'TR', name: 'Tripura', path: 'M420,204 L440,206 L436,232 L416,226 Z', cx: 428, cy: 218 },
  { code: 'ML', name: 'Meghalaya', path: 'M398,180 L438,180 L438,196 L398,196 Z', cx: 418, cy: 188 },
  { code: 'WB', name: 'West Bengal', path: 'M366,174 L394,174 L388,248 L350,246 L358,208 Z', cx: 373, cy: 215 },
  { code: 'JH', name: 'Jharkhand', path: 'M312,204 L358,204 L354,244 L306,240 Z', cx: 332, cy: 223 },
  { code: 'GJ', name: 'Gujarat', path: 'M68,214 L138,218 L142,276 L92,282 L64,246 Z', cx: 102, cy: 248 },
  { code: 'MP', name: 'Madhya Pradesh', path: 'M144,200 L262,198 L272,248 L150,256 Z', cx: 208, cy: 228 },
  { code: 'CG', name: 'Chhattisgarh', path: 'M264,224 L306,224 L298,296 L256,288 Z', cx: 280, cy: 258 },
  { code: 'OR', name: 'Odisha', path: 'M298,244 L356,246 L342,304 L288,298 Z', cx: 322, cy: 274 },
  { code: 'MH', name: 'Maharashtra', path: 'M128,266 L256,258 L254,326 L142,346 L124,304 Z', cx: 190, cy: 300 },
  { code: 'GA', name: 'Goa', path: 'M136,348 L154,348 L152,366 L136,364 Z', cx: 145, cy: 356 },
  { code: 'TG', name: 'Telangana', path: 'M222,308 L278,308 L274,358 L216,356 Z', cx: 248, cy: 332 },
  { code: 'AP', name: 'Andhra Pradesh', path: 'M216,358 L296,330 L282,404 L214,412 Z', cx: 252, cy: 375 },
  { code: 'KA', name: 'Karnataka', path: 'M146,354 L216,354 L212,424 L154,424 Z', cx: 182, cy: 390 },
  { code: 'TN', name: 'Tamil Nadu', path: 'M198,424 L258,414 L238,488 L196,478 Z', cx: 224, cy: 452 },
  { code: 'KL', name: 'Kerala', path: 'M158,424 L196,432 L192,488 L164,478 Z', cx: 178, cy: 458 },
];

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round((paise || 0) / 100));
}

export const IndiaGeographicMap: React.FC<{
  states: StatePerformanceRow[];
  metric: IndiaMapMetric;
  onChangeMetric: (m: IndiaMapMetric) => void;
  onSelectState: (codeOrName: string) => void;
}> = ({ states, metric, onChangeMetric, onSelectState }) => {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  const byStateLookup = useMemo(() => {
    const map = new Map<string, StatePerformanceRow>();
    for (const s of states) {
      map.set(s.code.toUpperCase(), s);
      map.set(s.name.toLowerCase(), s);
    }
    return map;
  }, [states]);

  const metricValue = (row: StatePerformanceRow | undefined): number => {
    if (!row) return 0;
    switch (metric) {
      case 'bookings':
        return row.totalBookings;
      case 'gbv':
        return row.revenuePaise;
      case 'netRevenue':
        return row.operatingContributionPaise;
      case 'labs':
        return row.activeLabs;
      case 'agents':
        return row.activeAgents;
      case 'sla':
        return row.slaCompliancePct;
      case 'pincodes':
        return row.serviceablePincodes;
    }
  };

  const maxVal = useMemo(() => {
    let m = 0;
    for (const s of states) {
      const v =
        metric === 'bookings'
          ? s.totalBookings
          : metric === 'gbv'
            ? s.revenuePaise
            : metric === 'netRevenue'
              ? s.operatingContributionPaise
              : metric === 'labs'
                ? s.activeLabs
                : metric === 'agents'
                  ? s.activeAgents
                  : metric === 'sla'
                    ? s.slaCompliancePct
                    : s.serviceablePincodes;
      if (v > m) m = v;
    }
    return m || 1;
  }, [states, metric]);

  const fillForShape = (shape: IndiaStateShape) => {
    const row = byStateLookup.get(shape.code) ?? byStateLookup.get(shape.name.toLowerCase());
    if (!row) return '#EEF2F6';
    if (row.operationalStatus === 'PAUSED') return '#FEF3C7';
    const val = metricValue(row);
    if (val <= 0) return '#FFF9E5';
    const ratio = val / maxVal;
    if (ratio > 0.75) return '#B45309';
    if (ratio > 0.45) return '#EAB308';
    if (ratio > 0.2) return '#FACC15';
    return '#FDE68A';
  };

  const hoveredShape = INDIA_STATE_SHAPES.find((s) => s.code === hoveredCode) ?? null;
  const hoveredRow = hoveredShape
    ? byStateLookup.get(hoveredShape.code) ?? byStateLookup.get(hoveredShape.name.toLowerCase())
    : undefined;

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Pan-India Geographic Intelligence
          </h2>
          <p className="text-xs text-[#667085]">
            Click any operational state to drill down into cities, PIN codes, laboratories & SLA metrics
          </p>
        </div>
        <select
          aria-label="Map metric mode"
          value={metric}
          onChange={(e) => onChangeMetric(e.target.value as IndiaMapMetric)}
          className="h-9 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101828]"
        >
          <option value="bookings">Booking Volume</option>
          <option value="gbv">Gross Booking Value</option>
          <option value="netRevenue">Net Platform Revenue</option>
          <option value="labs">Active Laboratories</option>
          <option value="agents">Active Collection Agents</option>
          <option value="sla">SLA Compliance %</option>
          <option value="pincodes">Serviceable PIN Codes</option>
        </select>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="relative flex items-center justify-center rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 lg:col-span-7">
          <svg
            viewBox="50 15 450 490"
            className="h-[320px] w-full max-w-[420px]"
            role="img"
            aria-label="Interactive India Diagnostics Coverage Map"
          >
            {INDIA_STATE_SHAPES.map((shape) => {
              const row = byStateLookup.get(shape.code) ?? byStateLookup.get(shape.name.toLowerCase());
              const isHovered = hoveredCode === shape.code;
              return (
                <g
                  key={shape.code}
                  onMouseEnter={() => setHoveredCode(shape.code)}
                  onMouseLeave={() => setHoveredCode(null)}
                  onClick={() => onSelectState(row?.code ?? shape.code)}
                  className="cursor-pointer transition-opacity"
                >
                  <path
                    d={shape.path}
                    fill={fillForShape(shape)}
                    stroke={isHovered ? '#101828' : '#FFFFFF'}
                    strokeWidth={isHovered ? 2.2 : 1.2}
                  />
                  <text
                    x={shape.cx}
                    y={shape.cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#101828"
                    pointerEvents="none"
                  >
                    {shape.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
              State Telemetry Inspector
            </p>
            {hoveredShape ? (
              <div className="mt-2 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-[#101828]">
                    {hoveredShape.name} ({hoveredShape.code})
                  </strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      hoveredRow?.operationalStatus === 'ACTIVE'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : hoveredRow?.operationalStatus === 'PAUSED'
                          ? 'bg-[#FEF3C7] text-[#D97706]'
                          : 'bg-[#E4E7EC] text-[#475467]'
                    }`}
                  >
                    {hoveredRow ? hoveredRow.operationalStatus : 'NOT CONFIGURED'}
                  </span>
                </div>
                {hoveredRow ? (
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="rounded-lg bg-white p-2 border border-[#F1F5F9]">
                      <span className="text-[#667085]">Bookings</span>
                      <p className="font-bold text-[#101828]">{hoveredRow.totalBookings}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-[#F1F5F9]">
                      <span className="text-[#667085]">Gross Value</span>
                      <p className="font-bold text-[#101828]">{formatInr(hoveredRow.revenuePaise)}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-[#F1F5F9]">
                      <span className="text-[#667085]">Cities / PINs</span>
                      <p className="font-bold text-[#101828]">
                        {hoveredRow.activeCities} / {hoveredRow.serviceablePincodes}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-[#F1F5F9]">
                      <span className="text-[#667085]">Labs / Agents</span>
                      <p className="font-bold text-[#101828]">
                        {hoveredRow.activeLabs} / {hoveredRow.activeAgents}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2 border border-[#F1F5F9] col-span-2 flex justify-between">
                      <span className="text-[#667085]">SLA Compliance</span>
                      <strong className="text-[#15803D]">{hoveredRow.slaCompliancePct}%</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#667085]">
                    No active operations in this state yet. Click to register and configure rollout.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#667085]">
                Hover over any Indian state on the map to inspect real bookings, revenue, cities, laboratories, agents, and SLA compliance.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#E4E7EC] bg-white p-3.5 text-[11px]">
            <p className="font-bold text-[#101828] mb-2">Coverage Legend</p>
            <div className="grid grid-cols-2 gap-2 text-[#475467]">
              <span className="flex items-center gap-1.5">
                <i className="h-3 w-3 rounded bg-[#B45309]" /> High Volume / Tier 1
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-3 w-3 rounded bg-[#FACC15]" /> Active Operations
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-3 w-3 rounded bg-[#FEF3C7] border border-[#FDE68A]" /> Paused State
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-3 w-3 rounded bg-[#EEF2F6] border border-[#CBD5E1]" /> Expansion / Unconfigured
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
