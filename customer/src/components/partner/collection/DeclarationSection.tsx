import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

interface DeclarationSectionProps {
  declarationAccepted: boolean;
  termsAccepted: boolean;
  declarationError?: string;
  termsError?: string;
  onDeclarationChange: (checked: boolean) => void;
  onTermsChange: (checked: boolean) => void;
}

export function DeclarationSection({
  declarationAccepted,
  termsAccepted,
  declarationError,
  termsError,
  onDeclarationChange,
  onTermsChange,
}: DeclarationSectionProps) {
  return (
    <div className="space-y-3.5 border-t border-[#E5E7EB] pt-5">
      <div className="rounded-[14px] border border-[#E7DCC1] bg-[#FFFCF2] p-4 sm:p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            id="cp-declarationAccepted"
            type="checkbox"
            checked={declarationAccepted}
            onChange={(e) => onDeclarationChange(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 rounded border-[#D0D5DD] accent-[#FDEC00]"
          />
          <div className="text-xs leading-relaxed text-[#344054] sm:text-sm">
            <div className="mb-1 flex items-center gap-1.5 font-heading font-bold text-[#101828]">
              <ShieldCheck className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
              <span>Applicant Credential &amp; Code of Conduct Declaration</span>
              <span className="text-[#DC2626]">*</span>
            </div>
            <p>
              I hereby declare that all clinical credentials, qualification certificates,
              identification documents, and personal details submitted in this onboarding form are
              genuine and accurate. I understand that my Pathline Collection Partner account will
              only be activated after successful verification and approval by the Admin Operations
              Team. I agree to abide by Pathline&apos;s sample collection SOPs, hygiene protocols,
              and applicable professional standards.
            </p>
          </div>
        </label>
        {declarationError ? (
          <p className="mt-2 pl-7 text-xs font-medium text-[#DC2626]">{declarationError}</p>
        ) : null}
      </div>

      <div className="rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-3.5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            id="cp-termsAccepted"
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => onTermsChange(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 rounded border-[#D0D5DD] accent-[#FDEC00]"
          />
          <span className="text-xs leading-relaxed text-[#344054] sm:text-sm">
            I agree to the Collection Partner / Sample Collection{' '}
            <Link
              to="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#A16207] underline hover:text-[#101828]"
            >
              Terms &amp; Conditions
            </Link>{' '}
            and{' '}
            <Link
              to="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#A16207] underline hover:text-[#101828]"
            >
              Privacy Policy
            </Link>
            . <span className="text-[#DC2626]">*</span>{' '}
            <span className="text-[11px] text-[#667085]">
              (Draft legal policies subject to business &amp; legal sign-off before production release.)
            </span>
          </span>
        </label>
        {termsError ? (
          <p className="mt-2 pl-7 text-xs font-medium text-[#DC2626]">{termsError}</p>
        ) : null}
      </div>
    </div>
  );
}
