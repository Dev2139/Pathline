import React from 'react';
import { LegalPolicyLayout, type LegalPolicySectionLink } from '../components/legal/LegalPolicyLayout';

const REFUND_SECTIONS: LegalPolicySectionLink[] = [
  { id: 'refund-1', label: '1. Claim Window' },
  { id: 'refund-2', label: '2. External Report Comparisons' },
  { id: 'refund-3', label: '3. Retesting Schedules' },
  { id: 'refund-4', label: '4. Discrepancy Review Process' },
  { id: 'refund-5', label: '5. Finality of Resolution' },
  { id: 'refund-6', label: '6. Refund Eligibility' },
];

export const RefundPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    seoTitle="Money Back and Refund Policy | Pathline Diagnostics"
    seoDescription="Read the official Money Back and Refund Policy for Pathline Diagnostic Lab, including claim windows, external report comparisons, retesting schedules, and refund eligibility."
    canonicalPath="/refund-policy"
    documentTitle="MONEY BACK AND REFUND POLICY"
    sections={REFUND_SECTIONS}
  >
    <ol className="space-y-4">
      <li
        id="refund-1"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          1
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">Claim Window:</strong> Requests or claims
          submitted more than 30 days after the original testing date are not eligible for
          consideration.
        </div>
      </li>
      <li
        id="refund-2"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          2
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">External Report Comparisons:</strong>{' '}
          Comparisons against reports from other laboratories will only be reviewed if the external
          test was conducted within 3 (three) days of the original test. Parameters known for high
          natural or physiological fluctuations are strictly excluded from comparison.
        </div>
      </li>
      <li
        id="refund-3"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          3
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">Retesting Schedules:</strong> Once a
          retesting appointment is agreed upon with the customer and finalized by our Quality Team,
          the schedule cannot be altered or rescheduled.
        </div>
      </li>
      <li
        id="refund-4"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          4
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">Discrepancy Review Process:</strong> If a
          discrepancy in test results is reported, our Quality Team will perform a thorough root
          cause analysis (RCA) to determine the appropriate next steps. Any retesting requires prior
          authorization from the Quality Team, and their determination will be final.
        </div>
      </li>
      <li
        id="refund-5"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          5
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">Finality of Resolution:</strong> Once the
          Quality Team has completed a proper RCA and issued a resolution, any repeated inquiries
          regarding the same case will remain closed under that initial decision.
        </div>
      </li>
      <li
        id="refund-6"
        className="scroll-mt-28 flex items-start gap-3.5 rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-5 sm:p-6"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FDEC00] text-xs font-extrabold text-[#101828]">
          6
        </span>
        <div className="min-w-0 leading-relaxed">
          <strong className="font-bold text-[#101828]">Refund Eligibility:</strong> Refunds are
          issued strictly when the customer’s concern is verified and substantiated through the
          Quality Team&apos;s official validation process.
        </div>
      </li>
    </ol>
  </LegalPolicyLayout>
);
