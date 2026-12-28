import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, FileText, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { BRAND, getSupportContactForLocation } from '../config/brand';

const PANELS = [
  {
    badge: 'Central Government',
    title: 'CGHS (Central Government Health Scheme)',
    description:
      'Pathline Diagnostic Lab is empanelled under CGHS to provide quality pathology and diagnostic services for eligible Central Government employees, pensioners, and their dependents.',
    highlights: [
      'NABL-aligned diagnostic testing & verified digital reports',
      'Standardized CGHS-approved diagnostic tariffs & billing support',
      'Convenient sample collection & branch drop-off options',
      'Dedicated helpdesk support for CGHS beneficiaries',
    ],
    documents: [
      'Valid CGHS Beneficiary ID Card',
      'Doctor prescription / referral slip (where applicable)',
      'Government photo ID proof',
    ],
  },
  {
    badge: 'Uttarakhand State Panel',
    title: 'ESIS / ESI Uttarakhand (Employees’ State Insurance)',
    description:
      'Pathline Diagnostic Lab serves insured persons and eligible dependents under the ESIS / ESI Uttarakhand Government Panel with reliable, timely diagnostic investigations.',
    highlights: [
      'Approved diagnostic investigations for ESI Uttarakhand beneficiaries',
      'Accurate reporting with rapid turnaround times',
      'Cashless / panel-guided documentation assistance where applicable',
      'Full coordination from sample collection to final report delivery',
    ],
    documents: [
      'Valid ESI e-Pehchan Card / Insurance Number',
      'Authorized ESI dispensary / hospital referral',
      'Government photo ID proof',
    ],
  },
];

export const GovtPanelPage: React.FC = () => {
  const support = getSupportContactForLocation('Haldwani');

  useEffect(() => {
    document.title = `Govt Panel — CGHS & ESI Uttarakhand | ${BRAND.name}`;
  }, []);

  return (
    <MainLayout>
      <div className="min-h-screen bg-[#FFFCF2]/40 pb-14">
        {/* Hero */}
        <section className="border-b border-[#F3DC9A] bg-gradient-to-br from-[#047857] via-[#059669] to-[#0F766E] py-10 text-white sm:py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDEC00] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#101828]">
              <ShieldCheck className="h-3.5 w-3.5" /> Government Empanelments
            </span>
            <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
              Government Panel — CGHS &amp; ESI Uttarakhand
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm text-white/90 sm:text-base">
              Trusted diagnostic services for Central and Uttarakhand Government beneficiaries at
              standardized quality and transparent reporting.
            </p>
          </div>
        </section>

        {/* Panel Cards */}
        <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {PANELS.map((panel) => (
              <article
                key={panel.title}
                className="flex flex-col rounded-2xl border border-[#F3DC9A] bg-white p-6 shadow-sm sm:p-7"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                    <Building2 className="h-6 w-6" />
                  </span>
                  <span className="rounded-full bg-[#ECFDF3] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                    {panel.badge}
                  </span>
                </div>

                <h2 className="mt-4 font-heading text-xl font-extrabold text-[#101828]">
                  {panel.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                  {panel.description}
                </p>

                <div className="mt-5 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                    Key Benefits
                  </p>
                  {panel.highlights.map((item) => (
                    <p key={item} className="flex items-start gap-2 text-xs text-[#344054]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                      <span>{item}</span>
                    </p>
                  ))}
                </div>

                <div className="mt-5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                    <FileText className="h-3.5 w-3.5 text-[#A16207]" />
                    Documents Required
                  </p>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-[#475467]">
                    {panel.documents.map((doc) => (
                      <li key={doc}>{doc}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          {/* Registered Office & Helpdesk CTA */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F3DC9A] bg-[#FFFBEB] p-6">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A6B12]">
                <MapPin className="h-3.5 w-3.5" /> Registered Office
              </p>
              <p className="text-sm font-bold text-[#101828]">
                RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.
              </p>
              <p className="text-xs text-[#667085]">
                Call our panel desk for referral verification, test availability, and booking assistance.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {support.telHref ? (
                <a
                  href={support.telHref}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#065F46]"
                >
                  <Phone className="h-4 w-4" /> Call {support.phone}
                </a>
              ) : null}
              <Link
                to="/contact"
                className="inline-flex h-11 items-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </section>
      </div>
    </MainLayout>
  );
};
