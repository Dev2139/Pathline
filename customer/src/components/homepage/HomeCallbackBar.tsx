import { useOptionalCookieConsent } from '../../context/CookieConsentContext';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headset,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useCities } from '../../hooks/useLocationQueries';
import { useLocationStore } from '../../stores/locationStore';
import { marketplaceService } from '../../services/marketplaceService';

type QueryType = 'booking' | 'support';

const PHONE_PATTERN = /^[6-9]\d{9}$/;

/** Sticky "Get a Callback" bar for the home page; opens the callback popup. */
export function HomeCallbackBar() {
  const [phone, setPhone] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  const barRef = useRef<HTMLDivElement>(null);
  const consent = useOptionalCookieConsent();
  const noticeVisible = consent?.bannerVisible && !consent.preferencesOpen;

  // Hide sticky callback bar smoothly once the footer enters the viewport
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry) setFooterVisible(entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    obs.observe(footer);
    return () => obs.disconnect();
  }, []);

  // The header is sticky and the bottom controls are fixed, outside the hero's flow.
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const header = document.querySelector('header');
    const findNav = () => document.querySelector('nav[aria-label="Mobile quick navigation"]');
    let nav = findNav();
    const notice = document.querySelector('[aria-label="Cookie Consent"]');
    const body = document.body;
    const previous = body.style.paddingBottom;
    const measure = () => {
      const navHeight = nav?.getBoundingClientRect().height ?? 0;
      const barHeight = bar.getBoundingClientRect().height;
      const noticeHeight = notice?.getBoundingClientRect().height ?? 0;
      const bottom = navHeight + barHeight;
      bar.style.bottom = navHeight + 'px';
      body.style.paddingBottom = footerVisible ? '0px' : barHeight + 'px';
      body.style.setProperty('--home-bottom', footerVisible ? navHeight + 'px' : bottom + 'px');
      body.style.setProperty('--home-header', (header?.getBoundingClientRect().height ?? 0) + 'px');
      body.style.setProperty('--home-notice', noticeHeight ? noticeHeight + 12 + 'px' : '0px');
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const node of [header, nav, bar, notice]) {
      if (node) observer.observe(node);
    }
    // Header removes and recreates the bottom nav when the software keyboard opens.
    const navObserver = new MutationObserver(() => {
      const next = findNav();
      if (next === nav) return;
      if (nav) observer.unobserve(nav);
      nav = next;
      if (nav) observer.observe(nav);
      measure();
    });
    if (header?.parentElement) navObserver.observe(header.parentElement, { childList: true });
    return () => {
      navObserver.disconnect();
      observer.disconnect();
      body.style.paddingBottom = previous;
      for (const key of ['--home-bottom', '--home-header', '--home-notice'])
        body.style.removeProperty(key);
    };
  }, [noticeVisible, footerVisible]);

  const openModal = () => setModalOpen(true);

  return (
    <>
      <div
        ref={barRef}
        aria-hidden={footerVisible || undefined}
        className={`home-callback pointer-events-none fixed inset-x-0 bottom-0 z-[34] flex justify-center transition-all duration-200 ${
          footerVisible ? 'translate-y-full opacity-0 invisible' : 'translate-y-0 opacity-100 visible'
        }`}
      >
        <div className="pointer-events-auto relative flex w-full items-center gap-3 border-t border-[#FDBA74]/60 bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#FB923C] px-4 py-2.5 text-white shadow-[0_-10px_30px_rgba(249,115,22,0.24)] lg:max-w-[820px] lg:rounded-t-[20px] lg:border-x lg:px-6 lg:py-3 xl:max-w-[920px]">
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDEC00] text-[#101828] shadow-xs sm:flex">
            <Headset className="h-5 w-5" />
          </span>
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-white sm:text-sm lg:flex-none">
            Get a Callback from our{' '}
            <span className="font-extrabold text-[#FFF3B0]">Expert</span>
          </p>
          <form
            className="flex shrink-0 items-center lg:flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              openModal();
            }}
          >
            <label className="sr-only" htmlFor="callback-bar-phone">
              Mobile number
            </label>
            <div className="hidden h-11 flex-1 items-center rounded-l-xl bg-white pl-3 text-sm text-[#101828] shadow-inner lg:flex">
              <span className="mr-2 font-semibold text-[#667085]">+91</span>
              <input
                id="callback-bar-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter your 10 digit mobile no."
                className="h-full w-full min-w-0 bg-transparent pr-3 outline-none placeholder:text-[#98A2B3]"
              />
            </div>
            <button
              type="submit"
              className="h-10 whitespace-nowrap rounded-xl bg-[#22C55E] px-4 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#16A34A] active:bg-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:h-11 lg:rounded-l-none lg:px-6 lg:text-sm"
            >
              Get a Call Back
            </button>
          </form>
        </div>
      </div>

      {modalOpen ? (
        <CallbackDialog initialPhone={phone} close={() => setModalOpen(false)} />
      ) : null}
    </>
  );
}

function CallbackDialog({ initialPhone, close }: { initialPhone: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const { data: cities = [] } = useCities();
  const activeCities = cities.filter((c) => c.isActive);

  const [queryType, setQueryType] = useState<QueryType>('booking');
  const [phone, setPhone] = useState(initialPhone);
  const [fullName, setFullName] = useState('');
  const [cityId, setCityId] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestCode, setRequestCode] = useState<string | null>(null);

  const defaultCityId =
    activeCities.find((c) => c.id === selectedLocation?.cityId)?.id ?? activeCities[0]?.id ?? '';
  const city = activeCities.find((c) => c.id === (cityId || defaultCityId));

  useEffect(() => {
    const node = dialog.current!;
    const previous = document.body.style.overflow;
    const trigger = document.activeElement;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      node.close();
      document.body.style.overflow = previous;
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!PHONE_PATTERN.test(phone)) return setError('Enter a valid 10-digit Indian mobile number.');
    if (fullName.trim().length < 2) return setError('Please enter your name.');
    if (!city) return setError('Please select your city.');
    if (!consent) return setError('Please allow Pathline to contact you about this request.');

    setSubmitting(true);
    try {
      const res = await marketplaceService.createCallback({
        fullName: fullName.trim(),
        phone,
        testOrPackage: queryType === 'booking' ? 'New Booking' : 'Customer Support Query',
        state: city.state,
        city: city.name,
        consentToContact: true,
      });
      setRequestCode(res.requestCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const field =
    'flex h-12 items-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] focus-within:border-[#FDEC00] focus-within:ring-2 focus-within:ring-[#FDEC00]/30';

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-labelledby="callback-dialog-title"
      className="fixed inset-0 m-auto w-[94vw] max-w-[460px] overflow-visible rounded-[24px] bg-white p-0 text-[#101828] shadow-2xl backdrop:bg-[#0B1220]/60 backdrop:backdrop-blur-[2px]"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={close}
        className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#475467] shadow-lg ring-1 ring-black/5 transition hover:text-[#101828]"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="max-h-[88dvh] overflow-y-auto p-6 sm:p-7">
        <div className="text-center">
          <h2 id="callback-dialog-title" className="font-heading text-[22px] font-extrabold">
            Talk to an Expert
          </h2>
          <p className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#A16207]">
            <Zap className="h-3.5 w-3.5 fill-[#FDEC00] text-[#A16207]" />
            We&apos;ll call you back to help with your query
          </p>
        </div>

        {requestCode ? (
          <div role="status" className="mt-6 rounded-2xl border border-[#15803D]/25 bg-[#F0FDF4] p-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-[#15803D]" />
            <p className="mt-2 font-bold">Callback request received</p>
            <p className="mt-1 text-[13px] text-[#344054]">
              Reference <strong>{requestCode}</strong>. Our team will call you on +91 {phone}.
            </p>
            <button
              type="button"
              onClick={close}
              className="mt-4 h-10 rounded-xl bg-[#FDEC00] px-6 text-sm font-bold text-[#101828]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            <div
              role="radiogroup"
              aria-label="Request type"
              className="grid grid-cols-2 gap-1 rounded-xl bg-[#FFF6D6] p-1"
            >
              {(
                [
                  ['booking', 'New Booking'],
                  ['support', 'Customer Support Query'],
                ] as const
              ).map(([value, label]) => {
                const active = queryType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setQueryType(value)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-[12.5px] font-bold transition ${
                      active ? 'bg-white text-[#101828] shadow-sm' : 'text-[#667085] hover:text-[#101828]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                        active ? 'border-[#101828] bg-[#101828]' : 'border-[#98A2B3]'
                      }`}
                    >
                      {active ? <span className="h-1.5 w-1.5 rounded-full bg-[#FDEC00]" /> : null}
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>

            <label className={field}>
              <Phone className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              <span className="text-sm font-semibold text-[#667085]">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="Enter Mobile Number *"
                aria-label="Mobile number"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#98A2B3]"
              />
            </label>

            <label className={field}>
              <User className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              <input
                type="text"
                autoComplete="name"
                required
                maxLength={70}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Enter Your Name *"
                aria-label="Your name"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#98A2B3]"
              />
            </label>

            <label className={field}>
              <MapPin className="h-4 w-4 shrink-0 text-[#98A2B3]" />
              <select
                required
                aria-label="City"
                value={cityId || defaultCityId}
                onChange={(event) => setCityId(event.target.value)}
                className="h-full min-w-0 flex-1 cursor-pointer bg-transparent text-[15px] font-medium outline-none"
              >
                {activeCities.length === 0 ? <option value="">Loading cities...</option> : null}
                {activeCities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex cursor-pointer items-start gap-2 text-[11.5px] leading-snug text-[#667085]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#101828]"
              />
              <span>
                I authorise Pathline to contact me and process my details for this request as per
                the{' '}
                <a href="/privacy-policy" target="_blank" rel="noreferrer" className="underline">
                  Privacy Policy
                </a>
                .
              </span>
            </label>

            {error ? (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] text-[15px] font-bold text-white transition hover:bg-[#166534] disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? 'Submitting...' : 'Get a Call Back'}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-[11.5px] text-[#667085]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" /> Your details stay private and
              secure
            </p>
          </form>
        )}
      </div>
    </dialog>
  );
}
