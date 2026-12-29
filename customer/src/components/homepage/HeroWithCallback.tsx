import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';
import { marketplaceService } from '../../services/marketplaceService';
import heroHomeImg from '../../assets/images/hero-home-collection.webp';
import wellnessImg from '../../assets/images/health-package-wellness.webp';
import partnerLabImg from '../../assets/images/partner-lab-modern.webp';
import packageShieldImg from '../../assets/illustrations/packages/package-shield.webp';

interface HeroBannerSlide {
  id: string;
  headline: string;
  supportingText: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc: string;
  imageAlt: string;
  bgClass: string;
}

const HERO_BANNERS: HeroBannerSlide[] = [
  {
    id: 'home-collection',
    headline: 'Better Health Begins with Better Testing.',
    supportingText:
      'Choose trusted diagnostic laboratories, book home sample collection and receive your reports securely online.',
    ctaLabel: 'Book a Lab Test',
    ctaHref: '/tests',
    imageSrc: heroHomeImg,
    imageAlt: 'Qualified phlebotomist collecting blood sample safely at a patient home',
    bgClass: 'bg-[#FFF9E5]',
  },
  {
    id: 'preventive-checkups',
    headline: 'Preventive Health Packages Built Around Your Life.',
    supportingText:
      'Explore comprehensive full-body checkups and targeted screening profiles from verified partner laboratories.',
    ctaLabel: 'Explore Health Packages',
    ctaHref: '/packages',
    imageSrc: wellnessImg,
    imageAlt: 'Family reviewing preventive diagnostic health checkup options together',
    bgClass: 'bg-[#FFF4C2]/65',
  },
  {
    id: 'compare-labs',
    headline: 'Compare Partner Laboratories Before You Book.',
    supportingText:
      'Review transparent test pricing, accreditation details, home collection slots and expected report turnaround.',
    ctaLabel: 'Compare Laboratories',
    ctaHref: '/compare',
    imageSrc: partnerLabImg,
    imageAlt: 'Modern diagnostic laboratory facility with clinical testing equipment',
    bgClass: 'bg-[#FFF9E5]',
  },
  {
    id: 'secure-reports',
    headline: 'Verified Digital Reports Delivered Privately.',
    supportingText:
      'Track your collection professional in real time and access clinically authorized reports anytime from your account.',
    ctaLabel: 'View My Reports',
    ctaHref: '/account/reports',
    imageSrc: packageShieldImg,
    imageAlt: 'Digital diagnostic wellness protection shield illustration',
    bgClass: 'bg-[#FFF4C2]/65',
  },
];

export function HeroWithCallback() {
  const [slideIdx, setSlideIdx] = useState(0);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [testOrPackage, setTestOrPackage] = useState('');
  const [cityOverride, setCityOverride] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const currentSlide = HERO_BANNERS[slideIdx] ?? HERO_BANNERS[0]!;
  const activeCity = selectedLocation?.cityName ?? cityOverride.trim();
  const activeState = selectedLocation?.state ?? 'Uttarakhand';

  const nextSlide = () => setSlideIdx((i) => (i + 1) % HERO_BANNERS.length);
  const prevSlide = () => setSlideIdx((i) => (i - 1 + HERO_BANNERS.length) % HERO_BANNERS.length);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const cleanedPhone = phone.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!activeCity) {
      setErrorMsg('Please select or enter your city.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await marketplaceService.createCallback({
        fullName: trimmedName,
        phone: cleanedPhone,
        testOrPackage: testOrPackage.trim() || undefined,
        state: activeState,
        city: activeCity,
      });
      setSubmittedCode(res.requestCode);
      setFullName('');
      setPhone('');
      setTestOrPackage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit callback request right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-white py-6 sm:py-8">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Left ~70% Promotional Banner Carousel */}
          <div
            className={`relative flex flex-col justify-between overflow-hidden rounded-[20px] border border-[#E4E7EC] transition-colors duration-300 lg:col-span-8 lg:min-h-[430px] ${currentSlide.bgClass}`}
          >
            <div className="grid flex-1 grid-cols-1 items-center gap-6 p-6 sm:p-9 md:grid-cols-12">
              <div className="md:col-span-7">
                <h1 className="font-heading text-[30px] font-extrabold leading-[1.15] tracking-tight text-[#101828] sm:text-[40px] lg:text-[44px]">
                  {currentSlide.headline}
                </h1>
                <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#344054] sm:text-[16px]">
                  {currentSlide.supportingText}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    to={currentSlide.ctaHref}
                    className="inline-flex h-12 items-center justify-center rounded-[12px] bg-[#FDEC00] px-6 text-sm font-bold text-[#101828] shadow-sm transition-colors hover:bg-[#F5B800]"
                  >
                    {currentSlide.ctaLabel}
                  </Link>
                  <Link
                    to="/labs"
                    className="inline-flex h-12 items-center justify-center rounded-[12px] border border-[#E4E7EC] bg-white px-5 text-sm font-semibold text-[#101828] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
                  >
                    Explore Laboratories
                  </Link>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#344054]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                    Verified Partner Labs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                    Home Sample Collection
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                    Secure Digital Reports
                  </span>
                </div>
              </div>

              <div className="md:col-span-5">
                <div className="overflow-hidden rounded-[16px] border border-[#E4E7EC]/80 bg-white shadow-sm">
                  <img
                    src={currentSlide.imageSrc}
                    alt={currentSlide.imageAlt}
                    width={640}
                    height={310}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="h-[220px] w-full object-cover sm:h-[270px] lg:h-[310px]"
                  />
                </div>
              </div>
            </div>

            {/* Subtle Carousel Controls */}
            <div className="flex items-center justify-between border-t border-[#E4E7EC]/70 bg-white/60 px-6 py-3 backdrop-blur-xs">
              <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
                {HERO_BANNERS.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={index === slideIdx}
                    aria-label={`Slide ${index + 1}`}
                    onClick={() => setSlideIdx(index)}
                    className={`h-2 rounded-full transition-all ${
                      index === slideIdx
                        ? 'w-7 bg-[#101828]'
                        : 'w-2 bg-[#101828]/25 hover:bg-[#101828]/50'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={prevSlide}
                  aria-label="Previous banner"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next banner"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right ~30% Request a Callback Form */}
          <aside className="flex flex-col justify-between rounded-[20px] border border-[#E4E7EC] bg-white p-6 shadow-[0_4px_16px_rgba(16,24,40,0.05)] lg:col-span-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#101828]">
                    Need Help Booking?
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">
                    Our team can help you find and book the right available test.
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                  <PhoneCall className="h-5 w-5" />
                </div>
              </div>

              {submittedCode ? (
                <div className="mt-5 rounded-[14px] border border-[#15803D]/25 bg-[#F0FDF4] p-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
                    <div>
                      <p className="text-sm font-bold text-[#101828]">Callback Request Saved</p>
                      <p className="mt-1 text-xs text-[#344054]">
                        Reference <span className="font-semibold">{submittedCode}</span> has been
                        routed to your regional operations team in {activeCity}.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSubmittedCode(null)}
                        className="mt-3 text-xs font-bold text-[#A16207] underline hover:text-[#101828]"
                      >
                        Submit another request
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
                  <div>
                    <label
                      htmlFor="callback-name"
                      className="mb-1 block text-xs font-semibold text-[#344054]"
                    >
                      Full Name
                    </label>
                    <input
                      id="callback-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="h-10 w-full rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="callback-phone"
                      className="mb-1 block text-xs font-semibold text-[#344054]"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="callback-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="h-10 w-full rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="callback-test"
                      className="mb-1 block text-xs font-semibold text-[#344054]"
                    >
                      Test or Package <span className="font-normal text-[#667085]">(optional)</span>
                    </label>
                    <input
                      id="callback-test"
                      type="text"
                      value={testOrPackage}
                      onChange={(e) => setTestOrPackage(e.target.value)}
                      placeholder="e.g., Full Body Checkup, Thyroid"
                      className="h-10 w-full rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {selectedLocation ? (
                    <div className="flex items-center gap-1.5 rounded-[10px] bg-[#FFF9E5] px-3 py-2 text-xs text-[#344054]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                      <span>
                        City: <strong className="text-[#101828]">{selectedLocation.cityName}</strong>
                      </span>
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="callback-city"
                        className="mb-1 block text-xs font-semibold text-[#344054]"
                      >
                        City
                      </label>
                      <input
                        id="callback-city"
                        type="text"
                        required
                        value={cityOverride}
                        onChange={(e) => setCityOverride(e.target.value)}
                        placeholder="Enter your city (e.g., Haldwani)"
                        className="h-10 w-full rounded-[10px] border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  {errorMsg ? (
                    <p className="text-xs font-medium text-[#DC2626]" role="alert">
                      {errorMsg}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#FDEC00] text-sm font-bold text-[#101828] transition-colors hover:bg-[#F5B800] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Request Callback</span>
                    )}
                  </button>
                </form>
              )}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#667085]">
              Our support team will contact you to assist with your booking. By submitting, you
              consent to Pathline contacting you regarding diagnostic assistance.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
