import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useCities } from '../../hooks/useLocationQueries';
import { usePackages } from '../../hooks/useMarketplace';
import { useAuthStore } from '../../stores/authStore';
import { useLocationStore } from '../../stores/locationStore';
import { customerApiClient } from '../../services/marketplaceService';

function indiaNow() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
}

export function CollectionQuery({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const user = useAuthStore((s) => (s.isAuthenticated ? s.user : null));
  const [firstName, ...lastName] = user?.name.trim().split(/\s+/) ?? [];
  const location = useLocationStore((s) => s.selectedLocation);
  const [selection, selectCity] = useState<string>();
  const [packageId, selectPackage] = useState('');
  const [day, setDay] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const { data: cities = [], isLoading, isError } = useCities();
  const pins = useQuery({
    queryKey: ['locations', 'service-pins'],
    staleTime: 300000,
    queryFn: () =>
      customerApiClient.get<{
        items: { cityId: string; isActive: boolean; homeCollectionAvailable: boolean }[];
      }>('/locations/service-pins'),
  });
  const ids = new Set(
    pins.data?.items.filter((p) => p.isActive && p.homeCollectionAvailable).map((p) => p.cityId),
  );
  const supported = cities.filter((c) => c.isActive && ids.has(c.id));
  const cityId = selection ?? supported.find((c) => c.id === location?.cityId)?.id ?? '';
  const city = supported.find((c) => c.id === cityId);
  const { data: packages = [], isLoading: loadingPackages } = usePackages(
    city
      ? { city: city.name, pincode: cityId === location?.cityId ? location?.pincode : undefined }
      : undefined,
  );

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

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || done) return;
    const data = new FormData(event.currentTarget);
    const read = (key: string) => String(data.get(key) ?? '').trim() || undefined;
    const preferredTime = read('preferredTime');
    if (!read('firstName')) return setError('Enter your first name.');
    if (
      packageId &&
      packageId !== 'other' &&
      !packages.some(
        (p) => p.id === packageId && p.homeCollection && p.availableInLocation !== false,
      )
    ) {
      return setError('Please select a package available in your city.');
    }
    if (!city) return setError('Select a serviceable city.');
    if (day + 'T' + (preferredTime || '23:59') < indiaNow())
      return setError('Choose a future date and time (IST).');
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await customerApiClient.post<{ submitted: boolean }>('/customer/callbacks', {
        source: 'WEBSITE_HOME_COLLECTION',
        firstName: read('firstName'),
        lastName: read('lastName'),
        phone: read('phone'),
        email: read('email'),
        cityId,
        address: read('address'),
        preferredDate: day,
        preferredTime,
        packageId: packageId || undefined,
        otherRequirements: read('otherRequirements'),
      });
      if (!result.submitted) throw new Error('Unable to verify submission.');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const field =
    'mt-1 block h-9 w-full min-w-0 rounded-xl border border-[#DBDDE1] bg-white px-3 py-1.5 text-sm font-normal focus:border-[#D59B00] focus:outline-none focus:ring-2 focus:ring-amber-100';
  const now = indiaNow();
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      aria-labelledby="collection-title"
      className="fixed inset-0 z-50 m-auto max-h-[calc(100dvh-1.5rem)] w-[94vw] max-w-[620px] overflow-y-auto overscroll-contain rounded-3xl bg-white px-5 py-4 text-[#101828] shadow-2xl backdrop:bg-slate-950/55 sm:px-7 sm:py-5"
    >
      <div className="mb-3 flex items-center justify-between border-b border-[#F2F4F7] pb-2.5">
        <h2 id="collection-title" className="text-lg font-extrabold text-[#101828] sm:text-xl">
          Home Collection Query Form
        </h2>
        <button
          type="button"
          aria-label="Close query form"
          className="rounded-full bg-slate-100 p-1.5 text-[#475467] transition-colors hover:bg-slate-200 hover:text-[#101828]"
          onClick={close}
        >
          <X size={17} />
        </button>
      </div>
      {done ? (
        <p role="status" className="mt-3 rounded-xl bg-green-50 p-4 text-sm text-green-900">
          Your home collection request has been submitted successfully. Our team will contact you to
          confirm your preferred collection schedule.
        </p>
      ) : (
        <form
          onInvalid={(event) => {
            const input = event.target;
            if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
              setError(input.validity.patternMismatch ? input.title : input.validationMessage);
            }
          }}
          onInput={() => setError('')}
          className="grid gap-2.5 text-xs font-semibold sm:grid-cols-2 [&_label]:min-w-0"
          onSubmit={submit}
        >
            <label>
              First Name *
              <input
                className={field}
                name="firstName"
                autoComplete="given-name"
                required
                maxLength={70}
                defaultValue={firstName}
              />
            </label>
            <label>
              Last Name
              <input
                className={field}
                name="lastName"
                autoComplete="family-name"
                maxLength={70}
                defaultValue={lastName.join(' ')}
              />
            </label>
            <label>
              Mobile Number *
              <span className="relative block">
                <span className="absolute left-3 top-2 text-sm text-[#475467]">+91</span>
                <input
                  className={field + ' !pl-12'}
                  type="tel"
                  autoComplete="tel-national"
                  name="phone"
                  required
                  pattern="[6-9][0-9]{9}"
                  title="Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9"
                  maxLength={10}
                  defaultValue={user?.phone.replace(/\D/g, '').slice(-10)}
                />
              </span>
            </label>
            <label>
              Email ID
              <input
                className={field}
                type="email"
                autoComplete="email"
                name="email"
                maxLength={254}
                defaultValue={user?.email}
              />
            </label>
            <label>
              City *
              <select
                className={field}
                required
                value={cityId}
                onChange={(event) => {
                  selectCity(event.target.value);
                  selectPackage('');
                }}
              >
                <option value="">
                  {isLoading || pins.isLoading
                    ? 'Loading cities...'
                    : supported.length
                      ? 'Select city'
                      : 'No serviceable cities available'}
                </option>
                {supported.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}, {c.state}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Address
              <input
                className={field}
                name="address"
                maxLength={300}
                autoComplete="street-address"
              />
            </label>
            <label>
              Preferred Date *
              <input
                className={field}
                type="date"
                required
                min={now.slice(0, 10)}
                value={day}
                onChange={(event) => setDay(event.target.value)}
              />
            </label>
            <label>
              Preferred Time
              <input
                className={field}
                type="time"
                name="preferredTime"
                min={day === now.slice(0, 10) ? now.slice(11) : undefined}
              />
            </label>
            <label className="sm:col-span-2">
              Select Package
              <select
                className={field}
                value={packageId}
                onChange={(event) => selectPackage(event.target.value)}
              >
                <option value="">
                  {loadingPackages ? 'Loading packages...' : 'Select a package (optional)'}
                </option>
                {packages
                  .filter((p) => p.homeCollection && p.availableInLocation !== false)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                <option value="other">Other</option>
              </select>
            </label>
            <label className="sm:col-span-2">
              Other Requirements
              <textarea
                className="mt-1 block w-full min-w-0 rounded-xl border border-[#DBDDE1] bg-white px-3 py-1.5 text-sm font-normal focus:border-[#D59B00] focus:outline-none focus:ring-2 focus:ring-amber-100"
                name="otherRequirements"
                rows={1}
                maxLength={1000}
              />
            </label>
            <p className="text-[11px] font-normal text-slate-500 sm:col-span-2">
              Preferred date and time (IST) are subject to confirmation.
            </p>
            {(error || isError || pins.isError) && (
              <p role="alert" className="text-xs text-red-700 sm:col-span-2">
                {error || 'Unable to load cities. Please reopen the form to retry.'}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || !supported.length}
              className="h-10 rounded-xl bg-[#FDEC00] px-4 text-sm font-bold text-[#101828] hover:bg-amber-400 disabled:opacity-60 sm:col-span-2"
            >
              {busy ? 'Submitting...' : 'Submit Home Collection Request'}
            </button>
          </form>
      )}
    </dialog>
  );
}
