import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Navigation,
  Send,
  Headset,
  Building2,
  FlaskConical,
  Briefcase,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

interface OfficeLocation {
  _id: string;
  name: string;
  locationType: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  directionsUrl: string;
}

const ENQUIRY_CATEGORIES = [
  { id: 'Booking Assistance', title: 'Customer Support', desc: 'Bookings, sample collection, payments & reports', icon: Headset },
  { id: 'Laboratory Collaboration', title: 'Laboratory Partnerships', desc: 'Collaborate as an independent diagnostic lab', icon: FlaskConical },
  { id: 'Franchise Opportunity', title: 'Franchise Opportunities', desc: 'Establish or operate a Pathline franchise lab', icon: Building2 },
  { id: 'Collection Partner', title: 'Collection Partner Support', desc: 'For qualified phlebotomists & couriers', icon: UserCheck },
  { id: 'Corporate Partnership', title: 'Corporate & Business', desc: 'Institutional & corporate health programmes', icon: Briefcase },
  { id: 'Careers', title: 'Careers & Recruitment', desc: 'Employment opportunities at Pathline', icon: Send },
];

export const ContactPage: React.FC = () => {
  const [locations, setLocations] = useState<OfficeLocation[]>([]);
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
    document.title = 'Contact Us | Pathline Diagnostics';
    fetch(`${API_BASE}/website/locations`)
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data)) setLocations(res.data);
      })
      .catch(() => null);
  }, []);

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
        body: JSON.stringify({ fullName, email, mobile, city, enquiryType, subject, message }),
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
      <section className="bg-gradient-to-b from-[#FFFDF7] to-[#FFFBEB] py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#A16207]">CONNECT WITH PATHLINE</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight text-[#101828] sm:text-4xl">
            Healthcare Starts with a Conversation.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#667085] sm:text-base">
            Whether you need assistance with a booking, want to explore partnership opportunities or simply
            wish to know more about Pathline, our team is here to help.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#contact-form"
              className="inline-flex h-11 items-center rounded-xl bg-[#FFC700] px-5 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              Contact Our Team
            </a>
            <a
              href="#office-locations"
              className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-sm font-semibold text-[#101828] hover:bg-[#F8FAFC]"
            >
              Explore Our Locations
            </a>
          </div>
        </div>
      </section>

      {/* Enquiry Categories */}
      <section className="bg-white py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">How Can We Help You?</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Choose the type of assistance you need, and we will direct your enquiry to the appropriate team.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-left transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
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

      {/* Office Locations */}
      <section id="office-locations" className="bg-gradient-to-b from-[#FFFFFF] to-[#FFFDF7] py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <h2 className="text-2xl font-bold text-[#101828]">Our Presence. Your Accessibility.</h2>
          <p className="mt-1 text-sm text-[#667085]">
            Explore Pathline&apos;s offices and connect with the location most relevant to your needs.
          </p>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {locations.map((loc) => (
              <div key={loc._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
                <span className="inline-block rounded-full bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold text-[#A16207]">
                  {loc.locationType.replace(/_/g, ' ')}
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
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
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

      {/* Contact Form */}
      <section id="contact-form" className="bg-gradient-to-b from-[#FFFDF7] to-[#FFFBEB] py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-[#101828]">Let&apos;s Get in Touch.</h2>
            <p className="mt-1 text-sm text-[#667085]">
              Share your enquiry with us, and our team will review your request and connect you with the appropriate department.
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
                  className="mt-4 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828]"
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
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
                />
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Mobile Number *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
                />
                <select
                  value={enquiryType}
                  onChange={(e) => setEnquiryType(e.target.value)}
                  className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm outline-none focus:border-[#FFC700]"
                >
                  <option>General Enquiry</option>
                  <option>Booking Assistance</option>
                  <option>Report Assistance</option>
                  <option>Payment or Refund</option>
                  <option>Laboratory Collaboration</option>
                  <option>Franchise Opportunity</option>
                  <option>Collection Partner</option>
                  <option>Corporate Partnership</option>
                  <option>Careers</option>
                  <option>Other</option>
                </select>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject *"
                  className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
                />
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (please do not include sensitive medical reports or passwords) *"
                  className="rounded-xl border border-[#E4E7EC] p-3.5 text-sm outline-none focus:border-[#FFC700] sm:col-span-2"
                />
                <label className="flex items-start gap-2 text-xs text-[#667085] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#FFC700]"
                  />
                  <span>I consent to Pathline Diagnostics processing this enquiry to respond to my request.</span>
                </label>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 w-full rounded-xl bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308] sm:w-auto"
                  >
                    {submitting ? 'Sending...' : 'Send Enquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
};
