import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, ShieldCheck, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { YellowButton } from '../components/ui/Primitives';
import { customerApiClient } from '../services/marketplaceService';

export const PartnerOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 lg:px-16">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-extrabold text-[#101828] sm:text-4xl">
            Partner with Pathline Diagnostics
          </h1>
          <p className="mt-3 text-base text-[#344054]">
            PATHLINE operates as a centrally managed diagnostic franchise network in Uttarakhand
            with standardized test catalogues and transparent pricing.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-sm">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
              <Building2 className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-xl font-bold text-[#101828]">Collaborate as a Laboratory</h2>
            <p className="mt-2 text-sm text-[#667085]">
              Diagnostic laboratories can apply to collaborate with Pathline Diagnostic Lab.
              Select your state, city, and PIN code so your request is routed to your regional admin.
            </p>
            <YellowButton className="mt-6" onClick={() => navigate('/partner/laboratory')}>
              Apply as Laboratory Partner
            </YellowButton>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-sm">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
              <Truck className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-xl font-bold text-[#101828]">Become a Collection Partner</h2>
            <p className="mt-2 text-sm text-[#667085]">
              Qualified phlebotomists and authorized specimen transport personnel can apply to serve
              collections in their preferred PIN codes.
            </p>
            <YellowButton className="mt-6" onClick={() => navigate('/partner/collection')}>
              Apply as Collection Partner
            </YellowButton>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export const PartnerApplicationPage: React.FC<{
  type: 'COLLECTION_PARTNER' | 'LABORATORY_PARTNER';
}> = ({ type }) => {
  const isLab = type === 'LABORATORY_PARTNER';
  const [form, setForm] = useState({
    applicantName: '',
    organizationName: '',
    phone: '',
    email: '',
    state: 'Uttarakhand',
    city: 'Haldwani',
    pincodes: '263139',
    roleOrBranches: isLab ? '1 Branch' : 'Qualified Phlebotomist (DMLT)',
  });
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await customerApiClient.post<{ applicationCode: string }>(
        '/customer/partner-applications',
        {
          partnerType: type,
          applicantName: form.applicantName,
          organizationName: isLab ? form.organizationName : undefined,
          phone: form.phone,
          email: form.email,
          state: form.state,
          city: form.city,
          pincodes: form.pincodes.split(',').map((p) => p.trim()).filter(Boolean),
          roleOrBranches: form.roleOrBranches,
        },
      );
      setSubmittedCode(res.applicationCode);
      toast.success(`Application ${res.applicationCode} submitted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm sm:p-10">
          <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
            {isLab
              ? 'Grow Your Diagnostic Reach with Pathline'
              : "Join Pathline's Collection Partner Network"}
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            {isLab
              ? 'Submit an initial laboratory partnership enquiry. Commercial & banking details are collected only after verification.'
              : 'Qualified phlebotomists and specimen transport personnel can apply below. Banking details are collected after document verification.'}
          </p>

          {submittedCode ? (
            <div className="mt-6 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 text-sm text-[#15803D]">
              <p className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                Application Submitted ({submittedCode})
              </p>
              <p className="mt-2 text-[#344054]">
                Our onboarding team will review your application and contact you for document
                verification.
              </p>
              <Link to="/" className="mt-4 inline-block font-bold text-[#101828] underline">
                Return to Home →
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#344054]">
                    {isLab ? 'Contact Person Name' : 'Full Name'}
                  </label>
                  <input
                    required
                    value={form.applicantName}
                    onChange={(e) => setForm((f) => ({ ...f, applicantName: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                {isLab ? (
                  <div>
                    <label className="block font-semibold text-[#344054]">Laboratory Name</label>
                    <input
                      required
                      value={form.organizationName}
                      onChange={(e) => setForm((f) => ({ ...f, organizationName: e.target.value }))}
                      className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                    />
                  </div>
                ) : null}
                <div>
                  <label className="block font-semibold text-[#344054]">Mobile Number</label>
                  <input
                    required
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '') }))
                    }
                    placeholder="10-digit mobile"
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Email</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">State</label>
                  <input
                    required
                    value={form.state}
                    onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">City</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">
                    Service PIN Codes (comma separated)
                  </label>
                  <input
                    required
                    value={form.pincodes}
                    onChange={(e) => setForm((f) => ({ ...f, pincodes: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">
                    {isLab ? 'Branches Count' : 'Applying Role / Qualification'}
                  </label>
                  <input
                    required
                    value={form.roleOrBranches}
                    onChange={(e) => setForm((f) => ({ ...f, roleOrBranches: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                All partner applications require credential verification before activation.
              </p>

              <YellowButton type="submit" size="lg" disabled={loading}>
                {loading ? 'Submitting...' : 'Submit Application'}
              </YellowButton>
            </form>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
