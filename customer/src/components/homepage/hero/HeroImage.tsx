import type { HeroSlideImageConfig } from './heroSlidesConfig';

export function HeroImage({
  image,
  prioritizeLoad,
}: {
  image: HeroSlideImageConfig;
  prioritizeLoad: boolean;
}) {
  return (
    <div className="relative flex w-full items-center justify-center lg:h-full">
      {/* Asymmetrical organic rounded frame matching reference Banner 4 */}
      <div
        className="relative aspect-[16/10] w-full overflow-hidden border-[4px] border-white bg-[#FFF1B8] shadow-[0_22px_50px_-14px_rgba(184,128,0,0.3)] sm:aspect-[16/9] lg:aspect-auto lg:h-[86%] lg:w-full"
        style={{
          borderRadius: '44px 74px 48px 66px / 54px 42px 68px 46px',
        }}
      >
        <img
          src={image.src}
          alt={image.alt}
          loading={prioritizeLoad ? 'eager' : 'lazy'}
          decoding={prioritizeLoad ? 'sync' : 'async'}
          className="h-full w-full object-cover"
          style={{ objectPosition: image.objectPosition }}
        />
      </div>
    </div>
  );
}
