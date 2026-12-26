import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileText, ShieldCheck } from 'lucide-react';
import { MainLayout } from '../../layouts/MainLayout';
import { useSeoMeta } from '../../hooks/useSeoMeta';

const POLICY_NAV_LINKS = [
  { to: '/refund-policy', label: 'Money Back and Refund Policy' },
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/phlebo-portal-policy', label: 'Phlebo & Lab Portal Policy' },
  { to: '/terms-and-conditions', label: 'Terms and Conditions' },
];

export interface LegalPolicySectionLink {
  id: string;
  label: string;
}

interface LegalPolicyLayoutProps {
  seoTitle: string;
  seoDescription: string;
  canonicalPath: string;
  documentTitle: string;
  documentSubtitle?: string;
  sections?: LegalPolicySectionLink[];
  children: React.ReactNode;
}

export const LegalPolicyLayout: React.FC<LegalPolicyLayoutProps> = ({
  seoTitle,
  seoDescription,
  canonicalPath,
  documentTitle,
  documentSubtitle,
  sections,
  children,
}) => {
  useSeoMeta({
    title: seoTitle,
    description: seoDescription,
    canonicalPath,
  });

  const hasToc = Boolean(sections && sections.length > 0);

  return (
    <MainLayout>
      <div className="bg-gradient-to-b from-[#FFFCF2] via-white to-[#FFFCF2] py-6 sm:py-10">
        <div className={`mx-auto px-4 sm:px-6 lg:px-8 ${hasToc ? 'max-w-6xl' : 'max-w-4xl'}`}>
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] sm:text-sm">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 font-semibold text-[#344054] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5] hover:text-[#101828]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
              <ChevronRight className="hidden h-3.5 w-3.5 text-[#98A2B3] sm:inline" />
              <span className="hidden font-semibold text-[#101828] sm:inline">
                {documentTitle}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DC9A] bg-[#FFF4C2] px-3 py-1 text-xs font-bold text-[#92400E]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A16207]" />
              Legal &amp; Policies
            </span>
          </nav>

          <div
            className={
              hasToc
                ? 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-8'
                : undefined
            }
          >
            {hasToc && sections ? (
              <aside aria-label="Policy sections" className="lg:sticky lg:top-28">
                <div className="rounded-2xl border border-[#EFE6CC] bg-white p-4 shadow-[0_4px_16px_rgba(16,24,40,0.04)] sm:p-5">
                  <div className="flex items-center gap-2 border-b border-[#F2F4F7] pb-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF4C2] text-[#A16207]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="font-heading text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                      Quick Navigation
                    </h2>
                  </div>

                  <nav className="mt-3 flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
                    {sections.map((sec) => (
                      <a
                        key={sec.id}
                        href={`#${sec.id}`}
                        className="shrink-0 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold leading-snug text-[#475467] transition-colors hover:border-[#FDE68A] hover:bg-[#FFF9E5] hover:text-[#101828]"
                      >
                        {sec.label}
                      </a>
                    ))}
                  </nav>
                </div>
              </aside>
            ) : null}

            <div className="min-w-0">
              <article className="overflow-hidden rounded-2xl border border-[#EFE6CC] bg-white shadow-[0_8px_28px_rgba(16,24,40,0.05)]">
                <header className="border-b border-[#F3DC9A] bg-gradient-to-r from-[#FFF8DF] via-[#FFFCF2] to-white px-5 py-6 sm:px-8 sm:py-7 lg:px-10">
                  <div className="flex items-start gap-3.5">
                    <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDEC00] text-[#101828] shadow-xs sm:flex">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
                        {documentTitle}
                      </h1>
                      {documentSubtitle ? (
                        <p className="mt-1.5 font-heading text-base font-bold text-[#344054] sm:text-lg">
                          {documentSubtitle}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </header>

                <div className="space-y-5 break-words p-5 text-[14.5px] leading-relaxed text-[#344054] sm:p-8 sm:text-[15px] lg:p-10">
                  {children}
                </div>
              </article>

              <nav
                aria-label="Other legal policies"
                className="mt-6 rounded-2xl border border-[#EFE6CC] bg-white p-4 shadow-[0_4px_16px_rgba(16,24,40,0.03)] sm:p-6"
              >
                <h2 className="font-heading text-xs font-extrabold uppercase tracking-wider text-[#101828]">
                  LEGAL &amp; POLICIES
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {POLICY_NAV_LINKS.map((item) => {
                    const isCurrent = item.to === canonicalPath;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                          isCurrent
                            ? 'border-[#FDEC00] bg-[#FFF4C2] text-[#101828]'
                            : 'border-[#E4E7EC] bg-[#FFFCF2] text-[#344054] hover:border-[#FDEC00] hover:bg-[#FFF9E5] hover:text-[#101828]'
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
