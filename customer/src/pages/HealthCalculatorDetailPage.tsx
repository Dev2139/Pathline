import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Droplets,
  FlaskConical,
  HeartPulse,
  Info,
  RotateCcw,
  Scale,
  ShieldAlert,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { useTests } from '../hooks/useMarketplace';
import { useAuthStore } from '../stores/authStore';
import {
  isHistorySavingEnabled,
  saveCalculatorHistory,
  setHistorySavingEnabled,
} from '../lib/calculatorHistory';
import { formatInr } from '../utils/format';
import {
  HEALTH_CALCULATORS,
  LAB_REFERENCES,
  MEDICAL_DISCLAIMER,
  assessFeverSymptoms,
  assessPollutionExposure,
  assessVitaminDRiskFactors,
  calculateBmi,
  calculateHeartAge,
  calculateIdrsScore,
  interpretLabValue,
  type CalculatorSlug,
} from '../lib/healthCalculators';

const ICONS: Record<CalculatorSlug, React.ElementType> = {
  'heart-age': HeartPulse,
  'lab-test-range': FlaskConical,
  'pollution-impact': Wind,
  bmi: Scale,
  'prediabetes-risk': Droplets,
  'vitamin-d': Sun,
  'fever-symptoms': Thermometer,
};

const TONE_BOX = {
  green: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]',
  amber: 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]',
  red: 'border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]',
  neutral: 'border-[#E4E7EC] bg-[#F8FAFC] text-[#101828]',
};

const VITAMIN_D_FACTORS = [
  'Less than 15 minutes of direct mid-day sunlight exposure daily',
  'Primarily indoor work or study schedule',
  'Regularly wearing full-coverage clothing or heavy sunscreen outdoors',
  'Limited dietary intake of Vitamin D–rich or fortified foods',
  'Age 50 years or older',
];

const FEVER_RED_FLAGS = [
  'Difficulty breathing or shortness of breath',
  'Confusion, extreme drowsiness, or difficulty waking up',
  'Seizures or convulsions',
  'Stiff neck or severe headache',
  'Spreading or non-blanching skin rash',
  'Severe dehydration (no urination, dry mouth, dizziness)',
];

function BmiPanel() {
  const userId = useAuthStore((s) => s.user?.id || 'guest');
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [unitMode, setUnitMode] = useState<'metric' | 'imperial'>('metric');
  const [weight, setWeight] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [age, setAge] = useState('30');
  const [pregnant, setPregnant] = useState(false);
  const [saveLocal, setSaveLocal] = useState(() => isHistorySavingEnabled());
  const [output, setOutput] = useState<ReturnType<typeof calculateBmi> | null>(null);

  const handleCalc = (e: React.FormEvent) => {
    e.preventDefault();
    const wNum = Number(weight);
    const weightKg = unitMode === 'metric' ? wNum : wNum * 0.45359237;
    const hCm =
      unitMode === 'metric'
        ? Number(heightCm)
        : (Number(heightFt || 0) * 12 + Number(heightIn || 0)) * 2.54;
    const computed = calculateBmi({ weightKg, heightCm: hCm, age: Number(age), isPregnant: pregnant });
    setOutput(computed);
    if (computed.result && saveLocal) {
      saveCalculatorHistory({
        slug: 'bmi',
        name: 'BMI Calculator',
        resultSummary: `BMI ${computed.result.bmi} • ${computed.result.indianCategory} (IN) / ${computed.result.whoCategory} (WHO)`,
        accountScope: userId,
        formulaVersion: '1.0-who-icmr',
      });
    }
  };

  const reset = () => {
    setGender(null);
    setWeight('');
    setHeightCm('');
    setHeightFt('');
    setHeightIn('');
    setAge('30');
    setPregnant(false);
    setOutput(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCalc} className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm lg:col-span-7">
        {/* Accessible Gender Selection Radio Group (contextual only; formula unchanged) */}
        <div>
          <p className="text-xs font-bold text-[#344054]">Gender (optional context)</p>
          <div role="radiogroup" aria-label="Gender" className="mt-2 grid grid-cols-2 gap-3">
            {(
              [
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ] as const
            ).map((opt) => {
              const selected = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setGender(opt.value)}
                  className={`flex h-12 items-center justify-between rounded-xl border px-4 text-sm font-bold transition ${
                    selected
                      ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46] shadow-sm'
                      : 'border-[#E4E7EC] bg-white text-[#344054] hover:border-[#059669]/50'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                      selected
                        ? 'border-[#059669] bg-[#047857] text-white'
                        : 'border-[#D0D5DD] bg-white'
                    }`}
                  >
                    {selected ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-[#667085]">
            Standard adult BMI uses weight (kg) ÷ height (m)² regardless of gender.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1">
          {(['metric', 'imperial'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setUnitMode(mode)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                unitMode === mode ? 'bg-white text-[#101828] shadow-sm' : 'text-[#667085]'
              }`}
            >
              {mode === 'metric' ? 'kg / cm' : 'lb / ft-in'}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[#344054]">
            Weight ({unitMode === 'metric' ? 'kg' : 'lb'})
            <input
              type="number"
              step="0.1"
              required
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm font-medium"
            />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Age (years)
            <input
              type="number"
              required
              min={1}
              max={120}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm font-medium"
            />
          </label>
        </div>

        {unitMode === 'metric' ? (
          <label className="block text-xs font-bold text-[#344054]">
            Height (cm)
            <input
              type="number"
              step="0.1"
              required
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm font-medium"
            />
          </label>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-xs font-bold text-[#344054]">
              Feet
              <input
                type="number"
                required
                min={2}
                max={8}
                value={heightFt}
                onChange={(e) => setHeightFt(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm font-medium"
              />
            </label>
            <label className="block text-xs font-bold text-[#344054]">
              Inches
              <input
                type="number"
                min={0}
                max={11}
                value={heightIn}
                onChange={(e) => setHeightIn(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm font-medium"
              />
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs font-medium text-[#475467]">
          <input type="checkbox" checked={pregnant} onChange={(e) => setPregnant(e.target.checked)} />
          Currently pregnant (adult BMI thresholds do not apply)
        </label>

        <label className="flex items-center gap-2 text-xs font-medium text-[#475467]">
          <input
            type="checkbox"
            checked={saveLocal}
            onChange={(e) => {
              setSaveLocal(e.target.checked);
              setHistorySavingEnabled(e.target.checked);
            }}
          />
          Save result on this device for up to 7 days (not uploaded to Pathline servers)
        </label>

        <div className="flex gap-2.5">
          <button type="submit" className="h-11 rounded-xl bg-[#047857] px-6 text-sm font-bold text-white transition hover:bg-[#065F46] active:bg-[#064E3B]">
            Calculate BMI
          </button>
          <button type="button" onClick={reset} className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#475467]">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFFCF2] p-6 lg:col-span-5">
        {!output ? (
          <p className="text-sm text-[#667085]">Enter your measurements and click Calculate BMI to see your result under both WHO and Indian/South Asian guidelines.</p>
        ) : output.error ? (
          <div className={`rounded-xl border p-4 text-sm font-medium ${TONE_BOX.amber}`}>{output.error}</div>
        ) : output.result ? (
          <div className="space-y-4">
            <div className={`rounded-xl border p-4 ${TONE_BOX[output.result.tone]}`}>
              <p className="text-xs font-bold uppercase tracking-wider">Calculated BMI</p>
              <p className="mt-1 font-heading text-4xl font-extrabold">{output.result.bmi}</p>
              <p className="mt-1 text-xs font-bold">Indian/South Asian: {output.result.indianCategory}</p>
              <p className="text-xs">WHO International: {output.result.whoCategory}</p>
            </div>
            <p className="text-xs leading-relaxed text-[#344054]">{output.result.explanation}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function HeartAgePanel() {
  const [age, setAge] = useState('40');
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [systolicBp, setSystolicBp] = useState('120');
  const [bpTreated, setBpTreated] = useState(false);
  const [totalCholesterol, setTotalCholesterol] = useState('190');
  const [hdl, setHdl] = useState('50');
  const [smoker, setSmoker] = useState(false);
  const [diabetic, setDiabetic] = useState(false);
  const [output, setOutput] = useState<ReturnType<typeof calculateHeartAge> | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOutput(
      calculateHeartAge({
        age: Number(age),
        sex,
        systolicBp: Number(systolicBp),
        bpTreated,
        totalCholesterol: Number(totalCholesterol),
        hdl: Number(hdl),
        smoker,
        diabetic,
      }),
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[#344054]">
            Age (30–74 years)
            <input type="number" required value={age} onChange={(e) => setAge(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Sex
            <select value={sex} onChange={(e) => setSex(e.target.value as 'male' | 'female')} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Systolic Blood Pressure (mmHg)
            <input type="number" required value={systolicBp} onChange={(e) => setSystolicBp(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Total Cholesterol (mg/dL)
            <input type="number" required value={totalCholesterol} onChange={(e) => setTotalCholesterol(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            HDL Cholesterol (mg/dL)
            <input type="number" required value={hdl} onChange={(e) => setHdl(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-medium text-[#344054]">
          <label className="flex items-center gap-2"><input type="checkbox" checked={bpTreated} onChange={(e) => setBpTreated(e.target.checked)} /> On BP medication</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={smoker} onChange={(e) => setSmoker(e.target.checked)} /> Current smoker</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={diabetic} onChange={(e) => setDiabetic(e.target.checked)} /> Diagnosed diabetes</label>
        </div>
        <button type="submit" className="h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">Estimate Heart Age</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFF1F2]/50 p-6 lg:col-span-5">
        {!output ? (
          <p className="text-sm text-[#667085]">Complete your blood pressure and cholesterol values for an educational heart-age estimate.</p>
        ) : output.error ? (
          <div className={`rounded-xl border p-4 text-sm ${TONE_BOX.amber}`}>{output.error}</div>
        ) : output.result ? (
          <div className="space-y-3">
            <div className={`rounded-xl border p-4 ${TONE_BOX[output.result.tone]}`}>
              <p className="text-xs font-bold uppercase tracking-wider">Estimated Heart Age</p>
              <p className="mt-1 font-heading text-4xl font-extrabold">{output.result.estimatedHeartAge} yrs</p>
              <p className="text-xs font-semibold">Chronological Age: {output.result.actualAge} yrs • {output.result.riskBand}</p>
            </div>
            <ul className="space-y-1.5 text-xs text-[#344054]">
              {output.result.factors.map((f) => (
                <li key={f} className="flex items-start gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#BE123C]" /><span>{f}</span></li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function LabRangePanel() {
  const [testId, setTestId] = useState(LAB_REFERENCES[0]!.id);
  const [value, setValue] = useState('');
  const [customMin, setCustomMin] = useState('');
  const [customMax, setCustomMax] = useState('');
  const [result, setResult] = useState<ReturnType<typeof interpretLabValue>>(null);
  const activeDef = LAB_REFERENCES.find((r) => r.id === testId)!;

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(
      interpretLabValue({
        testId,
        value: Number(value),
        customMin: customMin ? Number(customMin) : undefined,
        customMax: customMax ? Number(customMax) : undefined,
      }),
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCheck} className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7">
        <label className="block text-xs font-bold text-[#344054]">
          Select Laboratory Test
          <select value={testId} onChange={(e) => { setTestId(e.target.value); setResult(null); }} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
            {LAB_REFERENCES.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.unit})</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-bold text-[#344054]">
          Measured Value ({activeDef.unit})
          <input type="number" step="any" required value={value} onChange={(e) => setValue(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[#344054]">
            Your Lab’s Lower Bound (optional)
            <input type="number" step="any" value={customMin} onChange={(e) => setCustomMin(e.target.value)} placeholder={String(activeDef.min)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Your Lab’s Upper Bound (optional)
            <input type="number" step="any" value={customMax} onChange={(e) => setCustomMax(e.target.value)} placeholder={String(activeDef.max)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
        </div>
        <button type="submit" className="h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">Check Reference Range</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#F5F3FF]/60 p-6 lg:col-span-5">
        {!result ? (
          <p className="text-sm text-[#667085]">Enter your measured lab value to compare it against your lab’s reference interval (or standard adult educational interval).</p>
        ) : (
          <div className="space-y-3">
            <div className={`rounded-xl border p-4 ${TONE_BOX[result.tone]}`}>
              <p className="text-xs font-bold uppercase tracking-wider">{result.status}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold">{value} {result.unit}</p>
              <p className="mt-1 text-xs">Reference: {result.min} – {result.max} {result.unit}</p>
              {result.critical ? (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-[#B91C1C]">
                  <AlertTriangle className="h-4 w-4" /> Potentially critical value — contact a doctor immediately.
                </p>
              ) : null}
            </div>
            <p className="text-[11px] font-semibold text-[#667085]">{result.sourceLabel}</p>
            <p className="text-xs text-[#344054]">{result.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PollutionPanel() {
  const [city, setCity] = useState('');
  const [aqi, setAqi] = useState('');
  const [sensitive, setSensitive] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [liveMeta, setLiveMeta] = useState<{ provider?: string; city?: string; observedAt?: string; notice?: string } | null>(null);
  const [result, setResult] = useState<ReturnType<typeof assessPollutionExposure>>(null);

  const apiBase = import.meta.env.DEV
    ? (import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000/api/v1')
    : '/api/v1';

  const handleFetchLive = async () => {
    if (!city.trim()) return;
    setFetching(true);
    setLiveMeta(null);
    try {
      const resp = await fetch(`${apiBase}/website/aqi?city=${encodeURIComponent(city.trim())}`);
      const json = await resp.json();
      const d = json?.data;
      if (d?.liveAvailable && typeof d.aqi === 'number') {
        setAqi(String(d.aqi));
        setLiveMeta({ provider: d.provider, city: d.city, observedAt: d.observedAt });
        setResult(assessPollutionExposure(d.aqi, sensitive));
      } else {
        setLiveMeta({ notice: d?.reason || 'Live AQI unavailable right now. Enter official CPCB/SAFAR AQI manually.' });
      }
    } catch {
      setLiveMeta({ notice: 'Unable to reach live AQI service. Enter official CPCB/SAFAR AQI manually.' });
    } finally {
      setFetching(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(assessPollutionExposure(Number(aqi), sensitive));
        }}
        className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Enter Indian city (e.g. Delhi, Ahmedabad, Dehradun)"
            className="h-11 flex-1 rounded-xl border border-[#E4E7EC] px-3 text-sm"
          />
          <button
            type="button"
            disabled={fetching || !city.trim()}
            onClick={() => void handleFetchLive()}
            className="h-11 rounded-xl bg-[#0E7490] px-4 text-xs font-bold text-white hover:bg-[#155E75] disabled:opacity-50"
          >
            {fetching ? 'Checking...' : 'Fetch Live AQI'}
          </button>
        </div>
        {liveMeta?.notice ? (
          <div className="rounded-xl border border-[#A5F3FC] bg-[#ECFEFF] p-3 text-xs text-[#155E75]">
            {liveMeta.notice}
          </div>
        ) : null}
        {liveMeta?.provider ? (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#14532D]">
            Live reading from <strong>{liveMeta.provider}</strong> for <strong>{liveMeta.city}</strong>
            {liveMeta.observedAt ? ` (${new Date(liveMeta.observedAt).toLocaleString('en-IN')})` : ''}.
          </div>
        ) : null}
        <label className="block text-xs font-bold text-[#344054]">
          Official AQI Reading (0–500+, live or manual CPCB/SAFAR entry)
          <input type="number" min={0} max={999} required value={aqi} onChange={(e) => setAqi(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-[#344054]">
          <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} />
          Asthma, COPD, heart disease, elderly, or child respiratory sensitivity
        </label>
        <button type="submit" className="h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">View Exposure Guidance</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#ECFEFF]/50 p-6 lg:col-span-5">
        {!result ? (
          <p className="text-sm text-[#667085]">Fetch a live reading or enter your city’s official AQI value to see CPCB National Air Quality Index category guidance.</p>
        ) : (
          <div className={`rounded-xl border p-4 ${TONE_BOX[result.tone]}`}>
            <p className="text-xs font-bold uppercase tracking-wider">CPCB NAQI Category</p>
            <p className="mt-1 font-heading text-3xl font-extrabold">{result.aqi} — {result.category}</p>
            <p className="mt-2 text-xs leading-relaxed">{result.advice}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PrediabetesPanel() {
  const [agePts, setAgePts] = useState<0 | 20 | 30>(0);
  const [waistPts, setWaistPts] = useState<0 | 10 | 20>(0);
  const [activityPts, setActivityPts] = useState<0 | 20 | 30>(20);
  const [famPts, setFamPts] = useState<0 | 10 | 20>(0);
  const [result, setResult] = useState<ReturnType<typeof calculateIdrsScore> | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(calculateIdrsScore({ agePoints: agePts, waistPoints: waistPts, activityPoints: activityPts, familyHistoryPoints: famPts }));
        }}
        className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7"
      >
        <label className="block text-xs font-bold text-[#344054]">
          Age Group
          <select value={agePts} onChange={(e) => setAgePts(Number(e.target.value) as 0 | 20 | 30)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
            <option value={0}>Under 35 years (0 pts)</option>
            <option value={20}>35–49 years (20 pts)</option>
            <option value={30}>50 years and above (30 pts)</option>
          </select>
        </label>
        <label className="block text-xs font-bold text-[#344054]">
          Abdominal Waist Circumference
          <select value={waistPts} onChange={(e) => setWaistPts(Number(e.target.value) as 0 | 10 | 20)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
            <option value={0}>&lt;80 cm (F) / &lt;90 cm (M) (0 pts)</option>
            <option value={10}>80–89 cm (F) / 90–99 cm (M) (10 pts)</option>
            <option value={20}>≥90 cm (F) / ≥100 cm (M) (20 pts)</option>
          </select>
        </label>
        <label className="block text-xs font-bold text-[#344054]">
          Physical Activity
          <select value={activityPts} onChange={(e) => setActivityPts(Number(e.target.value) as 0 | 20 | 30)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
            <option value={0}>Regular vigorous exercise + strenuous work (0 pts)</option>
            <option value={20}>Regular exercise OR strenuous work (20 pts)</option>
            <option value={30}>No regular exercise &amp; sedentary work (30 pts)</option>
          </select>
        </label>
        <label className="block text-xs font-bold text-[#344054]">
          Family History of Diabetes
          <select value={famPts} onChange={(e) => setFamPts(Number(e.target.value) as 0 | 10 | 20)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
            <option value={0}>Neither parent has diabetes (0 pts)</option>
            <option value={10}>One parent has diabetes (10 pts)</option>
            <option value={20}>Both parents have diabetes (20 pts)</option>
          </select>
        </label>
        <button type="submit" className="h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">Calculate IDRS Score</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#ECFDF5]/60 p-6 lg:col-span-5">
        {!result ? (
          <p className="text-sm text-[#667085]">Answer all 4 validated Indian Diabetes Risk Score (IDRS) questions to view your screening category.</p>
        ) : (
          <div className={`rounded-xl border p-4 ${TONE_BOX[result.tone]}`}>
            <p className="text-xs font-bold uppercase tracking-wider">IDRS Screening Score</p>
            <p className="mt-1 font-heading text-4xl font-extrabold">{result.score} / 100</p>
            <p className="mt-1 text-sm font-bold">{result.category}</p>
            <p className="mt-2 text-xs leading-relaxed">{result.guidance}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function VitaminDPanel() {
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<ReturnType<typeof assessVitaminDRiskFactors> | null>(null);
  const toggle = (item: string) =>
    setSelected((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(assessVitaminDRiskFactors(selected));
        }}
        className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7"
      >
        <p className="text-xs font-bold text-[#344054]">Select any factors that apply to you:</p>
        {VITAMIN_D_FACTORS.map((factor) => (
          <label key={factor} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#F2F4F7] p-3 text-xs text-[#344054] hover:bg-[#FFF7ED]">
            <input type="checkbox" checked={selected.includes(factor)} onChange={() => toggle(factor)} className="mt-0.5" />
            <span>{factor}</span>
          </label>
        ))}
        <button type="submit" className="mt-2 h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">Review Risk Factors</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFF7ED]/60 p-6 lg:col-span-5">
        {!result ? (
          <p className="text-sm text-[#667085]">This educational checklist highlights lifestyle factors linked to lower Vitamin D. It does not predict blood levels or prescribe supplements.</p>
        ) : (
          <div className={`rounded-xl border p-4 ${TONE_BOX[result.tone]}`}>
            <p className="text-xs font-bold uppercase tracking-wider">Risk Factors Selected</p>
            <p className="mt-1 font-heading text-3xl font-extrabold">{result.count} of {VITAMIN_D_FACTORS.length}</p>
            <p className="mt-2 text-xs leading-relaxed">{result.summary}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function FeverPanel() {
  const [ageGroup, setAgeGroup] = useState<'infant_u3m' | 'child' | 'adult' | 'senior'>('adult');
  const [tempValue, setTempValue] = useState('98.6');
  const [unit, setUnit] = useState<'C' | 'F'>('F');
  const [durationDays, setDurationDays] = useState('1');
  const [redFlags, setRedFlags] = useState<string[]>([]);
  const [result, setResult] = useState<ReturnType<typeof assessFeverSymptoms> | null>(null);

  const toggleFlag = (f: string) =>
    setRedFlags((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(
            assessFeverSymptoms({
              ageGroup,
              tempValue: Number(tempValue),
              unit,
              durationDays: Number(durationDays),
              redFlags,
            }),
          );
        }}
        className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-bold text-[#344054]">
            Age Group
            <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as 'infant_u3m' | 'child' | 'adult' | 'senior')} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
              <option value="infant_u3m">Infant (&lt;3 months)</option>
              <option value="child">Child</option>
              <option value="adult">Adult</option>
              <option value="senior">Senior (65+)</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Temperature ({unit === 'F' ? '°F' : '°C'})
            <input type="number" step="0.1" required value={tempValue} onChange={(e) => setTempValue(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
          </label>
          <label className="block text-xs font-bold text-[#344054]">
            Unit
            <select value={unit} onChange={(e) => setUnit(e.target.value as 'C' | 'F')} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
              <option value="F">°F (Fahrenheit)</option>
              <option value="C">°C (Celsius)</option>
            </select>
          </label>
        </div>
        <label className="block text-xs font-bold text-[#344054]">
          Fever Duration (days)
          <input type="number" min={0} max={60} required value={durationDays} onChange={(e) => setDurationDays(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
        </label>
        <div>
          <p className="text-xs font-bold text-[#BE185D]">Check any urgent warning signs present:</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {FEVER_RED_FLAGS.map((flag) => (
              <label key={flag} className="flex items-start gap-2 rounded-xl border border-[#FBCFE8] bg-[#FDF2F8]/60 p-2.5 text-[11.5px] text-[#344054]">
                <input type="checkbox" checked={redFlags.includes(flag)} onChange={() => toggleFlag(flag)} className="mt-0.5" />
                <span>{flag}</span>
              </label>
            ))}
          </div>
        </div>
        <button type="submit" className="h-11 rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]">Assess Fever Guidance</button>
      </form>
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#FDF2F8]/50 p-6 lg:col-span-5">
        {!result ? (
          <p className="text-sm text-[#667085]">Always screen for urgent warning signs first. If any warning sign is present, seek immediate medical care.</p>
        ) : (
          <div className={`space-y-2 rounded-xl border p-4 ${TONE_BOX[result.tone]}`}>
            <p className="text-xs font-bold uppercase tracking-wider">{result.tempC}°C / {result.tempF}°F</p>
            <p className="font-heading text-lg font-extrabold">{result.headline}</p>
            {result.reasons.length > 0 ? (
              <ul className="space-y-1 text-xs">
                {result.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{r}</span></li>
                ))}
              </ul>
            ) : null}
            <p className="text-xs leading-relaxed">{result.guidance}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export const HealthCalculatorDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const calc = HEALTH_CALCULATORS.find((c) => c.slug === slug);
  const { data: allTests = [] } = useTests();

  useEffect(() => {
    if (calc) {
      document.title = `${calc.title} | Pathline Diagnostics`;
    }
  }, [calc]);

  const relatedTests = useMemo(() => {
    if (!calc || allTests.length === 0) return [];
    const kws = calc.relatedTestKeywords.map((k) => k.toLowerCase());
    return allTests
      .filter((t) => kws.some((k) => t.name.toLowerCase().includes(k) || (t.code || '').toLowerCase().includes(k)))
      .slice(0, 3);
  }, [calc, allTests]);

  if (!calc) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-[#101828]">Calculator Not Found</h1>
          <Link to="/health-calculators" className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC700] px-5 text-sm font-bold text-[#101828]">
            <ArrowLeft className="h-4 w-4" /> All Health Calculators
          </Link>
        </div>
      </MainLayout>
    );
  }

  const Icon = ICONS[calc.slug];

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#667085]">
          <Link to="/" className="hover:text-[#101828]">Home</Link>
          <span className="mx-2">/</span>
          <Link to="/health-calculators" className="hover:text-[#101828]">Health Calculators</Link>
          <span className="mx-2">/</span>
          <span className="text-[#101828]">{calc.shortTitle}</span>
        </nav>

        <header className={`rounded-3xl border bg-gradient-to-br p-6 sm:p-8 ${calc.cardBg} ${calc.borderColor}`}>
          <div className="flex flex-wrap items-center gap-4">
            <span className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ${calc.iconColor}`}>
              <Icon className="h-7 w-7" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
                {calc.title}
              </h1>
              <p className="mt-1 text-sm text-[#475467]">{calc.description}</p>
            </div>
          </div>
        </header>

        {/* Interactive Tool */}
        {calc.slug === 'bmi' && <BmiPanel />}
        {calc.slug === 'heart-age' && <HeartAgePanel />}
        {calc.slug === 'lab-test-range' && <LabRangePanel />}
        {calc.slug === 'pollution-impact' && <PollutionPanel />}
        {calc.slug === 'prediabetes-risk' && <PrediabetesPanel />}
        {calc.slug === 'vitamin-d' && <VitaminDPanel />}
        {calc.slug === 'fever-symptoms' && <FeverPanel />}

        {/* Related Tests from Live Catalog */}
        {relatedTests.length > 0 ? (
          <section>
            <h2 className="font-heading text-xl font-extrabold text-[#101828]">
              Related Diagnostic Tests on Pathline
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              Consult a qualified doctor to determine which tests are appropriate for you.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {relatedTests.map((t) => (
                <Link
                  key={t.id}
                  to={`/tests/${t.slug}`}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-4 hover:border-[#FFC700]"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[#101828]">{t.name}</h3>
                    <p className="mt-1 text-xs text-[#667085]">{t.labName || 'Pathline Partner Lab'}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-[#101828]">{formatInr(t.pricePaise)}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#A16207]">
                      View <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* Methodology, Limitations & References */}
        <section className="grid gap-5 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:grid-cols-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#101828]">Methodology &amp; Limitations</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#475467]">{calc.methodology}</p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#475467]">
              {calc.limitations.map((lim) => (
                <li key={lim} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#101828]">Clinical References &amp; FAQs</h2>
            <ul className="mt-2 space-y-1.5 text-xs text-[#475467]">
              {calc.references.map((ref) => (
                <li key={ref.label}>
                  <strong className="text-[#101828]">{ref.label}:</strong> {ref.detail}
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2">
              {calc.faqs.map((faq) => (
                <div key={faq.q} className="rounded-xl border border-[#E4E7EC] bg-white p-3">
                  <p className="text-xs font-bold text-[#101828]">{faq.q}</p>
                  <p className="mt-1 text-xs text-[#475467]">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Disclaimer */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFCF2] p-4 text-xs text-[#475467]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
          <p>{MEDICAL_DISCLAIMER}</p>
        </div>

        {/* Related Calculators */}
        <section>
          <h2 className="font-heading text-lg font-extrabold text-[#101828]">Explore Other Calculators</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {HEALTH_CALCULATORS.filter((c) => c.slug !== calc.slug).map((c) => (
              <Link
                key={c.slug}
                to={`/health-calculators/${c.slug}`}
                className="rounded-full border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#344054] hover:border-[#FFC700] hover:bg-[#FFF9E5]"
              >
                {c.shortTitle}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </MainLayout>
  );
};
