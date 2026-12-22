import React from 'react';
import { LegalPolicyLayout } from '../components/legal/LegalPolicyLayout';

export const RefundPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    seoTitle="Money Back and Refund Policy | Pathline Diagnostics"
    seoDescription="Read the official Money Back and Refund Policy for Pathline Diagnostic Lab, including claim windows, external report comparisons, retesting schedules, and refund eligibility."
    canonicalPath="/refund-policy"
    documentTitle="MONEY BACK AND REFUND POLICY"
  >
    <ol className="list-decimal space-y-4 pl-5 marker:font-bold marker:text-[#101828]">
      <li>
        <strong className="font-bold text-[#101828]">Claim Window:</strong> Requests or claims
        submitted more than 30 days after the original testing date are not eligible for
        consideration.
      </li>
      <li>
        <strong className="font-bold text-[#101828]">External Report Comparisons:</strong>{' '}
        Comparisons against reports from other laboratories will only be reviewed if the external
        test was conducted within 3 (three) days of the original test. Parameters known for high
        natural or physiological fluctuations are strictly excluded from comparison.
      </li>
      <li>
        <strong className="font-bold text-[#101828]">Retesting Schedules:</strong> Once a retesting
        appointment is agreed upon with the customer and finalized by our Quality Team, the
        schedule cannot be altered or rescheduled.
      </li>
      <li>
        <strong className="font-bold text-[#101828]">Discrepancy Review Process:</strong> If a
        discrepancy in test results is reported, our Quality Team will perform a thorough root cause
        analysis (RCA) to determine the appropriate next steps. Any retesting requires prior
        authorization from the Quality Team, and their determination will be final.
      </li>
      <li>
        <strong className="font-bold text-[#101828]">Finality of Resolution:</strong> Once the
        Quality Team has completed a proper RCA and issued a resolution, any repeated inquiries
        regarding the same case will remain closed under that initial decision.
      </li>
      <li>
        <strong className="font-bold text-[#101828]">Refund Eligibility:</strong> Refunds are
        issued strictly when the customer’s concern is verified and substantiated through the Quality
        Team&apos;s official validation process.
      </li>
    </ol>
  </LegalPolicyLayout>
);
