import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Home,
  MapPin,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import type { SubmissionConfirmationData } from './types';

interface ApplicationSuccessStateProps {
  confirmation: SubmissionConfirmationData;
  onTrackApplication: () => void;
}

export function ApplicationSuccessState({
  confirmation,
  onTrackApplication,
}: ApplicationSuccessStateProps) {
  const formattedDate = new Date(confirmation.submittedAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-[22px] border border-[#F3DC9A] bg-[#FFFCF2] p-6 shadow-[0_8px_28px_rgba(16,24,40,0.06)] sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D] ring-8 ring-[#F0FDF4]/60">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>

        <div className="mt-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DC9A] bg-[#FFF4CC] px-3 py-1 text-xs font-bold text-[#9A6B12]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pending Verification</span>
          </span>

          <h1 className="mt-3 font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Application Submitted Successfully!
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#475467]">
            Thank you for applying to become a Pathline Collection Partner. Your application and
            supporting documents have been received and are pending verification by our Admin
            Operations Team.
          </p>
        </div>

        <dl className="mt-7 grid grid-cols-1 gap-3 rounded-[16px] border border-[#E5E7EB] bg-[#FFFCF2] p-5 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Application Reference ID
            </dt>
            <dd className="mt-1 font-heading text-base font-extrabold text-[#A16207]">
              {confirmation.applicationReference}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Applicant Name
            </dt>
            <dd className="mt-1 font-heading text-sm font-bold text-[#101828]">
              {confirmation.applicantName}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Submission Date
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#101828]">{formattedDate}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Application Status
            </dt>
            <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#9A6B12]">
              Pending Verification
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
              <span>Selected Service PIN Codes</span>
            </dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {confirmation.preferredPincodes.map((pin) => (
                <span
                  key={pin}
                  className="rounded-full border border-[#FDEC00]/50 bg-[#FFF4CC] px-3 py-0.5 text-xs font-bold text-[#101828]"
                >
                  {pin}
                </span>
              ))}
            </dd>
          </div>
        </dl>

        <div className="mt-6 rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#475467]">
          <p className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#101828]">
            <ClipboardCheck className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
            <span>Next Steps</span>
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Save your Reference ID (<strong>{confirmation.applicationReference}</strong>) to track
              application review updates at any time.
            </li>
            <li>
              Technician Portal access and active collection assignment eligibility will only be
              activated after our Admin Operations Team completes document verification and approves
              your account.
            </li>
            <li className="flex items-start gap-1.5 list-none -ml-5 pt-1 text-[#667085]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A16207]" />
              <span>
                Track live approval status anytime via Track Application using your Reference ID and
                registered email/mobile number.
              </span>
            </li>
          </ul>
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onTrackApplication}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-bold text-[#101828] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
          >
            <SearchCheck className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
            <span>Track Application</span>
          </button>

          <Link
            to="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FDEC00] px-6 text-sm font-extrabold text-[#101828] transition-colors hover:bg-[#FDEC00]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
