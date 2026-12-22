import { SearchCheck } from 'lucide-react';

interface RegistrationPageHeaderProps {
  onOpenTrackModal: () => void;
}

export function RegistrationPageHeader({ onOpenTrackModal }: RegistrationPageHeaderProps) {
  return (
    <header className="border-b border-[#F3DC9A]/60 bg-white py-4 sm:py-5">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-heading text-[24px] font-extrabold tracking-tight text-[#101828] sm:text-[32px]">
            Become a Collection Partner
          </h1>

          <button
            type="button"
            onClick={onOpenTrackModal}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-[10px] border border-[#E5E7EB] bg-[#FFFCF2] px-4 text-xs font-bold text-[#101828] shadow-[0_1px_3px_rgba(16,24,40,0.05)] transition-colors hover:border-[#FACC15] hover:bg-[#FFF9E5] sm:self-auto"
          >
            <SearchCheck className="h-4 w-4 text-[#A16207]" aria-hidden="true" />
            <span>Track Submitted Application</span>
          </button>
        </div>
      </div>
    </header>
  );
}
