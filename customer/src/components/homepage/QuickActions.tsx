import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FlaskConical, HousePlus, MapPin } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { CollectionQuery } from './CollectionQuery';

export function QuickActions() {
  const [open, setOpen] = useState(false);
  const signedIn = useAuthStore((s) => s.isAuthenticated && !!s.user);
  const card =
    'flex min-w-0 items-center gap-2 rounded-xl bg-[#073F60] px-3 py-4 text-left text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#065474] hover:shadow-lg sm:gap-4 sm:px-6 sm:py-5 sm:text-base';
  const icon = 'size-6 shrink-0 sm:size-9';
  return (
    <section
      aria-label="Quick actions"
      className="mx-auto grid max-w-[1360px] grid-cols-2 gap-2 px-4 pt-5 sm:gap-4 sm:px-6 lg:grid-cols-4 lg:px-10"
    >
      <Link className={card} to="/tests">
        <FlaskConical className={icon} />
        Popular Tests
      </Link>
      <button type="button" className={card} onClick={() => setOpen(true)}>
        <HousePlus className={icon} />
        Home Collection
      </button>
      <Link
        className={card}
        to={signedIn ? '/account/reports' : '/login?redirect=%2Faccount%2Freports'}
      >
        <FileText className={icon} />
        My Reports
      </Link>
      <Link className={card} to="/labs">
        <MapPin className={icon} />
        Nearby Labs
      </Link>
      {open && <CollectionQuery close={() => setOpen(false)} />}
    </section>
  );
}
