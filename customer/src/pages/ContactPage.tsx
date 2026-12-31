import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Navigation,
  Headset,
  Building2,
  FlaskConical,
  Briefcase,
  UserCheck,
  CheckCircle2,
  Phone,
  Mail,
  ShieldAlert,
  Search,
  Map as MapIcon,
  List,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { useLocationStore } from '../stores/locationStore';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE =
  import.meta.env.DEV
    ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
    : (configuredApiBaseUrl || 'https://pathlinebackend.vercel.app/api/v1');

interface PublicLocation {
  _id: string;
  name: string;
  slug: string;
  locationType: 'REGISTERED_OFFICE' | 'CORPORATE_OFFICE' | 'FRANCHISE_LAB' | 'PARTNER_LAB';
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  directionsUrl: string;
  bookable?: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  REGISTERED_OFFICE: 'Registered Office',
  CORPORATE_OFFICE: 'Corporate Office',
  FRANCHISE_LAB: 'Pathline Franchise Laboratory',
  PARTNER_LAB: 'Independent Partner Laboratory',
};

const ENQUIRY_CATEGORIES = [
  { id: 'Booking Assistance', title: 'Customer & Patient Support', desc: 'Bookings, sample collection, payments & reports', icon: Headset },
  { id: 'Laboratory Collaboration', title: 'Laboratory Collaboration', desc: 'Collaborate as an independent diagnostic lab', icon: FlaskConical },
  { id: 'Franchise Opportunity', title: 'Franchise Opportunities', desc: 'Establish or operate a Pathline franchise lab', icon: Building2 },
  { id: 'Collection Partner', title: 'Collection Partner Support', desc: 'For qualified phlebotomists & couriers', icon: UserCheck },
  { id: 'Corporate Partnership', title: 'Corporate & Business', desc: 'Institutional & corporate health programmes', icon: Briefcase },
  { id: 'Grievance', title: 'Grievance Assistance', desc: 'Escalate unresolved concerns formally', icon: ShieldAlert },
];

const FAQS = [
  {
    q: 'Can I visit the registered or corporate office for diagnostic tests?',
    a: 'No. Registered and corporate offices are administrative locations only. Please select a Pathline Franchise Laboratory or Partner Laboratory to book diagnostic tests.',
  },
  {
    q: 'How can I find a Pathline laboratory near me?',
    a: 'Use the "Find Pathline Near You" section above to search by city, PIN code, locality, or laboratory name.',
  },
  {
    q: 'How can I raise a formal grievance?',
    a: 'Select Grievance Assistance above or email GREVIENCE@PATHLINE.IN with your booking reference.',
  },
];

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  haldwani: { lat: 29.2183, lng: 79.513 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  delhi: { lat: 28.6139, lng: 77.209 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
};

export const ContactPage: React.FC = () => {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const [locations, setLocations] = useState<PublicLocation[]>([]);
  const [supportContact, setSupportContact] = useState<{
    phone: string;
    whatsapp: string;
    supportEmail: string;
    csEmail: string;
    grievanceEmail: string;
    regionName?: string;
    scope?: string;
  }>({
    phone: '+91-8755245919',
    whatsapp: '918755245919',
    supportEmail: 'support@pathline.in',
    csEmail: 'CS@PATHLINE.IN',
    grievanceEmail: 'GREVIENCE@PATHLINE.IN',
  });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [selectedLoc, setSelectedLoc] = useState<PublicLocation | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [enquiryType, setEnquiryType] = useState('General Enquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Contact Us & Find Locations | Pathline Diagnostics';
    fetch(`${API_BASE}/website/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const officeOnly = res.data
            .filter(
              (loc: PublicLocation) =>
                loc.locationType === 'REGISTERED_OFFICE' ||
                loc.locationType === 'CORPORATE_OFFICE',
            )
            .map((loc: PublicLocation) =>
              loc.locationType === 'REGISTERED_OFFICE'
                ? {
                    ...loc,
                    addressLine1:
                      'RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.',
                    directionsUrl:
                      'https://www.google.com/maps/search/?api=1&query=RU-1459%2F2+Doon+Tent+House+Near+Dr+Sushila+Tiwari+Hospital+Rampur+Road+Haldwani+Nainital+Uttarakhand',
                  }
                : loc,
            );
          setLocations(officeOnly);
          if (officeOnly.length > 0) setSelectedLoc(officeOnly[0]);
        }
      })
      .catch(() => null);
  }, []);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((loc) => {
      if (typeFilter !== 'ALL' && loc.locationType !== typeFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.city.toLowerCase().includes(q) ||
        loc.state.toLowerCase().includes(q) ||
        loc.postalCode.includes(q) ||
        loc.addressLine1.toLowerCase().includes(q)
      );
    });
  }, [locations, search, typeFilter]);

  const offices = useMemo(
    () => locations.filter((l) => l.locationType === 'REGISTERED_OFFICE' || l.locationType === 'CORPORATE_OFFICE'),
    [locations],
  );

  const activeCoords = useMemo(() => {
    const cityKey = (selectedLoc?.city ?? 'haldwani').toLowerCase();
    return CITY_COORDS[cityKey] ?? { lat: 28.6139, lng: 77.209 };
  }, [selectedLoc]);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (selectedLocation?.cityName) qs.set('city', selectedLocation.cityName);
    if (selectedLocation?.state) qs.set('state', selectedLocation.state);
    fetch(`${API_BASE}/website/support-contact${qs.toString() ? `?${qs.toString()}` : ''}`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.data?.phone) {
          setSupportContact(res.data);
        }
      })
      .catch(() => null);
  }, [selectedLocation?.cityName, selectedLocation?.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      toast.error('Please accept the privacy notice to submit your enquiry.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch(`${API_BASE}/website/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          mobile,
          city: city.trim() || selectedLocation?.cityName || '',
          state: selectedLocation?.state || '',
          enquiryType,
          subject,
          message,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.message || 'Submission failed');
      setSubmittedRef(json.data.referenceNumber);
      toast.success(`Enquiry submitted (${json.data.referenceNumber})`);
      setFullName('');
      setEmail('');
      setMobile('');
      setCity('');
      setSubject('');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit enquiry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      {/* Hero */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#A16207]">WE ARE HERE TO HELP</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-[#101828] sm:text-4xl">
            Connecting You to Better Healthcare.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#667085] sm:text-base">
            Have a question about your diagnostic tests, need assistance with your booking or want to explore
            partnership opportunities? Connect with Pathline Diagnostics and find the right support, wherever you are.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#contact-form"
              className="inline-flex h-11 items-center rounded-xl bg-[#FDEC00] px-5 text-sm font-bold text-[#101828] hover:bg-[#FDEC00]"
            >
              Contact Our Team
            </a>
            <a
              href="#locations"
              className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-sm font-semibold text-[#101828] hover:bg-[#F8FAFC]"
            >
              Find Our Locations
            </a>
          </div>
        </div>
      </section>

      {/* Quick Contact Cards */}
      <section className="bg-white py-8">
        <div className="mx-auto grid max-w-[1320px] gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-10">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <Phone className="h-5 w-5 text-[#A16207]" />
            <h2 className="mt-3 text-base font-bold text-[#101828]">Customer Support</h2>
            <p className="mt-1 text-xs text-[#667085]">Need help with bookings, tests, payments or sample collection?</p>
            <a
              href={`tel:${supportContact.phone.replace(/[^\d+]/g, '')}`}
              className="mt-3 inline-block text-xs font-bold text-[#A16207] hover:underline"
            >
              {supportContact.phone} →
            </a>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <Mail className="h-5 w-5 text-[#A16207]" />
            <h2 className="mt-3 text-base font-bold text-[#101828]">Email Assistance</h2>
            <p className="mt-1 text-xs text-[#667085]">Send us your questions and our team will review your enquiry.</p>
            <div className="mt-3 flex flex-col gap-1">
              <a
                href={`mailto:${supportContact.supportEmail}`}
                className="inline-block text-xs font-bold text-[#A16207] hover:underline"
              >
                {supportContact.supportEmail} →
              </a>
              {supportContact.csEmail &&
              supportContact.csEmail.toLowerCase() !== supportContact.supportEmail.toLowerCase() ? (
                <a
                  href={`mailto:${supportContact.csEmail}`}
                  className="inline-block text-xs font-bold text-[#A16207] hover:underline"
                >
                  {supportContact.csEmail} →
                </a>
              ) : null}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <ShieldAlert className="h-5 w-5 text-[#A16207]" />
            <h2 className="mt-3 text-base font-bold text-[#101828]">Grievance Support</h2>
            <p className="mt-1 text-xs text-[#667085]">For unresolved concerns or formal complaints.</p>
            <a
              href={`mailto:${supportContact.grievanceEmail}`}
              className="mt-3 inline-block text-xs font-bold text-[#A16207] hover:underline"
            >
              {supportContact.grievanceEmail} →
            </a>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <MapPin className="h-5 w-5 text-[#A16207]" />
            <h2 className="mt-3 text-base font-bold text-[#101828]">Find a Location</h2>
            <p className="mt-1 text-xs text-[#667085]">Discover Pathline offices and laboratories near you.</p>
            <a href="#locations" className="mt-3 inline-block text-xs font-bold text-[#A16207] hover:underline">
              Explore Locations →
            </a>
          </div>
        </div>
      </section>

      {/* Interactive Location Finder */}
      <section id="locations" className="bg-white py-10">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-[#101828]">Find Pathline Near You.</h2>
              <p className="mt-1 text-sm text-[#667085]">
                Explore our offices, diagnostic laboratories and healthcare network across different cities.
              </p>
            </div>
            <div className="flex gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                  mobileView === 'list' ? 'bg-[#FDEC00] text-[#101828]' : 'border border-[#E4E7EC] bg-white text-[#667085]'
                }`}
              >
                <List className="h-4 w-4" />
                List View
              </button>
              <button
                type="button"
                onClick={() => setMobileView('map')}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                  mobileView === 'map' ? 'bg-[#FDEC00] text-[#101828]' : 'border border-[#E4E7EC] bg-white text-[#667085]'
                }`}
              >
                <MapIcon className="h-4 w-4" />
                Map View
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by city, PIN code, locality or laboratory name"
                className="h-11 w-full rounded-xl border border-[#E4E7EC] bg-white pl-10 pr-3.5 text-sm outline-none focus:border-[#FDEC00]"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm outline-none focus:border-[#FDEC00]"
            >
              <option value="ALL">All Offices</option>
              <option value="REGISTERED_OFFICE">Registered Office</option>
              <option value="CORPORATE_OFFICE">Corporate Office</option>
            </select>
          </div>
          <p className="mt-2 text-xs font-medium text-[#667085]">
            Showing {filteredLocations.length} location{filteredLocations.length === 1 ? '' : 's'}
          </p>

          {/* 38% List / 62% Map on Desktop */}
          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div
              className={`max-h-[520px] space-y-3 overflow-y-auto pr-1 lg:col-span-5 ${
                mobileView === 'map' ? 'hidden lg:block' : 'block'
              }`}
            >
              {filteredLocations.map((loc) => {
                const active = selectedLoc?._id === loc._id;
                return (
                  <div
                    key={loc._id}
                    onClick={() => setSelectedLoc(loc)}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      active ? 'border-[#FDEC00] bg-[#FFFBEB]' : 'border-[#E4E7EC] bg-white hover:border-[#FDEC00]'
                    }`}
                  >
                    <span className="inline-block rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[10px] font-bold text-[#A16207]">
                      {TYPE_LABELS[loc.locationType] ?? loc.locationType}
                    </span>
                    <h3 className="mt-2 text-sm font-bold text-[#101828]">{loc.name}</h3>
                    <p className="mt-1 text-xs text-[#667085]">
                      {loc.addressLine1}, {loc.city}, {loc.state} {loc.postalCode ? `– ${loc.postalCode}` : ''}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a
                        href={loc.directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#FDEC00] px-3 text-xs font-bold text-[#101828]"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Get Directions
                      </a>
                      {loc.bookable && (
                        <Link
                          to={`/labs/${loc.slug}`}
                          className="inline-flex h-9 items-center rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828]"
                        >
                          Book a Test
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className={`overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] lg:col-span-7 ${
                mobileView === 'list' ? 'hidden lg:block' : 'block'
              }`}
            >
              <iframe
                title={selectedLoc?.name ?? 'Pathline Locations Map'}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${activeCoords.lng - 0.04},${
                  activeCoords.lat - 0.04
                },${activeCoords.lng + 0.04},${activeCoords.lat + 0.04}&layer=mapnik&marker=${activeCoords.lat},${
                  activeCoords.lng
                }`}
                className="h-[420px] w-full border-0 lg:h-[520px]"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Our Offices */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">Our Offices. Always Connected.</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {offices.map((loc) => (
              <div key={loc._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
                <span className="inline-block rounded-full bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold text-[#A16207]">
                  {TYPE_LABELS[loc.locationType] ?? loc.locationType}
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#101828]">{loc.name}</h3>
                <p className="mt-2 flex items-start gap-2 text-sm text-[#667085]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
                  <span>
                    {loc.addressLine1}, {loc.city}, {loc.state} – {loc.postalCode}, {loc.country}.
                  </span>
                </p>
                <div className="mt-4">
                  <a
                    href={loc.directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FDEC00] px-4 text-xs font-bold text-[#101828]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Get Directions
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Department Support */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">The Right Support for Every Need.</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ENQUIRY_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setEnquiryType(cat.id);
                    document.getElementById('contact-form')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-left transition hover:border-[#FDEC00] hover:bg-[#FFFBEB]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#101828]">{cat.title}</h3>
                  <p className="mt-1 text-xs text-[#667085]">{cat.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Form */}
      <section id="contact-form" className="bg-white py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-[#101828]">Let&apos;s Start a Conversation.</h2>
            <p className="mt-1 text-sm text-[#667085]">
              Tell us how we can help. Share your enquiry and our team will direct it to the appropriate department.
            </p>

            {submittedRef ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#059669]" />
                <p className="mt-2 text-base font-bold text-[#101828]">Enquiry Received</p>
                <p className="mt-1 text-xs text-[#344054]">
                  Reference Number: <strong>{submittedRef}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="mt-4 rounded-xl bg-[#FDEC00] px-4 py-2 text-xs font-bold text-[#101828]"
                >
                  Send Another Enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                />
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Mobile Number *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                />
                <select
                  value={enquiryType}
                  onChange={(e) => setEnquiryType(e.target.value)}
                  className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                >
                  <option>General Enquiry</option>
                  <option>Booking Assistance</option>
                  <option>Sample Collection</option>
                  <option>Diagnostic Reports</option>
                  <option>Payment &amp; Refund</option>
                  <option>Laboratory Collaboration</option>
                  <option>Franchise Opportunity</option>
                  <option>Collection Partner</option>
                  <option>Corporate Partnership</option>
                  <option>Careers</option>
                  <option>Grievance</option>
                  <option>Other</option>
                </select>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FDEC00]"
                />
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (please do not include sensitive medical reports or passwords) *"
                  className="rounded-xl border border-[#E4E7EC] p-3.5 text-sm outline-none focus:border-[#FDEC00] sm:col-span-2"
                />
                <label className="flex items-start gap-2 text-xs text-[#667085] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#FDEC00]"
                  />
                  <span>I consent to Pathline Diagnostics processing this enquiry to respond to my request.</span>
                </label>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full rounded-xl bg-[#FDEC00] px-6 text-sm font-bold text-[#101828] hover:bg-[#FDEC00] sm:w-auto"
                  >
                    {submitting ? 'Submitting...' : 'Submit Enquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-xl font-bold text-[#101828]">Frequently Asked Questions</h2>
          <div className="mt-4 space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
                <summary className="cursor-pointer text-sm font-bold text-[#101828]">{f.q}</summary>
                <p className="mt-2 text-xs leading-relaxed text-[#667085]">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </MainLayout>
  );
};
