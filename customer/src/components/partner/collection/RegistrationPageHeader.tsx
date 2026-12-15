import { MapPin, SearchCheck, ShieldCheck, UserCheck } from 'lucide-react';

interface RegistrationPageHeaderProps {
  onOpenTrackModal: () => void;
}

const HIGHLIGHTS = [
  {
    label: 'Credential verification',
    Icon: ShieldCheck,
  },
  {
    label: 'Preferred service areas',
    Icon: MapPin,
  },
  {
    label: 'Technician Portal access after approval',
    Icon: UserCheck,
  },
];

export function RegistrationPageHeader({ onOpenTrackModal }: RegistrationPageHeaderProps) {
  return (
    <header className="border-b border-[#EFE6C9] bg-gradient-to-b from-[#FFF9E6] to-[#FFFCF2] py-7 sm:py-9">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DC9A] bg-[#FFF4CC] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#9A6B12] uppercase">
              JOIN THE PATHLINE NETWORK
            </span>
            <h1 className="mt-3 font-heading text-[28px] font-extrabold tracking-tight text-[#101828] sm:text-[34px]">
              Become a Collection Partner
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#475467] sm:text-[15.5px]">
              Join Pathline&apos;s collection partner network and help deliver reliable, convenient
              doorstep diagnostic sample collection services.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
              {HIGHLIGHTS.map(({ label, Icon }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E7DCC1] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFF4CC] text-[#A16207]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenTrackModal}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#101828] shadow-[0_1px_3px_rgba(16,24,40,0.05)] transition-colors hover:border-[#FACC15] hover:bg-[#FFF9E5]"
            >
              <SearchCheck className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
              <span>Track Submitted Application</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
