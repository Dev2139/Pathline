import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { MainLayout } from '../../layouts/MainLayout';
import { useSeoMeta } from '../../hooks/useSeoMeta';

const POLICY_NAV_LINKS = [
  { to: '/refund-policy', label: 'Money Back and Refund Policy' },
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/phlebo-portal-policy', label: 'Phlebo Portal Policy' },
  { to: '/terms-and-conditions', label: 'Terms and Conditions' },
];

interface LegalPolicyLayoutProps {
  seoTitle: string;
  seoDescription: string;
  canonicalPath: string;
  documentTitle: string;
  documentSubtitle?: string;
  children: React.ReactNode;
}

export const LegalPolicyLayout: React.FC<LegalPolicyLayoutProps> = ({
  seoTitle,
  seoDescription,
  canonicalPath,
  documentTitle,
  documentSubtitle,
  children,
}) => {
  useSeoMeta({
    title: seoTitle,
    description: seoDescription,
    canonicalPath,
  });

  return (
    <MainLayout>
      <div className="bg-[#F8FAFC] py-6 sm:py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#667085] transition-colors hover:text-[#101828] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-bold text-[#A16207]">
              <FileText className="h-3.5 w-3.5" />
              Legal &amp; Policies
            </span>
          </nav>

          <article className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_4px_16px_rgba(16,24,40,0.04)] sm:p-8 lg:p-10">
            <header className="border-b border-[#E4E7EC] pb-5">
              <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
                {documentTitle}
              </h1>
              {documentSubtitle ? (
                <p className="mt-1.5 font-heading text-base font-bold text-[#344054] sm:text-lg">
                  {documentSubtitle}
                </p>
              ) : null}
            </header>

            <div className="mt-6 space-y-5 break-words text-[14.5px] leading-relaxed text-[#344054] sm:text-[15px]">
              {children}
            </div>
          </article>

          <nav
            aria-label="Other legal policies"
            className="mt-6 rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-6"
          >
            <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[#101828]">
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
                        ? 'border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                        : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#344054] hover:border-[#FFCC00] hover:bg-[#FFF9E5] hover:text-[#101828]'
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
    </MainLayout>
  );
};
