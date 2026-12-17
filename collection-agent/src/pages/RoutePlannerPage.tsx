import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  Clock,
  MapPin,
  Navigation,
  PackageCheck,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FlaskConical,
} from 'lucide-react';
import { toast } from 'sonner';
import { agentApi, type AgentAssignment } from '../services/agentApi';
import { useAgentLocation } from '../hooks/useAgentLocation';

// Fix default marker icons for Leaflet in Vite
const defaultIcon = L.divIcon({
  className: 'pathline-marker',
  html: '<div style="background:#FFC700;width:16px;height:16px;border-radius:50%;border:2px solid #101828;"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});
const labIcon = L.divIcon({
  className: 'pathline-lab-marker',
  html: '<div style="background:#2563EB;width:18px;height:18px;border-radius:4px;border:2px solid #101828;display:flex;align-items:center;justify-content:center;color:white;font-size:10px;font-weight:bold;">L</div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
const customerIcon = L.divIcon({
  className: 'pathline-customer-marker',
  html: '<div style="background:#079669;width:18px;height:18px;border-radius:4px;border:2px solid #101828;display:flex;align-items:center;justify-content:center;color:white;font-size:10px;font-weight:bold;">P</div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function FitBounds({ points }: { points: Array<[number, number]> }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [map, points]);
  return null;
}

interface RoutePlannerPageProps {
  assignment: AgentAssignment;
  onRefresh: () => void;
}

type Phase =
  | 'TO_CUSTOMER'
  | 'ARRIVED_CUSTOMER'
  | 'VERIFY_PIN'
  | 'COLLECT'
  | 'TO_LAB'
  | 'ARRIVED_LAB'
  | 'HANDOVER'
  | 'COMPLETE';

function phaseForStatus(status: string): Phase {
  switch (status) {
    case 'AGENT_ASSIGNED':
      return 'TO_CUSTOMER';
    case 'AGENT_EN_ROUTE':
      return 'TO_CUSTOMER';
    case 'AGENT_ARRIVED':
      return 'ARRIVED_CUSTOMER';
    case 'PATIENT_VERIFIED':
      return 'COLLECT';
    case 'SAMPLE_COLLECTED':
      return 'TO_LAB';
    case 'SAMPLE_IN_TRANSIT':
      return 'TO_LAB';
    case 'SAMPLE_RECEIVED':
      return 'COMPLETE';
    case 'SAMPLE_ACCEPTED':
      return 'COMPLETE';
    default:
      return 'TO_CUSTOMER';
  }
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export const RoutePlannerPage: React.FC<RoutePlannerPageProps> = ({ assignment, onRefresh }) => {
  const { location } = useAgentLocation();
  const [phase, setPhase] = useState<Phase>(() => phaseForStatus(assignment.status));
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [route, setRoute] = useState<{
    distanceMeters: number;
    durationSeconds: number;
    polyline: Array<[number, number]>;
  } | null>(null);
  const [collectForm, setCollectForm] = useState({
    containerType: '',
    fastingConfirmed: false,
    quantityMl: 5,
    notes: '',
  });

  const customerCoords = useMemo<[number, number] | null>(() => {
    const c = (assignment as { collectionLocation?: { coordinates?: [number, number] } }).collectionLocation;
    if (c?.coordinates) return [c.coordinates[1], c.coordinates[0]];
    return null;
  }, [assignment]);

  const agentCoords = useMemo<[number, number] | null>(() => {
    if (location.lat !== null && location.lng !== null) return [location.lat, location.lng];
    return null;
  }, [location]);

  // Load route when phase requires navigation
  useEffect(() => {
    let active = true;
    if ((phase === 'TO_CUSTOMER' || phase === 'TO_LAB') && agentCoords && customerCoords) {
      agentApi
        .getRoute(
          { lat: agentCoords[0], lng: agentCoords[1] },
          { lat: customerCoords[0], lng: customerCoords[1] },
        )
        .then((r) => {
          if (active) setRoute(r);
        })
        .catch(() => {
          if (active) setRoute(null);
        });
    }
    return () => {
      active = false;
    };
  }, [phase, agentCoords, customerCoords]);

  const transition = async (nextStatus: string, extra?: Record<string, unknown>) => {
    setLoading(true);
    try {
      await agentApi.updateStatus(assignment._id, nextStatus, undefined, undefined);
      toast.success('Status updated');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPin = async () => {
    if (pin.length !== 4) {
      toast.error('Please enter the 4-digit verification PIN');
      return;
    }
    setLoading(true);
    try {
      await agentApi.verifyPin(assignment._id, pin);
      toast.success('Patient verified successfully');
      setPhase('COLLECT');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PIN verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCollect = async () => {
    if (!collectForm.containerType) {
      toast.error('Please specify the container type');
      return;
    }
    setLoading(true);
    try {
      await agentApi.collectSample(assignment._id, collectForm);
      toast.success('Sample collected');
      setPhase('TO_LAB');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record collection');
    } finally {
      setLoading(false);
    }
  };

  const mapPoints: Array<[number, number]> = [];
  if (agentCoords) mapPoints.push(agentCoords);
  if (customerCoords) mapPoints.push(customerCoords);

  const steps = [
    { key: 'TO_CUSTOMER', label: 'Route to Patient', icon: Navigation },
    { key: 'ARRIVED_CUSTOMER', label: 'Arrived at Patient', icon: MapPin },
    { key: 'VERIFY_PIN', label: 'Verify Patient PIN', icon: ShieldCheck },
    { key: 'COLLECT', label: 'Collect Sample', icon: PackageCheck },
    { key: 'TO_LAB', label: 'Route to Laboratory', icon: FlaskConical },
    { key: 'ARRIVED_LAB', label: 'Arrived at Lab', icon: MapPin },
    { key: 'HANDOVER', label: 'Lab Handover', icon: CheckCircle2 },
  ];
  const phaseOrder: Phase[] = [
    'TO_CUSTOMER',
    'ARRIVED_CUSTOMER',
    'VERIFY_PIN',
    'COLLECT',
    'TO_LAB',
    'ARRIVED_LAB',
    'HANDOVER',
    'COMPLETE',
  ];
  const currentPhaseIndex = phaseOrder.indexOf(phase);

  return (
    <div className="space-y-5">
      {/* Assignment header */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#667085]">#{assignment.bookingNumber}</p>
            <h2 className="mt-1 text-lg font-bold text-[#101828]">{assignment.patientName}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
              <MapPin className="h-3.5 w-3.5" />
              {assignment.addressSummary}
            </p>
          </div>
          <span className="rounded-full bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#101828] ring-1 ring-[#FFC700]">
            {assignment.status.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#667085]">
          <span>📅 {assignment.appointmentDate} • {assignment.appointmentSlot}</span>
          <span>🧪 {assignment.testsSummary?.join(', ')}</span>
          <span>🏥 {assignment.laboratoryName}</span>
        </div>
      </div>

      {/* Phase stepper */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-wrap gap-2">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isComplete = currentPhaseIndex > idx;
            const isActive = currentPhaseIndex === idx;
            return (
              <div
                key={step.key}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                  isComplete
                    ? 'bg-emerald-50 text-[#079669]'
                    : isActive
                      ? 'bg-[#FFF5CC] text-[#101828] ring-1 ring-[#FFC700]'
                      : 'bg-[#F8F9FB] text-[#98A2B3]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {step.label}
                {isComplete && <CheckCircle2 className="h-3.5 w-3.5" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Map */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-2">
        <div className="h-[360px] w-full overflow-hidden rounded-xl">
          {mapPoints.length > 0 ? (
            <MapContainer
              center={mapPoints[0]}
              zoom={14}
              scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {agentCoords && (
                <Marker position={agentCoords} icon={defaultIcon}>
                  <Popup>Your current location</Popup>
                </Marker>
              )}
              {customerCoords && (
                <Marker
                  position={customerCoords}
                  icon={phase === 'TO_LAB' || phase === 'ARRIVED_LAB' || phase === 'HANDOVER' ? labIcon : customerIcon}
                >
                  <Popup>
                    {phase === 'TO_LAB' || phase === 'ARRIVED_LAB' || phase === 'HANDOVER'
                      ? assignment.laboratoryName
                      : assignment.patientName}
                  </Popup>
                </Marker>
              )}
              {route?.polyline && (
                <Polyline
                  positions={route.polyline.map(([lng, lat]) => [lat, lng])}
                  color="#2563EB"
                  weight={5}
                />
              )}
              <FitBounds points={mapPoints} />
            </MapContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#667085]">
              Waiting for location data...
            </div>
          )}
        </div>
        {route && (
          <div className="mt-2 flex items-center justify-between px-3 py-2 text-xs text-[#475467]">
            <span className="flex items-center gap-1">
              <Navigation className="h-3.5 w-3.5" />
              {(route.distanceMeters / 1000).toFixed(2)} km
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              ~{formatDuration(route.durationSeconds)}
            </span>
          </div>
        )}
      </div>

      {/* Phase action panel */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        {phase === 'TO_CUSTOMER' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4">
              <Navigation className="mt-0.5 h-5 w-5 text-[#2563EB]" />
              <div>
                <p className="text-sm font-bold text-[#101828]">Navigate to the patient</p>
                <p className="text-xs text-[#475467]">
                  Use the map or open Google Maps for turn-by-turn directions. Tap "I've Arrived" once you reach the location.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => transition('AGENT_EN_ROUTE')}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFC700] px-5 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                Start Navigation
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('ARRIVED_CUSTOMER');
                  void transition('AGENT_ARRIVED');
                }}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#101828] hover:bg-[#F8F9FB] disabled:opacity-60"
              >
                <MapPin className="h-4 w-4" />
                I've Arrived
              </button>
              {customerCoords && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${customerCoords[0]},${customerCoords[1]}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#101828] hover:bg-[#F8F9FB]"
                >
                  Open in Maps <ArrowRight className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        )}

        {phase === 'ARRIVED_CUSTOMER' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4">
              <MapPin className="mt-0.5 h-5 w-5 text-[#079669]" />
              <div>
                <p className="text-sm font-bold text-[#101828]">You have arrived</p>
                <p className="text-xs text-[#475467]">
                  Confirm your arrival, then verify the patient using their 4-digit Collection PIN.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPhase('VERIFY_PIN')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFC700] px-5 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900]"
            >
              <ShieldCheck className="h-4 w-4" />
              Verify Patient PIN
            </button>
          </div>
        )}

        {phase === 'VERIFY_PIN' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm font-bold text-[#101828]">Enter Patient Collection PIN</p>
              <p className="text-xs text-[#475467]">
                Ask the patient to share their 4-digit Collection PIN from their PATHLINE profile.
              </p>
            </div>
            <div className="flex gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="0000"
                className="w-32 rounded-xl border border-[#E5E7EB] px-4 py-2.5 text-center text-2xl font-bold tracking-widest focus:border-[#FFC700] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleVerifyPin}
                disabled={loading || pin.length !== 4}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFC700] px-5 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                Verify
              </button>
            </div>
          </div>
        )}

        {phase === 'COLLECT' && (
          <div className="space-y-4">
            <p className="text-sm font-bold text-[#101828]">Record Sample Collection</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#475467]">
                Container Type
                <input
                  type="text"
                  value={collectForm.containerType}
                  onChange={(e) => setCollectForm({ ...collectForm, containerType: e.target.value })}
                  placeholder="e.g. EDTA tube, Urine cup"
                  className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm focus:border-[#FFC700] focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-[#475467]">
                Quantity (ml)
                <input
                  type="number"
                  min={0}
                  value={collectForm.quantityMl}
                  onChange={(e) => setCollectForm({ ...collectForm, quantityMl: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm focus:border-[#FFC700] focus:outline-none"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#475467]">
              <input
                type="checkbox"
                checked={collectForm.fastingConfirmed}
                onChange={(e) => setCollectForm({ ...collectForm, fastingConfirmed: e.target.checked })}
                className="h-4 w-4 rounded"
              />
              Fasting confirmed by patient
            </label>
            <label className="block text-xs font-semibold text-[#475467]">
              Notes (optional)
              <textarea
                value={collectForm.notes}
                onChange={(e) => setCollectForm({ ...collectForm, notes: e.target.value })}
                rows={2}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm focus:border-[#FFC700] focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={handleCollect}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFC700] px-5 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
              Mark Sample as Collected
            </button>
          </div>
        )}

        {phase === 'TO_LAB' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4">
              <FlaskConical className="mt-0.5 h-5 w-5 text-[#2563EB]" />
              <div>
                <p className="text-sm font-bold text-[#101828]">Transport to {assignment.laboratoryName}</p>
                <p className="text-xs text-[#475467]">
                  Deliver the collected sample to the assigned laboratory. Maintain cold chain if required.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => transition('SAMPLE_IN_TRANSIT')}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFC700] px-5 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                Mark In Transit
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('ARRIVED_LAB');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#101828] hover:bg-[#F8F9FB]"
              >
                <MapPin className="h-4 w-4" />
                I've Arrived at Lab
              </button>
            </div>
          </div>
        )}

        {phase === 'ARRIVED_LAB' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#079669]" />
              <div>
                <p className="text-sm font-bold text-[#101828]">Handover to laboratory</p>
                <p className="text-xs text-[#475467]">
                  Hand the sample to the lab staff. The laboratory will confirm receipt and acceptance.
                  You cannot mark the sample as received — only the lab can.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 text-[#D97706]" />
              <p className="text-xs text-[#475467]">
                Once the lab receives the sample, your assignment will be marked complete and your earning will be credited.
              </p>
            </div>
          </div>
        )}

        {(phase === 'HANDOVER' || phase === 'COMPLETE') && (
          <div className="rounded-xl bg-emerald-50 p-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#079669]" />
            <p className="mt-2 text-sm font-bold text-[#101828]">Assignment complete</p>
            <p className="text-xs text-[#475467]">
              Awaiting laboratory confirmation. Your earning will be credited once the lab accepts the sample.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
